const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const { build, buildExpanded } = require('../js/kakezan-hissan-setsumei.js');

const appUrl = 'https://yggdrasilw-spec.github.io/suji-ninshiki/kakezan_hissan_setsumei.html';
const feedbackUrl = 'https://yggdrasilw-spec.github.io/sonohoka/edu-feedback/v1/';
const root = path.resolve(__dirname, '..');
const live = process.env.LIVE === '1';
const mock = 'export async function submit(payload) { window.sent.push(payload); if (window.sent.length === 1) throw Error("fixture"); }';
const cases = [['normal', '5', build], ['normal', '35', build], ['expanded', '35', buildExpanded]];

async function route(context) {
  await context.addInitScript(() => { window.sent = []; });
  await context.route('**/*', async (request) => {
    const url = new URL(request.request().url());
    if (url.href === feedbackUrl + 'transport.mjs') {
      return request.fulfill({ body: mock, contentType: 'text/javascript' });
    }
    if (url.origin !== new URL(appUrl).origin || request.request().method() !== 'GET') return request.abort();
    const [, repository, ...segments] = url.pathname.split('/');
    const file = segments.join('/');
    const appFile = repository === 'suji-ninshiki' &&
      (file === 'kakezan_hissan_setsumei.html' || /^js\/(?:pencil|kakezan)-[a-z-]+\.js$/.test(file));
    const feedbackFile = url.href.startsWith(feedbackUrl) && /^[a-z-]+\.mjs$/.test(segments.at(-1));
    if (!appFile && !feedbackFile) return request.abort();
    if (live) return request.continue();
    const local = appFile ? path.join(root, file) : path.join(process.env.FEEDBACK_ROOT, segments.at(-1));
    return request.fulfill({ path: local, contentType: file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8' });
  });
}

async function exercise(browser, width, mode, multiplier, buildModel) {
  const touch = width < 400;
  const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: touch, serviceWorkers: 'block' });
  try {
    await route(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(appUrl, { waitUntil: 'domcontentloaded' });
    const use = locator => touch ? locator.tap() : locator.press('Enter');
    await use(page.locator('#pencil-mode'));
    await page.locator('#calculation-mode').selectOption(mode);
    await page.locator('#a').fill('24');
    await page.locator('#b').fill(multiplier);
    await use(page.locator('#make'));
    const ids = buildModel('24', multiplier).steps.map(step => mode + '-' + step.reviewId);
    const trigger = page.getByRole('button', { name: '先生向け ご意見', exact: true });
    const dialog = page.getByRole('dialog');
    const expectStep = async id => assert.equal(await page.evaluate(() => window.eduTeacherContext().step), id);
    for (const [i, id] of ids.entries()) {
      await expectStep(id);
      if (i !== ids.length - 1) await use(page.locator('#next'));
    }

    // An app update during an open modal must preserve the already captured context.
    const matchingAction = mode === 'expanded' ? '-align-row-' : multiplier === '35' ? '-partial-row-' : '-multiply-row-';
    const reportedIndex = ids.findLastIndex(id => id.includes(matchingAction));
    assert(reportedIndex >= 0);
    for (let i = ids.length - 1; i > reportedIndex; i--) await use(page.locator('#prev'));
    await expectStep(ids[reportedIndex]);
    await use(trigger);
    await dialog.waitFor();
    await page.evaluate(() => document.querySelector('#next').click());
    await expectStep(ids[reportedIndex + 1]);
    await dialog.getByRole('textbox').fill('fixture only');
    await use(dialog.getByRole('button', { name: '送信', exact: true }));
    await use(dialog.getByRole('button', { name: '再試行', exact: true }));
    await dialog.getByText('ご意見を受け付けました。', { exact: true }).waitFor();
    await use(dialog.getByRole('button', { name: '閉じる', exact: true }));
    await dialog.waitFor({ state: 'hidden' });

    await use(trigger);
    await dialog.getByRole('textbox').fill('fixture only');
    await use(dialog.getByRole('button', { name: '送信', exact: true }));
    await dialog.getByText('ご意見を受け付けました。', { exact: true }).waitFor();
    const [original, retry, reopened] = await page.evaluate(() => window.sent);
    assert.deepEqual(retry, original);
    assert.notEqual(reopened.id, original.id);
    const marker = '[edu-teacher-review/v1] ';
    for (const [record, step] of [[original, ids[reportedIndex]], [reopened, ids[reportedIndex + 1]]]) {
      assert.ok(record.id);
      assert.equal(record.appId, 'edu-app-195');
      assert.equal(record.screenId, 'teacher-review');
      assert.equal(record.version, 'portfolio-review-195-48f051b');
      const [header, comment] = record.comment.split('\n');
      assert.ok(header.startsWith(marker));
      assert.equal(comment, 'fixture only');
      assert.deepEqual(JSON.parse(header.slice(marker.length)), {
        surface: 'portfolio-195', state: 'explanation', unit: 'column-explanation', step
      });
      const link = await page.evaluate(async record => {
        const { readTeacherReview } = await import('https://yggdrasilw-spec.github.io/sonohoka/edu-feedback/v1/teacher-context.mjs');
        return readTeacherReview(record).url;
      }, record);
      assert.equal(link, appUrl);
    }
    assert.deepEqual(errors, []);
    console.log(width, mode, '24x' + multiplier, ids.length, 'frames; snapshot and retry pass');
  } finally { await context.close(); }
}

(async () => {
  if (!live && !process.env.FEEDBACK_ROOT) throw Error('FEEDBACK_ROOT must point to the shared v1 modules for local tests');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [390, 1366]) {
      for (const [mode, multiplier, model] of cases) await exercise(browser, width, mode, multiplier, model);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
