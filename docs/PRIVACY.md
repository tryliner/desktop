# Privacy

What the Liner desktop app sends off your device, to whom, and when. This describes the
code in this repository. What the Liner server does with the data it receives is not
covered here.

If you change what the app sends, update this file in the same pull request.

## Summary

- **No telemetry, analytics or crash reporting.** The app has no code that sends any.
  The error screen's report is only copied to your clipboard when you
  click "Copy error details".
- **The music catalog is read directly from your device**, from YouTube Music and
  SoundCloud. The Liner server has no catalog of its own.
- **The Liner server gets what it needs for your account and its features:** sign-in,
  profile and friends, your library and playlists, what you played (for history and
  recommendations), lyrics lookups, radio, and searches for people and public playlists.
- **Your own audio files never leave the device.** Not the files, not their names or
  paths, not their tags (except to Discord, see below).
- **There is no hardware or device identifier.** Every id the app generates is a random
  UUID per request, per session or per sign-in.

## Liner server (`api.tryliner.fun`)

API requests carry:

- the access token, when you are signed in;
- the app version and your OS family (`windows`, `macos`, `linux`);
- a short-lived edge key that the server hands out to signed-in clients, and the server's
  cookies, including Cloudflare's `cf_clearance`.

The app does not sign requests and sends no user id, username or device id in headers.

What is sent, and when:

| Data                                                                                                                                                                                           | When                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Email and password; username and display name when signing up                                                                                                                                  | Signing in or up                                                                                |
| Profile fields you edit (username, display name, avatar, bio, visibility settings, profile layout)                                                                                             | Saving your profile                                                                             |
| Friend requests, hidden tracks or artists, notification state, connected accounts, share links you create                                                                                      | Using those features                                                                            |
| Liked tracks, saved albums, artists and playlists, with a snapshot (title, artists, album, cover URL, duration)                                                                                | Liking or saving                                                                                |
| Your playlists: title, description, visibility, cover image, tracks and their order                                                                                                            | Editing playlists                                                                               |
| **Play events**: track id, how long you listened, whether you finished or skipped, loops, backward seeks, where you played it from (playlist id, album, radio), play and listening session ids | When you switch tracks or stop, and when the app closes, if you listened for at least 3 seconds |
| **Lyrics**: the track id. Searching for other lyrics or reporting them also sends title, artist and duration                                                                                   | When a track starts and for the next one in the queue; when you search or report                |
| **Radio**: the seed track id and the ids to leave out. When the server has no radio and YouTube or SoundCloud is used instead, the app reports the reason and the track ids it got             | Playing radio                                                                                   |
| Your search query                                                                                                                                                                              | Searching, to find people and public playlists                                                  |
| Track id                                                                                                                                                                                       | Asking the server for a cached copy of a track, when signed in                                  |

Playlist imports from Spotify, Apple Music, Deezer, SoundCloud and YouTube run on your
device. The server receives only the finished playlist.

## YouTube and Google

The app talks to YouTube Music the way its web and TV clients do, from your own IP:

- **Visitor data** from `youtube.com` at launch, which Google uses as an anonymous
  session id.
- **Search queries**, album, artist and playlist pages, radio fallback, and video ids for
  playback.
- **Audio** from `googlevideo.com`, with a proof-of-origin token that a hidden YouTube
  page generates on your device.
- **Titles and artists** of tracks that need a YouTube match, during playlist imports and
  for SoundCloud tracks that fail to play.

If you sign in with your YouTube account (TV device-code sign-in):

- The app asks for access to your YouTube and YouTube Music account and paid content.
- Playback and the library sync run as your account, or as the brand channel you pick.
  Google can link what you play to your account.
- The tokens are stored in `userData/auth/youtube-session.json`, encrypted with the OS
  keychain when it is available. If it is not, they are stored unencrypted, readable only
  by your user.
- Your YouTube library is only read, to show it in Liner. It is not sent to the Liner
  server. The app does not like or rate anything on YouTube.
- **YouTube history**, only when you turn on Settings → YouTube → "Add plays to YouTube
  history" (off by default). After 3 seconds of a YouTube track, the app asks YouTube's
  player for that track as your account and sends the same stats pings YouTube's own
  players send: one that adds the track to your history, then the listened time every
  30 seconds, on pause, on seek and when the track changes. The pings carry the video id,
  a random playback id per play, the position, the track length and the time since the
  track started. Local files and SoundCloud tracks are never reported.
- **YouTube Music browser session**, only if you paste one in Settings → YouTube. The
  cookies go into a separate cookie store in the main process (Chromium encrypts it on
  disk) and are used only for the player request and the stats pings above, signed the
  way music.youtube.com signs them. "Remove session" deletes that store.
- Signing out revokes the token with Google.

## Other services

| Service                                                                                                                                                  | What it gets                                                                                               | When                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Discord** (local Discord app)                                                                                                                          | Track title, artist, album, cover URL, position, artist picture, and a "Listen on Liner" link to the track | While Rich Presence is on (it is on by default; turn it off in Settings → Discord). Local files show title and artist only, without the link or cover |
| **SoundCloud**                                                                                                                                           | Your search query, the SoundCloud link you paste, and stream requests                                      | Searching for tracks, and for SoundCloud links and tracks                                                                                             |
| **Spotify, Apple Music, Deezer**                                                                                                                         | The playlist link you paste, with an anonymous guest token                                                 | Importing a playlist                                                                                                                                  |
| **Google Fonts**                                                                                                                                         | Your IP and browser user agent                                                                             | At launch, to load the fonts                                                                                                                          |
| **Image hosts** (YouTube, Google, SoundCloud and the Liner server)                                                                                       | Requests for cover images                                                                                  | Showing covers                                                                                                                                        |
| **GitHub releases**                                                                                                                                      | Your IP and user agent                                                                                     | Update check 4 seconds after launch, and when you press "Check for updates"                                                                           |
| **Service status** (`raw.githubusercontent.com` and `cdn.jsdelivr.net`, the `tryliner/status` repository)                                                | Your IP and user agent                                                                                     | With the connectivity checks                                                                                                                          |
| **Connectivity checks** (`api`, `covers` and `link.tryliner.fun`; `ya.ru`, Google and YouTube `generate_204`; Cloudflare trace; a traceroute to the API) | Your IP                                                                                                    | When several requests fail in a row, or when you run the check. Results are shown only to you                                                         |

## Your own audio files

Files you add under "On this device" are copied into `userData/local-tracks/` and played
from there. Their id is a hash of the file content. The app never:

- uploads the files, their names or their paths;
- sends their tags to the Liner server or YouTube (no play events, lyrics lookups, radio,
  likes, playlist adds or share links for them);
- looks them up on YouTube to find a replacement.

The only place a local track's title and artist go is Discord Rich Presence, when it is
on.

## What stays on your device

- Search history, settings, the queue and the audio, cover and lyrics caches. See
  [STORAGE.md](./STORAGE.md).
- The error report on the crash screen, unless you copy it and send it yourself.
- In development builds only, `renderer.log` with the app's console output.
