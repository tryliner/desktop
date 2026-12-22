import { api, ApiError } from "@/shared/api";
import { isLocalTrackId } from "@/shared/media/local";
import type { Track } from "@/shared/types/track";

const BATCH_SIZE = 100;

export class QueuePlaylistSave {
  readonly tracks: readonly Track[];
  readonly localCount: number;
  playlistId: string | null = null;
  saved = 0;
  private cursor = 0;
  private uncertain = 0;
  private single = false;

  constructor(queue: readonly Track[]) {
    const catalog = queue.filter((track) => !isLocalTrackId(track.id));
    this.localCount = queue.length - catalog.length;
    this.tracks = catalog.map((track) => ({ ...track }));
  }

  async save(title: string): Promise<void> {
    if (!this.tracks.length || !title.trim()) return;
    this.playlistId ??= (await api.createPlaylist({ title: title.trim() })).id;
    const id = this.playlistId;
    if (this.uncertain) await this.reconcile(id);
    while (this.cursor < this.tracks.length) {
      const batch = this.tracks.slice(
        this.cursor,
        this.cursor + (this.single ? 1 : BATCH_SIZE),
      );
      this.uncertain = batch.length;
      if (this.single) {
        const track = batch[0];
        try {
          const result = await api.addPlaylistTrack(id, track.id);
          this.saved += result.added;
        } catch (error) {
          if (!(error instanceof ApiError && error.status === 409)) throw error;
        }
      } else {
        try {
          const result = await api.addPlaylistTracks(
            id,
            batch.map((t) => t.id),
          );
          this.saved += result.added;
        } catch (error) {
          if (!(error instanceof ApiError && [404, 405].includes(error.status)))
            throw error;
          this.single = true;
          this.uncertain = 0;
          continue;
        }
      }
      this.cursor += batch.length;
      this.uncertain = 0;
    }
  }

  private async reconcile(id: string): Promise<void> {
    const response = await api.readUserPlaylist(id);
    if (response.notModified) {
      this.uncertain = 0;
      return;
    }
    const added = response.items.slice(this.saved);
    const end = this.cursor + this.uncertain;
    for (const item of added) {
      const match = this.tracks
        .slice(this.cursor, end)
        .findIndex((candidate) => candidate.id === item.track.id);
      if (match < 0) break;
      this.cursor += match + 1;
      this.saved++;
    }
    this.uncertain = 0;
  }
}
