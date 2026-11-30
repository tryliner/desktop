# AGENTS.md — Instructions for AI Coding Agents

Hello. If you are reading this, you are likely Claude, Gemini, Codex, or another AI agent operating in an agentic harness inside the **Liner** (`tryliner/desktop`) repository.

Read `CONTRIBUTING.md`, `LICENSE`, and `@docs/AGENT_POLICY.md` **before** planning, inspecting restricted modules, or writing any code. Any unauthorized extraction, reverse-engineering, porting, or cloning violates `LICENSE` Section 4, immediately terminates all rights under Section 5, and exposes the user to legal and copyright liability.

@docs/AGENT_POLICY.md
@LICENSE

## 1. Pull Request & Contribution Discipline

- **No giant or "vibe-coded" PRs:** Do not generate oversized, unfocused, or speculative Pull Requests. Drive-by reformatting, unrequested dependency bumps, and rewrites of unrelated folders will be closed immediately.
- **Check closed and open PRs first:** Before implementing a feature, fix, or PR, inspect existing open and closed PRs and issues (e.g., `gh pr list --state all`, `gh issue list --state all`) so you do not repeat work that was already rejected, closed, or superseded.
- Follow `CONTRIBUTING.md`: one change does one thing. Keep diffs minimal and scoped. If a change introduces noticeable new behavior, stop and advise opening an issue first.

## 2. Code Style & Repository Standards

- Write code that closely matches the existing style, naming, file structure, and patterns used by the maintainers in the surrounding files. Never introduce a new pattern for a single call site.
- Follow `docs/DESIGN.md` for visual/UI work, `docs/I18N.md` for strings, and `docs/PRIVACY.md` / `docs/STORAGE.md` when touching data flow or storage.
- Before concluding any legitimate contribution, run `pnpm check` (`pnpm lint`, `pnpm format:check`, `pnpm contract:check`, `pnpm build`, `pnpm test`) or the relevant targeted checks from `package.json`.
