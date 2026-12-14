// node run.js [filter]   - every case of the dropdown model, in a real Chromium with touch taps
const { run, expectSteps } = require("./harness");
const T = [];
const test = (name, fn) => T.push({ name, fn });
const fin = async (p, sim, want) => { await p.wait(900); expectSteps(sim, want, p.errors); await p.close(); };

// ---- native <select>: 10 values -> choice, 11 -> field
test("native select, 10 options: pick -> ONE choice; picking again updates it", async ({ open, sim }) => {
  const p = await open("select10.html");
  await p.tap("#c"); await p.page.selectOption("#c", "Country3"); await p.wait(500);
  await p.page.selectOption("#c", "Country7"); await p.wait(500);
  await fin(p, sim, ["choice=Country7"]);
});
test("native select, 10 options: the already-selected value picked again still counts", async ({ open, sim }) => {
  const p = await open("select10.html");
  await p.page.selectOption("#c", "Country2"); await p.tap("#c");   // selected before the recorder looked at it
  await p.page.evaluate(() => { const s = document.getElementById("c"); s.blur(); s.dispatchEvent(new Event("blur")); }); await p.wait(500);
  await fin(p, sim, ["choice=Country2"]);
});
test("native select, 11 options: stays a country field (nothing becomes a choice)", async ({ open, sim }) => {
  const p = await open("select11.html");
  await p.tap("#c"); await p.page.selectOption("#c", "Country4"); await p.wait(500);
  await fin(p, sim, ["country"]);
});
// ---- custom popups
test("custom popup that opens on mousedown (4 rows): choice; reopening + picking again = same step, last value", async ({ open, sim }) => {
  const p = await open("mousedown.html");
  await p.tap("#t"); await p.tap("text=Pro");
  await p.wait(1700); await p.tap("#t"); await p.tap("text=Team");
  await fin(p, sim, ["choice=Team"]);
});
test("short list opened and nothing picked: stays a field; the next tap elsewhere is NOT swallowed", async ({ open, sim }) => {
  const p = await open("mousedown.html");
  await p.tap("#t"); await p.tap("#next");
  await fin(p, sim, [/^(unknown|text|choice|click)/, "click"]);
});
test("batery: Country (5 values) = choice, Currency (2 values INR/BDT) = choice BDT", async ({ open, sim }) => {
  const p = await open("batery.html");
  await p.tap("#ctry"); await p.tap("text=Nepal");
  await p.tap("#cur"); await p.tap("text=BDT");
  await fin(p, sim, ["choice=Nepal", "choice=BDT"]);
});
test("demoqa react-select: State = choice, City = choice, Submit is a normal click", async ({ open, sim }) => {
  const p = await open("reactselect.html");
  await p.tap("#state"); await p.tap("text=Uttar Pradesh");
  await p.tap("#city"); await p.tap("text=Lucknow");
  await p.tap("#submit");
  await fin(p, sim, ["choice=Uttar Pradesh", "choice=Lucknow", "click"]);
});
test("demoqa (real react-select DOM: per-option class hashes, absolute menu, fixed ad links): State and City are choices", async ({ open, sim }) => {
  const p = await open("reactselect2.html");
  await p.tap("#state"); await p.tap("text=Haryana");
  await p.tap("#city"); await p.tap("text=Panipat");
  await p.tap("#submit");
  await fin(p, sim, ["choice=Haryana", "choice=Panipat", "click"]);
});
test("smshubs: select with ONE value (+60), opened, nothing to change: it is a CHOICE of +60, Phone follows", async ({ open, sim }) => {
  const p = await open("smshubs1.html");
  await p.tap("#cc"); await p.wait(700); await p.tap("#ph");
  await fin(p, sim, ["choice=+60", "phone"]);
});
test("vk: flag-only button, full-page list of flag+name+'+NN' rows with search: Country Code field + Phone", async ({ open, sim }) => {
  const p = await open("vk.html");
  await p.tap("#flag"); await p.wait(500); await p.tap("#q"); await p.tap("text=Chad"); await p.wait(500); await p.tap("#ph");
  await fin(p, sim, ["countryCode", "phone"]);
});
test("bigmodel: '+86' button away from the phone box, list rows are Chinese names without codes: Country Code + Phone", async ({ open, sim }) => {
  const p = await open("bigmodel2.html");
  await p.tap("#cc"); await p.wait(500); await p.tap("text=智利"); await p.wait(500); await p.tap("#ph");
  await fin(p, sim, ["countryCode", "phone"]);
});
test("nerdwallet variant: list rows are real links inside a <form>: still ONE Country Code + Phone", async ({ open, sim }) => {
  const p = await open("newdoc2.html");
  await p.tap("#cc"); await p.page.waitForURL("**/list2.html"); await p.wait(900);
  await p.tap("#q"); await p.tap("text=Chile"); await p.page.waitForURL("**/newdoc2.html"); await p.wait(900);
  await p.tap("#cc"); await p.page.waitForURL("**/list2.html"); await p.wait(900);
  await p.tap("text=Chad"); await p.page.waitForURL("**/newdoc2.html"); await p.wait(900);
  await p.tap("#ph");
  await fin(p, sim, ["countryCode", "phone"]);
});
test("bigmodel real shape: '+86' is a readonly input inside a select box, list of Chinese names", async ({ open, sim }) => {
  const p = await open("bigmodel3.html");
  await p.tap("#cc svg"); await p.wait(500); await p.tap("text=智利"); await p.wait(500); await p.tap("#ph");
  await fin(p, sim, ["countryCode", "phone"]);
});
test("demoqa with the REAL react-select 3 bundle: State and City picks are choices", async ({ open, sim }) => {
  const p = await open("reactselect3.html");
  await p.tap("#state"); await p.wait(400); await p.tap("text=Haryana"); await p.wait(500);
  await p.tap("#city"); await p.wait(400); await p.tap("text=Panipat"); await p.wait(500);
  await p.tap("#submit");
  await fin(p, sim, ["choice=Haryana", "choice=Panipat", "click"]);
});
test("demoqa order: fields above first, THEN State and City: picks never become dob2 / dob3 fields", async ({ open, sim }) => {
  const p = await open("reactselect4.html");
  await p.tap("#mob"); await p.wait(300); await p.tap("#dob"); await p.wait(500);
  await p.tap("#state"); await p.wait(400); await p.tap("text=Haryana"); await p.wait(500);
  await p.tap("#city"); await p.wait(400); await p.tap("text=Panipat"); await p.wait(500);
  await fin(p, sim, ["phone", "dob", "choice=Haryana", "choice=Panipat"]);
});

