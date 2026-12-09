// Pure: the one page Claude reads per round. Everything Claude needs, nothing it doesn't.
import { SKILL_SLOTS, skill } from './rules.mjs';

const k = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n));

/** What a post is asking for, from its text: question, help, joke, else a take. */
export function kinds(text = '') {
  const out = [];
  if (text.includes('?')) out.push('question');
  if (/\b(how|help|stuck|recommend|tool|tools|anyone|best way)\b/i.test(text)) out.push('help');
  if (/\b(lol|lmao)\b|😂|🤣|💀/i.test(text)) out.push('joke');
  if (!out.length) out.push('take');
  return out;
}

/**
 * The 3 best-fit unlocked skills for one post, at least one from the class (Q1.8).
 * The ultimate is offered only when `ult` is true (once per round).
 */
export function pickSkills(post, unlocked, { ult = false } = {}) {
  const fit = kinds(post.text);
  const pool = unlocked.filter((s) => !s.ult || ult);
  const score = (s) => (s.ult ? 6 : 0) + (s.cls ? 2 : 0) + 3 * s.fits.filter((f) => fit.includes(f)).length;
  const ranked = pool.map((s, i) => ({ s, v: score(s), i })).sort((a, b) => b.v - a.v || a.i - b.i);
  const top = ranked.slice(0, SKILL_SLOTS).map((r) => r.s);
  if (!top.some((s) => s.cls)) {
    const best = ranked.find((r) => r.s.cls);
    if (best) top[top.length - 1] = best.s;
  }
  return top.map((s) => s.id);
}

/** Posts with their skills attached. The ultimate goes to the round's best-ranked post only. */
export const assignSkills = (posts, unlocked) =>
  posts.map((p, i) => ({ ...p, skills: pickSkills(p, unlocked, { ult: i === 0 }) }));

/**
 * @param {{ posts: { id: string, author: string, followers: number, ageMin: number, replies: number, pool: string, text: string, skills: string[] }[], voice: string, cls?: string, learnings?: string[], edits?: { draft: string, posted: string }[] }} input
 * @returns {string} brief.md
 */
export function brief({ posts, voice, cls = 'builder', learnings = [], edits = [] }) {
  const used = [...new Set(posts.flatMap((p) => p.skills))].map(skill);
  const lines = [
    `# Round brief: ${posts.length} posts, you play a ${cls}`,
    '',
    'For each post write one reply per listed skill into drafts.json:',
    '[{ "postId", "why", "moves": [{ "skill", "draft", "confidence" }] }]',
    'Each move follows its skill and is a truly different reply: no shared phrasing between moves.',
    'confidence 0-100 (75+ to show), why = one line. Use only facts from the voice file.',
    'No hashtags, no em dashes, 3-40 words, no two replies opening with the same two words.',
    '',
    '## Skills',
    ...used.map((s) => `- ${s.id}: ${s.rule}`),
    '',
    '## Voice',
    voice.trim(),
  ];
  if (learnings.length) lines.push('', '## Latest learnings', ...learnings.slice(0, 3).map((l) => `- ${l}`));
  if (edits.length)
    lines.push(
      '',
      '## How the player edited recent drafts',
      ...edits.slice(0, 3).map((e) => `- "${e.draft}" -> "${e.posted}"`),
    );
  lines.push('', '## Posts');
  for (const p of posts)
    lines.push(
      `- ${p.id} @${p.author} (${k(p.followers)}, ${p.ageMin}m, ${p.replies} replies, ${p.pool}) [${p.skills.join(', ')}]: ${p.text}`,
    );
  return `${lines.join('\n')}\n`;
}
