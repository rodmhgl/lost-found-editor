import { expect, test } from '@playwright/test';

test('ALT is named after each Channel’s Effect and relabels when the Effect changes', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('region', { name: 'Editor' });
  const left = editor.getByRole('region', { name: /^LEFT ·/ });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');
  const lAlt = left.getByRole('slider', { name: 'L Alt' });

  // Modify at noon: no Effect, so ALT has no meaning yet.
  await expect(left.getByText('Alt', { exact: true })).toBeVisible();

  const modify = editor.getByRole('slider', { name: 'L Modify' });
  await modify.focus();
  for (let i = 0; i < 10; i++) await modify.press('ArrowDown');
  await expect(left.getByText('Diffusion', { exact: true })).toBeVisible();

  await page.getByRole('region', { name: 'Dip switches' }).getByRole('switch', { name: 'L Swap' }).click();
  await expect(left.getByText('Stability', { exact: true })).toBeVisible();

  await lAlt.press('ArrowUp');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 24 = 65 → L Alt');
});

test('Spread sends CC 32 positions and EQ double-click resets to noon', async ({ page }) => {
  await page.goto('/');
  const hidden = page.getByRole('region', { name: 'Hidden · Master' });
  const log = page.getByRole('region', { name: 'Virtual Pedal' }).getByRole('log');

  await hidden.getByRole('group', { name: 'Spread' }).getByRole('radio', { name: 'R only' }).check();
  await expect(log.getByRole('listitem').last()).toHaveText('CC 32 = 3 → Spread');

  const eq = page.getByRole('region', { name: 'Editor' }).getByRole('slider', { name: 'L EQ' });
  for (let i = 0; i < 5; i++) await eq.press('ArrowDown');
  await expect(eq).toHaveAttribute('aria-valuenow', '59');
  await eq.dblclick();
  await expect(eq).toHaveAttribute('aria-valuenow', '64');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 27 = 64 → L EQ');
});

test('each Channel’s Resonator Type sends its own CC and the Virtual Pedal shows it', async ({ page }) => {
  await page.goto('/');
  const hidden = page.getByRole('region', { name: 'Hidden · Master' });
  const pedal = page.getByRole('region', { name: 'Virtual Pedal' });
  const log = pedal.getByRole('log').getByRole('listitem');
  const left = hidden.getByRole('group', { name: 'L Resonator Type' });
  const right = hidden.getByRole('group', { name: 'R Resonator Type' });

  // Always shown, even with no Channel on 5B.
  await expect(left.getByRole('radio', { name: 'Clean' })).toBeChecked();
  await expect(right.getByRole('radio', { name: 'Clean' })).toBeChecked();

  await right.getByRole('radio', { name: 'Clipped' }).check();
  await expect(log.last()).toHaveText('CC 33 = 3 → R Resonator Type → Clipped');
  await left.getByRole('radio', { name: 'Hybrid' }).check();
  await expect(log.last()).toHaveText('CC 31 = 1 → L Resonator Type → Hybrid');

  await expect(pedal.getByLabel('Left Resonator Type')).toHaveText('Hybrid');
  await expect(pedal.getByLabel('Right Resonator Type')).toHaveText('Clipped');
});

test('the routing diagram shows Spill only in series', async ({ page }) => {
  await page.goto('/');
  const editor = page.getByRole('region', { name: 'Editor' });
  const hidden = page.getByRole('region', { name: 'Hidden · Master' });
  const diagram = editor.getByRole('img', { name: /^Routing:/ });

  await expect(diagram).toHaveAccessibleName('Routing: L→R (series)');
  await hidden.getByRole('slider', { name: 'Spill' }).press('ArrowUp');
  await expect(diagram).toHaveAccessibleName('Routing: L→R (series), Spill on');

  await editor.getByRole('group', { name: 'Routing' }).getByRole('radio', { name: 'L+R' }).check();
  await expect(diagram).toHaveAccessibleName('Routing: L+R (parallel)');
});
