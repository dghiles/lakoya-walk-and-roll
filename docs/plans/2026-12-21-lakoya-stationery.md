# Lakoya Christmas Stationery Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Carry the watercolor invitation through the details, lap planner, amenities, reply card and farewell while keeping the event easy to read and join.

**Architecture:** Keep the static page and existing form submission path. Reuse the four section hooks for scroll reveals, style each section by purpose and enhance the native head count input with two controls. Serve five locally stored illustrations with reserved dimensions.

**Tech Stack:** HTML, CSS, vanilla JavaScript, Node test runner, Playwright with installed Chrome, @imagegen.

---

## Starting point

Use @executing-plans in `/Users/daveyhiles/Developer/lakoya-stationery` on `design/lakoya-stationery`. Line numbers below refer to 0f5c4c4. Check for later changes before editing. Read `docs/2026-12-21-rsvp-site-plan.md` for historical context. Current event facts and form behavior come from `index.html`, `rsvp.js` and the tests. Preserve the dates, map destination, artwork above the fold, footer contact, calendar URLs, retry IDs and reduced motion. No route map, new animations, framework, backend changes or deployment in this pass.

### Setup (each checkbox is a short action)

- [ ] Run the following in one shell. Expect the design branch and no unrelated edits. Check the Playwright path resolves. Keep this shell for all tasks.

```bash
cd ~/Developer/lakoya-stationery
git status --short --branch
export PLAYWRIGHT="$HOME/Developer/loiter-list/node_modules/playwright"
node -p 'require.resolve(process.env.PLAYWRIGHT)'
```

- [ ] Run `node --test tests/validate.test.mjs` and `node tests/page.check.mjs`. Expect eight validation passes and 22 browser checks ending in `all passed`. Use the local file default. The browser harness intercepts Apps Script requests. Never submit a live RSVP for testing.
- [ ] Inspect `assets/scene.jpg`, `assets/garland.jpg` and `assets/bow.jpg` at actual size. Save a before screenshot at 375 and 1280 using the capture script at the end with `STAGE=before`.

**Conventions.** Put each new browser check immediately before `await browser.close();` in `tests/page.check.mjs:347`. Each red run should fail the new assertion only, except for the explicit tab-order change. Increment the CSS query in `index.html` on each CSS edit, starting at v9. Commit only the paths listed. Each implementation checkbox is intended to take 2–5 minutes of active work.

### Task 1: Paper and framing

**Files**
- Modify: `index.html:22-26`, `style.css:34-52`
- Test: `tests/page.check.mjs:347`

- [ ] **Step 1.** Add the failing browser check.

```js
await check('paper frame stays within the screen', async page => {
  for (const width of [320, 375, 820, 1280]) {
    await page.setViewportSize({width, height: 900});
    await page.goto(url);
    const frame = await page.locator('.frame').evaluate(el => {
      const s = getComputedStyle(el);
      return [s.borderLeftStyle, s.boxShadow, document.documentElement.scrollWidth];
    });
    assert.equal(frame[0], 'double');
    assert.notEqual(frame[1], 'none');
    assert.equal(frame[2], width);
  }
});
```

- [ ] **Step 2.** Run `node tests/page.check.mjs`. Expect FAIL because the existing border is solid.

- [ ] **Step 3.** Set `style.css?v=9`. Change only the body background declaration to `background: #eee4d4;`. Replace the two red border declarations inside .frame with these declarations. Preserve the 820px width and padding.

```css
background:
  radial-gradient(ellipse at 50% 35%, #fffaf34d, transparent 65%),
  radial-gradient(#ae895114 .55px, transparent .8px) 0 0 / 5px 7px,
  var(--cream);
border-inline: 4px double #ae8951;
box-shadow: 0 10px 36px #563a1921;
```

- [ ] **Step 4.** Check the top garland and palm scene at 320px and 1280px. Keep the gold rules visible along both edges. If the paper pattern shows a grid or a seam at the JPEGs, remove the second gradient. The existing garland supplies the botanical detail.

