import { expect, test } from '@playwright/test';

test('Factory Reset sends nothing when cancelled, and CC 56 once confirmed', async ({ page }) => {
  await page.goto('/');
  const global = page.getByRole('region', { name: 'Global Settings' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');
  const confirm = page.getByRole('dialog', { name: 'Factory Reset' });

  await global.getByRole('button', { name: 'Factory Reset…' }).click();
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toHaveCount(0);

  await global.getByRole('button', { name: 'Factory Reset…' }).click();
  await page.keyboard.press('Escape');
  await expect(confirm).toHaveCount(0);
  await expect(log.getByRole('listitem')).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /MIDI Monitor/ })).toHaveText('MIDI Monitor');

  await global.getByRole('button', { name: 'Factory Reset…' }).click();
  await confirm.getByRole('button', { name: 'Erase everything' }).click();
  await expect(log.getByRole('listitem').last()).toHaveText(/^CC 56 = 127 → Factory Reset/);
  await expect(page.getByRole('banner').getByLabel('Sync Status')).toHaveText('Possibly Stale');
});

test('the MIDI channel wizard sets the pedal and the editor to the chosen MIDI channel', async ({ page }) => {
  await page.goto('/');
  const global = page.getByRole('region', { name: 'Global Settings' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');
  const wizard = page.getByRole('dialog', { name: 'Set the pedal’s MIDI channel' });

  await global.getByRole('button', { name: 'Set pedal’s MIDI channel…' }).click();
  await wizard.getByLabel('New MIDI channel').selectOption('5');
  await wizard.getByRole('button', { name: 'Next' }).click();
  await expect(wizard.getByText('hold down both footswitches', { exact: false })).toBeVisible();
  await wizard.getByRole('button', { name: 'It’s powered up' }).click();
  await wizard.getByRole('button', { name: 'Send PC 0 on CH 05' }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('PC 0 on MIDI channel 5 → MIDI channel set to 5');
  await wizard.getByRole('button', { name: 'Done' }).click();
  await expect(wizard).toHaveCount(0);

  await expect(page.getByRole('banner').getByLabel('MIDI channel')).toHaveValue('5');
  await expect(global.getByLabel('MIDI channel')).toHaveText('CH 05');
  await global.getByRole('button', { name: /Dry Kill/ }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 57 = 127 → Dry Kill → on');
});
