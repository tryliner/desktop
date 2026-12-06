import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const HOST = "127.0.0.1";
const PORT = 5199;
const SELF_ORIGINS = [`http://${HOST}:${PORT}`, `http://localhost:${PORT}`];
const APP_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;
const MAX_JSON_BYTES = 64 * 1024;
const MAX_MEDIA_BYTES = 40 * 1024 * 1024;
const MEDIA_DIR = path.join(tmpdir(), "liner-announcement-media");
const PAGE = new URL("./index.html", import.meta.url);

const MEDIA_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

const SAMPLES = {
  "beta.svg": ["#10231a", "#34d399", "#c4e8a8", "BETA"],
  "support.svg": ["#2a1310", "#fb7185", "#fdba74", "SUPPORT"],
  "community.svg": ["#141416", "#a1a1aa", "#e4e4e7", "COMMUNITY"],
};

const apps = new Set();
const builders = new Set();
let current = null;

function sample([base, first, second, label]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
<defs><filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter></defs>
<rect width="1280" height="720" fill="${base}"/>
<g filter="url(#blur)" opacity="0.75"><circle cx="330" cy="200" r="250" fill="${first}"/><circle cx="1010" cy="560" r="280" fill="${second}" opacity="0.6"/></g>
<text x="640" y="395" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="108" font-weight="800" letter-spacing="14" fill="#fff" fill-opacity="0.92">${label}</text>
</svg>`;
}

function send(response, status, type, body, headers = {}) {
  response.writeHead(status, {
    "content-type": type,
    "cache-control": "no-store",
    ...headers,
  });
  response.end(body);
}

function sendJson(response, status, value, headers) {
  send(response, status, "application/json", JSON.stringify(value), headers);
}

function broadcast(clients, message) {
  const frame = `data: ${JSON.stringify(message)}\n\n`;
  clients.forEach((client) => client.write(frame));
}

function openStream(request, response, clients, headers = {}) {
  response.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-store",
    connection: "keep-alive",
    ...headers,
  });
  response.write("retry: 1500\n\n");
  clients.add(response);
  request.on("close", () => {
    clients.delete(response);
    if (clients === apps) broadcast(builders, status());
  });
}

function status() {
  return { type: "status", apps: apps.size };
}

async function readBody(request, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error("too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function serveMedia(request, response, name) {
  const extension = path.extname(name).slice(1);
  const type = Object.keys(MEDIA_TYPES).find(
    (key) => MEDIA_TYPES[key] === extension,
  );
  if (!/^[\w-]+\.\w+$/.test(name) || !type) {
    return send(response, 404, "text/plain", "not found");
  }
  const file = await readFile(path.join(MEDIA_DIR, name)).catch(() => null);
  if (!file) return send(response, 404, "text/plain", "not found");
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
  if (!range) {
    return send(response, 200, type, file, { "accept-ranges": "bytes" });
  }
  const start = Number(range[1]);
  const end = Math.min(Number(range[2] || file.length - 1), file.length - 1);
  if (start > end) return send(response, 416, "text/plain", "bad range");
  return send(response, 206, type, file.subarray(start, end + 1), {
    "accept-ranges": "bytes",
    "content-range": `bytes ${start}-${end}/${file.length}`,
  });
}

async function handle(request, response) {
  const { pathname } = new URL(request.url, SELF_ORIGINS[0]);
  const origin = request.headers.origin;
  const fromSelf = SELF_ORIGINS.includes(origin);
  const cors = APP_ORIGIN.test(origin ?? "")
    ? { "access-control-allow-origin": origin }
    : {};

  if (!SELF_ORIGINS.includes(`http://${request.headers.host}`)) {
    return send(response, 403, "text/plain", "forbidden");
  }

  if (request.method === "GET") {
    if (pathname === "/") {
      return send(
        response,
        200,
        "text/html; charset=utf-8",
        await readFile(PAGE),
      );
    }
    if (pathname === "/events") {
      openStream(request, response, apps, cors);
      if (current) {
        response.write(
          `data: ${JSON.stringify({ type: "show", announcement: current })}\n\n`,
        );
      }
      return broadcast(builders, status());
    }
    if (pathname === "/builder-events") {
      openStream(request, response, builders);
      return response.write(`data: ${JSON.stringify(status())}\n\n`);
    }
    if (pathname.startsWith("/samples/")) {
      const colors = SAMPLES[pathname.slice("/samples/".length)];
      return colors
        ? send(response, 200, "image/svg+xml", sample(colors))
        : send(response, 404, "text/plain", "not found");
    }
    if (pathname.startsWith("/media/")) {
      return serveMedia(request, response, pathname.slice("/media/".length));
    }
  }

  if (request.method === "POST") {
    if (pathname === "/report" && cors["access-control-allow-origin"]) {
      const event = JSON.parse(await readBody(request, MAX_JSON_BYTES));
      if (event.type === "dismissed" && event.id === current?.id) {
        current = null;
      }
      broadcast(builders, { type: "event", event });
      return send(response, 204, "text/plain", "", cors);
    }
    if (pathname === "/publish" && fromSelf) {
      const message = JSON.parse(await readBody(request, MAX_JSON_BYTES));
      current = message.type === "show" ? message.announcement : null;
      broadcast(apps, message);
      return sendJson(response, 200, { apps: apps.size });
    }
    if (pathname === "/media" && fromSelf) {
      const extension = MEDIA_TYPES[request.headers["content-type"]];
      if (!extension) {
        return sendJson(response, 415, { error: "unsupported type" });
      }
      const body = await readBody(request, MAX_MEDIA_BYTES);
      const name = `${randomUUID()}.${extension}`;
      await mkdir(MEDIA_DIR, { recursive: true });
      await writeFile(path.join(MEDIA_DIR, name), body);
      return sendJson(response, 200, {
        url: `${SELF_ORIGINS[0]}/media/${name}`,
      });
    }
  }

  return send(response, 404, "text/plain", "not found");
}

createServer((request, response) => {
  handle(request, response).catch((error) => {
    if (!response.headersSent) {
      sendJson(response, 400, { error: error.message });
    }
  });
}).listen(PORT, HOST, () => {
  console.log(`announcement builder: ${SELF_ORIGINS[0]}`);
});
