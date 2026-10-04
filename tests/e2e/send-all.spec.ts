import { expect, test } from '@playwright/test';

test('Send All reproduces the Working State on the Virtual Pedal and makes it In Sync', async ({ page }) => {
  await page.goto('/');
  const connection = page.getByRole('region', { name: 'Connection' });
  const editor = page.getByRole('region', { name: 'Editor' });
  const pedal = page.getByRole('region', { name: 'Virtual Pedal' });
  const log = pedal.getByRole('log');
  const syncStatus = connection.getByLabel('Sync Status');

  await expect(syncStatus).toHaveText('Possibly Stale');
  await expect(connection.getByLabel('Send All on connect')).toBeChecked();

  // The Virtual Pedal listens on MIDI channel 2, so edits on 5 leave it behind the editor.
  await connection.getByLabel('MIDI channel').selectOption('5');
  await editor.getByRole('switch', { name: 'L Swap' }).click();
  await editor.getByRole('group', { name: 'Routing' }).getByRole('radio', { name: 'L+R' }).check();
  await editor.getByRole('button', { name: 'L Footswitch' }).click();
  await editor.getByRole('slider', { name: 'Mix' }).press('ArrowUp');
  await expect(syncStatus).toHaveText('Possibly Stale');
  await connection.getByLabel('MIDI channel').selectOption('2');

  await expect(pedal.getByLabel('Mix')).toHaveText('64');
  await expect(pedal.getByLabel('Left LED')).toHaveText('Off');

  await connection.getByRole('button', { name: 'Send All' }).click();

  await expect(syncStatus).toHaveText('In Sync');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 103 = 127 → L Footswitch → on');
  await expect(pedal.getByLabel('Mix')).toHaveText('65');
  await expect(pedal.getByLabel('Routing')).toHaveText('L+R');
  await expect(pedal.getByLabel('Left LED')).toHaveText('On');
  await expect(pedal.getByLabel('Left Channel')).toHaveText(
    (await editor.getByRole('heading', { name: /^LEFT ·/ }).textContent())!,
  );

  // A single edit keeps the status it found.
  await editor.getByRole('slider', { name: 'Blend' }).press('ArrowUp');
  await expect(log.getByRole('listitem').last()).toHaveText('CC 18 = 65 → Blend');
  await expect(syncStatus).toHaveText('In Sync');
});
