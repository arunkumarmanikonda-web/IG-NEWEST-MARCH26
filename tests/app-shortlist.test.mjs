import assert from 'node:assert/strict';
import test from 'node:test';
import {parseSelection} from '../lib/shortlist.mjs';

test('mobile handoff accepts a bounded list of unique public listing IDs only', () => {
  const a = '11111111-1111-1111-1111-111111111111';
  const b = '22222222-2222-2222-2222-222222222222';
  assert.deepEqual(parseSelection('#from-app='+a+','+b),[a,b]);
  for (const hash of [null, '#from-app=', '#from-app='+a+','+a, '#from-app='+a+',invalid',
      '#from-app='+a+'&next=/login', '#other='+a, '#from-app='+a.repeat(110)]) {
    assert.deepEqual(parseSelection(hash),[]);
  }
});
