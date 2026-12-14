import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const [, , checkoutArg, outputArg] = process.argv;
if (!checkoutArg || !outputArg) {
  throw new Error(
    "Usage: node tools/ui-parity/capture-electron.mjs ELECTRON_CHECKOUT OUTPUT_DIR",
  );
}

const revision = "188cbe889f20bf2ea6b03e33db93008d095b6298";
const checkout = resolve(checkoutArg);
const output = resolve(outputArg);
const actualRevision = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: checkout,
  encoding: "utf8",
}).trim();
assert.equal(actualRevision, revision);
execFileSync("git", ["diff", "--quiet", "HEAD", "--"], { cwd: checkout });

const require = createRequire(import.meta.url);
const { _electron } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const executablePath = createRequire(join(checkout, "package.json"))(
  "electron",
);
const profile = await mkdtemp(join(tmpdir(), "liner-electron-parity-"));

const date = "2024-01-01T00:00:00.000Z";
const user = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "fixture@example.invalid",
  username: "fixture",
  displayName: "Fixture Listener",
  avatarUrl: null,
  passwordChangedAt: null,
  hasPassword: false,
  createdAt: date,
};
const coverUrl = "https://fixture.invalid/cover.svg";
const cover =
  '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#26234b"/><circle cx="64" cy="64" r="44" fill="#a88beb"/></svg>';
const track = {
  id: "local:parity-fixture",
  title: "Test Signal",
  artists: "Liner Fixtures",
  coverUrl,
  durationMs: 180000,
  playCount: 0,
};

const playlist = {
  id: "00000000-0000-4000-8000-000000000002",
  ownerId: user.id,
  author: null,
  sourcePlaylistId: null,
  title: "Desk Mix",
  description: null,
  isPublic: false,
  revision: 1,
  trackCount: 1,
  durationMs: track.durationMs,
  coverUrl,
  coverUrls: [coverUrl],
  createdAt: date,
  updatedAt: date,
};

const responses = new Map([
  ["/v1/me", user],
  ["/v1/me/playlists", { items: [playlist] }],
  ["/v1/me/likes", { items: [], total: 0, nextCursor: null }],
  ["/v1/me/saved/albums", { items: [] }],
  ["/v1/me/saved/artists", { items: [] }],
  ["/v1/me/saved/playlists", { items: [] }],
  ["/health", { status: "ok" }],
]);

let app;
try {
  app = await _electron.launch({
    executablePath,
    cwd: checkout,
    args: [
      checkout,
      "--disable-gpu",
      "--force-device-scale-factor=1",
      "--ozone-platform=x11",
      "--host-resolver-rules=MAP * ~NOTFOUND",
    ],
    env: {
      ...process.env,
      TZ: "UTC",
      XDG_CONFIG_HOME: profile,
      LINER_PROFILE: "ui-parity",
      LINER_CHANNEL: "production",
    },
  });
  const context = app.context();
  await context.route(/^https?:/, async (route) => {
    const url = new URL(route.request().url());
    const api = url.hostname === "api.tryliner.fun";
    const response = api && responses.get(url.pathname);
    const headers = { "access-control-allow-origin": "*" };
    if (url.href === coverUrl) {
      await route.fulfill({ contentType: "image/svg+xml", body: cover });
    } else if (response) {
      await route.fulfill({ json: response, headers });
    } else if (api) {
      await route.fulfill({
        status: 404,
        json: { code: "FIXTURE_ROUTE_NOT_FOUND" },
        headers,
      });
    } else {
      await route.abort();
    }
  });
  await context.addInitScript(
    ({ user, track }) => {
      if (location.protocol !== "file:" || window !== window.top) return;
      let seed = 41;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 2 ** 32;
      };
      localStorage.setItem("theme", "dark");
      localStorage.setItem("liner_locale", "en");
      localStorage.setItem(
        "liner_auth_session",
        JSON.stringify({
          accessToken: "fixture-access-token",
          refreshToken: "fixture-refresh-token",
          accessTokenExpiresAt: "2099-01-01T00:00:00.000Z",
          user,
        }),
      );
      localStorage.setItem(
        "liner_player_session_v2",
        JSON.stringify({
          state: {
            queue: [track],
            currentIndex: 0,
            currentTrack: track,
            positionMs: 40000,
            durationMs: track.durationMs,
            volume: 0.6,
          },
          version: 0,
        }),
      );
    },
    { user, track },
  );

  const page = await app.firstWindow();
  await page.clock.setFixedTime(new Date("2026-01-15T12:00:00Z"));
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler("net:probe");
    ipcMain.handle("net:probe", () => ({
      api: { ok: true, status: 200, failure: null },
      internet: true,
      cloudflare: true,
      youtube: true,
      youtubeFailure: null,
      country: null,
      remoteStatus: { status: "operational" },
    }));
  });
  const window = await app.browserWindow(page);
  await window.evaluate((browserWindow) =>
    browserWindow.setContentSize(1200, 780),
  );
  const destination = new URL(page.url());
  destination.hash = "/library";
  await page.goto(destination.href);
  await page.reload(); // A hash-only navigation does not run the fixture bootstrap.
  const shell = page.locator(".app-shell-enter");
  await shell.getByRole("button", { name: "Previous track" }).waitFor();
  await shell.getByText("Desk Mix", { exact: true }).first().waitFor();
  await page.getByRole("alertdialog").waitFor({ state: "hidden" });

  const geometry = await shell.evaluate(async (frame) => {
    await document.fonts.ready;
    await Promise.all(
      [...frame.querySelectorAll("img")].map((image) =>
        image.decode().catch(() => {}),
      ),
    );
    await Promise.all(
      frame
        .getAnimations({ subtree: true })
        .filter((animation) =>
          Number.isFinite(animation.effect?.getComputedTiming().endTime),
        )
        .map((animation) => animation.finished.catch(() => {})),
    );
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );

    const content = frame.querySelector("main");
    const player = content.parentElement.parentElement.lastElementChild;
    const rect = (element, surface = element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return {
        x,
        y,
        width,
        height,
        background: getComputedStyle(surface).backgroundColor,
      };
    };
    return {
      viewport: {
        width: innerWidth,
        height: innerHeight,
        scale: devicePixelRatio,
      },
      theme: document.documentElement.dataset.theme,
      regions: {
        header: rect(frame.querySelector("header[data-window-drag]")),
        sidebar: rect(frame.querySelector("aside")),
        content: rect(content),
        miniPlayer: rect(
          player.firstElementChild,
          player.firstElementChild.lastElementChild,
        ),
      },
    };
  });

  assert.deepEqual(geometry.viewport, { width: 1200, height: 780, scale: 1 });
  assert.equal(geometry.theme, "dark");
  assert.ok(geometry.regions.miniPlayer.height > 0);
  await mkdir(output, { recursive: true });
  await page.screenshot({ path: join(output, "electron.png") });
  await writeFile(
    join(output, "electron.json"),
    JSON.stringify(
      {
        scene: "library-mini-player",
        revision,
        electron: await app.evaluate(() => process.versions.electron),
        ...geometry,
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  try {
    await app?.close();
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
}