- [ ] **Verification.** Run `node tests/page.check.mjs`. Expect 23 checks and `all passed`. Run `git diff --check` and expect no output.

- [ ] **Commit.** Expect a local commit containing only this task.

```bash
git add index.html style.css tests/page.check.mjs
git commit -m "style: frame the invitation in warm paper and gold"
```

### Task 2: Distinct sections

**Files**
- Modify: `index.html:22-26,58-106`, `style.css:143-151,184,310-316`
- Test: `tests/page.check.mjs:347`

- [ ] **Step 1.** Add the failing browser check.

```js
await check('open introduction, sage planner and prize ornament', async page => {
  await page.goto(url);
  assert.equal(await page.locator('.intro').count(), 1);
  assert.equal(await page.locator('.intro').evaluate(e => getComputedStyle(e).borderTopWidth), '0px');
  assert.equal(await page.locator('.distance').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(232, 239, 225)');
  assert.equal(await page.locator('.prize .bow').count(), 1);
  await page.locator('.distance').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.distance')).opacity === '1');
});
```

- [ ] **Step 2.** Run `node tests/page.check.mjs`. Expect FAIL because the first section lacks the intro class.

- [ ] **Step 3.** Set CSS v10. Change the first plain `class="card"` to `class="card intro"` and the one containing the bow to `class="card prize"`. Keep .card on all four sections because motion.js and existing tests use it.
- [ ] **Step 4.** Replace the .card and .card h2 rules with these. Keep .details and its mobile breakpoint. Preserve the existing dashed rule on .planner.

```css
.card { margin-top: 1.5rem; padding: 1rem 0; }
.card h2 { margin-top: .2rem; }
.intro::after, .prize::after {
  content: ""; display: block; margin: 1.5rem auto 0;
  width: min(12rem, 65%); border-bottom: 3px double #ae8951;
}
.distance {
  padding: 1.5rem clamp(.6rem, 3vw, 2rem);
  background: #e8efe1;
  border-block: 1px solid #98ac8c;
}
.prize { max-width: 32rem; margin-inline: auto; }
.prize .bow { width: 76px; margin-bottom: .6rem; }
```

- [ ] **Step 5.** Drag from one to twenty laps. Verify the bike stays on its track, the estimate reaches 26.2 miles, and the existing red bow has breathing room above the prize title.

- [ ] **Verification.** Run `node tests/page.check.mjs`. Expect 24 checks and `all passed`. Run `git diff --check` and expect no output.

- [ ] **Commit.** Expect a local commit containing only this task.

```bash
git add index.html style.css tests/page.check.mjs
git commit -m "style: separate the event details, lap planner and prize"
```

### Task 3: Illustrated amenities

**Files**
- Modify: `index.html:22-26,105-114`, `style.css:186-212`
- Create: `assets/start.png`, `assets/water.png`, `assets/snacks.png`, `assets/table.png`
- Test: `tests/page.check.mjs:347`

- [ ] **Step 1.** Add the failing browser check.

```js
await check('four labeled amenities load in two or four columns', async page => {
  for (const width of [320, 375, 1280]) {
    await page.setViewportSize({width, height: 900});
    await page.goto(url);
    const pictures = page.locator('.provided img');
    assert.equal(await pictures.count(), 4);
    await pictures.evaluateAll(els => Promise.all(els.map(el => el.decode())));
    assert.ok(await pictures.evaluateAll(els => els.every(e => e.alt === '' && e.naturalWidth >= 160)));
    await page.evaluate(() => document.fonts.ready);
    const rows = await page.locator('.provided li').evaluateAll(els =>
      new Set(els.map(e => e.offsetTop)).size);
    assert.equal(rows, width < 640 ? 2 : 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
});
```

- [ ] **Step 2.** Run `node tests/page.check.mjs`. Expect FAIL because there are no amenity pictures.

- [ ] **Step 3.** Use @imagegen with `assets/scene.jpg` as a visual reference. Generate each subject separately using this common brief. Inspect each output on cream before saving. Use the generated PNG, preserve alpha and aim for under 150 KB each. Use the same visual scale and baseline.

