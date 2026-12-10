// Test helper: a round whose listed moves already hold their drafts, as if each card had been lifted (flow 6).
import { setDraft, startRound } from '../round.mjs';

/** `drafts` = [{ postId, draft } | { postId, moves: [{ skill, draft }] }]. Only drafted posts join the round. */
export function drafted(save, { posts, drafts, ...opts }) {
  const moves = (d) => d.moves ?? [{ skill: 'answer', draft: d.draft }];
  const hands = drafts
    .map((d) => ({ d, p: posts.find((x) => x.id === d.postId) }))
    .filter((x) => x.p)
    .map(({ d, p }) => ({ ...p, skills: moves(d).map((m) => ({ skill: m.skill })) }));
  let { save: next } = startRound(save, { posts: hands, ...opts });
  const rejected = [];
  for (const d of drafts)
    moves(d).forEach((m, i) => {
      const r = setDraft(next, d.postId, i, m.draft);
      next = r.save;
      if (r.why.length) rejected.push({ postId: d.postId, why: r.why });
    });
  return { save: next, round: next.rounds.at(-1), rejected };
}
