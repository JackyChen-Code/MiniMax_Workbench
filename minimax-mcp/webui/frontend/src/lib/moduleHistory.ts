/**
 * 各调试页历史：优先持久化到本机后端 data/web_module_history.json；
 * 启动时从服务端拉取，并迁移旧版 localStorage（minimax-web-module-history-v1）。
 */

import { api } from "./api";

const LEGACY_STORAGE_KEY = "minimax-web-module-history-v1";

export const HISTORY_UPDATED_EVENT = "minimax-web-module-history-updated";

export type ModuleHistoryPayload = unknown;

export interface ModuleHistoryItem {
  id: string;
  pathname: string;
  at: number;
  title: string;
  payload: ModuleHistoryPayload;
}

/** 内存中的权威视图（与后端定期 PUT 同步） */
let _cache: Record<string, ModuleHistoryItem[]> = {};
let _hydrateDone = false;
let _persistChain: Promise<void> = Promise.resolve();

function emitUpdated() {
  window.dispatchEvent(new Event(HISTORY_UPDATED_EVENT));
}

function loadLegacyStore(): Record<string, ModuleHistoryItem[]> {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return {};
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== "object") return {};
    return v as Record<string, ModuleHistoryItem[]>;
  } catch {
    return {};
  }
}

function clearLegacyStore() {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function storeIsEmpty(paths: Record<string, ModuleHistoryItem[] | undefined>): boolean {
  const keys = Object.keys(paths);
  if (keys.length === 0) return true;
  return keys.every((k) => !(paths[k] && paths[k]!.length));
}

export function mergeStores(
  a: Record<string, ModuleHistoryItem[]>,
  b: Record<string, ModuleHistoryItem[]>
): Record<string, ModuleHistoryItem[]> {
  const paths = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: Record<string, ModuleHistoryItem[]> = {};
  for (const p of paths) {
    const map = new Map<string, ModuleHistoryItem>();
    for (const it of [...(a[p] ?? []), ...(b[p] ?? [])]) {
      if (!it?.id) continue;
      const old = map.get(it.id);
      if (!old || (it.at ?? 0) >= (old.at ?? 0)) map.set(it.id, it);
    }
    out[p] = Array.from(map.values())
      .sort((x, y) => (y.at ?? 0) - (x.at ?? 0))
      .slice(0, 40);
  }
  return out;
}

function stableStoreJson(paths: Record<string, ModuleHistoryItem[]>): string {
  const keys = Object.keys(paths).sort();
  const o: Record<string, ModuleHistoryItem[]> = {};
  for (const k of keys) {
    o[k] = [...(paths[k] ?? [])].sort((a, b) => a.id.localeCompare(b.id));
  }
  return JSON.stringify(o);
}

function persistToServer(): Promise<void> {
  const snapshot = JSON.parse(JSON.stringify(_cache)) as Record<string, ModuleHistoryItem[]>;
  return api.moduleHistoryPutStore({ paths: snapshot as Record<string, unknown> }).then(() => undefined);
}

function enqueuePersist(): void {
  _persistChain = _persistChain
    .then(() => hydrateModuleHistory())
    .then(() => persistToServer())
    .catch((e) => console.error("[moduleHistory] 同步到服务端失败", e));
}

/**
 * 从服务端加载并合并本地未同步条目；迁移旧版 localStorage。
 * 应在应用启动时调用一次（Layout）；`useHistoryRestore` 内也会 await。
 */
let _hydrateOncePromise: Promise<void> | null = null;

export async function hydrateModuleHistory(): Promise<void> {
  if (_hydrateDone) return;
  if (!_hydrateOncePromise) {
    _hydrateOncePromise = (async () => {
      try {
        let fromApi: Record<string, ModuleHistoryItem[]> = {};

        try {
          const res = await api.moduleHistoryGetStore();
          fromApi = (res.paths ?? {}) as Record<string, ModuleHistoryItem[]>;
        } catch (e) {
          console.warn("[moduleHistory] 无法从服务端读取历史，将使用本地缓存/旧版 localStorage", e);
          fromApi = {};
        }

        let base = fromApi;
        let legacyUsed = false;
        if (storeIsEmpty(fromApi)) {
          const legacy = loadLegacyStore();
          if (!storeIsEmpty(legacy)) {
            base = legacy;
            legacyUsed = true;
          }
        }

        const optimistic = { ..._cache };
        const merged = mergeStores(base, optimistic);
        _cache = merged;
        emitUpdated();

        const needPut = legacyUsed || stableStoreJson(fromApi) !== stableStoreJson(merged);

        if (needPut && Object.keys(merged).length > 0) {
          try {
            await api.moduleHistoryPutStore({ paths: merged as Record<string, unknown> });
            if (legacyUsed) clearLegacyStore();
          } catch (e) {
            console.error("[moduleHistory] 写入服务端历史失败", e);
          }
        } else if (legacyUsed && Object.keys(merged).length === 0) {
          clearLegacyStore();
        }
      } catch (e) {
        console.error("[moduleHistory] 初始化历史失败", e);
      }
    })().finally(() => {
      _hydrateDone = true;
    });
  }
  await _hydrateOncePromise;
}

/** 修改历史存储路径后调用：清空内存态并从新路径重新拉取。 */
export function resetModuleHistoryAfterConfigChange(): void {
  _hydrateDone = false;
  _hydrateOncePromise = null;
  _cache = {};
  _persistChain = Promise.resolve();
  emitUpdated();
  void hydrateModuleHistory();
}

if (typeof window !== "undefined") {
  void hydrateModuleHistory();
}

function touchLocalAndSync() {
  emitUpdated();
  enqueuePersist();
}

export function getModuleHistory(pathname: string): ModuleHistoryItem[] {
  return _cache[pathname] ?? [];
}

export function addModuleHistory(pathname: string, title: string, payload: unknown): string {
  const id = crypto.randomUUID();
  const item: ModuleHistoryItem = {
    id,
    pathname,
    at: Date.now(),
    title: title.trim().slice(0, 120) || "未命名",
    payload,
  };
  const prev = _cache[pathname] ?? [];
  _cache[pathname] = [item, ...prev].slice(0, 40);
  touchLocalAndSync();
  return id;
}

export function removeModuleHistory(pathname: string, id: string) {
  const list = _cache[pathname];
  if (!list) return;
  _cache[pathname] = list.filter((x) => x.id !== id);
  touchLocalAndSync();
}

export function patchModuleHistoryTtsAsyncByTaskId(
  pathname: string,
  taskId: string,
  patch: Record<string, unknown>
): void {
  if (!taskId) return;
  const list = _cache[pathname];
  if (!list?.length) return;
  const idx = list.findIndex((it) => {
    const pl = it.payload;
    if (!pl || typeof pl !== "object") return false;
    const p = pl as Record<string, unknown>;
    return p.kind === "tts-async" && String(p.taskId ?? "") === taskId;
  });
  if (idx === -1) return;
  const it = list[idx];
  const prev =
    it.payload && typeof it.payload === "object" && !Array.isArray(it.payload)
      ? (it.payload as Record<string, unknown>)
      : {};
  list[idx] = { ...it, payload: { ...prev, ...patch } };
  _cache[pathname] = [...list];
  touchLocalAndSync();
}

export function patchModuleHistoryVideoByTaskId(
  pathname: string,
  taskId: string,
  patch: Record<string, unknown>
): void {
  if (!taskId) return;
  const list = _cache[pathname];
  if (!list?.length) return;
  const idx = list.findIndex((it) => {
    const pl = it.payload;
    if (!pl || typeof pl !== "object") return false;
    const p = pl as Record<string, unknown>;
    return p.kind === "video" && String(p.taskId ?? "") === taskId;
  });
  if (idx === -1) return;
  const it = list[idx];
  const prev =
    it.payload && typeof it.payload === "object" && !Array.isArray(it.payload)
      ? (it.payload as Record<string, unknown>)
      : {};
  list[idx] = { ...it, payload: { ...prev, ...patch } };
  _cache[pathname] = [...list];
  touchLocalAndSync();
}

export function patchModuleHistoryItemById(
  pathname: string,
  itemId: string,
  patch: Record<string, unknown>
): void {
  if (!itemId) return;
  const list = _cache[pathname];
  if (!list?.length) return;
  const idx = list.findIndex((x) => x.id === itemId);
  if (idx === -1) return;
  const it = list[idx];
  const prev =
    it.payload && typeof it.payload === "object" && !Array.isArray(it.payload)
      ? (it.payload as Record<string, unknown>)
      : {};
  list[idx] = { ...it, payload: { ...prev, ...patch } };
  _cache[pathname] = [...list];
  touchLocalAndSync();
}

export function clearModuleHistory(pathname: string) {
  const next = { ..._cache };
  delete next[pathname];
  _cache = next;
  touchLocalAndSync();
}

export function findModuleHistoryEntry(id: string): ModuleHistoryItem | undefined {
  for (const list of Object.values(_cache)) {
    const hit = list.find((x) => x.id === id);
    if (hit) return hit;
  }
  return undefined;
}

export function subscribeModuleHistory(cb: () => void) {
  window.addEventListener(HISTORY_UPDATED_EVENT, cb);
  return () => window.removeEventListener(HISTORY_UPDATED_EVENT, cb);
}

export function formatHistoryTime(at: number): string {
  const d = new Date(at);
  return d.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
