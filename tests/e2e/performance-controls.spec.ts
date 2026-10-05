import { expect, test } from '@playwright/test';

test('Space taps tempo, except while a control that uses Space has focus', async ({ page }) => {
  await page.goto('/');
  const tempo = page.getByRole('region', { name: 'Tempo' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');

  await page.locator('body').click({ position: { x: 1, y: 1 } });
  await page.keyboard.press('Space');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 93 = 127 → Tap Tempo');
  await page.keyboard.press('Space');
  await expect(log.getByRole('listitem')).toHaveCount(2);
  await expect(tempo.getByLabel('BPM')).not.toHaveText(/—/);

  await tempo.getByLabel('L Subdivision').focus();
  await page.keyboard.press('Space');
  await expect(log.getByRole('listitem')).toHaveCount(2);

  // A button clicked with the mouse keeps focus, but Space still taps rather than pressing it again.
  await tempo.getByRole('button', { name: 'Random L Mode' }).click();
  await page.keyboard.press('Space');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 93 = 127 → Tap Tempo');
  await expect(log.getByRole('listitem')).toHaveCount(4);

  // Reached from the keyboard, a button keeps Space for itself.
  await tempo.getByRole('button', { name: 'Random R Mode' }).focus();
  await page.keyboard.press('Space');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 113 = 127 → Random R Mode');
});

test('Expression sends CC 100', async ({ page }) => {
  await page.goto('/');
  const tempo = page.getByRole('region', { name: 'Tempo' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');

  await tempo.getByRole('slider', { name: 'Expression' }).fill('90');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 100 = 90 → Expression');
  await expect(tempo.getByText('90', { exact: true })).toBeVisible();
});

test('a pedal Random trigger makes the Sync Status Unknown and hides only the affected Mode', async ({ page }) => {
  await page.goto('/');
  const tempo = page.getByRole('region', { name: 'Tempo' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');
  const syncStatus = page.getByRole('banner').getByLabel('Sync Status');
  const left = page.getByRole('region', { name: /^LEFT ·/ });
  const right = page.getByRole('region', { name: /^RIGHT ·/ });

  await tempo.getByRole('button', { name: 'Random L Mode' }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 112 = 127 → Random L Mode');
  await expect(syncStatus).toHaveText('Unknown');
  await expect(left.getByText(/Mode: unknown/)).toBeVisible();
  await expect(right.getByText(/Mode: unknown/)).toHaveCount(0);

  await tempo.getByRole('button', { name: 'Random Both Modes' }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 114 = 127 → Random Both Modes');
  await expect(right.getByText(/Mode: unknown/)).toBeVisible();

  await page.getByRole('banner').getByRole('button', { name: 'Send All' }).click();
  await expect(syncStatus).toHaveText('In Sync');
  await expect(page.getByText(/Mode: unknown/)).toHaveCount(0);
});

test('Clock Listen is a Tempo control that sends CC 51', async ({ page }) => {
  await page.goto('/');
  const tempo = page.getByRole('region', { name: 'Tempo' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');

  await tempo.getByRole('button', { name: /Clock Listen/ }).click();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 51 = 127 → Clock Listen → on');
  await expect(tempo.getByRole('button', { name: /Clock Listen/ })).toHaveAttribute('aria-pressed', 'true');
});
