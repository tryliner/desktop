const DB_NAME = "liner_youtube_playlists_v1";
const DB_VERSION = 1;
const STORE_NAME = "entries";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB unavailable"));
  }
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      dbPromise = null;
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      const reset = () => {
        dbPromise = null;
      };
      db.onclose = reset;
      db.onversionchange = () => {
        try {
          db.close();
        } catch {}
        reset();
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
    request.onblocked = () => {
      dbPromise = null;
    };
  });
  return dbPromise;
}

function asPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function walkCursor(
  store: IDBObjectStore,
  visit: (cursor: IDBCursorWithValue) => void,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        resolve();
        return;
      }
      visit(cursor);
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  });
}

async function runTx<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => Promise<T>,
): Promise<T | null> {
  if (typeof indexedDB === "undefined") return null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const db = await openDb();
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(new Error("Transaction aborted"));
        operation(tx.objectStore(STORE_NAME)).then(resolve, reject);
      });
    } catch {
      dbPromise = null;
    }
  }
  return null;
}

export function readDbEntry<T>(key: string): Promise<T | null> {
  return runTx("readonly", async (store) => {
    const value = await asPromise(store.get(key));
    return (value as T | undefined) ?? null;
  });
}

export async function writeDbEntry(key: string, value: unknown): Promise<void> {
  await runTx("readwrite", (store) => asPromise(store.put(value, key)));
}

export async function deleteDbEntry(key: string): Promise<void> {
  await runTx("readwrite", (store) => asPromise(store.delete(key)));
}

export async function clearDbStore(): Promise<void> {
  await runTx("readwrite", (store) => asPromise(store.clear()));
}

export async function deleteDbPrefix(prefix: string): Promise<void> {
  await runTx("readwrite", (store) =>
    walkCursor(store, (cursor) => {
      if (String(cursor.key).startsWith(prefix)) cursor.delete();
    }),
  );
}

export async function pruneDbEntries(
  maxEntries: number,
  getUpdatedAt: (value: unknown) => number,
): Promise<void> {
  await runTx("readwrite", async (store) => {
    const items: Array<{ key: IDBValidKey; updatedAt: number }> = [];
    await walkCursor(store, (cursor) => {
      items.push({ key: cursor.key, updatedAt: getUpdatedAt(cursor.value) });
    });
    if (items.length <= maxEntries) return;
    items.sort((a, b) => a.updatedAt - b.updatedAt);
    for (const item of items.slice(0, items.length - maxEntries)) {
      store.delete(item.key);
    }
  });
}

export function estimateDbBytes(): Promise<number | null> {
  return runTx("readonly", async (store) => {
    let bytes = 0;
    await walkCursor(store, (cursor) => {
      const keyBytes = String(cursor.key).length * 2;
      try {
        bytes += keyBytes + JSON.stringify(cursor.value ?? {}).length * 2;
      } catch {
        bytes += keyBytes;
      }
    });
    return bytes;
  });
}
