import { expect, test, type Browser, type Page } from '@playwright/test';
import { handleSync, type SyncRecord } from '../src/sync/server';
import { addParty } from './helpers';

// Two "devices" (separate browser contexts) sharing an in-memory stand-in
// for the Netlify sync function.
test.use({ serviceWorkers: 'block' });

async function device(browser: Browser, records: Map<string, SyncRecord>, group: string): Promise<Page> {
  const context = await browser.newContext({ ...test.info().project.use, serviceWorkers: 'block' });
  await context.route('**/api/sync/**', async (route) => {
    const req = route.request();
    const group = decodeURIComponent(new URL(req.url()).pathname.split('/').pop()!);
    const res = await handleSync(new Request(req.url(), { method: req.method(), body: req.postData() ?? undefined }), group, {
      get: async (g) => records.get(g) ?? null,
      set: async (g, r) => void records.set(g, r),
    });
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() });
  });
  const page = await context.newPage();
  await page.goto(`./#/g/${group}`);
  await expect(page.getByRole('heading', { name: 'Outpost Phase' })).toBeVisible();
  return page;
}

const openSettings = (page: Page) => page.getByRole('button', { name: 'Log', exact: true }).click();

test('pushes the party from one device and pulls it on another, flagging conflicts', async ({ browser }) => {
  const records = new Map<string, SyncRecord>();
  const a = await device(browser, records, 'slayers');
  const b = await device(browser, records, 'slayers');

  await addParty(a, [['Ann', 'Drifter']]);
  await openSettings(a);
  await expect(a.getByTestId('sync-status')).toHaveText('Not synced on this device yet.');
  await a.getByRole('button', { name: 'Push to sync' }).click();
  await expect(a.getByRole('status')).toHaveText('✓ Pushed.');
  await expect(a.getByTestId('sync-status')).toContainText('Matches the last sync');

  // Device B starts its own party under the same name: pushing warns instead of overwriting.
  await addParty(b, [['Bob', 'Blinkblade']]);
  await openSettings(b);
  b.once('dialog', (d) => {
    expect(d.message()).toContain('already has synced data');
    void d.dismiss();
  });
  await b.getByRole('button', { name: 'Push to sync' }).click();
  await expect(b.getByRole('status')).toHaveText('Nothing pushed.');

  // Pulling replaces B's party with A's, after a confirmation.
  b.once('dialog', (d) => void d.accept());
  await b.getByRole('button', { name: 'Pull from sync' }).click();
  await expect(b.getByRole('status')).toHaveText('✓ Pulled.');
  await b.getByRole('button', { name: 'Party', exact: true }).click();
  await expect(b.getByLabel('Character name', { exact: true })).toHaveCount(1);
  await expect(b.getByLabel('Character name', { exact: true }).first()).toHaveValue('Ann');
});

test('explains that the default group does not sync', async ({ page }) => {
  await page.goto('./');
  await openSettings(page);
  await expect(page.getByText('Pick a group name above')).toBeVisible();
});
