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
test("nested iframes (letcode: names in a frame, e-mail in a frame inside it): every field is recorded", async ({ open, sim }) => {
  const p = await open("nestedframes.html");
  await p.wait(800);
  const outer = p.page.frames().find(x => x.url().includes("nestedinner.html"));
  const leaf = p.page.frames().find(x => x.url().includes("nestedleaf.html"));
  need(outer && leaf, "frames not found: " + p.page.frames().map(x => x.url()).join());
  await p.tap("#fn", outer); await p.page.keyboard.type("Ann"); await p.tap("#ln", outer); await p.page.keyboard.type("Lee");
  await p.tap("#em", leaf); await p.page.keyboard.type("a@b.co"); await p.wait(600);
  await fin(p, sim, ["firstName", "lastName", "email"]);
});
test("replay: a field two frames deep (the frame in the middle has the same host) is filled; so is one in the first frame", async ({ open }) => {
  const p = await open("nestedframes.html", { exec: true });
  await p.wait(800);
  const run = (css, w, ft) => p.page.evaluate(([c, v, f]) => window.__ddgExec.run("fill", { id: "", css: c, fieldType: f, wanted: v, tag: "input", name: "" }, "localhost"), [css, w, ft]).then(JSON.parse);
  const a = await run("#fn", "Ann", "firstname"), b = await run("#em", "a@b.co", "email");
  need(a.ok && b.ok, JSON.stringify([a, b]));
  const outer = p.page.frames().find(x => x.url().includes("nestedinner.html")), leaf = p.page.frames().find(x => x.url().includes("nestedleaf.html"));
  const v = [await outer.evaluate(() => document.getElementById("fn").value), await leaf.evaluate(() => document.getElementById("em").value)].join();
  need(v === "Ann,a@b.co", "values: " + v);
  await p.close();
});
test("replay: an input and a native select far below the fold are scrolled into view before they are used (not only buttons)", async ({ open }) => {
  const p = await open("farbelow.html", { exec: true });
  const y0 = await p.page.evaluate(() => window.scrollY);
  const a = await p.exec("fill", { id: "em", css: "#em", fieldType: "email", wanted: "a@b.co", tag: "input", name: "" });
  const y1 = await p.page.evaluate(() => window.scrollY);
  need(a.ok && y1 > y0 + 500, "input: " + JSON.stringify(a) + " scrollY " + y0 + " -> " + y1);
  await p.page.evaluate(() => window.scrollTo(0, 0));
  const b = await p.exec("fill", { id: "pl", css: "#pl", fieldType: "choice", wanted: "C", tag: "select", name: "" });
  const y2 = await p.page.evaluate(() => window.scrollY);
  need(b.ok && y2 > 500, "select: " + JSON.stringify(b) + " scrollY " + y2);
  await p.close();
});
test("a text area labelled Address is an Address field (not Message); Message stays Message; Email address stays Email", async ({ open, sim }) => {
  const p = await open("addrform.html");
  await p.tap("#a"); await p.page.keyboard.type("1 Main St"); await p.tap("#m"); await p.page.keyboard.type("hi"); await p.tap("#e"); await p.page.keyboard.type("a@b.co"); await p.wait(500);
  await fin(p, sim, ["address", "message", "email"]);
});
test("a custom tick box (a span with role=checkbox) beside the words 'I agree to the Terms' is a Terms checkbox", async ({ open, sim }) => {
  const p = await open("agree.html");
  await p.tap("#c1"); await p.wait(500);
  await fin(p, sim, ["termscheckbox"]);
  need(sim.steps[0].label && /agree|terms/i.test(sim.steps[0].label), "label: " + sim.steps[0].label);
});
// ---- v27: the real select2 widget (testmuai): single with search, multiple with search, with disabled options
test("select2: single list of 10 countries with a search box is a CHOICE, not 'Country Input'", async ({ open, sim }) => {
  const p = await open("select2page.html");
  await p.tap("#country + .select2 .select2-selection"); await p.wait(400);
  await p.tap(".select2-results__option:has-text('Japan')"); await p.wait(500);
  const shown = await p.page.evaluate(() => document.getElementById("country").value);
  await fin(p, sim, ["choice=" + shown]);
});
test("select2: multiple list of 50 states: ONE multi-choice holding every pick (not a state field, not a replaced single choice)", async ({ open, sim }) => {
  const p = await open("select2page.html");
  await p.tap("#states + .select2 .select2-selection"); await p.wait(500);
  await p.tap(".select2-results__option:has-text('Washington')"); await p.wait(600);
  if (!(await p.page.locator(".select2-results__option").count())) await p.tap("#states + .select2 .select2-selection");
  await p.tap(".select2-results__option:has-text('West Virginia')"); await p.wait(600);
  if (!(await p.page.locator(".select2-results__option").count())) await p.tap("#states + .select2 .select2-selection");
  await p.tap(".select2-results__option:has-text('Wyoming')"); await p.wait(700);
  await fin(p, sim, ["choice=Washington\u2016West Virginia\u2016Wyoming"]);
});
test("select2: a list with disabled options is a CHOICE and is recorded", async ({ open, sim }) => {
  const p = await open("select2page.html");
  await p.tap("#dis + .select2 .select2-selection"); await p.wait(400);
  await p.tap(".select2-results__option:has-text('Palau')"); await p.wait(500);
  await fin(p, sim, ["choice=Palau"]);
});
test("zomato: country-code list inside an iframe (rows: flag + name + code): picking a row adds NOTHING (one countryCode step)", async ({ open, sim }) => {
  const p = await open("zomatoframe.html");
  await p.wait(700);
  const fr = p.page.frames().find(x => x.url().includes("zomatoinner.html"));
  await p.tap("#sel", fr); await p.wait(500);
  await p.tap(".row:has-text('Angola') .n", fr); await p.wait(700);
  await fin(p, sim, ["countryCode"]);
});
test("nerdwallet: a full-page list of 'Country (+code)' rows that replaces the form: the row tap adds NOTHING (one countryCode step, then the phone box)", async ({ open, sim }) => {
  const p = await open("nwpage.html");
  await p.tap("#op"); await p.wait(700);
  await p.tap("li:nth-child(7) button"); await p.wait(700);
  await p.tap("#ph"); await p.page.keyboard.type("5551234"); await p.wait(500);
  await fin(p, sim, ["countryCode", "phone"]);
});
test("a country list whose rows share no common parent (nothing structural to recognise): the tap on a row right after the country-code control is still its value, not a step", async ({ open, sim }) => {
  const p = await open("nwpage.html?odd=1");
  await p.tap("#op"); await p.wait(700);
  await p.tap("section:nth-child(9) button"); await p.wait(700);
  await p.tap("#ph"); await p.page.keyboard.type("5551234"); await p.wait(500);
  await fin(p, sim, ["countryCode", "phone"]);
});
test("nerdwallet with a client-side route change (URL changes, same document): still one countryCode step", async ({ open, sim }) => {
  const p = await open("nwpage.html?route=1");
  await p.tap("#op"); await p.wait(900);
  await p.tap("li:nth-child(7) button"); await p.wait(900);
  await p.tap("#ph"); await p.page.keyboard.type("5551234"); await p.wait(500);
  await fin(p, sim, ["countryCode", "phone"]);
});
test("flyxo: a custom drop-down of 14 answers (not countries / codes) is a CHOICE named by its question", async ({ open, sim }) => {
  const p = await open("flyxo14.html");
  await p.tap("#c"); await p.wait(500);
  await p.tap("#l div:has-text('Robb Report')"); await p.wait(600);
  await fin(p, sim, ["choice=Robb Report"]);
});
test("expandingtesting: a select of 10 / 20 / 50 / 100 (elements per page) is a choice, never a country code", async ({ open, sim }) => {
  const p = await open("perpage.html");
  await p.tap("#pp"); await p.page.selectOption("#pp", "20"); await p.wait(500);
  await fin(p, sim, ["choice=20"]);
});
test("letcode shadow DOM: an open root, with a CLOSED root inside it, with another CLOSED root inside that: all three fields are recorded", async ({ open, sim }) => {
  const p = await open("closedshadow.html");
  // a real finger at the position of each field (the roots are closed, so the page cannot be asked for them)
  const pos = await p.page.evaluate(() => { const out = []; const hosts = [document.getElementById("a")]; const walk = (h) => { const r = h.shadowRoot || window.__ddgShadow.map.get(h); if (!r) return; r.querySelectorAll("input").forEach((i) => { const b = i.getBoundingClientRect(); out.push([b.x + b.width / 2, b.y + b.height / 2]); }); const inner = r.getElementById("inner"); if (inner) walk(inner); }; walk(hosts[0]); return out; });
  need(pos.length === 3, "positions: " + JSON.stringify(pos));
  for (const [x, y] of pos) { await p.page.touchscreen.tap(x, y); await p.wait(500); await p.page.keyboard.type("ab"); await p.wait(400); }
  await fin(p, sim, ["firstName", "lastName", "email"]);
});
test("replay into a CLOSED shadow root (host chain ' >>> ')", async ({ open }) => {
  const p = await open("closedshadow.html", { exec: true });
  const r = await p.exec("fill", { cssSelector: "#a >>> #inner >>> #inner >>> #email", css: "#a >>> #inner >>> #inner >>> #email", fieldType: "email", wanted: "q@w.er", tag: "input", name: "email" });
  need(r.ok, JSON.stringify(r));
  const v = await p.page.evaluate(() => { const r1 = document.getElementById("a").shadowRoot, r2 = window.__ddgShadow.map.get(r1.getElementById("inner")), r3 = window.__ddgShadow.map.get(r2.getElementById("inner")); return r3.getElementById("email").value; });
  need(v === "q@w.er", "value: " + v);
  await p.close();
});
test("nerdwallet with rows that are <a href> links (a client-side router): the row tap adds NOTHING", async ({ open, sim }) => {
  const p = await open("nwpage.html?route=1&links=1");
  await p.tap("#op"); await p.wait(900);
  await p.tap("li:nth-child(5) a"); await p.wait(900);
  await p.tap("#ph"); await p.page.keyboard.type("5551234"); await p.wait(500);
  await fin(p, sim, ["countryCode", "phone"]);
});
test("custom list: 10 and 14-ish plain answers = choice, 60 plain values = field, 5 values WITH a search box = choice (v27)", async ({ open, sim }) => {
  let p = await open("list10.html"); await p.tap("#t"); await p.tap("text=Option4"); await p.wait(800); const a = sim.summary(); await p.close(); sim.reset();
  p = await open("list11.html"); await p.tap("#t"); await p.tap("text=Option4"); await p.wait(800); const b = sim.summary(); await p.close(); sim.reset();
  p = await open("list60.html"); await p.tap("#t"); await p.tap("text=Option4"); await p.wait(800); const d = sim.summary(); await p.close(); sim.reset();
  p = await open("searchlist.html"); await p.tap("#t"); await p.tap("text=Option2"); await p.wait(800); const c = sim.summary(); await p.close();
  if (a.join() !== "choice=Option4" || b.join() !== "choice=Option4" || d.join() === "choice=Option4" || c.join() !== "choice=Option2") throw new Error("10 -> " + a + " | 11 -> " + b + " | 60 -> " + d + " | search -> " + c);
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

// ---- v26: the regressions and gaps of the 13 new recordings
test("techlistic form: radio groups are ONE choice each (a new option replaces), tick boxes are named by their own words, nothing after a text field is swallowed", async ({ open, sim }) => {
  const p = await open("techlistic.html");
  await p.tap("#fn"); await p.tap("#ln");
  await p.tap("#f"); await p.tap("#m"); await p.tap("#e2"); await p.tap("#e5");
  await p.tap("#p1"); await p.tap("#p2"); await p.tap("#t1"); await p.tap("#t3");
  await p.page.evaluate(() => { document.getElementById("cont").scrollIntoView(); }); await p.tap("#cont"); await p.page.selectOption("#cont", "Europe"); await p.wait(400);
  await p.tap("#btn");
  await p.wait(500);
  const labels = sim.steps.map(s => s.label);
  await fin(p, sim, ["firstName", "lastName", "choice=Male", "choice=5", /checkbox/, /checkbox/, /checkbox/, /checkbox/, "choice=Europe", "click"]);
  const want = [null, null, "Gender", "Years of Experience", "Manual Tester", "Automation Tester", "UFT", "Selenium Webdriver"];
  want.forEach((w, i) => { if (w && labels[i] !== w) throw new Error("step " + (i + 1) + " is labelled \"" + labels[i] + "\", expected \"" + w + "\""); });
});
test("a step the person deleted: its field is recordable again", async ({ open, sim }) => {
  const p = await open("techlistic.html");
  await p.tap("#fn"); await p.wait(400);
  const fid = sim.steps[0].fid; sim.steps = [];
  await p.page.evaluate((f) => window.__automationRecorderForget(f), fid);
  await p.wait(1700); await p.tap("#fn"); await p.wait(500);
  await fin(p, sim, ["firstName"]);
});
test("a 'Next' that shows a screen of pills, then a phone box + code box: Next, the pill and both boxes are ordinary steps, nothing is a 'choice' of Next", async ({ open, sim }) => {
  const p = await open("nextform.html");
  await p.tap("#next"); await p.wait(900); await p.tap("#ph"); await p.wait(900); await p.tap("#phone"); await p.tap("#sms"); await p.wait(500);
  await fin(p, sim, ["click", "click", "phone", /./]);
});
test("the list page arrives AFTER the 1.5 s the recorder waits (slow network): still the control's session, the pick adds nothing", async ({ open, sim }) => {
  const p = await open("newdocslow.html");
  await p.tap("#cc"); await p.page.waitForURL("**/list.html"); await p.wait(900);
  await p.tap("text=Chile"); await p.page.waitForURL("**/newdocslow.html"); await p.wait(900);
  await fin(p, sim, ["countryCode"]);
});
test("replay: a radio group recorded as a choice ticks the recorded OPTION (also '1', and a group without name)", async ({ open }) => {
  const p = await open("techlistic.html", { exec: true });
  const a = await p.exec("fill", { id: "m", css: "#m", fieldType: "choice", wanted: "Female", tag: "input", name: "sex" });
  const b = await p.exec("fill", { id: "e1", css: "#e1", fieldType: "choice", wanted: "5", tag: "input", name: "exp" });
  const c = await p.exec("fill", { id: "e1", css: "#e1", fieldType: "choice", wanted: "9", tag: "input", name: "exp" });
  need(a.ok && b.ok, JSON.stringify([a, b]));
  need(!c.ok, "an option that does not exist must fail, not tick another: " + JSON.stringify(c));
  const st = await p.page.evaluate(() => [document.getElementById("f").checked, document.getElementById("e5").checked, document.getElementById("e1").checked].join());
  need(st === "true,true,false", "checked f,e5,e1 = " + st);
  await p.close();
});
test("replay: a country list written in Chinese (search box knows only local names): the English data value picks the Chinese-named country", async ({ open }) => {
  const p = await open("chinesecountry.html", { exec: true });
  const r = await p.exec("fill", { id: "t", css: "#t", fieldType: "country", wanted: "Australia", tag: "div" });
  need(r.ok, JSON.stringify(r));
  await p.wait(400);
  const v = await p.page.evaluate(() => document.getElementById("t").textContent);
  need(v === new Intl.DisplayNames(["zh-CN"], { type: "region" }).of("AU"), "control shows: " + v);
  await p.close();
});
test("the page re-renders the list container while it is open: the pick is still a value of the list (no extra Country step)", async ({ open, sim }) => {
  const p = await open("rerender.html");
  await p.tap("#cc"); await p.wait(1300); await p.tap("text=Algeria +213"); await p.wait(700);
  await fin(p, sim, ["countryCode"]);
});
test("a LONG list that takes several values (search box, 25 rows, chips): ONE multi-choice with every pick; a long single-pick list still adds nothing", async ({ open, sim }) => {
  const p = await open("longmulti.html?mark=1");
  await p.tap("#bx"); await p.wait(500); await p.tap("text=Alabama"); await p.wait(300); await p.tap("text=Alaska"); await p.wait(300); await p.tap("text=Arizona"); await p.wait(700);
  await fin(p, sim, ["choice=Alabama\u2016Alaska\u2016Arizona"]);
});
test("the same long multi-pick list with NO aria markup: the second pick shows both values in the control, so it becomes a multi-choice", async ({ open, sim }) => {
  const p = await open("longmulti.html");
  await p.tap("#bx"); await p.wait(500); await p.tap("text=Alabama"); await p.wait(400); await p.tap("text=Alaska"); await p.wait(800); await p.tap("text=Arizona"); await p.wait(700);
  await fin(p, sim, ["choice=Alabama\u2016Alaska\u2016Arizona"]);
});
test("native select of 6 values, 2 of them DISABLED (Guam): it is a CHOICE that remembers the pick; a disabled option is still part of the list", async ({ open, sim }) => {
  const p = await open("disabledopts.html");
  await p.tap("#ctry"); await p.page.selectOption("#ctry", "Northern Mariana Islands"); await p.wait(600);
  await fin(p, sim, ["choice=Northern Mariana Islands"]);
});

run(T, process.argv[2]);
