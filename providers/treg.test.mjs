import assert from 'node:assert/strict';
import { test } from 'node:test';
import { followerCount, followerHandles, payload } from './treg.mjs';

const answer = { code: 200, data: { followers_count: 29, followers: [{ screen_name: 'a' }, { screen_name: 'b' }] } };

test('followers read through the connector envelope (the desk froze at 17 while X said 29)', () => {
  const viaConnector = [{ type: 'text', text: JSON.stringify({ call_id: 'c1', status: 200, body: answer }) }];
  const p = payload(viaConnector);
  assert.deepEqual(followerHandles(p), ['a', 'b']);
  assert.equal(followerCount(p), 29);
});

test('the bare answer and the cache-file shape still read', () => {
  assert.deepEqual(followerHandles(payload(answer)), ['a', 'b']);
  assert.deepEqual(followerHandles(payload({ payload: JSON.stringify(answer) })), ['a', 'b']);
});
