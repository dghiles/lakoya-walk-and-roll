// Page checks in installed Chrome. Run:
//   PLAYWRIGHT=~/Developer/loiter-list/node_modules/playwright node tests/page.check.mjs [url]
// Default url is the local index.html. RSVP requests are answered by a stub, never sent.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT.replace(/^~/, process.env.HOME));
const url = process.argv[2] || pathToFileURL(new URL('../index.html', import.meta.url).pathname).href;

const SUCCESS = "Thanks, you're on the list. See you Saturday, December 26 at 9:00 a.m. on Costa Circle.";
const MAP = 'https://www.google.com/maps/search/?api=1&query=Costa+Circle+%26+Vivaldi+Court%2C+Naples%2C+FL+34113';
const FACTS = [
  'A Lakoya neighborhood event',
  '“Walk and Roll” Lakoya 2026', 'Saturday, December 26, 2026', '9:00 a.m. start',
  'Start: Costa Circle at Vivaldi Court',
  'As many laps as you want around the Lakoya circle',
  'Do one lap or twenty, at your own pace',
  'Come say hi at the refreshment table',
  'We welcome all friends and family of Lakoya',
  '20 laps is a marathon',
  'One lap is about 1.3 miles',
  'Wear it or ride it on the circle',
  'check the decorating contest box when you RSVP',
  'Best decorated wagon, bike, costume, roller skates or otherwise',
  'Jim Hiles', 'hello@lakoyawalkandroll.com',
];