> Single small watercolor vignette on transparent background, square, full object centered in the middle 80%, no lettering, labels, cast shadow or frame. Match the reference holiday postcard’s delicate ink contours, warm muted pine, cranberry and ochre washes. Readable at 80 CSS pixels. Subject follows.

- [ ] Generate a red ribbon between two wooden posts with a tiny checkered flag for `assets/start.png`.
- [ ] Generate a clear pitcher of water with a cup for `assets/water.png`.
- [ ] Generate a little woven basket of Florida oranges for `assets/snacks.png`. Treat the art as decorative, with no menu claims.
- [ ] Generate a small refreshment table with a pine-green cloth and a red bow for `assets/table.png`.
- [ ] **Step 4.** Set CSS v11. Replace the gift and list inside .provide with this markup. Keep the existing gift file for other references. Empty alt avoids repeating visible labels.

```html
<h2>We provide</h2>
<ul class="provided">
  <li><img src="assets/start.png" width="96" height="96" alt="">Starting line</li>
  <li><img src="assets/water.png" width="96" height="96" alt="">Water</li>
  <li><img src="assets/snacks.png" width="96" height="96" alt="">Snacks</li>
  <li><img src="assets/table.png" width="96" height="96" alt="">Refreshment table</li>
</ul>
```

- [ ] **Step 5.** Replace the old .provide .gift and all .provided rules, including the bullet pseudo-element.

```css
.provided {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.2rem .6rem; list-style: none; margin: 1rem auto; padding: 0;
  font-size: var(--small); color: var(--green); font-weight: 600;
}
.provided img { display: block; margin: 0 auto .4rem; object-fit: contain; }
@media (min-width: 40rem) {
  .provided { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
```

- [ ] **Verification.** Run `node tests/page.check.mjs`. Expect 25 checks and `all passed`. Run `git diff --check` and expect no output.

- [ ] **Commit.** Expect a local commit containing only this task.

```bash
git add index.html style.css tests/page.check.mjs assets/start.png assets/water.png assets/snacks.png assets/table.png
git commit -m "feat: illustrate the four amenities with labeled watercolors"
```

### Task 4: Reply card and accessible head count

**Files**
- Modify: `index.html:22-26,116-129,171`, `style.css:114-120,213-227,241`, `rsvp.js:20-23`, `tests/page.check.mjs:169-181,270`
- Test: `tests/page.check.mjs:347`

- [ ] **Step 1.** Add the failing browser check.

```js
await check('stepper respects bounds and sends only on submit', async page => {
  const requests = await stub(page, {ok:true});
  await page.goto(url);
  assert.equal(await page.locator('.stepper button').count(), 2);
  const count = page.locator('#headcount');
  const minus = page.getByRole('button', {name:'Remove one guest'});
  const plus = page.getByRole('button', {name:'Add one guest'});
  assert.equal(await minus.getAttribute('aria-disabled'), 'true');
  await plus.click();
  assert.equal(await count.inputValue(), '2');
  await minus.click();
  assert.equal(await count.inputValue(), '1');
  await count.fill('19');
  await plus.press('Space');
  assert.equal(await count.inputValue(), '20');
  assert.equal(await plus.getAttribute('aria-disabled'), 'true');
  assert.equal(requests.length, 0);
  await page.locator('#name').fill('Test Person');
  await page.locator('#rsvp-form button[type=submit]').click();
  await page.locator('#rsvp-done').waitFor();
  assert.equal(requests.length, 1);
  assert.equal(new URLSearchParams(requests[0]).get('headcount'), '20');
});
```

- [ ] **Step 2.** Run `node tests/page.check.mjs`. Expect FAIL because the controls are absent.

- [ ] **Step 3.** Update the keyboard test at lines 169–181. Change the loop to six iterations. Keep the Shift+Tab and Space assertions. Inside the loop use the following expression and replace the expected array after the loop.

