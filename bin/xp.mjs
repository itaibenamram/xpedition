#!/usr/bin/env node
// xp: the round's I/O. Every decision lives in engine/; this file reads and writes the player's folder.
//   xp round  [--dir .] [--raw a.json b.json] [--followers f.json] [--cost 0.003] [--class builder] [--gained 0]
//                                                                                  rank the pool, pick skills, write brief.md
//   xp apply  [--dir .] drafts.json                                                lint drafts, add the round to save.json
//   xp settle [--dir .] <postId> posted|skipped [move]                             a Posted or Skip tap (move = index of the skill used)
//   xp sync   [--dir .] desk-quests.json                                           settle the desk's taps, print db ops for the latest round
// --now <ISO> pins the clock (tests).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assignSkills, brief } from '../engine/brief.mjs';
import { roundOps, unsettledTaps } from '../engine/desk.mjs';
import { normalize, rank } from '../engine/rank.mjs';
import { openQuests, settle, startRound } from '../engine/round.mjs';
import { DIFFICULTY, levelOf, POOL } from '../engine/rules.mjs';
import { newSave } from '../engine/score.mjs';
import { stats, unlockedSkills } from '../engine/stats.mjs';
import { followerHandles, searchCalls } from '../providers/treg.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const flags = {};
const args = [];
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith('--')) args.push(rest[i]);
  else {
    const key = rest[i].slice(2);
    const vals = [];
    while (rest[i + 1] && !rest[i + 1].startsWith('--')) vals.push(rest[++i]);
    flags[key] = vals;
  }
}
const dir = flags.dir?.[0] ?? '.';
const at = (...p) => join(dir, ...p);
const readJson = (f, fallback) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : fallback);
const readText = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');
const save = readJson(at('save.json'), newSave());
const write = (f, v) => writeFileSync(f, typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`);
const now = new Date(flags.now?.[0] ?? Date.now());
const size = () => DIFFICULTY[save.day?.difficulty ?? 'medium'].roundSize;
const out = (o) => console.log(JSON.stringify(o));

mkdirSync(at('cache'), { recursive: true });

if (cmd === 'round') {
  const poolFile = at('cache', 'pool.json');
  const pool = readJson(poolFile, null);
  const poolAgeMin = pool ? (now - Date.parse(pool.at)) / 60000 : Infinity;
  const fresh = poolAgeMin < POOL.refreshMin;
  const raw = flags.raw ?? [];
  if (!raw.length && !fresh) {
    const topics = readText(at('topics.md'))
      .split('\n')
      .map((l) => l.replace(/^[-*]\s*/, '').trim())
      .filter(Boolean);
    out({ need: 'fetch', calls: searchCalls(topics, now), save: 'cache/search-<n>.json' });
    process.exit(3);
  }
  const posts = raw.length ? raw.flatMap((f) => normalize(readJson(f))) : pool.posts;
  if (raw.length) write(poolFile, { at: now.toISOString(), posts });
  if (flags.followers) write(at('cache', 'followers.json'), followerHandles(readJson(flags.followers[0])));
  const seen = (save.rounds ?? []).flatMap((r) => r.quests.map((q) => q.postId));
  const n = size() - openQuests(save).length;
  const cls = flags.class?.[0] ?? 'builder';
  const st = stats(save, { followersGained: Number(flags.gained?.[0] ?? 0), now });
  const ranked =
    n > 0 ? rank(posts, { now, size: n, followers: readJson(at('cache', 'followers.json'), []), seen }) : [];
  const picked = assignSkills(ranked, unlockedSkills(cls, levelOf(save.xp), st));
  write(at('cache', 'round.json'), { posts: picked, searches: raw.length, costUsd: Number(flags.cost?.[0] ?? 0) });
  if (!picked.length) {
    out({
      round: 'empty',
      nextPoolMin: raw.length ? POOL.refreshMin : Math.ceil(POOL.refreshMin - poolAgeMin),
    });
    process.exit(0);
  }
  const learnings = readText(at('learnings.md'))
    .split('\n')
    .filter((l) => l.startsWith('- '))
    .map((l) => l.slice(2));
  write(at('brief.md'), brief({ posts: picked, cls, voice: readText(at('voice.md')), learnings: learnings.reverse() }));
  out({ round: 'ready', posts: picked.length, brief: 'brief.md', write: 'drafts.json' });
} else if (cmd === 'apply') {
  const pending = readJson(at('cache', 'round.json'));
  if (!pending) throw new Error('run xp round first');
  const result = startRound(save, {
    posts: pending.posts,
    drafts: readJson(args[0] ?? at('drafts.json')),
    size: size(),
    now,
    costUsd: pending.costUsd,
    searches: pending.searches,
  });
  write(at('save.json'), result.save);
  out({ round: result.round.n, quests: result.round.quests.length, rejected: result.rejected });
} else if (cmd === 'settle') {
  const [postId, status, move] = args;
  write(at('save.json'), settle(save, postId, status, now, Number(move ?? 0)));
  out({ settled: postId, status });
} else if (cmd === 'sync') {
  let next = save;
  const taps = unsettledTaps(save, args[0] ? readJson(args[0], []) : []);
  for (const t of taps) next = settle(next, t.postId, t.status, t.at ? new Date(t.at) : now, t.move);
  write(at('save.json'), next);
  write(at('cache', 'ops.json'), roundOps(next));
  out({ settled: taps.length, ops: 'cache/ops.json' });
} else {
  console.error(
    'usage: xp round | apply <drafts.json> | settle <postId> posted|skipped | sync <desk-quests.json>   (--dir <player folder>)',
  );
  process.exit(2);
}
