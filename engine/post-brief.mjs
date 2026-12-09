// Pure: the one brief Claude reads when a patron's visit is accepted (Q3.4), and its answer checked.
import { patron } from './rules.mjs';

/** X intent link that opens the composer (Q3.6). A quote carries the quoted post's link; nothing posts by itself. */
export const postIntent = (text, quoteUrl) =>
  `https://x.com/intent/post?text=${encodeURIComponent(text)}${quoteUrl ? `&url=${encodeURIComponent(quoteUrl)}` : ''}`;

const postUrl = (p) => `https://x.com/${p.author}/status/${p.id}`;

/** @returns {string} the brief for one post of this patron's type only. */
export function postBrief({ patronId, voice = '', facts = [], learnings = [], pool = [] }) {
  const p = patron(patronId);
  const lines = [
    `Draft ONE X post of type "${p.type}" for the player.`,
    `Rule: ${p.rule}`,
    'Voice:',
    voice,
    ...(facts.length ? ['Facts you may use (never invent others):', ...facts.map((f) => `- ${f}`)] : []),
    ...(learnings.length ? ['Learned:', ...learnings.slice(-5).map((l) => `- ${l}`)] : []),
  ];
  if (p.type === 'quote')
    lines.push('Pool posts:', ...pool.slice(0, 3).map((x) => `- ${x.id} @${x.author}: ${x.text}`));
  const extra =
    { image: ', "shot"', quote: ', "quote"', video: ', "hook", "beats"', article: ', "title", "outline"' }[p.type] ??
    '';
  lines.push(`Answer with JSON only: {"draft", "confidence"${extra}}. Under 280 characters for the draft.`);
  return lines.join('\n');
}

/** Claude's answer as a post quest, or null when it is unusable. */
export function postQuest(answer, patronId, pool = []) {
  const p = patron(patronId);
  const draft = String(answer?.draft ?? '').trim();
  if (!draft || draft.length > 280) return null;
  const quoted = p.type === 'quote' ? pool.find((x) => x.id === String(answer.quote)) : null;
  if (p.type === 'quote' && !quoted) return null;
  const keep = ['shot', 'hook', 'beats', 'title', 'outline'].filter((k) => answer[k] != null);
  return {
    type: p.type,
    draft,
    confidence: Number(answer.confidence) || 0,
    ...Object.fromEntries(keep.map((k) => [k, answer[k]])),
    ...(quoted ? { quote: quoted.id, quoteUrl: postUrl(quoted) } : {}),
    intentUrl: postIntent(draft, quoted && postUrl(quoted)),
  };
}
