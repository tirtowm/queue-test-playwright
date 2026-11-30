import { expect, test } from '@playwright/test';
import { account, button, login } from './support/queue';
import { stationName } from './support/fixtures';
test('@pairing QV2-015 QV2-016 QV2-017 · persaingan, pemulihan, rotasi kode', async ({ page, browser }) => {
  test.skip(process.env.QUEUE_RUN_TRANSACTIONS !== 'true' || !stationName, 'Perlu station QA bebas dan transaksi aktif.');
  account('ADMIN'); await login(page, 'ADMIN');
  const station = page.locator('form[data-pairing]').filter({ has: page.getByText(stationName, { exact: true }) });
  await expect(station).toContainText('Device not paired'); await expect(station).toContainText('Belum ada token aktif');
  const kiosks = await Promise.all([browser.newPage(), browser.newPage()]);
  const token = station.locator('[data-active-code]');
  const code = async () => {
    await station.getByRole('button', { name: 'Issue or replace code' }).click(); await expect(token).not.toHaveText('Belum ada token aktif'); return (await token.innerText()).trim();
  };
  const connected = (p: typeof page) => p.getByText('Take a number', { exact: true }).or(p.getByText(/No counters are open/i)).first();
  const submit = async (p: typeof page, key: string) => { await p.getByLabel('Pairing code').fill(key); await button(p, 'Connect Ticket Station').click(); };
  try {
    const original = await code();
    await Promise.all(kiosks.map(async p => { await p.goto('/kios'); await submit(p, original); }));
    const paired = async () => Promise.all(kiosks.map(p => connected(p).isVisible()));
    await expect.poll(async () => (await paired()).filter(Boolean).length).toBe(1);
    const winner = (await paired()).indexOf(true), owner = kiosks[winner], other = kiosks[1 - winner];
    await expect(other.locator('body')).toContainText(/linked to another browser/i);
    await owner.context().setOffline(true); await owner.context().setOffline(false); await owner.reload();
    await expect(connected(owner)).toBeVisible();
    await expect(other.getByLabel('Pairing code')).toBeVisible();
    await station.getByRole('button', { name: 'Release device' }).click(); await page.reload(); await expect(station).toContainText('Device not paired');
    await other.goto('/kios'); await submit(other, original); await expect(connected(other)).toBeVisible();
    await station.getByRole('button', { name: 'Release device' }).click(); await page.reload(); await expect(station).toContainText('Device not paired');
    await station.getByRole('button', { name: 'Issue or replace code' }).click(); await expect(token).not.toHaveText(original);
    const replacement = (await token.innerText()).trim();
    await owner.goto('/kios'); await submit(owner, original); await expect(owner.getByLabel('Pairing code')).toBeVisible();
    await submit(owner, replacement); await expect(connected(owner)).toBeVisible();
  } finally {
    try {
      await page.reload(); if ((await station.innerText()).includes('Device paired')) await station.getByRole('button', { name: 'Release device' }).click();
      await station.getByRole('button', { name: 'Revoke code' }).click(); await page.reload(); await expect(station).toContainText('Belum ada token aktif');
      await expect(station).toContainText('Device not paired');
    } finally { await Promise.all(kiosks.map(p => p.close())); }
  }
});
