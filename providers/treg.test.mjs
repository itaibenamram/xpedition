import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detailTweet, followerCount, followerHandles, payload, resultsCall, tweets } from './treg.mjs';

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

test('Q5.1 one from:/to: search reads replies with their conversation and views; a pasted link reads its detail', () => {
  const call = resultsCall('me', new Date('2026-12-09T10:00:00Z'));
  assert.equal(call.params.keyword, 'from:me OR to:me since_time:1796810400');
  const t = {
    type: 'tweet',
    tweet_id: '9',
    screen_name: 'me',
    conversation_id: '5',
    created_at: 'Wed Dec 09 20:51:42 +0000 2026',
    views: '11',
    text: '@a hi',
  };
  const want = { id: '9', author: 'me', conv: '5', at: '2026-12-09T20:51:42.000Z', views: 11, text: '@a hi' };
  assert.deepEqual(tweets({ data: { timeline: [t, { type: 'cursor' }] } }), [want]);
  const d = {
    id: '9',
    status: 'active',
    author: { screen_name: 'me' },
    conversation_id: '5',
    created_at: t.created_at,
    views: '11',
    text: '@a hi',
  };
  assert.deepEqual(detailTweet({ data: d }, '9'), want);
  assert.deepEqual(detailTweet({ data: { ...d, status: 'deleted' } }, '9'), { id: '9', gone: true });
  assert.equal(detailTweet({ code: 500 }, '9'), null);
});
