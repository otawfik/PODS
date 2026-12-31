export interface ReactionSummary {
  /** Each emoji once, most used first. */
  emoji: string[];
  total: number;
  /** Your own reaction. */
  mine?: string;
}

/** What the little pill under a message shows; null when nobody reacted. */
export function summarizeReactions(
  reactions: Record<string, string> | undefined,
  uid: string,
): ReactionSummary | null {
  const all = Object.values(reactions ?? {});
  if (!all.length) return null;
  const counts = new Map<string, number>();
  for (const e of all) counts.set(e, (counts.get(e) ?? 0) + 1);
  return {
    emoji: [...counts].sort((a, b) => b[1] - a[1]).map(([e]) => e),
    total: all.length,
    mine: reactions?.[uid],
  };
}
