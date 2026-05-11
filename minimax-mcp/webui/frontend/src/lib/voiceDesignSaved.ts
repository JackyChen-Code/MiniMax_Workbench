/** 浏览器本地：用户主动「保存」的音色设计（voice_id + 元数据），供 TTS 等页面临时选用 */

const STORAGE_KEY = "minimax-web-saved-voice-designs";
const MAX_ITEMS = 50;

/** 同页保存音色后通知 TTS 等页面刷新列表 */
export const SAVED_VOICE_DESIGNS_UPDATED_EVENT = "minimax-saved-voice-designs-updated";

function notifySavedVoiceDesignsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SAVED_VOICE_DESIGNS_UPDATED_EVENT));
}

export type SavedVoiceDesign = {
  voiceId: string;
  prompt: string;
  previewText: string;
  model: string;
  savedAt: number;
};

function isEntry(x: unknown): x is SavedVoiceDesign {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.voiceId === "string" &&
    o.voiceId.length > 0 &&
    typeof o.prompt === "string" &&
    typeof o.previewText === "string" &&
    typeof o.model === "string" &&
    typeof o.savedAt === "number"
  );
}

export function loadSavedVoiceDesigns(): SavedVoiceDesign[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr.filter(isEntry);
  } catch {
    return [];
  }
}

export function saveVoiceDesignEntry(entry: Omit<SavedVoiceDesign, "savedAt">): SavedVoiceDesign[] {
  const cur = loadSavedVoiceDesigns();
  const next: SavedVoiceDesign[] = [
    { ...entry, savedAt: Date.now() },
    ...cur.filter((e) => e.voiceId !== entry.voiceId),
  ].slice(0, MAX_ITEMS);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  notifySavedVoiceDesignsChanged();
  return next;
}

export function removeSavedVoiceDesign(voiceId: string): SavedVoiceDesign[] {
  const next = loadSavedVoiceDesigns().filter((e) => e.voiceId !== voiceId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  notifySavedVoiceDesignsChanged();
  return next;
}
