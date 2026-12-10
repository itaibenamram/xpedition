// Pure: the enemy each reply fights (flow 5). Its type is the post's kind, its HP the pool's, and X decides the fight.
import { kinds } from './brief.mjs';
import { ENEMY, skill } from './rules.mjs';

const HOUR = 3_600_000;

/** The four enemy types, one per post kind. */
export const TYPES = Object.freeze(['question', 'help', 'joke', 'take']);

/** The enemy a post sends (Q5.5): a reach-pool post is an elite. */
export function enemyOf(post) {
  const elite = post.pool === 'reach';
  return { type: kinds(post.text)[0], elite, hp: elite ? ENEMY.eliteHp : ENEMY.hp };
}

/** The enemy is weak to a skill whose fits hold its type (Q5.5). */
export const weakTo = (skillId, type) => !!skill(skillId)?.fits.includes(type);

/**
 * Where a quest's fight stands from fetched outcomes only (Q5.1): views are damage (x2 on a weakness),
 * an author reply is a Critical that fells it, a deleted or 48h-unfound reply retreats. Null without an enemy.
 */
export function fight(q, now = new Date()) {
  if (!q.enemy) return null;
  const o = q.out ?? {};
  const damage = (o.views ?? 0) * (q.weak ? ENEMY.weakX : 1);
  const crit = !!o.back;
  const lost = o.gone || (!o.reply && now - Date.parse(q.settledAt) >= ENEMY.retreatH * HOUR);
  const state = lost ? 'retreated' : crit || damage >= q.enemy.hp ? 'felled' : 'open';
  return { ...q.enemy, damage, crit, state };
}
