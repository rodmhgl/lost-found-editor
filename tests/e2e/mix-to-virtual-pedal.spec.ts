import { expect, test, type Page } from '@playwright/test';

function locate(page: Page) {
  const editor = page.getByRole('region', { name: 'Editor' });
  const pedal = page.getByRole('region', { name: 'Virtual Pedal' });
  return {
    knob: editor.getByRole('slider', { name: 'Mix' }),
    value: editor.getByRole('button', { name: 'Type Mix value' }),
    pedal,
    pedalMix: pedal.getByLabel('Mix'),
    log: pedal.getByRole('log'),
  };
}

test('dragging Mix changes the Virtual Pedal decoded Mix and log', async ({ page }) => {
  await page.goto('/');
  const { knob, pedalMix, log } = locate(page);

  await expect(pedalMix).toHaveText('64');
  await expect(log.getByRole('listitem')).toHaveCount(0);

  const box = (await knob.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 60, { steps: 6 });
  await page.mouse.up();

  const sent = await knob.getAttribute('aria-valuenow');
  expect(Number(sent)).toBeGreaterThan(64);
  await expect(pedalMix).toHaveText(sent!);
  // The whole drag is one log entry, newest first.
  await expect(log.getByRole('listitem')).toHaveCount(1);
  await expect(log.getByRole('listitem').first()).toContainText(`CC 15 = ${sent} → Mix`);
});

test('Mix responds to the keyboard, typing an exact value and double-click reset', async ({ page }) => {
  await page.goto('/');
  const { knob, value, pedalMix } = locate(page);

  await knob.focus();
  await page.keyboard.press('End');
  await expect(knob).toHaveAttribute('aria-valuenow', '127');
  await expect(knob).toHaveAttribute('aria-valuetext', '127 of 127, toward wet');
  await page.keyboard.press('PageDown');
  await expect(knob).toHaveAttribute('aria-valuenow', '117');

  await value.click();
  const input = page.getByRole('textbox', { name: 'Mix value' });
  await input.fill('30');
  await input.press('Enter');
  await expect(knob).toHaveAttribute('aria-valuenow', '30');
  await expect(pedalMix).toHaveText('30');

  await knob.dblclick();
  await expect(knob).toHaveAttribute('aria-valuenow', '64');
  await expect(pedalMix).toHaveText('64');
});

test('the Virtual Pedal log clears, and the panel collapses on demand', async ({ page }) => {
  await page.goto('/');
  const { knob, pedal, log } = locate(page);

  await knob.focus();
  await page.keyboard.press('Home');
  await expect(log.getByRole('listitem')).toHaveCount(1);
  const clear = pedal.getByRole('button', { name: 'Clear' });
  await clear.click();
  await expect(log.getByRole('listitem')).toHaveCount(0);

  const toggle = pedal.getByRole('button', { name: 'Hide' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(clear).toBeHidden();
  await pedal.getByRole('button', { name: 'Show' }).click();
  await expect(clear).toBeVisible();
});
