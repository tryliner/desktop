# Native engine

Liner is moving to a Rust host. **Rust does everything, the web layer only draws.**
The experimental GPUI app and its migration plan are documented in [GPUI.md](GPUI.md).

## The boundary

- Rust owns: playback, decoding, equalizer, pitch, reverb and audio output; YouTube,
  SoundCloud and playlist imports; the Liner API, sign-in and tokens; cache, offline
  and local files, covers and persisted settings; hotkeys, media keys, Discord, tray
  and updates.
- Web (React) owns: screens and animations, sending commands, showing the state it
  gets from Rust, and view state only (open dialogs, scroll).
- The web layer ends up with no `fetch`, no `<audio>`, no IndexedDB and no
  `localStorage`.
- Covers and other assets reach the UI through a `liner://` protocol served by Rust.
- A feature lives on one side. It is never split between the two.
- One typed contract: commands in, events out. Types are declared in Rust and the
  TypeScript is generated from them.

## No leftovers from Electron

- A ported feature is rewritten in Rust and its TypeScript is deleted **in the same
  change**. Old code stays readable in history, see [PORTING.md](./PORTING.md).
- Delete along the way: the stubs that answer 501, stores with no wiring,
  `contracts.ts` files cut out of the preload, CORS workarounds, cross-window sync
  through `localStorage`, optional handler props that only disable buttons.
- No layer that imitates Electron calls.
- Ported modules (YouTube first) keep their logic as it is today. Porting is not
  redesigning.

## Layout

| Crate           | What                                                     | State          |
| --------------- | -------------------------------------------------------- | -------------- |
| `crates/core`   | player, sources, API, storage; knows nothing of webviews | started        |
| `crates/shell`  | CEF on Linux and Wry/WebView2 on Windows                 | Linux, Windows |
| `crates/app`    | the binary and the contract with the page                | started        |
| `crates/system` | MPRIS on Linux and SMTC on Windows                       | Linux, Windows |

```bash
pnpm build && cargo run -p liner-app              # window with the built UI
pnpm dev   # then, in a second terminal:
cargo run -p liner-app -- --ui http://localhost:5173
cargo run -p liner-app -- --cli song.opus         # no window
cargo run -p liner-app -- --list-outputs          # device ids and names
cargo run -p liner-app -- --cli --output ID first.wav second.flac
cargo test                                        # also regenerates the TS types
```

Linux needs the ALSA headers, CMake and Ninja. Cargo builds libopus and libdbus
from source. The first build downloads CEF. `LINER_DEVTOOLS_PORT=9333` opens Chrome DevTools Protocol.

Windows builds use Rust MSVC, Visual Studio C++ Build Tools, CMake and the
Evergreen WebView2 Runtime. Run `pnpm build` then `cargo run -p liner-app` from
the repository root. The CLI works independently of the WebView2 window.

Run `cargo test -p liner-app --test webview -- --ignored webview_round_trip` on a Linux or Windows desktop to
exercise the native window and bundled test page. The Windows engine workflow
also builds the React UI, then uses its maximize, restore and close buttons.

## The window and the contract

- The built UI loads from `dist/` through `liner://app/` on Linux.
  Wry maps the Windows custom protocol to `https://liner.localhost/`.
  WebView2 stores its profile in `%LOCALAPPDATA%\liner\webview`.
  Tao dispatches window actions and page events on the UI thread.
- The page calls `window.liner.send(text)` and receives through `window.liner.receive`.
  Only the main frame of our own origin is listened to.
- Messages are declared in `crates/app/src/contract.rs`; TypeScript is generated into
  `src/shared/host/generated`, and `src/shared/host/host.ts` is the only client.
- The frameless windows use CEF and WebView2 drag regions. Mark headers with
  `data-window-drag` and interactive areas with `data-no-window-drag`.
  F11 toggles fullscreen and Escape exits. The page receives native maximize,
  minimize, fullscreen, focus and always-on-top state through `watchWindow`.
  Dragging, edge and corner resizing, maximize and restore were tested against
  Weston with CEF using the Wayland protocol.
