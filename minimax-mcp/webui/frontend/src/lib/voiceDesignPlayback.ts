/** 音色设计接口返回的 trial_audio（hex）解析为可播放 Blob URL */

import { hexToUint8Array } from "@/lib/musicPlayback";

function sniffAudioMime(bytes: Uint8Array): string {
  if (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return "audio/mpeg";
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return "audio/mpeg";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46
  ) {
    return "audio/wav";
  }
  return "audio/mpeg";
}

export type VoiceDesignPlaybackParse = {
  audioSrc: string | null;
  mime: string;
  voiceId: string | null;
  error: string | null;
};

/** 从 POST /v1/voice_design 代理返回的 JSON 解析试听音频 */
export function parseVoiceDesignResult(data: unknown): VoiceDesignPlaybackParse {
  if (!data || typeof data !== "object") {
    return { audioSrc: null, mime: "audio/mpeg", voiceId: null, error: "空响应" };
  }
  const o = data as Record<string, unknown>;
  const vid = typeof o.voice_id === "string" && o.voice_id.trim() ? o.voice_id.trim() : null;
  const base = o.base_resp as Record<string, unknown> | undefined;
  if (base && Number(base.status_code) !== 0) {
    return {
      audioSrc: null,
      mime: "audio/mpeg",
      voiceId: vid,
      error: String(base.status_msg ?? `错误码 ${base.status_code}`),
    };
  }
  const raw = o.trial_audio;
  if (typeof raw !== "string" || !raw.trim()) {
    return { audioSrc: null, mime: "audio/mpeg", voiceId: vid, error: "响应中无 trial_audio" };
  }
  const s = raw.trim();
  if (s.startsWith("http://") || s.startsWith("https://")) {
    return { audioSrc: s, mime: "audio/mpeg", voiceId: vid, error: null };
  }
  try {
    const bytes = hexToUint8Array(s);
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const mime = sniffAudioMime(copy);
    const blob = new Blob([copy], { type: mime });
    return { audioSrc: URL.createObjectURL(blob), mime, voiceId: vid, error: null };
  } catch (e) {
    return {
      audioSrc: null,
      mime: "audio/mpeg",
      voiceId: vid,
      error: e instanceof Error ? e.message : "音频解码失败",
    };
  }
}

/** 展示用 JSON：省略超长 hex，避免卡顿 */
export function summarizeVoiceDesignForDisplay(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  const copy = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
  if (typeof copy.trial_audio === "string" && copy.trial_audio.length > 120) {
    copy.trial_audio = `[hex 已省略 ${copy.trial_audio.length} 字符 — 请使用上方播放器试听]`;
  }
  return copy;
}
