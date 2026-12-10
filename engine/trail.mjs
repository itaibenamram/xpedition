// Pure: the zone trail (flow 5). A zone runs from one boss rung to the next; only followers move the hero.
import { BOSSES, TRAIL } from './rules.mjs';

/**
 * The zone this follower count stands in (Q5.10): waypoints split it into 4 equal parts, rounded up,
 * and at 3 boss HP or less the hero is at the gate (Q5.14). Null once the ladder is cleared.
 */
export function trail(followers) {
  const i = BOSSES.findIndex((b) => followers < b.at);
  if (i < 0) return null;
  const from = i ? BOSSES[i - 1].at : 0;
  const { at: to, name, art } = BOSSES[i];
  const waypoints = Array.from({ length: TRAIL.parts - 1 }, (_, k) =>
    Math.ceil(from + ((to - from) * (k + 1)) / TRAIL.parts),
  );
  const hp = to - followers;
  return {
    zone: i + 1,
    from,
    to,
    boss: name,
    art,
    waypoints,
    at: followers,
    passed: waypoints.filter((w) => followers >= w).length,
    hp,
    gate: hp <= TRAIL.gateHp,
  };
}

/** The zone's felled enemies by type, elites counted apart (Q5.12). */
export const bestiary = (save, to) => save.bestiary?.[to] ?? {};

/** Count one felled enemy in its zone's bestiary. */
export function fell(save, zone, enemy) {
  const b = bestiary(save, zone);
  const t = b[enemy.type] ?? { n: 0, elite: 0 };
  const row = { n: t.n + 1, elite: t.elite + (enemy.elite ? 1 : 0) };
  return { ...save, bestiary: { ...save.bestiary, [zone]: { ...b, [enemy.type]: row } } };
}
