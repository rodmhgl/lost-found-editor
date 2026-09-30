import { expect, test } from '@playwright/test';

test('L toggle, L Modify and L Swap relabel the Left Channel', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('region', { name: 'Editor' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');
  const leftHeader = editor.getByRole('heading', { name: /^LEFT ·/ });

  await editor.getByRole('group', { name: 'L Mode toggle' }).getByRole('radio', { name: '3', exact: true }).check();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 21 = 3 → L Mode toggle → Mode 3');
  await expect(leftHeader).toHaveText('LEFT · 3 Warp · No effect');

  const modify = editor.getByRole('slider', { name: 'L Modify' });
  await modify.focus();
  for (let i = 0; i < 26; i++) await modify.press('ArrowUp');
  await expect(modify).toHaveAttribute('aria-valuenow', '90');
  await expect(modify).toHaveAttribute('aria-valuetext', 'B · Depth 41%');
  await expect(leftHeader).toHaveText('LEFT · 3B Spectral Modulator');

  await editor.getByRole('switch', { name: 'L Swap' }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 74 = 127 → L Swap → Mode 6');
  await expect(leftHeader).toHaveText('LEFT · 6B Gen Lite');
  await expect(page.getByRole('region', { name: 'Virtual Pedal' }).getByLabel('Left Channel')).toHaveText(
    'LEFT · 6B Gen Lite',
  );
});
