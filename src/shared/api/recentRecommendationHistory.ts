import { getAuthSession } from "./auth-session";

export class RecentRecommendationHistory {
  private owner: string | undefined;
  private times = new Map<string, number>();

  remember(owner: string | undefined, plays: { id: string; time: number }[]) {
    if (this.owner !== owner) this.times.clear();
    this.owner = owner;
    if (!owner) return;
    for (const { id, time } of plays) {
      if (id && Number.isFinite(time))
        this.times.set(id, Math.max(time, this.times.get(id) ?? 0));
    }
    this.times = new Map(
      [...this.times].sort((a, b) => b[1] - a[1]).slice(0, 32),
    );
  }

  recent(owner: string | undefined) {
    const cutoff = Date.now() - 3 * 86400000;
    return new Set(
      this.owner === owner && owner
        ? [...this.times].filter(([, time]) => time >= cutoff).map(([id]) => id)
        : [],
    );
  }
}

export const recommendationHistory = new RecentRecommendationHistory();

export const recommendationHistoryOwner = () => getAuthSession()?.user?.id;
