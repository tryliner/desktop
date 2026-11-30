# @liner/soundcloud

A SoundCloud client over the public api-v2 with the web player's client id: search, tracks,
artists, sets (albums and playlists), related-track radio, soundcloud.com links and playable
streams. Shapes match @liner/ytmusic; `playback_count` is `plays` (exact). Ids: `sc:<n>` tracks,
`sc_user_<n>` artists, `sc_playlist_<n>` sets.

```ts
import { createSoundCloud } from "@liner/soundcloud";

const soundcloud = createSoundCloud({
  // optional: fetch, clientId, downloadHls (aac / opus streams; without it only mp3 plays)
});
const hits = await soundcloud.search("delilah");
hits[0].track.plays; // 349594
const stream = await soundcloud.resolveStream("sc:1615805337");
```

In the app: `src/shared/media/soundcloud/index.ts` (one client for the whole app, hls downloads on
the app's workers in `soundcloudHls.ts`). Imports of likes and collections use `soundcloud.api`
directly.

## Layout

| Path                                                                             | What                                                                             |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `src/api.ts`, `src/clientId.ts`                                                  | api-v2 requests, the client id read from soundcloud.com's scripts                |
| `src/request.ts`                                                                 | json and listings, `SoundCloudCatalogError`                                      |
| `src/catalog.ts`                                                                 | artists, sets, tracks, radio                                                     |
| `src/search.ts`                                                                  | track search with what a search merge weighs (uploader, publisher artist, plays) |
| `src/resolveUrl.ts`                                                              | soundcloud.com and on.soundcloud.com links                                       |
| `src/stubs.ts`                                                                   | long sets list bare `{ id }` tracks: `/tracks?ids=` fills them                   |
| `src/stream.ts`, `src/track.ts`, `src/transcodings.ts`, `src/signedUrlExpiry.ts` | playable streams                                                                 |
| `src/mappers.ts`, `src/ids.ts`, `src/types.ts`                                   | api-v2 answer → model                                                            |
| `test/fixtures/`                                                                 | recorded answers (gzipped json)                                                  |

## When soundcloud changes something

- **Every request answers 401/403** — the client id rotated and the new one is not found: the
  `client_id` pattern or the script url pattern in `clientId.ts` no longer matches the web player.
- **A field comes out empty** — record the answer again (`api-v2.soundcloud.com/...?client_id=…`,
  `gzip` it into `test/fixtures/`), run `pnpm vitest run packages/soundcloud`, fix `mappers.ts`.
- **Streams** — `transcodings.ts` picks the transcoding (progressive mp3 first) and says why a
  track cannot play (`SoundCloudUnavailableError`).

Tests: `pnpm vitest run packages/soundcloud` from the desktop root.
