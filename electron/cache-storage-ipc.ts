import { app, session, shell } from "electron";
import path from "node:path";
import fs from "node:fs";
import { handleTrusted } from "./ipc-guard.js";
import { logger } from "./logger.js";
import { bestEffortAsync } from "./best-effort.js";

export function registerCacheStorageIpc() {
  const getCacheDirectory = () => {
    const userData = app.getPath("sessionData");
    const subCache = path.join(userData, "Cache");
    if (fs.existsSync(subCache)) return subCache;
    return userData;
  };

  const getDirectorySizeSafe = async (dirPath: string): Promise<number> => {
    let total = 0;
    try {
      if (!fs.existsSync(dirPath)) return 0;
      const entries = await fs.promises.readdir(dirPath, {
        withFileTypes: true,
      });
      for (const entry of entries) {
        const full = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          total += await getDirectorySizeSafe(full);
        } else if (entry.isFile()) {
          const s = await fs.promises.stat(full);
          total += s.size;
        }
      }
    } catch (error) {
      logger.warn("cache-storage", "directory size failed:", error);
    }
    return total;
  };

  const clearDirectoryContentsSafe = async (dirPath: string): Promise<void> => {
    try {
      if (!fs.existsSync(dirPath)) return;
      const entries = await fs.promises.readdir(dirPath, {
        withFileTypes: true,
      });
      for (const entry of entries) {
        const full = path.join(dirPath, entry.name);
        await bestEffortAsync(async () => {
          await fs.promises.rm(full, { recursive: true, force: true });
        });
      }
    } catch (error) {
      logger.warn("cache-storage", "clearing directory failed:", error);
    }
  };

  const clearIndexedDbBlobsSafe = async (idbDir: string): Promise<void> => {
    try {
      if (!fs.existsSync(idbDir)) return;
      const entries = await fs.promises.readdir(idbDir, {
        withFileTypes: true,
      });
      for (const entry of entries) {
        if (entry.isDirectory() && entry.name.endsWith(".indexeddb.blob")) {
          await clearDirectoryContentsSafe(path.join(idbDir, entry.name));
          await bestEffortAsync(async () => {
            await fs.promises.rm(path.join(idbDir, entry.name), {
              recursive: true,
              force: true,
            });
          });
        }
      }
    } catch (error) {
      logger.warn("cache-storage", "clearing indexeddb blobs failed:", error);
    }
  };

  handleTrusted("storage:get-cache-stats", async () => {
    try {
      const userData = app.getPath("sessionData");
      const cachePath = getCacheDirectory();

      const [
        sessionCache,
        diskHttpCache,
        diskCodeCache,
        swCache,
        idbCache,
        lsCache,
        blobCache,
      ] = await Promise.all([
        session.defaultSession.getCacheSize().catch(() => 0),
        getDirectorySizeSafe(path.join(userData, "Cache")),
        getDirectorySizeSafe(path.join(userData, "Code Cache")),
        getDirectorySizeSafe(path.join(userData, "Service Worker")),
        getDirectorySizeSafe(path.join(userData, "IndexedDB")),
        getDirectorySizeSafe(path.join(userData, "Local Storage")),
        getDirectorySizeSafe(path.join(userData, "blob_storage")),
      ]);

      const httpCacheSize = Math.max(sessionCache, diskHttpCache);

      return {
        cacheSize: httpCacheSize + diskCodeCache,
        httpCacheSize,
        codeCacheSize: diskCodeCache,
        serviceWorkerSize: swCache,
        indexedDbSize: idbCache,
        localStorageSize: lsCache,
        blobStorageSize: blobCache,
        cachePath,
      };
    } catch (err) {
      logger.error("storage", "get-cache-stats error:", err);
      return {
        cacheSize: 0,
        httpCacheSize: 0,
        codeCacheSize: 0,
        serviceWorkerSize: 0,
        indexedDbSize: 0,
        localStorageSize: 0,
        blobStorageSize: 0,
        cachePath: app.getPath("sessionData"),
      };
    }
  });

  handleTrusted("shell:open-cache-folder", async () => {
    try {
      const cachePath = getCacheDirectory();
      await shell.openPath(cachePath);
      return true;
    } catch (err) {
      logger.error("shell", "open-cache-folder error:", err);
      return false;
    }
  });

  handleTrusted("storage:clear-covers-cache", async () => {
    try {
      await session.defaultSession.clearStorageData({
        storages: ["serviceworkers", "cachestorage"],
      });
      const userData = app.getPath("sessionData");
      await clearDirectoryContentsSafe(path.join(userData, "Service Worker"));
      return true;
    } catch (err) {
      logger.error("storage", "clear-covers-cache error:", err);
      return false;
    }
  });

  handleTrusted(
    "storage:clear-audio-cache",
    async (_event, clearEntireDb?: boolean) => {
      try {
        const userData = app.getPath("sessionData");
        if (clearEntireDb) {
          await session.defaultSession
            .clearStorageData({
              storages: ["indexdb"],
            })
            .catch(() => {});
        }
        await clearIndexedDbBlobsSafe(path.join(userData, "IndexedDB"));
        await clearDirectoryContentsSafe(path.join(userData, "blob_storage"));
        await session.defaultSession.clearCache().catch(() => {});
        return true;
      } catch (err) {
        logger.error("storage", "clear-audio-cache error:", err);
        return false;
      }
    },
  );

  handleTrusted("storage:clear-http-cache", async () => {
    try {
      await session.defaultSession.clearCache();
      await session.defaultSession.clearCodeCaches({});
      const userData = app.getPath("sessionData");
      await clearDirectoryContentsSafe(path.join(userData, "Cache"));
      await clearDirectoryContentsSafe(path.join(userData, "Code Cache"));
      return true;
    } catch (err) {
      logger.error("storage", "clear-http-cache error:", err);
      return false;
    }
  });
}