```js
order.push(await page.evaluate(() => {
  const el = document.activeElement;
  return el.name || el.getAttribute('aria-label') || el.textContent.trim();
}));
// After the loop
assert.deepEqual(order, ['Remove one guest', 'headcount', 'Add one guest',
  'contact', 'contest', 'Send RSVP']);
```

- [ ] **Step 4.** In the changed-retry test replace the line filling 5 at line 270 with `await page.getByRole('button', {name:'Add one guest'}).click();`. The new request must still get a different rid. Run `node tests/page.check.mjs` and expect failures for the controls and order.
- [ ] **Step 5.** Set CSS v12 and rsvp.js v4. Change the .banner heading to `<h2 id="reply-title">Kindly reply</h2>`. Insert `<p class="welcome">We’d love to see you there.</p>` inside the form before the first field. Replace only the headcount input with this wrapper. Preserve the external label, error paragraph and all other fields.

```html
<div class="stepper">
  <button type="button" aria-label="Remove one guest" hidden>−</button>
  <input id="headcount" name="headcount" type="number" required min="1" max="20" step="1" value="1" inputmode="numeric" aria-describedby="headcount-hint headcount-error">
  <button type="button" aria-label="Add one guest" hidden>+</button>
</div>
```

- [ ] **Step 6.** Inside rsvp.js immediately after the existing input/change listeners, add the following. Keep both buttons focusable at limits. Use the native step rules, keep typing available, and send one bubbling input event per actual edit so retries stay correct.

```js
var count = form.elements.headcount;
var steps = form.querySelectorAll('.stepper button');
function syncSteps() {
  if (steps.length !== 2) return;
  steps[0].setAttribute('aria-disabled', String(count.valueAsNumber <= Number(count.min)));
  steps[1].setAttribute('aria-disabled', String(count.valueAsNumber >= Number(count.max)));
}
steps.forEach(function (control, i) {
  control.hidden = false;
  control.addEventListener('click', function () {
    if (sending || control.getAttribute('aria-disabled') === 'true') return;
    var previous = count.value;
    if (!count.value) count.value = count.min;
    else if (i) count.stepUp();
    else count.stepDown();
    if (count.value !== previous) {
      count.dispatchEvent(new Event('input', {bubbles:true}));
    }
  });
});
count.addEventListener('input', syncSteps);
window.addEventListener('pageshow', syncSteps);
syncSteps();
```

- [ ] **Step 7.** Remove .banner from the shared ribbon selector and delete its separate rule. Add these rules after the button styles. Keep form validation colors, existing focus rings and the hidden success region intact.

```css
.rsvp { max-width: 36rem; margin-inline: auto; }
#rsvp-form { border: 4px double #ae8951; padding: clamp(1rem, 4vw, 2rem); }
.welcome { text-align: center; font: var(--accent); margin: 0 0 1rem; }
.stepper { display: flex; align-items: center; gap: .6rem; }
.stepper button {
  flex: 0 0 46px; width: 46px; height: 46px; padding: 0;
  border-radius: 50%; background: var(--green); font: 600 1.6rem var(--serif);
}
.stepper button[aria-disabled="true"] { opacity: .55; cursor: default; }
#headcount { width: 5rem; min-width: 0; text-align: center; appearance: textfield; }
#headcount::-webkit-inner-spin-button { appearance: none; }
```

- [ ] **Step 8.** Check the centered reply card at 320px. Verify direct typing, an empty field, invalid fractions and keyboard controls with the local test harness. Check that the existing error text remains associated with the input.

- [ ] **Verification.** Run `node tests/page.check.mjs`. Expect 26 checks and `all passed`. Run `git diff --check` and expect no output.

- [ ] **Commit.** Expect a local commit containing only this task.

```bash
git add index.html style.css tests/page.check.mjs rsvp.js
git commit -m "feat: style the reply card and step the native guest count"
```

### Task 5: Illustrated closing

**Files**
- Create: `assets/farewell.png`
- Modify: `index.html:22-26,164-170`, `style.css:283`
- Test: `tests/page.check.mjs:347`

- [ ] **Step 1.** Add the failing browser check.

