// Clicks through the whole concept from the built single file, on desktop and phone sizes.
// npm run build && npm run smoke      (Playwright from a local or global install)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = execSync('npm root -g').toString().trim();
const { chromium } = createRequire(`${root}/`)('playwright');
const file = `file://${resolve(process.env.FILE ?? 'dist/index.html')}`;
const shots = resolve('smoke-shots');
mkdirSync(shots, { recursive: true });

const browser = await chromium.launch();
let failed = 0;
async function check(name, viewport, fn) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  const errors = [], external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => /^https?:/.test(r.url()) && external.push(r.url()));
  try {
    await page.goto(file);
    await fn(page, (n) => page.screenshot({ path: `${shots}/${n}.png` }));
    if (errors.length) throw new Error(`page errors: ${errors[0]}`);
    if (external.length) throw new Error(`network request: ${external[0]}`);
    console.log('pass', name);
  } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 4).join(' ')); await page.screenshot({ path: `${shots}/FAIL-${name.replace(/\W+/g, '-')}.png` }); }
  await ctx.close();
}
const desk = { width: 1440, height: 900 }, phone = { width: 390, height: 844 };
const go = (p, r) => p.evaluate((x) => { location.hash = x; }, r);
const btn = (p, name) => p.getByRole('button', { name, exact: true });
const main = (p) => p.locator('main');
const see = (p, t) => main(p).getByText(t).first().waitFor();
const noSideScroll = async (p) => { const [a, b] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); if (a > b + 1) throw new Error(`scrolls sideways: ${a} > ${b} at ${await p.evaluate(() => location.hash)}`); };

const story = (size, prefix) => async (p, shot) => {
  await btn(p, 'Start the story').click();
  for (let i = 1; i <= 10; i++) {
    await p.getByText(`Step ${i} of 10`).waitFor();
    await p.locator('.tour-target').first().waitFor({ timeout: 3000 });
    await noSideScroll(p);
    await p.waitForTimeout(250);
    await shot(`${prefix}-${String(i).padStart(2, '0')}`);
    await p.locator('.guide .main').click();
  }
  if (await p.locator('.guide').count()) throw new Error('guide did not close');
};

await Promise.all([
  check('guided story, desktop', desk, story(desk, 'story')),
  check('guided story, phone', phone, story(phone, 'phone')),

  check('sign up, test, ship, activate by hand', desk, async (p, shot) => {
    await go(p, '/signup');
    await btn(p, 'Continue').click();
    await btn(p, 'I opened the link').click();
    await main(p).getByRole('checkbox').first().check();
    await btn(p, 'Finish setup').click();
    await see(p, 'Your account is ready');
    await go(p, '/vehicles'); await see(p, 'No vehicles yet');
    await go(p, '/activate'); await btn(p, 'Scan code').click(); await see(p, 'has not finished testing');
    await go(p, '/activate/test'); await btn(p, 'Scan code').click(); await btn(p, 'Mark as shipped').click();
    await go(p, '/activate'); await btn(p, 'Scan code').click(); await btn(p, 'Activate').click(); await see(p, 'Bus 30 is live');
    await shot('activated');
    await go(p, '/vehicles'); await see(p, 'Bus 30'); await shot('first-vehicle');
    await go(p, '/activate'); await btn(p, 'Scan code').click(); await see(p, 'already been used');
  }),

  check('acknowledging early stops escalation', desk, async (p) => {
    await btn(p, 'Trip heat sensor').click();
    await p.waitForTimeout(2500);
    await p.locator('[data-tour="alert-phone"]').getByRole('button', { name: 'Acknowledge' }).click();
    await btn(p, 'I have this').click();
    await btn(p, 'Skip 2 min').click();
    const text = await p.locator('[data-tour="timeline"]').innerText();
    if (/Escalated/.test(text)) throw new Error('escalated after acknowledgement');
    await go(p, '/status'); await see(p, /Acknowledged by/);
  }),

  check('silence escalates, then close with a note', desk, async (p) => {
    await btn(p, 'Trip heat sensor').click();
    await btn(p, 'Skip 2 min').click();
    await see(p, /Escalated to Marcus Lee/);
    await main(p).getByRole('button', { name: 'Acknowledge', exact: true }).first().click();
    await btn(p, 'Close alert').click();
    await main(p).getByRole('textbox').first().fill('Checked on site.');
    await btn(p, 'Save and close').click();
    await see(p, 'Checked on site.');
  }),

  check('a switched-off alert texts nobody', desk, async (p) => {
    await go(p, '/vehicles/bus-21');
    await main(p).getByRole('switch', { name: /Temperature Sensor/ }).click();
    await btn(p, 'Trip heat sensor').click();
    await p.getByRole('alert').getByText('Temperature alerts are off').waitFor();
  }),

  check('refresh keeps the story, Reset clears it', desk, async (p) => {
    await btn(p, 'Trip heat sensor').click(); await see(p, 'High heat detected');
    await p.reload(); await see(p, 'High heat detected');
    await btn(p, 'Reset').click(); await go(p, '/alerts'); await see(p, 'Nothing needs attention right now.');
  }),

  check('every screen fits a phone', phone, async (p, shot) => {
    for (const r of ['/signup', '/activate', '/activate/test', '/vehicles', '/vehicles/bus-08', '/alerts', '/alerts/a-1041', '/status', '/vehicles/nope', '/alerts/nope']) {
      await go(p, r); await p.waitForTimeout(200); await noSideScroll(p);
      if ((await p.locator('h1').count()) !== 1) throw new Error(`${r} has ${await p.locator('h1').count()} h1`);
      await shot(`fit${r.replace(/\//g, '-')}`);
    }
  }),
]);
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
