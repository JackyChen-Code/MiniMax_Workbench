/** 将 MiniMax music_generation 返回的 hex 音频转为可播放的 Blob URL */

export function hexToUint8Array(hex: string): Uint8Array {
  const clean = hex.trim().replace(/\s+/g, "");
  if (clean.length % 2 !== 0) {
    throw new Error("无效的十六进制音频长度");
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    out[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return out;
}

export type MusicPlaybackParse = {
  audioSrc: string | null;
  mime: string;
  error: string | null;
};

/** 从接口 JSON 解析出 <audio> 可用的 src（blob: 或 https:） */
export function parseMusicPlayback(data: unknown): MusicPlaybackParse {
  const mimeFromFormat = (fmt: unknown): string => {
    if (fmt === "wav") return "audio/wav";
    if (fmt === "pcm") return "audio/pcm";
    if (fmt === "flac") return "audio/flac";
    return "audio/mpeg";
  };

  if (!data || typeof data !== "object") {
    return { audioSrc: null, mime: "audio/mpeg", error: "空响应" };
  }
  const o = data as Record<string, unknown>;
  const base = o.base_resp as Record<string, unknown> | undefined;
  if (base && Number(base.status_code) !== 0) {
    return {
      audioSrc: null,
      mime: "audio/mpeg",
      error: String(base.status_msg ?? `错误码 ${base.status_code}`),
    };
  }
  const d = o.data as Record<string, unknown> | undefined;
  const audio = d?.audio;
  if (typeof audio !== "string" || !audio.trim()) {
    return { audioSrc: null, mime: "audio/mpeg", error: "响应中无音频数据" };
  }
  const raw = audio.trim();
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return { audioSrc: raw, mime: "audio/mpeg", error: null };
  }
  const extra = o.extra_info as Record<string, unknown> | undefined;
  const mime = mimeFromFormat(extra?.audio_format);
  try {
    const bytes = hexToUint8Array(raw);
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const blob = new Blob([copy], { type: mime });
    return { audioSrc: URL.createObjectURL(blob), mime, error: null };
  } catch (e) {
    return {
      audioSrc: null,
      mime: "audio/mpeg",
      error: e instanceof Error ? e.message : "音频解码失败",
    };
  }
}

/** 用于调试展示：去掉超长 hex，避免页面卡死 */
export function summarizeMusicResultForDisplay(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  const copy = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
  const d = copy.data as Record<string, unknown> | undefined;
  if (d && typeof d.audio === "string" && d.audio.length > 120) {
    d.audio = `[hex 已省略 ${d.audio.length} 字符 — 请使用播放器收听]`;
  }
  return copy;
}
