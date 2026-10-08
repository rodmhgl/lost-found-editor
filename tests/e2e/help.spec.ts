import { expect, test } from '@playwright/test';

test('hovering a control shows its name, CC, value and meaning, following the Effect', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('region', { name: 'Editor' });
  const tip = page.getByRole('tooltip');
  const modify = editor.getByRole('slider', { name: 'L Modify' });

  await editor.getByRole('slider', { name: 'L Time' }).hover();
  await expect(tip).toContainText('L Time');
  await expect(tip).toContainText('CC 14');
  await expect(tip).toContainText('64 · 50%');
  await expect(tip).toContainText('Modify is at noon, so the Left Channel has no Effect.');

  // Left toggle position 1 with Modify above noon: 1B Useful Ambience.
  await modify.focus();
  for (let i = 0; i < 26; i++) await modify.press('ArrowUp');
  await expect(tip).toContainText('L Modify · Decay');
  await expect(tip).toContainText('90 · B · Decay 36%');
  await expect(modify).toHaveAttribute('aria-describedby', 'control-help');

  await editor.getByRole('button', { name: 'L Hold' }).hover();
  await expect(tip).toContainText('L Hold · Freeze');
  await expect(tip).toContainText('sustains it as a steady pad');

  // L Swap gives the Left Channel Modes 4–6: position 1 is now 4B Grain Tumbler.
  await page.getByRole('region', { name: 'Dip switches' }).getByRole('switch', { name: 'L Swap' }).click();
  await editor.getByRole('slider', { name: 'L Time' }).hover();
  await expect(tip).toContainText('L Time · Grain size');

  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
});

test('Help opens from the top bar and with ?, and the Effect browser covers all 12 Effects', async ({ page }) => {
  await page.goto('/');
  const drawer = page.getByRole('complementary', { name: 'Data' });
  const helpButton = page.getByRole('button', { name: 'Help ?' });

  await page.locator('body').press('?');
  await expect(helpButton).toHaveAttribute('aria-expanded', 'true');
  await expect(drawer.getByRole('tab', { name: 'Help' })).toHaveAttribute('aria-selected', 'true');

  const browser = drawer.getByRole('region', { name: 'Effect browser' });
  await expect(browser.getByRole('article')).toHaveCount(12);
  const tapeEcho = browser.getByRole('article', { name: '4A Tape Echo' });
  for (const term of ['TIME · Delay time', 'MODIFY · Feedback', 'ALT · Stability', 'Hold · Infinite']) {
    await expect(tapeEcho.getByRole('term').filter({ hasText: term })).toHaveCount(1);
  }

  await page.locator('body').press('?');
  await expect(helpButton).toHaveAttribute('aria-expanded', 'false');
  await helpButton.click();
  await expect(helpButton).toHaveAttribute('aria-expanded', 'true');
});

test('the Getting connected guide runs the MIDI channel wizard and switches to the Virtual Pedal', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Help ?' }).click();
  const drawer = page.getByRole('complementary', { name: 'Data' });
  await drawer.getByRole('button', { name: 'Getting connected' }).click();
  const guide = drawer.getByRole('region', { name: 'Getting connected' });

  await expect(guide.getByRole('heading', { name: 'Troubleshooting with the Virtual Pedal' })).toBeVisible();
  await expect(guide).toContainText('TRS');
  await expect(guide.getByRole('button', { name: 'Virtual Pedal selected' })).toBeDisabled();

  await guide.getByRole('button', { name: 'Set pedal’s MIDI channel…' }).click();
  const wizard = page.getByRole('dialog', { name: 'Set the pedal’s MIDI channel' });
  await expect(wizard).toBeVisible();
  await wizard.getByRole('button', { name: 'Cancel' }).click();
  await expect(wizard).toHaveCount(0);
});