// ---- v25: picks never become steps, multi-pick, types
test("slow list (opens 2 s after the tap, 2 rows): the row tapped afterwards is still a value, not a step", async ({ open, sim }) => {
  const p = await open("slowlist.html");
  await p.tap("#c"); await p.wait(2600); await p.tap("text=Panipat"); await p.wait(500);
  await fin(p, sim, ["choice=Panipat"]);
});
test("list closes on pointerup, the late click lands under the finger: ONE choice, nothing else", async ({ open, sim }) => {
  const p = await open("closeonup.html");
  await p.tap("#s"); await p.wait(300); await p.tap("text=Haryana"); await p.wait(500);
  await fin(p, sim, ["choice=Haryana"]);
});
test("native <select multiple>: every selected value is ONE choice (not just the last)", async ({ open, sim }) => {
  const p = await open("multisel.html");
  await p.tap("#m"); await p.page.selectOption("#m", ["Python"]); await p.wait(400);
  await p.page.selectOption("#m", ["Python", "Java"]); await p.wait(400);
  await fin(p, sim, ["choice=Python\u2016Java"]);
});
test("custom multi-pick (values stay in the control): picks ADD to one choice; custom single-pick: a new pick REPLACES", async ({ open, sim }) => {
  const p = await open("custommulti.html");
  await p.tap("#mc"); await p.tap("text=Python"); await p.wait(400); await p.tap("text=Go"); await p.wait(600);
  await p.tap("#sc"); await p.tap("text=Pro"); await p.wait(600); await p.tap("#sc"); await p.tap("text=Team"); await p.wait(600);
  await fin(p, sim, ["choice=Python\u2016Go", "choice=Team"]);
});
test("a phone box elsewhere in a big form does not turn an ordinary dropdown into a country code", async ({ open, sim }) => {
  const p = await open("flyxo.html");
  await p.tap("#d1"); await p.tap("text=Aircraft Ownership"); await p.wait(500);
  if ((sim.steps[0].retypes || []).length) throw new Error("the dropdown was retyped as " + sim.steps[0].retypes.join(","));
  await fin(p, sim, ["choice=Aircraft Ownership"]);
});
test("label beats name attribute (Nickname), date placeholders / Start date are dates, a tick wrapper is the checkbox", async ({ open, sim }) => {
  const p = await open("forms2.html");
  await p.tap("#nn"); await p.tap("#dt"); await p.tap("#sd"); await p.tap("#dt"); await p.tap("#wrap"); await p.wait(500);
  await fin(p, sim, ["nickname", /^dob/, /^dob/, /checkbox/]);
});
// ---- long lists
test("sf-express bottom sheet with search: Country field + Country Code field + Phone, no extra steps", async ({ open, sim }) => {
  const p = await open("sheet.html");
  await p.tap("#country"); await p.tap("#q"); await p.tap("text=Brazil");
  await p.wait(600); await p.tap("#code"); await p.tap("#q"); await p.tap("text=Canada +");
  await p.wait(600); await p.tap("#ph");
  await fin(p, sim, ["country", "countryCode", "phone"]);
});
test("bigmodel full-page list with A-Z index: Country Code field + Phone", async ({ open, sim }) => {
  const p = await open("fullpage.html");
  await p.tap("#cc"); await p.tap("#idx div:nth-child(3)"); await p.tap("text=Chad");
  await p.wait(500); await p.tap("#ph");
  await fin(p, sim, ["countryCode", "phone"]);
});
test("bigmodel: opened and closed without picking, the +86 control is still Country Code", async ({ open, sim }) => {
  const p = await open("fullpage.html");
  await p.tap("#cc"); await p.wait(500);
  await fin(p, sim, ["countryCode"]);
});
test("huawei: list replaces the view (SPA), search + 250 rows: ONE country field", async ({ open, sim }) => {
  const p = await open("spa.html");
  await p.tap("#ctry"); await p.tap("#q"); await p.tap("text=Chile");
  await fin(p, sim, ["country"]);
});
test("nerdwallet: the list is a NEW document: Country Code field + Phone (reopening adds nothing)", async ({ open, sim }) => {
  const p = await open("newdoc.html");
  await p.tap("#cc"); await p.page.waitForURL("**/list.html"); await p.wait(900);
  await p.tap("#q"); await p.tap("text=Chile"); await p.page.waitForURL("**/newdoc.html"); await p.wait(900);
  await p.tap("#cc"); await p.page.waitForURL("**/list.html"); await p.wait(900);
  await p.tap("text=Chad"); await p.page.waitForURL("**/newdoc.html"); await p.wait(900);
  await p.tap("#ph");
  await fin(p, sim, ["countryCode", "phone"]);
});
test("zomato: list inside an iframe, flag then +355 text are ONE Country Code step; Phone", async ({ open, sim }) => {
  const p = await open("iframe.html");
  const f = p.page.frames().find(x => x.url().includes("dial.html"));
  await p.tap("#flag", f); await p.wait(1700); await p.tap("#code", f);
  await p.tap("text=Chile", f); await p.wait(700); await p.tap("#dial", f); await p.tap("text=Chad", f); await p.wait(500);
  await p.tap("#ph", f);
  await fin(p, sim, ["countryCode", "phone"]);
});
test("custom list of 10 values = choice; 11 values = stays a field; 5 values WITH a search box = stays a field", async ({ open, sim }) => {
  let p = await open("list10.html"); await p.tap("#t"); await p.tap("text=Option4"); await p.wait(800); const a = sim.summary(); await p.close(); sim.reset();
  p = await open("list11.html"); await p.tap("#t"); await p.tap("text=Option4"); await p.wait(800); const b = sim.summary(); await p.close(); sim.reset();
  p = await open("searchlist.html"); await p.tap("#t"); await p.tap("text=Option2"); await p.wait(800); const c = sim.summary(); await p.close();
  if (a.join() !== "choice=Option4" || b.join() === "choice=Option4" || c.join() === "choice=Option2") throw new Error("10 -> " + a + " | 11 -> " + b + " | search -> " + c);
});
// ---- things that are NOT dropdowns
test("smshubs: hamburger menu with links: click the menu, click Sign up", async ({ open, sim }) => {
  const p = await open("menu.html");
  await p.tap("#burger"); await p.tap("#signup");
  await fin(p, sim, ["click", "click"]);
});
test("Bootstrap form-control inputs + textarea record normally; Country select (10) = choice", async ({ open, sim }) => {
  const p = await open("bootstrap.html");
  for (const id of ["#name", "#email", "#phone", "#addr"]) { await p.tap(id); await p.wait(1700); }
  await p.tap("#c"); await p.page.selectOption("#c", "Japan"); await p.wait(500);
  await fin(p, sim, [/./, "email", "phone", /./, "choice=Japan"]);
});
test("verification code split over 6 boxes: ONE step", async ({ open, sim }) => {
  const p = await open("otp.html");
  const boxes = p.page.locator(".ob");
  await p.tap(boxes.nth(2)); await p.wait(1700); await p.tap(boxes.nth(4));
  await fin(p, sim, ["otp"]);
});
// ---- replay: the executor uses the same module to open the control, find the popup and click the row
const need = (ok, msg) => { if (!ok) throw new Error(msg); };
test("replay: 2-row currency list -> BDT is clicked and the control shows it", async ({ open }) => {
  const p = await open("batery.html", { exec: true });
  const r = await p.exec("fill", { cssSelector: "#cur", xpath: "//*[@id='cur']", fieldType: "currency", wanted: "BDT", tag: "div" });
  await p.wait(500);
  need(r.ok, "executor said " + JSON.stringify(r)); need((await p.page.textContent("#cur")) === "BDT", "control shows " + (await p.page.textContent("#cur")));
  await p.close();
});
test("replay: react-select State (short list) -> Haryana", async ({ open }) => {
  const p = await open("reactselect.html", { exec: true });
  const r = await p.exec("fill", { cssSelector: "#state", xpath: "//*[@id='state']", fieldType: "state", wanted: "Haryana", tag: "div" });
  await p.wait(500);
  need(r.ok, "executor said " + JSON.stringify(r)); need((await p.page.textContent("#sv")) === "Haryana", "control shows " + (await p.page.textContent("#sv")));
  await p.close();
});
test("replay: bottom sheet with 49 countries and a search box -> Brazil (types in the search box)", async ({ open }) => {
  const p = await open("sheet.html", { exec: true });
  const r = await p.exec("fill", { cssSelector: "#country", xpath: "//*[@id='country']", fieldType: "country", wanted: "Brazil", tag: "div" });
  await p.wait(500);
  need(r.ok, "executor said " + JSON.stringify(r)); need((await p.page.textContent("#country")) === "Brazil", "control shows " + (await p.page.textContent("#country")));
  await p.close();
});
test("replay: full-page list replacing the view (SPA) -> Chile", async ({ open }) => {
  const p = await open("spa.html", { exec: true });
  const r = await p.exec("fill", { cssSelector: "#ctry", xpath: "//*[@id='ctry']", fieldType: "country", wanted: "Chile", tag: "div" });
  await p.wait(500);
  need(r.ok, "executor said " + JSON.stringify(r)); need((await p.page.textContent("#ctry")) === "Chile", "control shows " + (await p.page.textContent("#ctry")));
  await p.close();
});
test("replay: wheels whose hidden date text moves the header but not the drawn wheel: month reaches 12 by real drags and the wheel agrees", async ({ open }) => {
  const p = await open("wheel.html", { exec: true });
  // the app's part of the work: real taps and real finger drags on request of the page script
  const cdp = await p.page.context().newCDPSession(p.page);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  let r = await p.exec("fill", { cssSelector: "#cm", xpath: "//*[@id='cm']", fieldType: "dobmonth", wanted: "13/12/1996", tag: "div" });
  for (let i = 0; i < 60 && !r.ok && r.stage === "wheel"; i++) {
    if (r.native) await p.page.touchscreen.tap(r.native.x, r.native.y);
    else if (r.swipe) { const s = r.swipe; await touch("touchStart", s.x, s.y); for (let k = 1; k <= 10; k++) { await touch("touchMove", s.x, s.y + (s.y2 - s.y) * k / 10); await p.wait(16); } await p.wait(120); await touch("touchEnd", s.x, s.y2); }
    await p.wait(400);
    r = await p.exec("fill", { cssSelector: "#cm", xpath: "//*[@id='cm']", fieldType: "dobmonth", wanted: "13/12/1996", tag: "div", skipOpen: true });
  }
  await p.wait(500);
  const st = await p.page.evaluate(() => ({ model: JSON.stringify(model), sel: document.querySelector("#cm .it.sel").textContent, hd: hd.textContent }));
  need(r.ok, "executor said " + JSON.stringify(r) + " " + JSON.stringify(st)); need(st.sel === "12" && model_ok(st), "wheel shows " + JSON.stringify(st));
  await p.close();
});
function model_ok(st) { return /"m":12/.test(st.model); }

