import { expect, test } from '@playwright/test';

test('dragging Mix changes the Virtual Pedal decoded Mix and log', async ({ page }) => {
  await page.goto('/');
  const knob = page.getByRole('region', { name: 'Editor' }).getByRole('slider', { name: 'Mix' });
  const pedal = page.getByRole('region', { name: 'Virtual Pedal' });
  const pedalMix = pedal.getByLabel('Mix');
  const log = pedal.getByRole('log');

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
  await expect(log.getByRole('listitem').last()).toHaveText(`CC 15 = ${sent} → Mix`);
});
