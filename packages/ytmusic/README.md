# @liner/ytmusic

A YouTube Music catalog client over InnerTube (the `WEB_REMIX` web client of music.youtube.com):
search, artists, albums, playlists, tracks and radio, in the shapes of the Liner api's `Track`
(unknown values are `null` or left out). Rows that show a play count carry it as `plays`.

No playback and no sign-in live here: the app passes them in.

```ts
import {
  createInnertubeRequest,
  createVisitorDataStore,
  createYouTubeMusic,
} from "@liner/ytmusic";

const visitor = createVisitorDataStore();
const request = createInnertubeRequest({
  visitorData: visitor.get,
  onSessionRejected: visitor.reset,
  // optional: authorization, onBehalfOfUser, userAgentHeader, fetch
});
const ytmusic = createYouTubeMusic({ request });

const artist = await ytmusic.getArtist("UClYV6hHlupm_S_ObS1W-DYw");
artist.tracks[0].plays; // 1600000000 ("1.6B plays")
```

In the app: `src/shared/youtube/innertube/innertubeClient.ts` (the transport with the visitor
session, the tv OAuth header and electron's user agent header) and `src/shared/youtube/catalog.ts`
(the catalog, with the signed-in account's own playlists).

## Layout

| Path                 | What                                                                                                                                                                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/client.ts`      | the transport: profiles (`WEB_REMIX_PROFILE`, `WEB_PROFILE`), one POST, `InnertubeError`                                                                                                                                            |
| `src/visitorData.ts` | visitor data from `sw.js_data`, kept 5.5 h                                                                                                                                                                                          |
| `src/catalog/`       | what the catalog asks: `catalog.ts` (the factory), `search.ts` + `ranking.ts`, `collections.ts` (albums, playlists), `channelUploads.ts`, `continuation.ts`                                                                         |
| `src/mappers/`       | InnerTube answer → model: `track.ts` (list rows), `search.ts` + `card.ts`, `artist.ts`, `collection.ts`, `queue.ts` (next / get_queue rows), `thumbnail.ts`, `text.ts` (runs), `plays.ts`, `monthlyListeners.ts`, `audioVariant.ts` |
| `src/types.ts`       | the model                                                                                                                                                                                                                           |
| `test/fixtures/`     | recorded answers (gzipped json) the mapper tests read                                                                                                                                                                               |

## When youtube changes something

- **Every request fails with 400** — `clientVersion` of `WEB_REMIX_PROFILE` is too old: copy the
  one music.youtube.com sends today (any `youtubei/v1/*` request, `context.client.clientVersion`).
- **A field comes out empty** — a renderer moved. Record the answer again (save the response body
  of the request from the browser's network tab, `gzip` it into `test/fixtures/<name>.json.gz`),
  run `pnpm vitest run packages/ytmusic`, and fix the mapper the failing test names.
- **Play counts** — `mappers/plays.ts` reads the english text of a row ("1.6B plays", "884M views",
  "1,234 plays"): every request asks `hl=en`, keep it that way. Song rows carry the count in their
  third flex column, video rows in the second, queue rows in the byline, the top result card in its
  subtitle. Playlists and radio from `next` show none for songs.
- **Search ranking** (which videos count as junk, what matches a query) is `catalog/ranking.ts`.

Tests: `pnpm vitest run packages/ytmusic` from the desktop root.
