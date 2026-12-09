// Pure: the one page Claude reads per round. Everything Claude needs, nothing it doesn't.

const k = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n));

/**
 * @param {{ posts: import('./rank.mjs').Post[] & { pool: string, ageMin: number }[], voice: string, learnings?: string[], edits?: { draft: string, posted: string }[] }} input
 * @returns {string} brief.md
 */
export function brief({ posts, voice, learnings = [], edits = [] }) {
  const lines = [
    `# Round brief: ${posts.length} posts`,
    '',
    `Write one reply per post into drafts.json: [{ "postId", "draft", "confidence", "why", "shape" }].`,
    'confidence 0-100 (75+ to show), why = one line, shape = one word (story, stance, question, tip, quip).',
    'Use only facts from the voice file. No hashtags, no em dashes, 3-40 words.',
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
    lines.push(`- ${p.id} @${p.author} (${k(p.followers)}, ${p.ageMin}m, ${p.replies} replies, ${p.pool}): ${p.text}`);
  return `${lines.join('\n')}\n`;
}
