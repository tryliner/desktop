import { call } from "../call";
import { rememberRadioOrigin } from "../radioOrigin";
import { withCatalogTracks } from "../catalogTracks";
import { prefersOfficialAudio } from "@/shared/config/audioPrefsStore";
import { preferOfficialAudioTracks } from "@liner/ytmusic";
import type { ApiQuery, ApiResponse } from "@/shared/contracts";

export type WaveBatch = ApiResponse<"GET /v1/me/wave">;
export type WaveStyle = ApiResponse<"GET /v1/me/wave/styles">["items"][number];
export type WaveDiscovery = NonNullable<
  ApiQuery<"GET /v1/me/wave">
>["discovery"] &
  string;

export interface WaveOptions {
  k?: number;
  exclude?: string[];
  style?: string | null;
  discovery?: WaveDiscovery;
}

export const waveApi = {
  getWaveStyles(): Promise<WaveStyle[]> {
    return call("GET /v1/me/wave/styles", {}, { timeoutMs: 8000 }).then(
      (res) => res.items,
    );
  },

  getWave(options?: WaveOptions): Promise<WaveBatch> {
    const query: NonNullable<ApiQuery<"GET /v1/me/wave">> = {
      k: options?.k ?? 20,
    };
    if (options?.exclude?.length) query.exclude = options.exclude.join(",");
    if (options?.style) query.style = options.style;
    if (options?.discovery && options.discovery !== "balanced") {
      query.discovery = options.discovery;
    }
    return call("GET /v1/me/wave", { query }, { timeoutMs: 8000 }).then(
      async (res) => {
        rememberRadioOrigin(
          res.items.map((item) => item.id),
          `wave:${res.batchId}`,
        );
        // the wave picks the tracks; what they are comes from the catalogs by id
        const enriched = await withCatalogTracks(res.items);
        return {
          ...res,
          items: prefersOfficialAudio()
            ? preferOfficialAudioTracks(enriched)
            : enriched,
        };
      },
    );
  },
};
