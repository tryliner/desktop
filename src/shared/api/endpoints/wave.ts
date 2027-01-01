import { call } from "../call";
import { rememberRadioOrigin } from "../radioOrigin";
import { withCatalogTracks } from "../catalogTracks";
import type { ApiQuery, ApiResponse } from "@/shared/contracts";

export type WaveBatch = ApiResponse<"GET /v1/me/wave">;
export type WaveStyle = ApiResponse<"GET /v1/me/wave/styles">["items"][number];
export type WaveDiscovery = NonNullable<
  ApiQuery<"GET /v1/me/wave">
>["discovery"] &
  string;

export type WaveLanguage = "en" | "ru" | "es" | "fr";

export interface WaveOptions {
  k?: number;
  exclude?: string[];
  style?: string | null;
  discovery?: WaveDiscovery;
  artists?: string[];
  language?: WaveLanguage | "auto";
}

export type WaveChoice = Omit<WaveOptions, "k" | "exclude">;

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
    if (options?.artists?.length) query.artists = options.artists.join(",");
    if (options?.language && !options.artists?.length)
      query.language = options.language;
    if (options?.discovery && options.discovery !== "balanced") {
      query.discovery = options.discovery;
    }
    return call("GET /v1/me/wave", { query }, { timeoutMs: 20000 }).then(
      async (res) => {
        rememberRadioOrigin(
          res.items.map((item) => item.id),
          `wave:${res.batchId}`,
        );
        // the wave picks the tracks; what they are comes from the catalogs by id
        return { ...res, items: await withCatalogTracks(res.items) };
      },
    );
  },
};
