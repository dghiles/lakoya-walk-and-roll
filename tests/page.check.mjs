// Page checks in installed Chrome. Run:
//   PLAYWRIGHT=~/Developer/loiter-list/node_modules/playwright node tests/page.check.mjs [url]
// Default url is the local index.html. RSVP requests are answered by a stub, never sent.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT.replace(/^~/, process.env.HOME));
const url = process.argv[2] || pathToFileURL(new URL('../index.html', import.meta.url).pathname).href;

const SUCCESS = "Thanks, you're on the list. See you Saturday, December 26 at 9:00 a.m. on Costa Circle.";
const MAP = 'https://www.google.com/maps/search/?api=1&query=Costa+Circle+%26+Vivaldi+Court%2C+Naples%2C+FL+34113';
const FACTS = [
  'A Lakoya neighborhood event',
  'Walk and Roll Lakoya 2026', 'Saturday, December 26, 2026', '9:00 a.m. start',
  'Start: Costa Circle at Vivaldi Court',
  'As many laps as you want around the Lakoya circle',
  'Or just come say hi',
  'We welcome all friends and family of Lakoya',
  '20 laps is a marathon',
  'Decorate your wagon, bike, costume or roller skates',
  'check the decorating contest box when you RSVP',
  'Best decorated wagon, bike, costume, roller skates or otherwise',
  'Jim Hiles', 'hello@lakoyawalkandroll.com',
];

const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true });
let failures = 0;
async function check(name, fn) {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  try { await fn(page); console.log('ok  ', name); }
  catch (e) { failures++; console.log('FAIL', name, '\n     ', e.message.split('\n')[0]); }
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
  assert.equal(await page.locator('.card').count(), 3);
  const provided = await page.locator('ul.provided li').allTextContents();
  assert.deepEqual(provided.map((s) => s.trim()), ['Starting line', 'Water', 'Snacks', 'Refreshment table']);
  assert.ok(!/tent|beverage/i.test(text), 'old tent/beverages wording still on the page');
  const placeColor = await page.locator('h1 .place').evaluate((el) => getComputedStyle(el).color);
  assert.equal(placeColor, 'rgb(163, 32, 27)', 'Lakoya should be red');
  const map = page.getByRole('link', { name: /Google Maps/ });
  assert.equal(await map.getAttribute('href'), MAP);
  assert.equal(await map.isVisible(), true);
  assert.equal(await page.locator('a[href="#rsvp"]').first().isVisible(), true);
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
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    order.push(await page.evaluate(() => document.activeElement.name || document.activeElement.textContent.trim()));
  }
  assert.deepEqual(order, ['headcount', 'contact', 'contest', 'Send RSVP']);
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
  await page.getByLabel(/Head count/).fill('5');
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

await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
