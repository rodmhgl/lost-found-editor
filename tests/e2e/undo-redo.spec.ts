import { expect, test } from '@playwright/test';

test('undo returns the Virtual Pedal to the value before a knob drag, and redo restores it', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('region', { name: 'Editor' });
  const knob = editor.getByRole('slider', { name: 'Mix' });
  const pedalMix = page.getByRole('region', { name: 'Virtual Pedal' }).getByLabel('Mix');

  await expect(pedalMix).toHaveText('64');
  const box = (await knob.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 60, { steps: 6 });
  await page.mouse.up();
  const dragged = (await knob.getAttribute('aria-valuenow'))!;
  expect(Number(dragged)).toBeGreaterThan(64);
  await expect(pedalMix).toHaveText(dragged);

  // The whole drag is one step.
  await page.keyboard.press('ControlOrMeta+z');
  await expect(knob).toHaveAttribute('aria-valuenow', '64');
  await expect(pedalMix).toHaveText('64');

  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(knob).toHaveAttribute('aria-valuenow', dragged);
  await expect(pedalMix).toHaveText(dragged);
});

test('undo steps back one Working State edit at a time and leaves Global Settings alone', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('region', { name: 'Editor' });
  const pedalBlend = page.getByRole('region', { name: 'Virtual Pedal' }).getByLabel('Blend');
  const blend = editor.getByRole('slider', { name: 'Blend' });
  const dryKill = page.getByRole('region', { name: 'Global Settings' }).getByRole('button', { name: /Dry Kill/ });

  await blend.press('ArrowUp');
  await blend.press('ArrowUp');
  await dryKill.click();
  await expect(dryKill).toHaveAttribute('aria-pressed', 'true');
  await expect(pedalBlend).toHaveText('66');

  await page.keyboard.press('ControlOrMeta+z');
  await expect(pedalBlend).toHaveText('65');
  await expect(dryKill).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(pedalBlend).toHaveText('64');
  await expect(blend).toHaveAttribute('aria-valuenow', '64');
  await expect(dryKill).toHaveAttribute('aria-pressed', 'true');
});