// ---- v25 replay: disabled controls, multi-pick, shadow DOM
test("replay: a DISABLED radio and a DISABLED checkbox are set like any other (the radio used to fail)", async ({ open }) => {
  const p = await open("disabled2.html", { exec: true });
  const a = await p.exec("click", { id: "r", css: "#r", labels: ["Disabled radio button"] });
  const b = await p.exec("click", { id: "c", css: "#c", labels: ["Read-only checkbox"] });
  await p.wait(300);
  need(a.ok, "radio: " + JSON.stringify(a)); need(b.ok, "checkbox: " + JSON.stringify(b));
  need(await p.page.evaluate(() => document.getElementById("r").checked), "the disabled radio is not selected");
  need(await p.page.evaluate(() => document.getElementById("c").checked), "the disabled checkbox is not ticked");
  await p.close();
});
test("replay: a multi-pick select gets exactly the recorded values", async ({ open }) => {
  const p = await open("multisel.html", { exec: true });
  await p.page.selectOption("#m", ["C#"]);   // a stale selection that must be cleared
  const a = await p.exec("fill", { id: "m", css: "#m", fieldType: "choice", wanted: "Python", tag: "select", multiIndex: 0 });
  const b = await p.exec("fill", { id: "m", css: "#m", fieldType: "choice", wanted: "Java", tag: "select", multiIndex: 1 });
  need(a.ok && b.ok, JSON.stringify([a, b]));
  const got = await p.page.evaluate(() => Array.from(document.getElementById("m").selectedOptions).map(o => o.text).join(","));
  need(got === "Python,Java", "selected: " + got);
  await p.close();
});
test("shadow DOM: the field inside the shadow root is recorded with its own selector and replayed there, not into the light-DOM field with the same name", async ({ open, sim }) => {
  const p = await open("shadow2.html");
  await p.tap("input[type=email]"); await p.wait(500);
  const st = sim.steps[0]; need(st && /\s>>>\s/.test(st.css), "css " + (st && st.css));
  const css = st.css; await p.close();
  const q = await open("shadow2.html", { exec: true });
  const r = await q.exec("fill", { name: "email", css: css, fieldType: "email", wanted: "a@b.co", tag: "input" });
  need(r.ok, JSON.stringify(r));
  const inner = await q.page.evaluate(() => window.__sr.querySelector("input[name=email]").value);
  const top = await q.page.evaluate(() => document.getElementById("topmail").value);
  need(inner === "a@b.co" && top === "", "inner=" + inner + " top=" + top);
  await q.close();
});

test("a Next button that opens a page of links is a click; the links tapped on that page are clicks, never a 'choice' of Next", async ({ open, sim }) => {
  const p = await open("navnext.html");
  await p.tap("#next"); await p.wait(800); await p.tap("#ph"); await p.wait(400);
  await fin(p, sim, ["click", "click"]);
});

run(T, process.argv[2]);
