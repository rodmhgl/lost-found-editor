import { expect, test } from '@playwright/test';

test('the Data drawer opens from the top bar, stays open after a reload and closes', async ({ page }) => {
  await page.goto('/');
  const dataButton = page.getByRole('button', { name: /^Data/ });
  const drawer = page.getByRole('complementary', { name: 'Data' });

  await expect(dataButton).toHaveAttribute('aria-expanded', 'false');
  await dataButton.click();
  await page.getByRole('tab', { name: 'Slots' }).click();
  await expect(drawer.getByRole('tab', { name: 'Slots' })).toHaveAttribute('aria-selected', 'true');

  await page.reload();
  await expect(page.getByRole('button', { name: /^Data/ })).toHaveAttribute('aria-expanded', 'true');
  await expect(drawer.getByRole('tab', { name: 'Slots' })).toHaveAttribute('aria-selected', 'true');

  await drawer.getByRole('button', { name: 'Close Data drawer' }).click();
  await expect(page.getByRole('button', { name: /^Data/ })).toHaveAttribute('aria-expanded', 'false');
});

test('the MIDI Monitor shows outgoing messages newest first, one row per repeated CC', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Data/ }).click();
  await page.getByRole('tab', { name: /MIDI Monitor/ }).click();
  const drawer = page.getByRole('complementary', { name: 'Data' });
  await expect(drawer.getByText('Move a control to see outgoing messages.')).toBeVisible();

  const editor = page.getByRole('region', { name: 'Editor' });
  const mix = editor.getByRole('slider', { name: 'Mix' });
  await mix.press('ArrowUp');
  await mix.press('ArrowUp');
  // The drawer slides over the centre and Right Channel; the Left Channel stays in reach.
  await editor.getByRole('group', { name: 'L Mode toggle' }).getByRole('radio', { name: /^Position 2 ·/ }).check();

  const rows = drawer.getByRole('log', { name: 'Outgoing MIDI' }).getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(/CC\s*21\s*2\s*L Mode toggle · Position 2/);
  await expect(rows.nth(1)).toContainText(/CC\s*15\s*66\s*Mix/);

  await drawer.getByRole('button', { name: 'Clear' }).click();
  await expect(drawer.getByText('Move a control to see outgoing messages.')).toBeVisible();
});

test('the Parameters table edits values and ramp target dips', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Data/ }).click();
  const drawer = page.getByRole('complementary', { name: 'Data' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');

  await drawer.getByRole('slider', { name: 'Glue' }).press('PageUp');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 28 = 10 → Glue');
  await expect(page.getByRole('region', { name: 'Hidden · Master' }).getByRole('slider', { name: 'Glue' })).toHaveAttribute(
    'aria-valuenow',
    '10',
  );

  await drawer.getByRole('checkbox', { name: 'L Modify target' }).check();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 62 = 127 → L Modify target');
  await expect(page.getByRole('region', { name: 'Dip switches' }).getByRole('switch', { name: 'L Modify target' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});

test('recalling a Slot sends PC n; storing asks first, then sends everything and CC 111', async ({ page }) => {
  await page.goto('/');
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');
  const syncStatus = page.getByRole('banner').getByLabel('Sync Status');

  await page.getByRole('navigation', { name: 'Slots' }).getByRole('button', { name: /^Recall Slot 5 ·/ }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('PC 5 → recall Slot 5 → empty, nothing changes');
  await expect(syncStatus).toHaveText('Unknown');
  await expect(page.getByRole('region', { name: /^LEFT ·/ }).getByText(/Mode: unknown/)).toBeVisible();

  const store = page.getByRole('button', { name: 'Store to 05' });
  await store.click();
  await expect(log.getByRole('listitem').last()).toHaveText('PC 5 → recall Slot 5 → empty, nothing changes');
  await page.getByRole('button', { name: /Overwrite Slot 05\?/ }).click();

  await expect(log.getByRole('listitem').last()).toHaveText('CC 111 = 5 → stored in Slot 5');
  await expect(syncStatus).toHaveText('In Sync');
});

test('the Slots tab selects a Slot without recalling it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Data/ }).click();
  await page.getByRole('tab', { name: 'Slots' }).click();
  const drawer = page.getByRole('complementary', { name: 'Data' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');

  await drawer.getByRole('button', { name: 'Slot 2 · Toggle Left' }).click();
  await expect(drawer.getByText('Slot 02 · Toggle Left')).toBeVisible();
  await expect(log.getByRole('listitem')).toHaveCount(0);

  await drawer.getByRole('button', { name: 'Recall · PC 2' }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('PC 2 → recall Slot 2 → factory preset (not simulated), nothing changes');
});

test('Tap, subdivisions, Ramping and dips send their CCs', async ({ page }) => {
  await page.goto('/');
  const tempo = page.getByRole('region', { name: 'Tempo' });
  const dips = page.getByRole('region', { name: 'Dip switches' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');

  await tempo.getByRole('button', { name: /Tap/ }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 93 = 127 → Tap Tempo');
  await tempo.getByRole('button', { name: /Tap/ }).click();
  await expect(tempo.getByLabel('BPM')).not.toHaveText(/—/);

  await tempo.getByLabel('L Subdivision').selectOption({ label: 'half' });
  await expect(log.getByRole('listitem').last()).toHaveText('CC 53 = 9 → L Subdivision');

  await tempo.getByRole('button', { name: /Ramping/ }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 52 = 127 → Ramping');

  const sweep = dips.getByRole('switch', { name: 'Sweep' });
  await expect(sweep).toContainText('Sweep B');
  await sweep.click();
  await expect(sweep).toContainText('Sweep T');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 67 = 127 → Sweep');

  await dips.getByRole('switch', { name: 'Unsync' }).click();
  await expect(tempo.getByText('L/R unsynced')).toBeVisible();
});