- Top-level navigation stays on the app origin. External HTTP(S) links and
  popups from the app go to the desktop browser through `xdg-open` on Linux and the default browser on Windows.
- The React player still uses `<audio>` and Web Audio. Native player commands
  and desktop playback controls act on the Rust player only.

## No races, no lag

1. **One owner of the state.** Only the player actor changes queue, track, position and
   volume. Inputs send intentions ("next", "seek to 1:20") and decide nothing.
2. **One queue.** Clicks, media keys, end of track and network answers reach one thread
   and are handled in order.
3. **Numbered state.** `rev` grows with every change and readers drop older states.
   `load_id` grows with every track. Every playback session has its own id, and reports
   from a replaced session are ignored.
4. **Position is an anchor**, not a stream: `position`, `at`, `rate`. It is sent on
   changes, and when drift passes 50 ms. Readers compute
   `position + (now - at) * rate` every frame. The position comes from what the sound
   card actually played, minus output latency.
5. **Instant feedback.** The UI may draw a click or a slider right away, as a temporary
   picture. Commands have ids and `State::ack` says which one was handled; then the
   real state replaces the picture. Incoming values are ignored while a slider is held.
6. **Snapshot first.** A new or reloaded UI gets the whole state, then changes. It
   accumulates nothing that could drift.
7. **The audio callback waits for nothing.** The decoder fills a lock-free ring buffer,
   the callback only reads it: no mutexes, allocations, network or IPC.

Latency: passing a command takes milliseconds. The real delays are fetching a stream and
opening a decoder; a prepared next track and buffering cover them. Measure on the
prototype before promising numbers.

What can still go wrong is inside Rust: cancelled loads, the output device changing
mid track. It is in one place and testable without a UI, by feeding the actor commands
in any order (`crates/core/src/player/tests.rs`).

The Rust `Instant` in an anchor cannot cross to JavaScript as is. The contract has to
send the anchor's age, or sync the two clocks.

## Audio and codecs

- Electron plays AAC because it ships Chromium built with `proprietary_codecs = true`
  and `ffmpeg_branding = "Chrome"`. Stock CEF has no AAC.
- We do not depend on that: Rust decodes and outputs everything, so webview codecs do
  not matter and stock CEF is enough.
- symphonia decodes AAC-LC, MP3, FLAC, Vorbis, ALAC and PCM. Opus goes through libopus.
  HE-AAC needs fdk-aac.
- Check the AAC patent question before a release.
- The native equalizer uses the same band layout and preamp as Web Audio.
  Compare the impulse response with the Web Audio reference in the core tests.
  Native playback also supports tempo and pitch adjustment and stereo reverb.
- Visuals do not read the audio signal (no `AnalyserNode`), so moving playback out of
  the webview breaks none of them.

## Native playback

- The player gives the worker a queue snapshot. The worker opens the next track
  and decodes its first packet in advance. It converts both tracks to the same
  output format and appends their samples to one ring buffer. The actor advances
  the queue when the device clock reaches the boundary, accounting for latency.
  A slow source can still underrun. A failed preparation leaves the current
  track playing and the actor tries the next track normally at the end.
- A seek replaces the decoder and reporter. The callback clears queued samples
  even while paused, then the worker writes the new position to the same stream.
- In the CLI, `o ID` selects an output and `o` follows the system default again.
  The page can request `listOutputs` and send `setOutput` with an id or `null`.
  Selection lasts for the player session. A missing explicit device reports an
  error instead of playing through another output.
- CPAL can reroute a default stream itself. When it reports a lost device or
  invalid stream, the actor tries to reopen at the last audible position. This
  depends on the backend reporting the change.
