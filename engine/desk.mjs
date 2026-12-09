// Pure: what the desk's database holds, and what its taps mean. The desk is a Claude artifact (D-5).

/** Database writes that show the latest round on the desk. */
export function roundOps(save) {
  const round = save.rounds?.at(-1);
  if (!round) return [];
  const { quests, ...meta } = round;
  return [
    { op: 'set', path: `rounds/${round.n}`, data: { ...meta, quests: quests.map((q) => q.postId) } },
    ...quests.map((q) => ({ op: 'set', path: `quests/${q.postId}`, data: { ...q, round: round.n } })),
  ];
}

/** Taps the engine has not settled yet: quests the desk marks posted or skipped that are still open in the save. */
export function unsettledTaps(save, deskQuests) {
  const open = new Set(
    (save.rounds ?? [])
      .flatMap((r) => r.quests)
      .filter((q) => q.status === 'open')
      .map((q) => q.postId),
  );
  return deskQuests
    .filter((q) => open.has(q.postId) && (q.status === 'posted' || q.status === 'skipped'))
    .map((q) => ({ postId: q.postId, status: q.status, at: q.settledAt }));
}
