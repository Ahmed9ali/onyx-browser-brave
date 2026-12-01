package com.onyx.browser.ui.tabs

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.lazy.grid.LazyGridItemInfo
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.abs

/**
 * Brave-style drag handling for the tab grids.
 *
 *  - Long-press a card and drag: the card follows the finger and the other cards make room (reorder).
 *  - Hold the dragged card over the CENTRE of another card and release: merge
 *    (tab on tab = new group, tab on group = add to group).
 *  - Long-press and release without moving: reports [onLongPress] so the usual options menu still works.
 *
 * Grid items must use stable keys. The helper only deals in keys; the caller maps them back to tabs/groups.
 */
internal const val GROUP_KEY_PREFIX = "group_card_"

internal fun groupGridKey(groupId: String): String = GROUP_KEY_PREFIX + groupId

internal fun isGroupGridKey(key: Any?): Boolean = (key as? String)?.startsWith(GROUP_KEY_PREFIX) == true

internal fun groupIdFromGridKey(key: Any): String = (key as String).removePrefix(GROUP_KEY_PREFIX)

@Stable
internal class TabGridDragState(
    private val gridState: LazyGridState,
    private val scope: CoroutineScope,
    private val edgeScrollZonePx: Float,
    private val maxScrollStepPx: Float,
    private val movedThresholdPx: Float,
    private val outsideSlackPx: Float,
    private val allowDropOutside: Boolean,
    private val canMerge: (dragged: Any, target: Any) -> Boolean,
    private val performHaptic: () -> Unit
) {
    /** Local, live order of grid keys while dragging (and briefly after the drop). */
    val order = mutableStateListOf<Any>()

    /** Latest order coming from the data layer. Assigned by the caller on every composition. */
    var sourceKeys: List<Any> = emptyList()

    var draggingKey by mutableStateOf<Any?>(null)
        private set
    var mergeTargetKey by mutableStateOf<Any?>(null)
        private set
    var isOutside by mutableStateOf(false)
        private set
    var holdLocalOrder by mutableStateOf(false)
        private set

    private var pointer by mutableStateOf(Offset.Zero)
    private var grabOffset = Offset.Zero
    private var startPointer = Offset.Zero
    private var areaSize = IntSize.Zero
    private var reordered = false
    private var autoScrollJob: Job? = null

    var onLongPress: (Any) -> Unit = {}
    var onMerge: (dragged: Any, target: Any) -> Unit = { _, _ -> }
    var onCommitOrder: (List<Any>) -> Unit = {}
    var onDropOutside: (Any) -> Unit = {}

    /** True while the grid should render [order] instead of the data layer's order. */
    val useLocalOrder: Boolean
        get() = draggingKey != null || holdLocalOrder

    fun releaseLocalOrder() {
        if (draggingKey == null) holdLocalOrder = false
    }

    // ── hit testing ─────────────────────────────────────────────────────────

    private fun itemAt(p: Offset, exclude: Any? = null): LazyGridItemInfo? =
        gridState.layoutInfo.visibleItemsInfo.firstOrNull { info ->
            info.key != exclude &&
                p.x >= info.offset.x && p.x <= info.offset.x + info.size.width &&
                p.y >= info.offset.y && p.y <= info.offset.y + info.size.height
        }

    private fun infoFor(key: Any): LazyGridItemInfo? =
        gridState.layoutInfo.visibleItemsInfo.firstOrNull { it.key == key }

    /** How far the dragged card has to be translated from its current grid slot to sit under the finger. */
    fun translationFor(key: Any): Offset {
        if (key != draggingKey) return Offset.Zero
        val info = infoFor(key) ?: return Offset.Zero
        return pointer - grabOffset - Offset(info.offset.x.toFloat(), info.offset.y.toFloat())
    }

    // ── gesture callbacks ───────────────────────────────────────────────────

    fun onDragStart(position: Offset, size: IntSize): Boolean {
        val hit = itemAt(position) ?: return false
        areaSize = size
        order.clear()
        order.addAll(sourceKeys)
        if (hit.key !in order) return false
        grabOffset = position - Offset(hit.offset.x.toFloat(), hit.offset.y.toFloat())
        pointer = position
        startPointer = position
        reordered = false
        mergeTargetKey = null
        isOutside = false
        holdLocalOrder = true
        draggingKey = hit.key
        performHaptic()
        startAutoScroll()
        return true
    }

    fun onDrag(delta: Offset, size: IntSize) {
        if (draggingKey == null) return
        areaSize = size
        pointer += delta
        updateHover()
    }

    fun onDragEnd() {
        val key = draggingKey ?: return
        autoScrollJob?.cancel()
        val merge = mergeTargetKey
        val outside = isOutside
        val movedFar = (pointer - startPointer).getDistance() > movedThresholdPx
        val didReorder = reordered
        val finalOrder = order.toList()

        draggingKey = null
        mergeTargetKey = null
        isOutside = false
        reordered = false

        when {
            merge != null -> {
                holdLocalOrder = false
                onMerge(key, merge)
            }
            outside && allowDropOutside -> {
                holdLocalOrder = false
                onDropOutside(key)
            }
            didReorder -> {
                // keep rendering the local order until the data layer has caught up
                holdLocalOrder = true
                onCommitOrder(finalOrder)
            }
            !movedFar -> {
                holdLocalOrder = false
                onLongPress(key)
            }
            else -> holdLocalOrder = false
        }
    }

    fun onDragCancel() {
        autoScrollJob?.cancel()
        draggingKey = null
        mergeTargetKey = null
        isOutside = false
        reordered = false
        holdLocalOrder = false
    }

    // ── hover / reorder logic ───────────────────────────────────────────────

    private fun updateHover() {
        val dragKey = draggingKey ?: return

        isOutside = allowDropOutside && (
            pointer.x < -outsideSlackPx || pointer.y < -outsideSlackPx ||
                pointer.x > areaSize.width + outsideSlackPx || pointer.y > areaSize.height + outsideSlackPx
            )

        val target = itemAt(pointer, exclude = dragKey)
        if (target == null) {
            mergeTargetKey = null
            return
        }

        val cx = target.offset.x + target.size.width / 2f
        val cy = target.offset.y + target.size.height / 2f
        val inCenter = abs(pointer.x - cx) < target.size.width * 0.3f &&
            abs(pointer.y - cy) < target.size.height * 0.3f

        if (inCenter && canMerge(dragKey, target.key)) {
            mergeTargetKey = target.key
            return
        }
        mergeTargetKey = null

        val from = order.indexOf(dragKey)
        val to = order.indexOf(target.key)
        if (from != -1 && to != -1 && from != to) {
            order.add(to, order.removeAt(from))
            reordered = true
        }
    }

    // ── edge auto-scroll ────────────────────────────────────────────────────

    private fun startAutoScroll() {
        autoScrollJob?.cancel()
        autoScrollJob = scope.launch {
            while (isActive && draggingKey != null) {
                val height = gridState.layoutInfo.viewportSize.height.toFloat()
                val y = pointer.y
                val step = when {
                    y < edgeScrollZonePx -> -((edgeScrollZonePx - y).coerceIn(0f, edgeScrollZonePx) / edgeScrollZonePx) * maxScrollStepPx
                    y > height - edgeScrollZonePx -> ((y - (height - edgeScrollZonePx)).coerceIn(0f, edgeScrollZonePx) / edgeScrollZonePx) * maxScrollStepPx
                    else -> 0f
                }
                if (step != 0f) {
                    gridState.scrollBy(step)
                    updateHover()
                }
                withFrameNanos { }
            }
        }
    }
}

