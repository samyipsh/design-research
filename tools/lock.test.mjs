import assert from 'node:assert/strict';
import test from 'node:test';
import { seal, unlock } from '../content/design/private/bundle.js';

test('two pages, fresh randomisation, wrong password and corrupted or incomplete download', async () => {
  const pages = [{ label: 'One', html: '<p>Red • blue</p>' }, { label: 'Two', html: '<p>Green</p>' }];
  const password = crypto.randomUUID();
  const first = await seal(pages, password);
  const next = await seal(pages, password);
  assert.notDeepEqual(first, next);
  assert.deepEqual(await unlock(next, password), pages);
  await assert.rejects(unlock(first, 'incorrect'));
  await assert.rejects(unlock(first.slice(0, 15), password));
  await assert.rejects(unlock(first.slice(0, -1), password));
  first[32] ^= 1;
  await assert.rejects(unlock(first, password));
});