```js
await check('farewell follows contact and fits a narrow screen', async page => {
  await page.setViewportSize({width:320,height:800});
  await page.goto(url);
  assert.equal(await page.locator('main + footer.farewell').count(), 1);
  const art = page.locator('.farewell img');
  await art.evaluate(el => el.decode());
  assert.equal(await art.getAttribute('alt'), '');
  assert.match(await page.locator('.farewell').innerText(), /See you on the circle!/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
});
```

- [ ] **Step 2.** Run `node tests/page.check.mjs`. Expect FAIL because there is no footer.

- [ ] **Step 3.** Use @imagegen with the same scene reference and palette. Request a transparent 2:1 watercolor vignette of a bicycle with a scarlet bow leaning against a single palm strung with holiday lights, sparse ground wash, no text, no people. Inspect on cream. Save as `assets/farewell.png`.
- [ ] **Step 4.** Set CSS v13. Insert immediately after closing main, inside .frame.

```html
<footer class="farewell">
  <img src="assets/farewell.png" width="320" height="160" alt="">
  <p>See you on the circle!</p>
  <p>Happy Holidays, Lakoya</p>
</footer>
```

- [ ] **Step 5.** Add after .questions a.

```css
.farewell { text-align: center; margin-top: 1.25rem; color: var(--green); }
.farewell img { margin: auto; width: min(100%, 20rem); height: auto; }
.farewell p { margin: .2rem 0; }
.farewell p:first-of-type { font: italic 700 1.65rem/1.3 var(--display); color: var(--red); }
.farewell p:last-child { font: var(--accent); }
```

- [ ] **Verification.** Run `node tests/page.check.mjs`. Expect 27 checks and `all passed`. Run `git diff --check` and expect no output.

- [ ] **Commit.** Expect a local commit containing only this task.

```bash
git add index.html style.css tests/page.check.mjs assets/farewell.png
git commit -m "feat: close the invitation with a holiday bicycle vignette"
```

## Final verification and review

- [ ] Run the capture command once before implementation and again with `STAGE=after`. Expect three PNG paths per run. Each capture scrolls through all reveals before taking the screenshot. No form submission is needed.

```bash
STAGE=before node <<'JS'
const {chromium} = require(process.env.PLAYWRIGHT);
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');
(async () => {
  const browser = await chromium.launch({channel:'chrome',chromiumSandbox:true});
  try {
    for (const width of [320,375,1280]) {
      const page = await browser.newPage({viewport:{width,height:812}});
      await page.route('**/macros/s/**', r => r.abort());
      await page.goto(pathToFileURL(resolve('index.html')).href);
      await page.evaluate(() => document.fonts.ready);
      for (const el of await page.locator('section').all()) {
        await el.scrollIntoViewIfNeeded();
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      }
      await page.waitForFunction(() => [...document.querySelectorAll('section')].every(
        el => getComputedStyle(el).opacity === '1'));
      const path = '/private/tmp/lakoya-' + process.env.STAGE + '-' + width + '.png';
      await page.screenshot({path, fullPage:true, animations:'disabled'});
      console.log(path);
      await page.close();
    }
  } finally { await browser.close(); }
})();
JS
```

- [ ] Compare the three pairs. At 320px verify no clipped labels or controls. At 375px check the two-by-two amenity grid and RSVP anchor. At 1280px check the four-column grid, centered form and an uninterrupted gold edge. Inspect the images against cream for opaque rectangles or unwanted text.
- [ ] Run `node --test tests/validate.test.mjs && node tests/page.check.mjs`. Expect eight validation passes and 27 browser checks ending in `all passed`. Review the reduced-motion, retry, calendar and confetti cases individually in the output.
- [ ] Run `git diff --check 0f5c4c4..HEAD && git status --short`. Expect no output. Review `git diff --stat 0f5c4c4..HEAD` for only the plan, five images, index.html, style.css, rsvp.js and tests/page.check.mjs. Leave the work on the design branch for review. Use @agent-mail for any requested handoff to `lakoya-rsvp-site`.
