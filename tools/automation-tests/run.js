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
run(T, process.argv[2]);
