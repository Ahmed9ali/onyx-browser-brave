/*
 * automation_dropdown.js  -  ONE model of "dropdown", shared by the recorder and the executor.
 *
 *   control   a tap on a candidate control starts a Session {host, fid}; controlOf() resolves the flag, the "+355" text, the
 *             chevron or the inner input of a react-select to the SAME host element.
 *   effect    the tap is a dropdown only if a popup of values shows up (or the view navigates) within 1.5 s. Otherwise it was an
 *             ordinary click. Detection looks at what appeared, never at class-name guesses.
 *   popup     a floating layer (or a full page) holding a repeated group of short rows that are not links to other pages.
 *   short     10 values or fewer, ALL visible without scrolling, and no search box.  A tapped value turns the step into a CHOICE.
 *   long      11 or more values, or it scrolls, or it has a search box.  The step stays a FIELD of its type; every tap inside
 *             the popup (row, search box, A-Z index, close) adds nothing.
 *
 * The recorder and the replay both import this file, so they always agree on what a dropdown, a popup and a row are.
 * It must be loaded BEFORE automation_recorder.js and automation_executor.js (the Kotlin side prepends it).
 */
(function (g) {
  "use strict";
  if (g.__ddgDD) return;
  // Shadow roots created from now on are OPEN: a closed root hides its inner fields from every script outside it, so a form built from
  // web components could be neither recorded nor filled. (Roots created before this ran stay as they are.)
  try {
    const proto = g.Element && g.Element.prototype, orig = proto && proto.attachShadow;
    if (orig && !orig.__ddgOpen) {
      const open = function (init) {
        try { if (init && init.mode === "closed") init = Object.assign({}, init, { mode: "open" }); } catch (_) {}
        return orig.call(this, init);
      };
      open.__ddgOpen = true;
      proto.attachShadow = open;
    }
  } catch (_) {}
const COUNTRY_NAMES = new Set("afghanistan,albania,algeria,andorra,angola,argentina,armenia,australia,austria,azerbaijan,bahamas,bahrain,bangladesh,barbados,belarus,belgium,belize,benin,bhutan,bolivia,bosnia and herzegovina,botswana,brazil,brunei,bulgaria,burkina faso,burundi,cambodia,cameroon,canada,cape verde,chad,chile,china,colombia,comoros,congo,costa rica,croatia,cuba,cyprus,czech republic,czechia,denmark,djibouti,dominican republic,ecuador,egypt,el salvador,estonia,eswatini,ethiopia,fiji,finland,france,gabon,gambia,georgia,germany,ghana,greece,guatemala,guinea,guyana,haiti,honduras,hong kong,hungary,iceland,india,indonesia,iran,iraq,ireland,israel,italy,ivory coast,jamaica,japan,jordan,kazakhstan,kenya,kosovo,kuwait,kyrgyzstan,laos,latvia,lebanon,lesotho,liberia,libya,liechtenstein,lithuania,luxembourg,macau,madagascar,malawi,malaysia,maldives,mali,malta,mauritania,mauritius,mexico,moldova,monaco,mongolia,montenegro,morocco,mozambique,myanmar,namibia,nepal,netherlands,new zealand,nicaragua,niger,nigeria,north macedonia,norway,oman,pakistan,palestine,panama,papua new guinea,paraguay,peru,philippines,poland,portugal,puerto rico,qatar,romania,russia,rwanda,saudi arabia,senegal,serbia,seychelles,sierra leone,singapore,slovakia,slovenia,somalia,south africa,south korea,korea,south sudan,spain,sri lanka,sudan,suriname,sweden,switzerland,syria,taiwan,tajikistan,tanzania,thailand,togo,trinidad and tobago,tunisia,turkey,turkiye,turkmenistan,uganda,ukraine,united arab emirates,uae,united kingdom,uk,united states,usa,us,uruguay,uzbekistan,venezuela,vietnam,viet nam,yemen,zambia,zimbabwe".split(","));
  const MAX_CHOICE = 10;   // a list of this many values or fewer (all visible, no search box) is a SHORT list
  const SESSION_ARM_MS = 1500;   // a tap must open a popup (or navigate) within this time, otherwise it was an ordinary click
  const SESSION_MAX_MS = 60000;
  const SEP = "\u2016";           // joins the values of a MULTI-pick choice: "JavaScript\u2016Python"  // a popup nobody touches is forgotten after this long

  // ------------------------------------------------------------------ small helpers (no state)
  function textOf(el) { try { return (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim(); } catch (_) { return ""; } }
  // the text a person reads in a row: regional-indicator flags and spacing removed
  function rowText(el) { return textOf(el).replace(/[\uD83C][\uDDE6-\uDDFF]/g, "").replace(/\s+/g, " ").trim(); }
  // text compared by the replay with the text recorded: case, flags, accents and spacing do not matter
  function norm(t) {
    let s = String(t || "").replace(/[\uD83C][\uDDE6-\uDDFF]/g, "").toLowerCase();
    try { s = s.normalize("NFD").replace(/[̀-ͯ]/g, ""); } catch (_) {}
    return s.replace(/\s+/g, " ").trim();
  }
  function tokensOf(el) {
    try {
      const c = el.className && el.className.baseVal != null ? el.className.baseVal : el.className;
      return String(c || "").toLowerCase().split(/\s+/).filter(Boolean);
    } catch (_) { return []; }
  }
  function visible(n) {
    try {
      if (!n || n.nodeType !== 1 || !n.isConnected) return false;
      const r = n.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return false;
      const cs = getComputedStyle(n);
      return cs.display !== "none" && cs.visibility !== "hidden" && cs.opacity !== "0";
    } catch (_) { return false; }
  }
  const PLACEHOLDER_RX = /^(select|choose|pick|please|--+|—+|-)(\b|\s|$)/i;
  const MONTH_RX = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?$/i;
  function dateRow(t) { return /^(19|20)\d\d$/.test(t) || MONTH_RX.test(t) || /^([1-9]|[12]\d|3[01])$/.test(t); }
  function isRealLink(el) {
    try {
      const a = el.closest && el.closest("a[href]");
      return !!a && !/^(#|javascript:)/i.test(a.getAttribute("href") || "#");
    } catch (_) { return false; }
  }
  function isTextBox(el) {
    if (!el || !el.tagName) return false;
    if (el.tagName === "TEXTAREA") return true;
    if (el.tagName !== "INPUT") return !!el.isContentEditable;
    return !/^(checkbox|radio|submit|reset|button|image|file|range|color|hidden)$/i.test(el.type || "");
  }
  // a text-entry control that is part of a FORM (a phone box, an SMS-code box), not the search box of a list
  function textFields(root) {
    const out = [];
    try {
      const ins = root.querySelectorAll("input,textarea,[contenteditable=true]");
      for (let i = 0; i < ins.length; i++) { const x = ins[i]; if (isTextBox(x) && visible(x)) out.push(x); }
    } catch (_) {}
    return out;
  }
  const SEARCHY = /search|搜索|查找|find|filter|国家|地区|区号/i;

  // ------------------------------------------------------------------ identity: ONE host element per control
  // A token of a class list, never a substring: "form-control" is NOT a select, "css-1x9-control" / "select__control" are.
  function isSelectToken(tok) {
    return /^css-[a-z0-9]+-control$/.test(tok) || /__control$/.test(tok) || /^(select|dropdown|combobox|picker)([-_]|$)/.test(tok) || /[-_](select|combobox)$/.test(tok);
  }
  const INTERACTIVE = "button,a[href],select,summary,[role=button],[role=combobox],[role=listbox],[aria-haspopup],[tabindex]";
  // The smallest wrapper that holds the control's visible value and its open/close affordance. The flag, the "+355" text and the
  // chevron of a dial-code picker all resolve to the same host; so does the tiny input inside a react-select.
  function controlOf(node) {
    try {
      if (!node || node.nodeType !== 1) return node;
      // a select-like host (react-select, combobox, custom select): wins over everything inside it
      for (let q = node, d = 0; q && d < 6 && q !== document.body; d++, q = q.parentElement) {
        if (q.tagName === "SELECT") return q;
        if (q.getAttribute && q.getAttribute("role") === "combobox") return q;
        if (tokensOf(q).some(isSelectToken) && !(q.querySelector && q.querySelector("textarea,input[type=password],input[type=email]"))) return q;
      }
      if (node.tagName === "INPUT" || node.tagName === "TEXTAREA") return node;
      // otherwise: the nearest interactive element, widened while the wrapper stays one short value with no field and one control
      let host = (node.closest && node.closest(INTERACTIVE)) || node;
      for (let q = host.parentElement, d = 0; q && d < 4 && q !== document.body; d++, q = q.parentElement) {
        if (q.querySelector("input,textarea,select")) break;
        const tx = textOf(q);
        if (tx.length > 40) break;
        if (q.querySelectorAll(INTERACTIVE).length > 1) break;
        const r = q.getBoundingClientRect();
        if (r.width > 360 || r.height > 120) break;
        host = q;
      }
      return host;
    } catch (_) { return node; }
  }
  // May a tap on this element start a session (is it possibly a dropdown)? Text boxes and textareas never do, unless they are a
  // read-only / combobox / react-select style input. Hamburgers and navigation toggles never do. A real link only when it is typed
  // as a picker by the classifier (a country / dial-code link that opens a page of its own).
  const PICKER_TYPES = /^(countryCode|country|state|city|currency|choice)$/;
  const NAV_TOKEN = /(^|[-_])(nav|navbar|navigation|hamburger|burger|drawer|sidebar|offcanvas)([-_]|$)/;
  function isCandidate(el, hint) {
    try {
      if (!el || el.nodeType !== 1) return false;
      if (el.tagName === "SELECT") return true;
      if (/^(checkbox|radio|submit|reset|image|file|range|color)$/i.test(el.type || "")) return false;
      const role = (el.getAttribute("role") || "").toLowerCase();
      const hp = (el.getAttribute("aria-haspopup") || "").toLowerCase();
      const widget = role === "combobox" || role === "listbox" || hp === "listbox" || hp === "true";
      if (isTextBox(el)) {
        const host = controlOf(el);
        if (!(el.readOnly || widget || (host && host !== el) || /^(list|both)$/.test(el.getAttribute("aria-autocomplete") || "") || el.getAttribute("inputmode") === "none")) return false;
      }
      if (!widget) {
        const sig = [el, el.parentElement].filter(Boolean).map(function (n) { return tokensOf(n).join(" ") + " " + (n.getAttribute("aria-label") || ""); }).join(" ").toLowerCase();
        if (tokensOf(el).some(function (t) { return NAV_TOKEN.test(t); }) || /\b(menu|navigation|hamburger|navbar)\b/.test(sig) || /[☰≡]/.test(textOf(el))) return false;
      }
      if (isRealLink(el) && !widget && !(hint && PICKER_TYPES.test(String(hint)))) return false;
      return true;
    } catch (_) { return false; }
  }
  // what a native select shows now
  function valueOf(host) {
    try {
      if (host.tagName === "SELECT") { const o = host.options[host.selectedIndex]; return o ? String(o.text || o.label || o.value || "").replace(/\s+/g, " ").trim() : ""; }
      // a select box built from a read-only <input value="+86"> shows its value there, not as text
      const t = rowText(host);
      if (t) return t;
      const inp = host.tagName === "INPUT" ? host : host.querySelector && host.querySelector("input[readonly]:not([type=hidden])");
      return inp && inp.readOnly ? String(inp.value || "").replace(/\s+/g, " ").trim() : "";
    } catch (_) { return ""; }
  }

  // ------------------------------------------------------------------ rows and popups
  // the largest group of repeated, short, visible items inside root. Rows are counted across sections (an A-Z index is never the list)
  // a class token without its generated hash: "css-9gakcf-option" (the focused option) and "css-yt9ioa-option" are the same kind of row
  function kindOf(c) {
    const t = tokensOf(c)[0] || "";
    const m = /^css-[a-z0-9]+-(.+)$/.exec(t);
    return m ? m[1] : (/^css-[a-z0-9]+$/.test(t) ? "css" : t);
  }
  function rowsOf(root, exclude) {
    let best = [];
    try {
      const all = root.querySelectorAll("*"), groups = {};
      for (let i = 0; i < all.length && i < 6000; i++) {
        const c = all[i];
        if (/^(INPUT|TEXTAREA|SELECT|SCRIPT|STYLE|HR|BR|SVG|PATH|IMG|I|OPTION)$/i.test(c.tagName)) continue;
        if (exclude && (exclude === c || exclude.contains(c) || c.contains(exclude))) continue;
        if (c.children.length > 3) continue;
        const tx = textOf(c);
        if (!tx || tx.length > 90) continue;
        if (/^[A-Za-z#一-鿿]$/.test(tx)) continue;
        const key = c.tagName + "." + (c.getAttribute("role") || "") + "." + kindOf(c) + "." + (c.parentElement ? c.parentElement.tagName : "");
        (groups[key] = groups[key] || []).push(c);
      }
      for (const key in groups) {
        const arr = groups[key].filter(function (x) { return !groups[key].some(function (y) { return y !== x && y.contains(x); }); }).filter(visible);   // hidden pieces (an empty-state note) are not rows
        if (arr.length > best.length) best = arr;
        // a search that left ONE match: the row itself, not the box around it (several rows keep the old whole-row rule)
        else if (arr.length === 1 && best.length === 1 && best[0] !== arr[0] && best[0].contains(arr[0])) best = arr;
      }
      best = best.filter(visible);
      // the repeated item is the whole row (flag + name + "+355"), not the piece of it that happened to be grouped
      for (let lift = 0; lift < 2 && best.length >= 2; lift++) {
        const ps = best.map(function (x) { return x.parentElement; });
        const ok = ps.every(function (q, i) { return q && q !== root && q !== document.body && q.tagName === ps[0].tagName && ps.indexOf(q) === i && q.children.length <= 8 && textOf(q).length <= 90 && !(exclude && (q.contains(exclude) || exclude.contains(q))); });
        if (!ok) break;
        best = ps;
      }
    } catch (_) {}
    return best;
  }
  function floatingOf(el) {
    try {
      for (let q = el, d = 0; q && d < 5 && q !== document.body && q !== document.documentElement; d++, q = q.parentElement) {
        const p = getComputedStyle(q).position, role = (q.getAttribute("role") || "").toLowerCase();
        if (p === "fixed" || p === "absolute" || p === "sticky" || /^(dialog|listbox|alertdialog)$/.test(role) || q.getAttribute("aria-modal") === "true") return q;
      }
    } catch (_) {}
    return null;
  }
  function covers(q) {
    try { const r = q.getBoundingClientRect(); return r.width * r.height >= 0.6 * innerWidth * innerHeight; } catch (_) { return false; }
  }
  function scrolls(root, rows) {
    try {
      let q = rows.length ? rows[0].parentElement : root;
      for (let d = 0; q && d < 9; d++, q = q.parentElement) {
        if (/(auto|scroll)/.test(getComputedStyle(q).overflowY) && q.scrollHeight > q.clientHeight + 6) return true;
        if (q === root) break;
      }
      if (rows.some(function (r) { const b = r.getBoundingClientRect(); return b.bottom > innerHeight + 4 || b.top < -4; })) return true;
      if (covers(root) && (document.documentElement.scrollHeight > innerHeight + 40 || document.body.scrollHeight > innerHeight + 40)) return true;
    } catch (_) {}
    return false;
  }
  function searchIn(root, host) {
    try {
      const ins = root.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=password]):not([type=submit]):not([type=button]),[role=searchbox]");
      for (let i = 0; i < ins.length; i++) { const x = ins[i]; if (host && (host === x || host.contains(x))) continue; if (visible(x)) return ins[i]; }
    } catch (_) {}
    return null;
  }
  const COUNTRY_NAMES_SET = COUNTRY_NAMES;
  // what a list is made of: dial codes ("+355"), country names, currency codes
  function listType(rows) {
    if (rows.length < 3) return "";
    let dial = 0, names = 0, cur = 0;
    rows.forEach(function (r) {
      const t = rowText(r);
      if (/\+\s?\d{1,4}(?!\d)/.test(t)) dial++;
      const low = t.replace(/\([^)]*\)/g, " ").replace(/\+\s*\d+/g, " ").replace(/[^\p{L}\s.'-]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
      if (COUNTRY_NAMES_SET.has(low)) names++;
      if (/^[A-Z]{3}(\s|$|\W)/.test(t)) cur++;
    });
    if (dial >= rows.length * 0.6) return "countryCode";
    if (names >= Math.max(3, rows.length * 0.4)) return "country";
    if (cur >= rows.length * 0.8) return "currency";
    return "";
  }
  // Is root a popup of values? Every rejection says why in the log. ctx: { host, pickerType, log, page }
  function popupInfo(root, ctx) {
    ctx = ctx || {};
    const why = function (m) { if (ctx.log && !ctx.quiet) ctx.log("POPUP rejected (" + m + "): <" + String(root.tagName || "").toLowerCase() + " class=" + String(root.className && root.className.baseVal != null ? root.className.baseVal : root.className || "").slice(0, 40) + ">"); return null; };
    try {
      if (!visible(root)) return why("not visible");
      const host = ctx.host;
      if (host && (root === host || (root.contains(host) && visible(host)))) return why("contains the opener");
      if ((root.getAttribute("role") || "") === "menu" || root.closest("[role=menu],nav")) return why("a menu, not a list of values");
      const pickerPage = !!ctx.page && !!ctx.pickerType && PICKER_TYPES.test(String(ctx.pickerType));
      if (root.querySelector(pickerPage ? "input[type=password],input[type=email],input[type=tel],textarea,select" : "input[type=password],input[type=email],input[type=tel],textarea,select,form")) return why("has form fields");
      // a view that merely REPLACED the content (a "Next" button that moved on to the next screen of a form) is a page, not a list. Only a
      // control that is a picker (a typed country / code / state, a select-like widget) can open a list page that is not a floating layer.
      const real = floatingOf(root);
      const floating = ctx.page || real || covers(root);
      if (!floating) return why("not a floating layer");
      if (!ctx.page && !real && textFields(root).length >= 2) return why("a form view (several text fields), not a list");
      const rows = rowsOf(root, host);
      if (rows.length < 2) return why("fewer than 2 rows (" + rows.length + ")");
      if (rows.length === 2 && !(ctx.pickerType && PICKER_TYPES.test(String(ctx.pickerType)))) return why("2 rows but the opener is not a drop-down");
      if (rows.length === 2 && rows.every(function (r) { return r.tagName === "BUTTON"; })) return why("2 buttons (a dialog)");
      if (rows.some(function (r) { return (r.getAttribute("role") || "") === "menuitem"; })) return why("menu items");
      let tl = 0; rows.forEach(function (r) { tl += rowText(r).length; });
      if (tl / rows.length > 60) return why("rows are long text (" + Math.round(tl / rows.length) + ")");
      if (!pickerPage && rows.filter(isRealLink).length / rows.length >= 0.5) return why("rows are links to other pages");
      if (rows.every(function (r) { return dateRow(rowText(r)); })) return why("rows are dates");
      // every option, offscreen ones too: siblings of the rows
      let count = rows.length;
      try { const par = rows[0].parentElement; if (par) { const sib = Array.prototype.filter.call(par.children, function (c) { return c.tagName === rows[0].tagName; }).length; if (sib > count) count = sib; } } catch (_) {}
      const info = { root: root, rows: rows, count: count, scroll: scrolls(root, rows), search: searchIn(root, host), type: listType(rows) };
      // not a floating layer: the view was REPLACED. That is a list page only when a picker opened it (its type, or what its rows are made of:
      // countries, dial codes, currencies); a "Next" that moved on to a screen of pills / links is just a click
      if (!ctx.page && !real && !pickerLike(host, ctx.pickerType) && !PICKER_TYPES.test(info.type || "")) return why("the view was replaced by ordinary content, not a list of values");
      info.short = isShort(info, ctx.pickerType);
      return info;
    } catch (e) { return why("error " + e); }
  }
  // A SHORT list is a choice (the pick is remembered); a LONG list is a field (its value comes from My Data).
  //  - 10 values or fewer that are all in the page: short, even with a search box or a scroll bar (a select2 of 10 countries)
  //  - 11..GENERIC_MAX values that are NOT data (not countries / codes / states / cities / currencies): short too - "How did you hear
  //    about us?" with 14 answers has no field in My Data to come from. A search box means the page itself treats it as long.
  //  - a list of data (countries...) with more than 10 values, or a virtual list that holds more rows than it has drawn: long
  const GENERIC_MAX = 40;
  function isShort(info, pickerType) {
    // "Select" / "Choose..." heading rows are not values
    const ph = info.rows.filter(function (r) { try { const t0 = rowText(r); return !String(t0 || "").trim() || PLACEHOLDER_RX.test(t0); } catch (_) { return false; } }).length;
    const n = Math.max(info.rows.length, info.count || 0) - ph;
    if (n < 2) return false;
    try {
      const r0 = info.rows[0], set = r0 && r0.getAttribute && parseInt(r0.getAttribute("aria-setsize") || "0", 10);
      if (set && set > n) return false;
    } catch (_) {}
    if (n <= MAX_CHOICE) return true;
    const typed = !!info.type || /^(country|countryCode|state|city|currency)$/.test(String(pickerType || ""));
    return !typed && n <= GENERIC_MAX && !info.search;
  }
  // the smallest qualifying popup that contains el (a tap that arrives before the observer has looked)
  function popupContaining(el, ctx) {
    for (let q = el, d = 0; q && d < 10 && q !== document.body && q !== document.documentElement; d++, q = q.parentElement) {
      const inf = popupInfo(q, Object.assign({}, ctx, { quiet: true }));
      if (inf) return inf;
    }
    return null;
  }
  // popups on screen now: floating layers (fixed / absolute / dialog / listbox) that qualify, best first
  function scanPopups(ctx) {
    const found = [];
    try {
      const all = document.body.querySelectorAll("*");
      const seen = new Set();
      for (let i = 0; i < all.length && i < 6000; i++) {
        const el = all[i];
        if (ctx.host && (el === ctx.host || el.contains(ctx.host) && visible(ctx.host))) continue;
        const cs = getComputedStyle(el), p = cs.position, role = (el.getAttribute("role") || "").toLowerCase();
        if (!(p === "fixed" || p === "absolute" || p === "sticky" || /^(dialog|listbox|alertdialog)$/.test(role) || el.getAttribute("aria-modal") === "true")) continue;
        if (el.children.length < 1 || !visible(el)) continue;
        const inf = popupInfo(el, Object.assign({}, ctx, { quiet: true }));
        if (inf && !seen.has(inf.root)) { seen.add(inf.root); found.push(inf); }
      }
    } catch (_) {}
    // a list opens next to the control that opened it (or covers the screen); a banner of links somewhere else never wins by row count
    const hr = (function () { try { return ctx.host && ctx.host.isConnected && visible(ctx.host) ? ctx.host.getBoundingClientRect() : null; } catch (_) { return null; } })();
    const gap = function (inf) {
      if (!hr) return 0;
      try {
        if (covers(inf.root)) return 0;
        const r = inf.root.getBoundingClientRect();
        return Math.max(0, r.top - hr.bottom, hr.top - r.bottom);
      } catch (_) { return 0; }
    };
    found.forEach(function (inf) { inf.near = gap(inf) <= 80; });
    found.sort(function (a, b) { return (b.near ? 1 : 0) - (a.near ? 1 : 0) || b.rows.length - a.rows.length; });
    return found;
  }

  function pickerLike(host, type) {
    try {
      if (type && PICKER_TYPES.test(String(type))) return true;
      if (!host || !host.getAttribute) return false;
      const role = (host.getAttribute("role") || "").toLowerCase(), hp = (host.getAttribute("aria-haspopup") || "").toLowerCase();
      return host.tagName === "SELECT" || role === "combobox" || role === "listbox" || hp === "listbox" || hp === "true" || tokensOf(host).some(isSelectToken);
    } catch (_) { return false; }
  }
  // A tap on a row of a list that belongs to a control, found from the tap alone (no popup scan involved): the row has visible siblings of
  // its own kind and sits in a floating layer next to the control, or in the page the control navigated to. Used when the scan has not
  // adopted the popup (a late scan, a banner that looked more like a list): a value of a list is NEVER an ordinary tap.
  function listAround(el, host, o) {
    try {
      o = o || {};
      let row = null, rows = [];
      for (let q = el, d = 0; q && d < 8 && q !== document.body && q !== document.documentElement; d++, q = q.parentElement) {
        const par = q.parentElement; if (!par) break;
        const sibs = Array.prototype.filter.call(par.children, function (c) {
          if (c.tagName !== q.tagName || !visible(c)) return false;
          const t = rowText(c); if (!t || t.length > 90) return false;
          return !c.querySelector("input:not([type=checkbox]):not([type=radio]),textarea,select");
        });
        if (sibs.length >= (pickerLike(host, o.type) ? 2 : 3) && sibs.indexOf(q) >= 0) {
          // the name and the code INSIDE a row are two siblings too: keep climbing for the group of real rows (3 or more)
          if (!row) { row = q; rows = sibs; }
          if (sibs.length >= 3) { row = q; rows = sibs; break; }
        }
      }
      if (!row) return null;
      const par = row.parentElement;
      const floating = floatingOf(par) || floatingOf(row);
      const hostLive = !!(host && host.isConnected && visible(host));
      const pageList = !!host && pickerLike(host, o.type) && (!hostLive || (o.startHref && location.href !== o.startHref));
      // a screen-wide block of fields is never a list: only a floating layer or the list page of a picker is
      // ... or a list of what the control picks: rows that are countries / dial codes / currencies for a control of that very type
      const lt = listType(rows), typedList = !!lt && !!o.type && lt === o.type && rows.length >= 5 && hostLive;
      if (!(floating || pageList || typedList)) return null;
      if (floating && host && (floating === host || floating.contains(host)) && hostLive) return null;
      if (floating && floating.closest("[role=menu],nav")) return null;
      if (rows.some(function (r) { return (r.getAttribute("role") || "") === "menuitem"; })) return null;
      if (rows.every(function (r) { return dateRow(rowText(r)); })) return null;
      if (!pageList && rows.filter(isRealLink).length / rows.length >= 0.5) return null;
      // ticks, radios and boxes of a form are controls, not rows (a floating multi-select menu keeps its tick rows)
      if (!floating && rows.some(function (r) { return !!(r.querySelector && r.querySelector("input,textarea,select,[role=checkbox],[role=radio]")); })) return null;
      if (!floating && el.closest && el.closest("input,textarea,select,[role=checkbox],[role=radio],[role=switch]")) return null;
      if (floating && textFields(floating).length >= 2) return null;
      if (hostLive && floating && !covers(floating)) {
        const hr = host.getBoundingClientRect(), r = floating.getBoundingClientRect();
        if (Math.max(0, r.top - hr.bottom, hr.top - r.bottom) > 200) return null;
      }
      const root = floating || par;
      const info = { root: root, rows: rows, count: rows.length, scroll: scrolls(root, rows), search: searchIn(root, host), type: listType(rows) };
      info.short = isShort(info, o.type);
      return info;
    } catch (_) { return null; }
  }
  // A tap on one value of a long list of DATA (8 or more rows that are countries, dial codes or currencies, none of them a link to another
  // page, none holding a field): a value of a list, never a step of its own - even when the session that opened the list was lost
  // (a page that reloaded, a list that came very late). Returns the rows, or null.
  function dataListRow(el, allowLinks) {
    try {
      for (let q = el, d = 0; q && d < 8 && q !== document.body && q !== document.documentElement; d++, q = q.parentElement) {
        const par = q.parentElement; if (!par) break;
        const sibs = Array.prototype.filter.call(par.children, function (c) {
          if (c.tagName !== q.tagName || !visible(c)) return false;
          const t = rowText(c); if (!t || t.length > 90) return false;
          return !c.querySelector("input:not([type=checkbox]):not([type=radio]),textarea,select");
        });
        if (sibs.length < 3 || sibs.indexOf(q) < 0) continue;
        let n = Math.max(sibs.length, 0);
        try { const cnt = Array.prototype.filter.call(par.children, function (c) { return c.tagName === q.tagName; }).length; if (cnt > n) n = cnt; } catch (_) {}
        if (n < 8) continue;
        const t = listType(sibs);
        if (t !== "country" && t !== "countryCode" && t !== "currency") continue;
        if (!allowLinks && sibs.filter(isRealLink).length / sibs.length >= 0.5) return null;
        return sibs;
      }
    } catch (_) {}
    return null;
  }
  // Does the control hold SEVERAL values at once (tags / ticks) rather than the last one? Looked at after a second, different pick.
  function multiEvidence(info, host, prev, cur) {
    try {
      const root = info && info.root;
      const msel = function (n) { return !!(n && n.getAttribute && n.getAttribute("aria-multiselectable") === "true"); };
      if (msel(root) || msel(host) || (host && host.closest && msel(host.closest("[aria-multiselectable]")))) return true;
      if (host && host.tagName === "SELECT") return !!host.multiple;
      const rows = (info && info.rows) || [];
      if (rows.some(function (r) { return !!(r.querySelector && r.querySelector("input[type=checkbox],[role=checkbox]")) || r.getAttribute("role") === "menuitemcheckbox"; })) return true;
      const on = rows.filter(function (r) { return r.getAttribute("aria-selected") === "true" || r.getAttribute("aria-checked") === "true"; });
      if (on.length >= 2) return true;
      const ht = norm(rowText(host) || valueOf(host));
      if (ht && prev && cur && ht.indexOf(norm(prev)) >= 0 && ht.indexOf(norm(cur)) >= 0) return true;
    } catch (_) {}
    return false;
  }

  // ------------------------------------------------------------------ the session: one state machine per tapped control
  // arming  -> a tap on a candidate control; within SESSION_ARM_MS a popup shows up (or the view navigates), else it was a plain click
  // open    -> every tap inside the popup is consumed; a row tap resolves; closing / an outside tap ends the session
  // done
  // callbacks: onOpen(info) once when the popup is confirmed, onResolve({mode, value, info}) per pick, onEnd(reason)
  function Session(o) {
    this.o = o; this.host = o.host; this.state = "arming"; this.info = null; this.picks = []; this.sel = []; this.multi = false; this.last = ""; this.startedAt = Date.now();
    this.startHref = location.href; this.timers = []; this.obs = null; this.dead = false;
    const self = this;
    const ctx = this.ctx = { host: o.host, pickerType: o.type, log: o.log, page: !!o.page };
    if (o.native) { this.state = "open"; this.info = nativeInfo(o.host, o.type); this._native(); return; }
    this._probe = function () { if (!self.dead) self.probe(); };
    try { this.obs = new MutationObserver(function () { clearTimeout(self._deb); self._deb = setTimeout(self._probe, 60); }); this.obs.observe(document.documentElement || document, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden", "aria-hidden", "aria-expanded", "open"] }); } catch (_) {}
    [0, 120, 450, 1100].forEach(function (ms) { self.timers.push(setTimeout(self._probe, ms)); });
    this.timers.push(setTimeout(function () { if (!self.dead && self.state === "arming") self.end("no popup opened: an ordinary click"); }, o.page ? 2600 : SESSION_ARM_MS));
    this.timers.push(setTimeout(function () { if (!self.dead) self.end("timeout"); }, SESSION_MAX_MS));
    if (o.info) this._adopt(o.info);   // revived from a tap on a list the scan never adopted
  }
  Session.prototype.log = function (m) { if (this.o.log) this.o.log(m); };
  Session.prototype._adopt = function (info) {
    this.info = info; this.state = "open";
    this.log("POPUP detected: rows=" + info.rows.length + " count=" + info.count + " scroll=" + info.scroll + " search=" + !!info.search + " type=" + (info.type || "-") + " short=" + info.short);
    if (this.o.onOpen) this.o.onOpen(info);
  };
  Session.prototype.probe = function () {
    if (this.dead || !document.body) return;   // a page that is still loading has nothing to look at yet
    if (this.state === "arming") {
      let inf = null;
      if (this.o.page) inf = popupInfo(document.body, this.ctx);
      else {
        const list = scanPopups(this.ctx);
        inf = list.length ? list[0] : null;
        // the view navigated inside the app (a full page list): the whole page is the popup
        // only a control that is a picker (typed country / code / state..., a select-like widget) can open a LIST PAGE: a "Next" button that
        // navigates to a page of links is not a dropdown
        if (!inf && pickerLike(this.host, this.o.type) && (location.href !== this.startHref || !visible(this.host))) inf = popupInfo(document.body, Object.assign({}, this.ctx, { page: true }));
      }
      if (inf) this._adopt(inf);
    } else if (this.state === "open" && this.info && !this.o.native) {
      const r = this.info.root, closed = !r.isConnected || !visible(r) || (this.o.page ? false : (r === document.body && visible(this.host)));
      if (closed) { if (!this._rerendered()) this.end("the popup closed"); }
      else if (this.o.page && this.o.openerUrl && location.href === this.o.openerUrl) this.end("back on the opener page");
    }
  };
  // Some pages throw the list's container away and build a new one while it is scrolled (lazy flags, virtual lists): that is the SAME list,
  // not a closed one. A popup of values next to the control (or covering the screen) that shows up in its place is adopted.
  Session.prototype._rerendered = function () {
    try {
      if (this.o.page || this.o.native) return false;
      const gone = !this.info.root.isConnected;
      const list = scanPopups(this.ctx);
      const inf = list.find(function (x) { return x.near || covers(x.root); });
      if (!inf || (!gone && inf.root === this.info.root)) return false;
      this.info = inf; this.log("the list was re-rendered by the page: still the same session (rows=" + inf.rows.length + ")");
      return true;
    } catch (_) { return false; }
  };
  // native <select>: its list is the system's own dialog; the value is read when it closes
  Session.prototype._native = function () {
    const self = this, sel = this.host; let lastSent = "";
    const read = function () {
      if (self.dead) return;
      if (sel.multiple) {
        // a select that holds SEVERAL values: all of them are the choice (a single-value select is handled below, unchanged)
        const vals = Array.prototype.filter.call(sel.options || [], function (op) { return op.selected; }).map(function (op) { return String(op.text || op.label || op.value || "").replace(/\s+/g, " ").trim(); })
          .filter(function (t, i, a) { return t && !PLACEHOLDER_RX.test(t) && a.indexOf(t) === i; });
        if (!vals.length) return;
        const joined = vals.join(SEP);
        if (joined === lastSent) return; lastSent = joined; self.picks.push(joined);
        const infoM = nativeInfo(sel, self.o.type);
        if (infoM.short) self.o.onResolve({ mode: "choice", value: joined, values: vals, info: infoM });
        return;
      }
      const o = sel.options && sel.options[sel.selectedIndex];
      if (!o) return;
      const t = String(o.text || o.label || o.value || "").replace(/\s+/g, " ").trim();
      if (!t || o.value === "" || PLACEHOLDER_RX.test(t)) return;
      if (t === lastSent) return; lastSent = t; self.picks.push(t);
      const info = nativeInfo(sel, self.o.type);
      if (info.short) self.o.onResolve({ mode: "choice", value: t, info: info });
    };
    const onWin = function () { setTimeout(read, 250); };
    sel.addEventListener("change", read); sel.addEventListener("input", read); sel.addEventListener("blur", read); window.addEventListener("focus", onWin);
    this._nativeOff = function () { document.removeEventListener("visibilitychange", onWin); sel.removeEventListener("change", read); sel.removeEventListener("input", read); sel.removeEventListener("blur", read); window.removeEventListener("focus", onWin); };
    this.timers.push(setTimeout(function () { self.end("timeout"); }, 120000));
    if (this.o.onOpen) this.o.onOpen(this.info);
    this.log("POPUP detected: native select options=" + this.info.count + " short=" + this.info.short);
    // a select with ONE value: opening it can only mean choosing that value (the system dialog fires no change when the same value is
    // picked again, so nothing else would ever tell us)
    if (this.info.count === 1 && this.info.short) setTimeout(read, 0);
    // the dialog closing is a signal too: the page becomes visible / focused again, or the next touch lands on the page
    document.addEventListener("visibilitychange", onWin);
  };
  // who does this tap belong to? "popup" (inside the open list), "host" (the control again), or null (outside: not ours)
  Session.prototype.owner = function (path) {
    if (this.dead) return null;
    for (let i = 0; i < path.length; i++) {
      const n = path[i];
      if (n === this.host || (this.host.contains && this.host.contains(n)) || controlOf(n) === this.host) return "host";
    }
    if (this.o.native) return null;
    if (this.state === "arming") {
      // the popup may have opened since the last look
      const inf = popupContaining(path[0], this.ctx);
      if (inf) { this._adopt(inf); }
    }
    if (this.state === "open" && this.info && !this.o.page && !this.info.root.isConnected) this._rerendered();
    if (this.state === "open" && this.info) {
      // the screen moved on (a "Next" view with phone / code boxes): the popup is gone, whatever it was
      if (!this.o.page && textFields(this.info.root).length >= 2 && !floatingOf(this.info.root)) { this.end("the view became a form"); return null; }
      // a text box inside the popup is its search box or it is a field of its own; only the search box belongs to the list
      const fld = path[0] && path[0].closest && path[0].closest("input,textarea,[contenteditable=true]");
      const isField = !!fld && isTextBox(fld) && fld !== searchIn(this.info.root, this.host);
      if (this.o.page) return isField && textFields(document.body).length >= 2 ? null : "popup";
      for (let i = 0; i < path.length; i++) if (path[i] === this.info.root || this.info.root.contains(path[i])) { if (isField && textFields(this.info.root).length >= 2) return null; return "popup"; }
    }
    // the tap is on a row of a list next to / replacing the control that the scan did not (or wrongly) adopt: still a value of its list
    if (this.state === "arming" || this.state === "open") {
      const inf = listAround(path[0], this.host, { startHref: this.startHref, type: this.o.type });
      if (inf) {
        this.log("POPUP found from the tapped row: rows=" + inf.rows.length + " short=" + inf.short);
        if (this.state === "arming") this._adopt(inf); else this.info = inf;
        return "popup";
      }
    }
    return null;
  };
  // a tap inside the popup: a row picks, anything else (search box, index letter, close) is consumed and adds nothing
  Session.prototype.tap = function (path) {
    const info = popupInfo(this.info.root, Object.assign({}, this.ctx, { quiet: true, page: this.o.page })) || this.info;
    this.info = info;
    let row = null;
    for (let i = 0; i < path.length && !row; i++) row = info.rows.find(function (r) { return r === path[i] || r.contains(path[i]); }) || null;
    if (!row) {
      // the padding of a row whose text sits in an inner element
      for (let i = 0; i < path.length && !row; i++) { const n = path[i]; if (info.rows.length && n.tagName === info.rows[0].tagName && n.parentElement === info.rows[0].parentElement && n !== info.root && rowText(n)) row = n; }
    }
    if (!row) return { row: null };
    const t = rowText(row);
    if (!t || PLACEHOLDER_RX.test(t)) return { row: row, value: "" };
    // one physical tap arrives as pointerup, touchend and click: it is ONE pick
    const now = Date.now();
    if (this.lastPick === t && now - this.lastPickAt < 800) return { row: row, value: t };
    this.lastPick = t; this.lastPickAt = now;
    this.picks.push(t);
    // a short list: the pick is the choice. A list that takes SEVERAL values (tags / ticks / aria-multiselectable) is a multi-choice however
    // long it is. A single-pick long list: the step stays a field and the pick adds nothing
    if (info.short || this.multi || multiEvidence(info, this.host, "", "")) this._pick(t, info, row);
    else {
      this.log("long list: pick \"" + t + "\" adds nothing (rows=" + Math.max(info.rows.length, info.count) + " scroll=" + info.scroll + " search=" + !!info.search + ")");
      this._longPick(t, info);
    }
    return { row: row, value: t };
  };
  // ONE pick. A single-pick control keeps only the last value (a new pick REPLACES it). A multi-pick control (tags, ticks, aria-multiselectable)
  // keeps every value: a new pick is ADDED, and picking a value again takes it away. Never a new step, whatever the kind.
  // What one control has been given so far, across sessions: a list that CLOSES after every pick (select2 multiple) starts a new session
  // for each pick, so "the control now shows both values" has to be judged against the picks of the earlier sessions.
  const HOSTMEMO = new WeakMap();
  Session.prototype._memo = function () {
    let e = HOSTMEMO.get(this.host);
    if (!e) { e = { picks: [], multi: false }; try { HOSTMEMO.set(this.host, e); } catch (_) {} }
    return e;
  };
  Session.prototype._pick = function (t, info, row) {
    const self = this, E = this._memo(), emit = function (list) { E.picks = list.slice(); self.o.onResolve({ mode: "choice", value: list.join(SEP), values: list.slice(), info: info }); };
    const prev = this.last || (E.picks.length ? E.picks[E.picks.length - 1] : ""); this.last = t;
    const has = function (list, v) { return list.some(function (x) { return norm(x) === norm(v); }); };
    if (E.multi && !this.multi) { this.multi = true; this.sel = E.picks.slice(); }
    if (this.multi) {
      if (has(this.sel, t)) this.sel = this.sel.filter(function (x) { return norm(x) !== norm(t); });
      else this.sel.push(t);
      if (this.sel.length) emit(this.sel);
      return;
    }
    const before = E.picks.concat(this.picks).filter(function (x, i, a) { return a.indexOf(x) === i && norm(x) !== norm(t); });
    this.sel = [t];
    emit(this.sel);   // single pick: exactly what it always did
    const structural = multiEvidence(info, this.host, "", "");
    if (structural) { this.multi = true; E.multi = true; return; }
    if (prev && norm(prev) !== norm(t)) {
      // not tied to this session: the list may close the moment the pick is made
      setTimeout(function () {
        if (self.multi || E.multi) return;
        if (multiEvidence(self.info || info, self.host, prev, t)) { self.multi = true; E.multi = true; self.sel = before.concat([t]); emit(self.sel); self.log("multi-pick control: values " + self.sel.join(" + ")); }
      }, 300);
    }
  };
  // a long list: nothing is recorded for ONE pick. If a SECOND, different pick leaves BOTH values in the control (tags, "Alabama, Alaska"),
  // the control takes several values: from then on it is a multi-choice that holds all the picks.
  Session.prototype._longPick = function (t, info) {
    const self = this, E = this._memo();
    const has = function (v) { return E.picks.some(function (x) { return norm(x) === norm(v); }); };
    const prev = E.picks.length ? E.picks[E.picks.length - 1] : ""; this.lastLong = t;
    if (!has(t)) E.picks.push(t);
    const emitAll = function () { self.o.onResolve({ mode: "choice", value: E.picks.join(SEP), values: E.picks.slice(), info: self.info || info }); };
    if (E.multi) { this.multi = true; this.sel = E.picks.slice(); emitAll(); return; }
    if (!prev || norm(prev) === norm(t)) return;
    setTimeout(function () {
      if (E.multi) return;
      if (multiEvidence(self.info || info, self.host, prev, t)) {
        E.multi = true; self.multi = true; self.sel = E.picks.slice();
        self.log("multi-pick control (long list): values " + self.sel.join(" + "));
        emitAll();
      }
    }, 350);
  };
  Session.prototype.end = function (reason) {
    if (this.dead) return; this.dead = true;
    try { if (this.obs) this.obs.disconnect(); } catch (_) {}
    this.timers.forEach(clearTimeout);
    if (this._nativeOff) this._nativeOff();
    this.log("session end (" + reason + ") picks=" + this.picks.length);
    if (this.o.onEnd) this.o.onEnd(reason, this.state === "open" || this.picks.length > 0);
  };
  function nativeInfo(sel, pickerType) {
    const opts = Array.prototype.filter.call(sel.options || [], function (o) { const t = String(o.text || o.label || "").trim(); return t && o.value !== "" && !PLACEHOLDER_RX.test(t); });
    const info = { root: sel, rows: opts, count: opts.length, scroll: false, search: null, type: "" };
    info.type = listType(opts);
    info.short = opts.length >= 1 && (opts.length <= MAX_CHOICE || isShort(info, pickerType));
    return info;
  }

  // ------------------------------------------------------------------ replay: the same model, used by the executor
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // after the control was tapped: wait for the popup the recorder would have detected
  async function waitPopup(host, o, timeoutMs) {
    o = o || {}; const ctx = { host: host, pickerType: o.type, log: o.log, quiet: true };
    const end = Date.now() + (timeoutMs || 2500);
    while (Date.now() < end) {
      const list = scanPopups(ctx);
      if (list.length) return list[0];
      if (location.href !== o.startHref || !visible(host)) { const inf = popupInfo(document.body, Object.assign({}, ctx, { page: true })); if (inf) return inf; }
      await sleep(120);
    }
    return null;
  }
  // the row whose normalized text equals the wanted value; failing that the best containing match
  function findRow(info, wanted) {
    const w = norm(wanted); if (!w) return null;
    const rows = info.rows;
    let hit = rows.find(function (r) { return norm(rowText(r)) === w; });
    if (!hit) hit = rows.find(function (r) { const t = norm(rowText(r)); return t.indexOf(w) === 0 || t.indexOf(" " + w) >= 0 || w.indexOf(t) === 0 && t.length > 2; });
    return hit || null;
  }

  g.__ddgDD = {
    MAX_CHOICE: MAX_CHOICE, dataListRow: dataListRow, textOf: textOf, rowText: rowText, norm: norm, visible: visible, tokensOf: tokensOf, dateRow: dateRow, isRealLink: isRealLink, isTextBox: isTextBox,
    PLACEHOLDER_RX: PLACEHOLDER_RX, SEARCHY: SEARCHY, controlOf: controlOf, isCandidate: isCandidate, valueOf: valueOf, rowsOf: rowsOf, listType: listType,
    popupInfo: popupInfo, isShort: isShort, scanPopups: scanPopups, popupContaining: popupContaining, nativeInfo: nativeInfo,
    Session: Session, SEP: SEP, listAround: listAround, multiEvidence: multiEvidence, waitPopup: waitPopup, findRow: findRow, searchIn: searchIn, COUNTRY_NAMES: COUNTRY_NAMES_SET,
  };
})(typeof window !== "undefined" ? window : globalThis);
