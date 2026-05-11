/** 浏览器本地：用户主动「保存」的音乐（含版本管理） */

const STORAGE_KEY = "minimax-web-saved-music";
const MAX_ITEMS = 50;
const MAX_VERSIONS_PER_MUSIC = 10;

export type MusicVersion = {
  id: string; // 时间戳+随机数
  createdAt: number;
  blobUrl?: string; // blob URL（刷新后可能失效，仅用于当前会话）
  fileName: string;
  traceId?: string;
  extraInfo?: Record<string, unknown>;
};

export type SavedMusic = {
  id: string; // 基于 prompt+lyrics 的 hash 或用户自定义
  prompt: string;
  lyrics: string;
  model: string;
  versions: MusicVersion[];
  createdAt: number;
  updatedAt: number;
  tags?: string[];
};

/** 同页保存音乐后通知其他组件刷新列表 */
export const SAVED_MUSIC_UPDATED_EVENT = "minimax-saved-music-updated";

function notifySavedMusicChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SAVED_MUSIC_UPDATED_EVENT));
}

function isMusicVersion(x: unknown): x is MusicVersion {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.createdAt === "number" &&
    typeof o.fileName === "string"
  );
}

function isSavedMusic(x: unknown): x is SavedMusic {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.prompt === "string" &&
    typeof o.lyrics === "string" &&
    typeof o.model === "string" &&
    Array.isArray(o.versions) &&
    o.versions.every(isMusicVersion) &&
    typeof o.createdAt === "number" &&
    typeof o.updatedAt === "number"
  );
}

export function loadSavedMusic(): SavedMusic[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr.filter(isSavedMusic);
  } catch {
    return [];
  }
}

function saveToStorage(list: SavedMusic[]): SavedMusic[] {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  notifySavedMusicChanged();
  return list;
}

/** 生成唯一 ID */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** 创建新的音乐条目或添加到现有条目的版本 */
export function saveMusicEntry(
  entry: Omit<SavedMusic, "id" | "versions" | "createdAt" | "updatedAt"> & {
    blobUrl?: string;
    traceId?: string;
    extraInfo?: Record<string, unknown>;
  }
): SavedMusic[] {
  const cur = loadSavedMusic();
  const now = Date.now();

  // 基于 prompt 和 lyrics 生成稳定的 ID（用于识别同一首歌）
  const baseId = `${entry.prompt.slice(0, 50)}|${entry.lyrics.slice(0, 50)}`;
  const existingIndex = cur.findIndex((m) => m.id === baseId);

  const newVersion: MusicVersion = {
    id: generateId(),
    createdAt: now,
    blobUrl: entry.blobUrl,
    fileName: `music-${now}.mp3`,
    traceId: entry.traceId,
    extraInfo: entry.extraInfo,
  };

  if (existingIndex >= 0) {
    // 添加到现有条目的版本
    const existing = cur[existingIndex];
    const newVersions = [newVersion, ...existing.versions].slice(0, MAX_VERSIONS_PER_MUSIC);
    cur[existingIndex] = {
      ...existing,
      versions: newVersions,
      updatedAt: now,
    };
  } else {
    // 创建新条目
    const newMusic: SavedMusic = {
      id: baseId,
      prompt: entry.prompt,
      lyrics: entry.lyrics,
      model: entry.model,
      versions: [newVersion],
      createdAt: now,
      updatedAt: now,
      tags: entry.tags || [],
    };
    cur.unshift(newMusic);
  }

  return saveToStorage(cur.slice(0, MAX_ITEMS));
}

/** 删除整个音乐条目 */
export function removeSavedMusic(musicId: string): SavedMusic[] {
  const next = loadSavedMusic().filter((m) => m.id !== musicId);
  return saveToStorage(next);
}

/** 删除某个特定版本 */
export function removeMusicVersion(musicId: string, versionId: string): SavedMusic[] {
  const cur = loadSavedMusic();
  const idx = cur.findIndex((m) => m.id === musicId);
  if (idx < 0) return cur;

  const music = cur[idx];
  const newVersions = music.versions.filter((v) => v.id !== versionId);

  if (newVersions.length === 0) {
    // 如果没有版本了，删除整个条目
    cur.splice(idx, 1);
  } else {
    cur[idx] = { ...music, versions: newVersions, updatedAt: Date.now() };
  }

  return saveToStorage(cur);
}

/** 更新音乐标签 */
export function updateMusicTags(musicId: string, tags: string[]): SavedMusic[] {
  const cur = loadSavedMusic();
  const idx = cur.findIndex((m) => m.id === musicId);
  if (idx < 0) return cur;

  cur[idx] = { ...cur[idx], tags, updatedAt: Date.now() };
  return saveToStorage(cur);
}

/** 根据 prompt/lyrics 查找已有音乐 */
export function findSavedMusicByContent(
  prompt: string,
  lyrics: string
): SavedMusic | undefined {
  const baseId = `${prompt.slice(0, 50)}|${lyrics.slice(0, 50)}`;
  return loadSavedMusic().find((m) => m.id === baseId);
}
