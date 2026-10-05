import { expect, test } from '@playwright/test';

test('Virtual Pedal LEDs follow the footswitch buttons', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('region', { name: 'Editor' });
  const pedal = page.getByRole('region', { name: 'Virtual Pedal' });
  const log = pedal.getByRole('log');
  const left = editor.getByRole('button', { name: 'L Footswitch' });
  const right = editor.getByRole('button', { name: 'R Footswitch' });

  await expect(pedal.getByLabel('Left LED')).toHaveText('Off');
  await expect(pedal.getByLabel('Right LED')).toHaveText('Off');

  await left.click();
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 103 = 127 → L Footswitch → on');
  await expect(pedal.getByLabel('Left LED')).toHaveText('On');
  await expect(pedal.getByLabel('Right LED')).toHaveText('Off');

  await right.click();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 102 = 127 → R Footswitch → on');
  await expect(pedal.getByLabel('Right LED')).toHaveText('On');

  await left.click();
  await expect(left).toHaveAttribute('aria-pressed', 'false');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 103 = 0 → L Footswitch → off');
  await expect(pedal.getByLabel('Left LED')).toHaveText('Off');
});

test('Routing toggle sends CC 22 and redraws the routing diagram; Blend follows it', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('region', { name: 'Editor' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');
  const routing = editor.getByRole('group', { name: 'Routing' });

  await expect(editor.getByRole('img', { name: /^Routing:/ })).toHaveAccessibleName('Routing: L→R (series)');
  await expect(editor.getByText('Blend = level of Right')).toBeVisible();

  await routing.getByRole('radio', { name: 'L+R' }).check();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 22 = 2 → Routing → L+R');
  await expect(editor.getByRole('img', { name: /^Routing:/ })).toHaveAccessibleName('Routing: L+R (parallel)');
  await expect(editor.getByText('Blend = L/R balance')).toBeVisible();

  await routing.getByRole('radio', { name: 'R→L' }).check();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 22 = 3 → Routing → R→L');
  await expect(editor.getByRole('img', { name: /^Routing:/ })).toHaveAccessibleName('Routing: R→L (series)');

  const blend = editor.getByRole('slider', { name: 'Blend' });
  await blend.focus();
  await blend.press('ArrowUp');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 18 = 65 → Blend');
});

test('Hold acts while pressed and is named after the Effect', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('region', { name: 'Editor' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');
  const hold = editor.getByRole('button', { name: 'L Hold' });

  const modify = editor.getByRole('slider', { name: 'L Modify' });
  await modify.focus();
  for (let i = 0; i < 10; i++) await modify.press('ArrowDown');
  await expect(hold).toContainText('Hold · Freeze');

  await hold.hover();
  await page.mouse.down();
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 105 = 127 → L Hold → Freeze on');
  await page.mouse.up();
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 105 = 0 → L Hold → Freeze off');

  await editor.getByRole('button', { name: 'R Hold' }).press('Space');
  await expect(log.getByRole('listitem').nth(-2)).toHaveText('CC 106 = 127 → R Hold → Hold on');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 106 = 0 → R Hold → Hold off');
});