- On Linux, CPAL prefers a local PulseAudio server when available and falls
  back to ALSA. Default changes were tested with 48 kHz and 44.1 kHz virtual
  sinks. An explicit device ID selects that backend and device at stream open.
  A sound server can still reroute a stream based on its own policy.

### Equalizer

In the CLI, enter `eq 3 2.5 1 -0.5 -1 -0.5 1 2 2.5 2.5` for the Rock
preset or `eq` to reset. The host action is `setEqualizer` with ten `gains`
in dB, from 32 Hz through 16 kHz. The actor normalizes gains to half-dB
steps between −12 and +12. The output callback crossfades presets over
20 ms and clears filter history on seek.

### Speed, pitch and reverb

In the CLI, use `speed 1.5`, `pitch 0` to preserve the original pitch,
`pitch -5` to shift down five semitones, `pitch linked` to let speed control
pitch, and `reverb 0.35` to mix in the room response. The host actions are
`setSpeed` with `speed`, `setPitch` with `semitones` (or `null` to link),
and `setReverb` with `level` (zero disables the effect). The settings apply
to the native player session. Changing them re-primes the decoder at the
current position on the same stream and can briefly interrupt the audio.

Linked speed uses resampling. Independent pitch uses Signalsmith Stretch.
Both keep position and duration in source time. Reverb keeps its history across
gapless transitions and clears it on a seek. Playback ends at the final track's
boundary. Core tests cover the generated frequencies, sample counts, track
boundaries and the reverb response against Chromium's Web Audio output.

### Linux media controls

When a native track is loaded, `liner-system` registers
`org.mpris.MediaPlayer2.liner` on the session bus. It publishes the title,
duration, playback state, position, speed and volume. The desktop can play,
pause, stop, skip, seek and adjust speed or volume. The service releases its name when the
queue goes idle. Playback works without a session bus.

With a local track playing, use `playerctl -p liner pause`,
`playerctl -p liner position 30`, `playerctl -p liner volume 0.5` and
`playerctl -p liner play` to check the desktop controls.

### Windows media controls

The window attaches System Media Transport Controls (SMTC) to its HWND.
The native player publishes the track title, playback status, speed and
timeline. Play, pause, stop, next, previous, seek and rate requests go to
the same player actor as the CLI. To test with a local file, run
`cargo run -p liner-app -- song.flac` and use the Windows media panel.

## Network and YouTube

- Electron rewrote CORS and request headers on the fly. WKWebView cannot intercept
  HTTPS, so all requests are made from Rust.
- YouTube's PO token and player deciphering run YouTube's own JavaScript. Rust will
  keep a hidden webview for that; the UI knows nothing about it.

## Order of work

1. Base. `core` plays local files and `shell` opens the UI on Linux and Windows. Still missing:
   - verify default output changes on physical devices across backends;
   - the Wry backend for macOS.
2. The YouTube module as a `Source`, ported as it is.
3. The UI's player moves onto the contract; its `<audio>` and Web Audio code goes.
4. The rest, module by module: Liner API and sign-in (tokens in the OS keyring),
   library, offline and local files, settings, system features.
5. Installers, auto update and CI for three systems.

## Size and risks

- About 20k lines of TypeScript logic to port: the player engine is 6k, the YouTube and
  SoundCloud clients about 7k. The interface stays.
- Hardest: matching the sound of the effects, and YouTube's token and deciphering.
- Global hotkeys need extra work on Wayland.
- Check Windows media keys and device switching on physical hardware. macOS still needs CI.
- The API types come from the api repository. They need a Rust version generated from
  the same contract, not a second copy by hand.

## Why our own host

Tauri does much of this: v2 uses the system webview, v3 alpha adds a CEF runtime. It is
not ready for production yet (bugs with transparent windows among others). Our own thin
host on `wry` and `cef-rs` keeps full control, at the cost of writing the shell and
packaging ourselves. No browser engine is written here.
