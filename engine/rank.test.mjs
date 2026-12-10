import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { normalize, rank } from './rank.mjs';

const search = JSON.parse(readFileSync(new URL('./fixtures/search.json', import.meta.url)));
const now = new Date('2026-12-09T10:00:00Z');
const posts = normalize(search);
const ids = (ps) => ps.map((p) => p.id);

test('normalize keeps tweets only and reads numbers', () => {
  assert.equal(posts.length, 9);
  assert.equal(posts[0].views, 4000);
  assert.equal(posts[0].createdAt, '2026-12-09T09:40:00.000Z');
});

test('Q1.2 no quest targets a follower, a past round post, or a post older than 60 minutes', () => {
  const picked = rank(posts, { now, size: 10, followers: ['My_Follower'], seen: ['107'] });
  assert.deepEqual(ids(picked).sort(), ['101', '102', '103', '109']);
  assert.ok(picked.every((p) => p.ageMin <= 60));
});

test('crypto, buried and stale posts never make the pool', () => {
  const picked = ids(rank(posts, { now, size: 20 }));
  for (const id of ['104', '105', '108']) assert.ok(!picked.includes(id), id);
});

test('reach posts rank by views per minute, follow posts fill their share', () => {
  const picked = rank(posts, { now, size: 5, followers: ['my_follower'], seen: ['107'] });
  assert.equal(picked[0].id, '101');
  assert.deepEqual(
    picked.map((p) => p.pool),
    ['reach', 'reach', 'follow', 'follow'],
  );
});

test('the round never holds more than its size', () => {
  assert.equal(rank(posts, { now, size: 2 }).length, 2);
});

test('skip words match whole words and cashtags only', () => {
  const base = { ...posts[0], id: 'x', bio: '' };
  const pass = rank([{ ...base, text: 'My method for shipping agents' }], { now, size: 5 });
  const skip = rank([{ ...base, text: 'Long $BTC into the close' }], { now, size: 5 });
  assert.equal(pass.length, 1);
  assert.equal(skip.length, 0);
});

test('normalize keeps the post as written: line breaks stay, runs of spaces fold', () => {
  const r = {
    data: {
      timeline: [
        {
          type: 'tweet',
          tweet_id: '1',
          screen_name: 'a',
          created_at: 'Wed Dec 09 09:40:00 +0000 2026',
          text: 'Line one  here\n\n\n\nLine   two\n',
        },
      ],
    },
  };
  assert.equal(normalize(r)[0].text, 'Line one here\n\nLine two');
});
