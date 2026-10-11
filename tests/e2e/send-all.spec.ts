import { expect, test } from '@playwright/test';

test('Send All reproduces the Working State on the Virtual Pedal and makes it In Sync', async ({ page }) => {
  await page.goto('/');
  const connection = page.getByRole('banner', { name: 'Connection' });
  const editor = page.getByRole('region', { name: 'Editor' });
  const pedal = page.getByRole('region', { name: 'Virtual Pedal' });
  const log = pedal.getByRole('log');
  const syncStatus = connection.getByLabel('Sync Status');

  await expect(syncStatus).toHaveText('Possibly Stale');
  await expect(connection.getByLabel('Send All on connect')).toBeChecked();

  // The Virtual Pedal listens on MIDI channel 2, so edits on 5 leave it behind the editor.
  await connection.getByLabel('MIDI channel').selectOption('5');
  await page.getByRole('region', { name: 'Dip switches' }).getByRole('switch', { name: 'L Swap' }).click();
  await editor.getByRole('group', { name: 'Routing' }).getByRole('radio', { name: 'L+R' }).check();
  await editor.getByRole('button', { name: 'L Footswitch' }).click();
  await editor.getByRole('slider', { name: 'Mix' }).press('ArrowUp');
  await editor.getByRole('slider', { name: 'Blend' }).press('ArrowDown');
  await editor.getByRole('group', { name: 'R Mode toggle' }).getByRole('radio', { name: /^Position 2 ·/ }).check();
  for (let i = 0; i < 10; i++) await editor.getByRole('slider', { name: 'R Modify' }).press('ArrowUp');
  await expect(syncStatus).toHaveText('Possibly Stale');
  await connection.getByLabel('MIDI channel').selectOption('2');

  await expect(pedal.getByLabel('Mix')).toHaveText('64');
  await expect(pedal.getByLabel('Left LED')).toHaveText('Off');

  await connection.getByRole('button', { name: 'Send All' }).click();

  await expect(syncStatus).toHaveText('In Sync');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 51 = 0 → Clock Listen → off');
  await expect(log.getByText('CC 103 = 127 → L Footswitch → on')).toBeVisible();
  await expect(log.getByText('CC 31 = 2 → L Resonator Type → Clean')).toBeVisible();
  await expect(log.getByText('CC 33 = 2 → R Resonator Type → Clean')).toBeVisible();
  await expect(pedal.getByLabel('Mix')).toHaveText('65');
  await expect(pedal.getByLabel('Routing')).toHaveText('L+R');
  await expect(pedal.getByLabel('Left LED')).toHaveText('On');
  await expect(pedal.getByLabel('Blend')).toHaveText('63');
  for (const [name, heading] of [['Left Channel', /^LEFT ·/], ['Right Channel', /^RIGHT ·/]] as const) {
    await expect(pedal.getByLabel(name)).toHaveText((await editor.getByRole('heading', { name: heading }).textContent())!);
  }

  // A single edit keeps the status it found.
  await editor.getByRole('slider', { name: 'Blend' }).press('ArrowUp');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 18 = 64 → Blend');
  await expect(syncStatus).toHaveText('In Sync');
});
