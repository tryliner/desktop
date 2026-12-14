# Privacy

What the Liner desktop app sends off your device, to whom, and when. This describes the
code in this repository. What the Liner server does with the data it receives is not
covered here.

If you change what the app sends, update this file in the same pull request.

## Summary

- **No telemetry, analytics or crash reporting.** The app has no code that sends any.
  The error screen's report is only copied to your clipboard when you
  click "Copy error details".
- **Searches and the music catalog go to YouTube Music directly from your device.** The
  Liner server is asked only when that fails.
- **The Liner server gets what it needs for your account:** sign-in, your library and
  playlists, what you played (for history and recommendations), lyrics lookups and an
  online heartbeat.
- **There is no hardware or device identifier.** Every id the app generates is a random
  UUID per request, per session or per sign-in.

## Liner server (`api.tryliner.fun`)

Every request carries:

- the access token, when you are signed in;
- your user id and username (`x-user-id`, `x-user-name`);
- the app version and your OS family (`windows`, `macos`, `linux`);
- a random request id;
- the id of the track playing now (`x-session-id`). Local files are left out.

What is sent, and when:

| Data                                                                                                                                                                                                               | When                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Email and password; username and display name when signing up                                                                                                                                                      | Signing in or up                                                            |
| Profile fields you edit (username, display name, avatar, bio, visibility settings)                                                                                                                                 | Saving your profile                                                         |
| Liked tracks, saved albums, artists and playlists, with a snapshot (title, artists, album, cover URL, duration)                                                                                                    | Liking or saving                                                            |
| Your playlists: title, description, visibility, tracks and their order                                                                                                                                             | Editing playlists                                                           |
| **Play events**: track id and snapshot, how long you listened, whether you finished or skipped, loops, backward seeks, where you played it from (playlist id, album, radio), random play and listening session ids | After 3 seconds of listening, on every track change and when the app closes |
| **Lyrics lookups**: track id, title, first artist, duration                                                                                                                                                        | When a track starts, and for the next track in the queue                    |
| **Heartbeat**: username, display name, app version, OS family. **No email.**                                                                                                                                       | Every 60 seconds (the server may set 15 to 300) while signed in             |
| Search query, catalog id or radio seed with your last 20 queue ids                                                                                                                                                 | Only when the same request to YouTube failed                                |
| YouTube video id                                                                                                                                                                                                   | Asking the server for a cached copy of a track, when signed in              |

Playlist imports from Spotify, Apple Music, Deezer, SoundCloud and YouTube run on your
device. The server receives only the finished playlist.

## YouTube and Google

The app talks to YouTube Music the way its web and TV clients do, from your own IP:

- **Visitor data** from `youtube.com` at launch, which Google uses as an anonymous
  session id.
- **Search queries**, album, artist and playlist pages, radio, and video ids for playback.
- **Audio** from `googlevideo.com`.
- **Titles and artists** of tracks that need a YouTube match, during playlist imports and
  for SoundCloud tracks that fail to play.

If you sign in with your YouTube account (TV device-code sign-in):

- The app asks for access to your YouTube and YouTube Music account and paid content.
- Playback and the library sync run as your account, or as the brand channel you pick.
  Google can link what you play to your account.
- The tokens are stored unencrypted in localStorage.
- Your YouTube library is only read, to show it in Liner. It is not sent to the Liner
  server. The app does not like, rate or report anything to YouTube.
- Signing out revokes the token with Google.

## Other services

| Service                                                                                      | What it gets                                               | When                                                                                          |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **SoundCloud**                                                                               | The SoundCloud link you paste, and stream requests         | Only for SoundCloud links and tracks. Free-text searches never go to SoundCloud               |
| **Spotify, Apple Music, Deezer**                                                             | The playlist link you paste, with an anonymous guest token | Importing a playlist                                                                          |
| **Google Fonts**                                                                             | Your IP and browser user agent                             | At launch, to load the fonts                                                                  |
| **Image hosts** (YouTube, Google, SoundCloud, `covers.tryliner.fun`)                         | Requests for cover images                                  | Showing covers                                                                                |
| **Connectivity checks** (`api`, `covers` and `link.tryliner.fun`, `google.com/generate_204`) | Your IP                                                    | When several requests fail in a row, or when you run the check. Results are shown only to you |

## Native Linux host

- External web links open in your default browser. The desktop opener receives
  the URL, including any query string needed for sign-in.
- During native playback, other applications on your desktop session bus can
  read the track title, duration, position, volume and playback status and
  control the player through MPRIS. A local track title can be its filename.
  The MPRIS track identifier uses a playback number and omits the file path.

## What stays on your device

- Search history, settings, the queue and the audio, cover and lyrics caches. See
  [STORAGE.md](./STORAGE.md).
- The error report on the crash screen, unless you copy it and send it yourself.
