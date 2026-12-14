# GPUI media clients

This is a proposal, not an implementation. Keep provider clients in the existing GPUI package, separate from the local audio engine proposed in [#487](https://github.com/tryliner/desktop/pull/487).

## Boundaries

- `src/media/transport.rs`: shared async HTTP client, deadlines, cancellation, bounded reads, and credential-safe diagnostics. Transport does not know provider endpoints or authenticate users.
- `src/media/providers/soundcloud/`: SoundCloud catalog, session, and stream resolution. Start here using the [documented SoundCloud API](https://developers.soundcloud.com/docs/api/guide). Return a byte source only when the track and application are authorized for custom playback. Treat the legacy `packages/soundcloud/` as a reference for separation, not a transport to copy.
- `src/media/providers/youtube/`: separate auth, catalog, and playback. The legacy `TvOauthClient` in `src/shared/youtube/auth/tvOauthClient.ts` concerns TV OAuth client configuration; sign-in/session lifecycle belongs in auth, not the resolver. Catalog access is independent of playback rights. Use supported provider-managed playback where feasible; native bytes require explicit provider approval. The [YouTube API policies](https://developers.google.com/youtube/terms/developer-policies/) restrict audio isolation and hidden background playback. Legacy n-sig code under `electron/youtube/` identifies a separate computation boundary, not a GPUI dependency or a porting target.

Expose separate async catalog and playback-resolution interfaces. Playback resolution yields a short-lived authorized byte source (with format and seek capability), a provider-managed playback handle, or a typed unavailable result. The future orchestrator can hand authorized bytes through a bounded buffer to a decoder worker, then pass PCM to `src/audio`. Do not run network I/O or decoding in GPUI render or the CPAL callback.

## Request lifecycle and tests

Use provider- and account-scoped concurrency and rate budgets. Cancel obsolete requests when the selection changes and ignore late completions. Coalesce identical requests in flight. Honor `Retry-After`, bound retries to transient failures on safe reads, and allow at most one supported session refresh before surfacing an auth error. Treat denial, unsupported playback, rate limiting, and cancellation as distinct outcomes. Cache metadata only where allowed, keyed by provider and account; keep expiring playback leases in memory and clear account-scoped entries on sign-out. Do not log or persist stream URLs or credentials here.

Start with fake HTTP transport, a fake clock, and sanitized fixtures. Cover cancellation and stale responses, cache and account isolation, expiry, retry limits, and error mapping. Then exercise the byte-source/decoder handoff against a local test fixture. Live checks should be opt-in and use documented, approved access.

Before implementation, confirm SoundCloud application access/scopes and required stream formats, whether seek/HLS is needed for the first milestone, and which YouTube playback mode is approved and acceptable for GPUI.