/**
 * Attach to the LazyVerticalGrid itself. Works in the Initial pass so that, once the long-press fires,
 * the cards' own swipe-to-close / click handlers and the grid's scrolling no longer see the gesture.
 */
internal fun Modifier.tabGridDrag(state: TabGridDragState): Modifier = pointerInput(state) {
    awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
        if (!awaitLongPressInitial(down)) return@awaitEachGesture
        if (!state.onDragStart(down.position, size)) return@awaitEachGesture

        while (true) {
            val event = awaitPointerEvent(PointerEventPass.Initial)
            val change = event.changes.firstOrNull { it.id == down.id }
            if (change == null) {
                state.onDragCancel()
                break
            }
            if (!change.pressed) {
                // swallow the release so the card underneath doesn't also receive a click
                change.consume()
                state.onDragEnd()
                break
            }
            val delta = change.position - change.previousPosition
            change.consume()
            if (delta != Offset.Zero) state.onDrag(delta, size)
        }
    }
}

private suspend fun AwaitPointerEventScope.awaitLongPressInitial(down: PointerInputChange): Boolean {
    val slop = viewConfiguration.touchSlop
    var cancelled = false
    val timedOut = withTimeoutOrNull(viewConfiguration.longPressTimeoutMillis) {
        while (true) {
            val event = awaitPointerEvent(PointerEventPass.Initial)
            val change = event.changes.firstOrNull { it.id == down.id }
            if (change == null ||
                !change.pressed ||
                change.isConsumed ||
                (change.position - down.position).getDistance() > slop
            ) {
                cancelled = true
                return@withTimeoutOrNull
            }
        }
    }
    return !cancelled && timedOut == null
}

/** Visual treatment for a grid item: lift while dragged, ring + grow while it's the merge target. */
internal fun Modifier.tabDragVisual(
    key: Any,
    state: TabGridDragState,
    ringColor: Color,
    cornerRadiusPx: Float
): Modifier = this
    .zIndex(if (state.draggingKey == key) 1f else 0f)
    .graphicsLayer {
        if (state.draggingKey == key) {
            val t = state.translationFor(key)
            translationX = t.x
            translationY = t.y
            scaleX = 1.06f
            scaleY = 1.06f
            alpha = if (state.isOutside) 0.6f else 0.95f
            shadowElevation = 24f
        } else if (state.mergeTargetKey == key) {
            scaleX = 1.05f
            scaleY = 1.05f
        }
    }
    .drawWithContent {
        drawContent()
        if (state.mergeTargetKey == key) {
            drawRoundRect(
                color = ringColor,
                cornerRadius = CornerRadius(cornerRadiusPx, cornerRadiusPx),
                style = Stroke(width = 3.dp.toPx())
            )
        }
    }