const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true });
let failures = 0;
async function check(name, fn) {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  try { await fn(page); console.log('ok  ', name); }
  catch (e) { failures++; console.log('FAIL', name, '\n     ', e.stack); }
  finally { await page.close(); }
}
async function stub(page, body, delay = 0) {
  const requests = [];
  await page.route('**/macros/s/**', async (route) => {
    requests.push(route.request().postData());
    await new Promise((r) => setTimeout(r, delay));
    await route.fulfill({ status: 200, contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  return requests;
}
async function fill(page) {
  await page.getByLabel('Name', { exact: true }).fill('Test Person');
  await page.getByLabel(/Head count/).fill('3');
}

await check('no sideways scroll at 375 px', async (page) => {
  await page.goto(url);
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(w <= 375, `scrollWidth ${w}`);
  const t = await page.locator('h1 .title').evaluate((el) => [el.getBoundingClientRect().height, parseFloat(getComputedStyle(el).lineHeight)]);
  assert.ok(t[0] < t[1] * 1.5, `title wraps: ${t}`);
});

await check('event facts appear verbatim', async (page) => {
  await page.goto(url);
  // textContent: the words in the page, before CSS capitals styling.
  const text = (await page.locator('body').textContent()).replace(/\s+/g, ' ');
  for (const f of FACTS) assert.ok(text.includes(f), `missing: ${f}`);
  assert.equal(await page.locator('a[href="mailto:hello@lakoyawalkandroll.com"]').count(), 1);
  assert.ok(!text.includes('yahoo.com'), 'personal email still on the page');
  const activities = await page.locator('ul.activities li').allTextContents();
  assert.deepEqual(activities.map((s) => s.trim()), ['Walk', 'Run', 'Jog', 'Bike', 'Roller skate', 'Anything without a motor']);
  assert.equal(await page.locator('.card').count(), 4);
  const assets = await page.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet][href^="style"], script[src]')].map((e) => e.getAttribute('href') || e.getAttribute('src')));
  for (const a of assets) assert.match(a, /\?v=\d+$/, `${a} not versioned, so a cached copy can mismatch the page`);
  const provided = await page.locator('ul.provided li').allTextContents();
  assert.deepEqual(provided.map((s) => s.trim()), ['Starting line', 'Water', 'Snacks', 'Refreshment table']);
  assert.ok(!/tent|beverage/i.test(text), 'old tent/beverages wording still on the page');
  assert.ok(!text.includes('Decorate your wagon'), 'prize copy repeats itself');
  const placeColor = await page.locator('h1 .place').evaluate((el) => getComputedStyle(el).color);
  assert.equal(placeColor, 'rgb(163, 32, 27)', 'Lakoya should be red');
  const map = page.getByRole('link', { name: /Google Maps/ });
  assert.equal(await map.getAttribute('href'), MAP);
  assert.equal(await map.isVisible(), true);
  assert.equal(await page.locator('a[href="#rsvp"]').first().isVisible(), true);
});

await check('activities read as a list, not buttons', async (page) => {
  await page.goto(url);
  const looks = await page.locator('ul.activities li').evaluateAll((els) => els.map((el) => {
    const c = getComputedStyle(el);
    return [c.borderTopWidth, c.backgroundColor, c.color].join('|');
  }));
  assert.equal(new Set(looks).size, 1, 'activities styled differently: ' + [...new Set(looks)].join(' / '));
  assert.ok(looks[0].startsWith('0px|rgba(0, 0, 0, 0)'), 'activities have a border or fill: ' + looks[0]);
});

await check('body text is large enough for phones', async (page) => {
  await page.goto(url);
  const px = await page.locator('main .card p').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  assert.ok(px >= 20.5, `body text ${px}px`);
});

await check('desktop layout uses about 820 px', async (page) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(url);
  const w = await page.locator('.frame').evaluate((el) => el.getBoundingClientRect().width);
  assert.ok(w >= 800 && w <= 850, `frame ${w}px`);
});

await check('link preview uses the share card', async (page) => {
  await page.goto(url);
  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  assert.equal(og, 'https://lakoyawalkandroll.com/assets/share.jpg');
  assert.equal(await page.locator('meta[name="twitter:card"]').getAttribute('content'), 'summary_large_image');
  const size = await page.evaluate(() => new Promise((res) => {
    const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res(null);
    i.src = 'assets/share.jpg';
  }));
  assert.deepEqual(size, [1200, 630]);
});

await check('fonts follow the type scale', async (page) => {
  await page.goto(url);
  const bad = await page.evaluate(() => {
    const out = new Set();
    for (const el of document.querySelectorAll('body *')) {
      if (!el.childNodes.length || el.closest('.hp, script, style') || getComputedStyle(el).display === 'none') continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const c = getComputedStyle(el);
      const fam = c.fontFamily.split(',')[0].replace(/"/g, '');
      const key = fam === 'Playfair Display' ? `display ${c.fontStyle} ${c.fontWeight}` : `serif ${c.fontWeight}`;
      if (!['display italic 700', 'serif 400', 'serif 500', 'serif 600'].includes(key)) out.add(key + ' <' + el.tagName.toLowerCase() + '.' + el.className + '>');
    }
    return [...out];
  });
  assert.deepEqual(bad, []);
});

await check('date and place columns line up', async (page) => {
  for (const width of [320, 375, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const rows = await page.evaluate(() => ['.date', '.where'].map((c) =>
      [...document.querySelectorAll(c + ' > span')].map((s) => Math.round(s.getBoundingClientRect().top))));
    assert.equal(rows[0].length, 3); assert.equal(rows[1].length, 3);
    rows[0].forEach((t, i) => assert.ok(Math.abs(t - rows[1][i]) <= 2, `${width}px row ${i}: ${rows[0]} vs ${rows[1]}`));
  }
});

await check('what it is card uses labeled rows', async (page) => {
  await page.goto(url);
  const labels = await page.locator('.card dl.details dt').allTextContents();
  assert.deepEqual(labels.map((s) => s.trim()), ['How', 'Who', 'Just visiting']);
  const align = await page.locator('.card dl.details dd').first().evaluate((el) => getComputedStyle(el).textAlign);
  assert.equal(align, 'left');
});

await check('every field has a visible label', async (page) => {
  await page.goto(url);
  const bad = await page.evaluate(() => [...document.querySelectorAll('#rsvp-form input')]
    .filter((i) => !i.closest('.hp'))
    .filter((i) => !i.labels.length || !i.labels[0].offsetParent).map((i) => i.name));
  assert.deepEqual(bad, []);
  assert.equal(await page.getByLabel(/Head count/).inputValue(), '1');
  assert.equal(await page.getByLabel('Entering the decorating contest?').isChecked(), false);
  await page.getByText('Only used for event updates').waitFor();
});

await check('keyboard reaches every field in order', async (page) => {
  await page.goto(url);
  await page.getByLabel('Name', { exact: true }).focus();
  const order = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    order.push(await page.evaluate(() => {
      const el = document.activeElement;
      return el.name || el.getAttribute('aria-label') || el.textContent.trim();
    }));
  }
  assert.deepEqual(order, ['Remove one guest', 'headcount', 'Add one guest',
    'contact', 'contest', 'Send RSVP']);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  assert.equal(await page.getByLabel('Entering the decorating contest?').isChecked(), true);
});

await check('one tap sends one RSVP and shows the success text', async (page) => {
  const requests = await stub(page, { ok: true }, 600);
  await page.goto(url);
  await fill(page);
  await page.getByLabel('Entering the decorating contest?').check();
  const button = page.getByRole('button', { name: 'Send RSVP' });
  await button.click();
  assert.equal(await button.isDisabled(), true);
  await button.click({ force: true }).catch(() => {});
  await page.getByText(SUCCESS, { exact: true }).waitFor();
  assert.equal(requests.length, 1);
  const sent = new URLSearchParams(requests[0]);
  assert.equal(sent.get('name'), 'Test Person');
  assert.equal(sent.get('headcount'), '3');
  assert.equal(sent.get('contest'), 'yes');
  assert.equal(sent.get('website'), '');
  assert.ok(sent.get('rid').length >= 8);
});

await check('after RSVP, guests can add the event to a calendar', async (page) => {
  await stub(page, { ok: true });
  await page.goto(url);
  await fill(page);
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText(SUCCESS, { exact: true }).waitFor();
  const g = await page.getByRole('link', { name: /Google Calendar/ }).getAttribute('href');
  const q = new URL(g).searchParams;
  assert.equal(q.get('action'), 'TEMPLATE');
  assert.equal(q.get('text'), 'Walk and Roll Lakoya 2026');
  assert.equal(q.get('dates'), '20261226T140000Z/20261226T140000Z');
  assert.ok(q.get('location').includes('Costa Circle'));
  const ics = await page.getByRole('link', { name: /Apple or Outlook/ }).getAttribute('href');
  assert.ok(!/^https?:/.test(ics), 'ics should be served from this site');
  const body = readFileSync(new URL('../' + ics, import.meta.url), 'utf8');
  assert.ok(body.includes('DTSTART:20261226T140000Z') && body.includes('SUMMARY:Walk and Roll Lakoya 2026'), body.slice(0, 200));
  assert.ok(body.includes('\r\n'), 'ics lines must end in CRLF');
});

await check('server error says what to fix and keeps typed values', async (page) => {
  await stub(page, { ok: false, field: 'headcount', error: 'Head count must be a whole number from 1 to 20.' });
  await page.goto(url);
  await fill(page);
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText('Head count must be a whole number from 1 to 20.').waitFor();
  assert.equal(await page.getByLabel('Name', { exact: true }).inputValue(), 'Test Person');
  assert.equal(await page.getByLabel(/Head count/).getAttribute('aria-invalid'), 'true');
  assert.equal(await page.getByRole('button', { name: 'Send RSVP' }).isEnabled(), true);
});

await check('browser blocks bad input before sending', async (page) => {
  const requests = await stub(page, { ok: true });
  await page.goto(url);
  await page.getByLabel(/Head count/).fill('2.5');
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText('Please enter your name.').waitFor();
  await page.getByLabel('Name', { exact: true }).fill('   ');
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText('Please enter your name.').waitFor();
  await page.getByLabel('Name', { exact: true }).fill('Ann');
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText('Head count must be a whole number from 1 to 20.').waitFor();
  assert.equal(requests.length, 0);
});

await check('spam trap field is not one autofill would fill', async (page) => {
  await page.goto(url);
  const trap = await page.evaluate(() => {
    const i = document.querySelector('.hp input');
    return { name: i.name, id: i.id, ac: i.getAttribute('autocomplete') };
  });
  assert.ok(!/web|url|site|name|mail|phone|tel|address|company|org/i.test(trap.name + trap.id), JSON.stringify(trap));
  assert.equal(trap.ac, 'off');
});

await check('a changed RSVP after a failed send gets a new request id', async (page) => {
  const sent = [];
  let fail = true;
  await page.route('**/macros/s/**', async (route) => {
    sent.push(new URLSearchParams(route.request().postData()).get('rid'));
    if (fail) { fail = false; return route.abort(); }
    await route.fulfill({ status: 200, contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
  });
  await page.goto(url);
  await fill(page);
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText(/couldn't send/i).waitFor();
  await page.getByRole('button', {name:'Add one guest'}).click();
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText(SUCCESS, { exact: true }).waitFor();
  assert.equal(sent.length, 2);
  assert.notEqual(sent[0], sent[1]);
});

await check('an unchanged retry keeps the same request id', async (page) => {
  const sent = [];
  let fail = true;
  await page.route('**/macros/s/**', async (route) => {
    sent.push(new URLSearchParams(route.request().postData()).get('rid'));
    if (fail) { fail = false; return route.abort(); }
    await route.fulfill({ status: 200, contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
  });
  await page.goto(url);
  await fill(page);
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText(/couldn't send/i).waitFor();
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText(SUCCESS, { exact: true }).waitFor();
  assert.equal(sent[0], sent[1]);
});

await check('network failure keeps the form usable', async (page) => {
  await page.route('**/macros/s/**', (route) => route.abort());
  await page.goto(url);
  await fill(page);
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText(/couldn't send/i).waitFor();
  assert.equal(await page.getByLabel('Name', { exact: true }).inputValue(), 'Test Person');
  assert.equal(await page.getByRole('button', { name: 'Send RSVP' }).isEnabled(), true);
});

await check('keyboard lap estimates and reduced motion', async (page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  const laps = page.getByRole('slider', { name: 'Slide to pick your laps' });
  await laps.press('Home');
  assert.equal(await laps.getAttribute('aria-valuetext'), '1 lap · about 1.3 miles');
  await laps.press('ArrowRight');
  assert.equal(await page.locator('#distance').textContent(), '2 laps · about 2.6 miles');
  await laps.press('End');
  assert.equal(await laps.getAttribute('aria-valuetext'), '20 laps · about 26.2 miles');
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
  assert.equal(await page.getByLabel(/Head count/).inputValue(), '1');
});

await check('celebration starts on confirmation only', async (page) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await stub(page, { ok: true });
  await page.goto(url);
  const celebrating = () => page.evaluate(() => document.getAnimations().some(a => a.animationName === 'shower'));
  assert.equal(await celebrating(), false);
  await fill(page);
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.locator('#rsvp-done').waitFor();
  assert.equal(await celebrating(), true);
});

await check('sections fade in without flashing first', async (page) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(url);
  await page.waitForTimeout(300);
  const ops = await page.locator('.questions').evaluate(async (el) => {
    window.scrollTo({ top: el.offsetTop - innerHeight + 60, behavior: 'instant' });
    const out = [];
    for (let i = 0; i < 40; i++) { await new Promise(requestAnimationFrame); out.push(+getComputedStyle(el).opacity); }
    return out;
  });
  const dip = ops.findIndex((o, i) => i > 0 && ops[i - 1] > 0.9 && o < 0.5);
  assert.equal(dip, -1, 'opacity per frame: ' + ops.map((o) => o.toFixed(2)).join(','));
  assert.equal(ops.at(-1), 1);
});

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

await check('open introduction, sage planner and prize ornament', async page => {
  await page.goto(url);
  assert.equal(await page.locator('.intro').count(), 1);
  assert.equal(await page.locator('.intro').evaluate(e => getComputedStyle(e).borderTopWidth), '0px');
  assert.equal(await page.locator('.distance').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(232, 239, 225)');
  assert.equal(await page.locator('.prize .bow').count(), 1);
  await page.locator('.distance').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.distance')).opacity === '1');
});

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

await check('stepper announces the new guest count', async page => {
  await page.goto(url);
  const live = page.locator('.stepper [aria-live="polite"]');
  assert.equal(await live.count(), 1);
  await page.getByRole('button', {name:'Add one guest'}).press('Enter');
  assert.equal((await live.textContent()).trim(), '2 guests');
  await page.getByRole('button', {name:'Remove one guest'}).click();
  assert.equal((await live.textContent()).trim(), '1 guest');
});

await check('ribbon heading, approved greetings, matching panels', async page => {
  await page.setViewportSize({width:320, height:800});
  await page.goto(url);
  const h = page.locator('#rsvp h2');
  assert.equal(await h.innerText(), 'Please RSVP and provide your head count');
  assert.equal(await h.evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(46, 86, 49)');
  assert.ok(await h.evaluate(e => e.getBoundingClientRect().height) < 90, 'ribbon heading too tall at 320px');
  assert.equal(await page.locator('.welcome').count(), 0);
  assert.equal(await page.locator('.done').evaluate(e => getComputedStyle(e).borderTopStyle), 'double');
  assert.equal(await page.locator('#form-status').evaluate(e => e.getBoundingClientRect().height), 0);
  const minus = page.getByRole('button', {name:'Remove one guest'});
  assert.equal(await minus.getAttribute('aria-disabled'), 'true');
  assert.equal(await minus.evaluate(e => getComputedStyle(e).opacity), '1');
  assert.equal(await minus.evaluate(e => getComputedStyle(e).borderTopColor), 'rgb(46, 86, 49)');
});

await check('a typed head count after a failed send gets a new request id', async (page) => {
  const sent = [];
  let fail = true;
  await page.route('**/macros/s/**', async (route) => {
    sent.push(new URLSearchParams(route.request().postData()).get('rid'));
    if (fail) { fail = false; return route.abort(); }
    await route.fulfill({ status: 200, contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
  });
  await page.goto(url);
  await fill(page);
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText(/couldn't send/i).waitFor();
  await page.getByLabel(/Head count/).fill('5');
  await page.getByRole('button', { name: 'Send RSVP' }).click();
  await page.getByText(SUCCESS, { exact: true }).waitFor();
  assert.equal(sent.length, 2);
  assert.notEqual(sent[0], sent[1]);
});

await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
