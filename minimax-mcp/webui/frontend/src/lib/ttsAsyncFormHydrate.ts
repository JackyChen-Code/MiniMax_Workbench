/**
 * 从异步 T2A 请求 JSON（与 POST /v1/t2a_async_v2 体一致）解析出表单字段，用于历史回溯回填。
 */

export type TtsAsyncFormFields = {
  text: string;
  model: string;
  voiceId: string;
  speed: number;
  vol: number;
  pitch: number;
  emotion: string | null;
  languageBoost: string;
  sampleRate: number;
  bitrate: number;
  channel: number;
  format: string;
  pronunciationLines: string;
  aigcWatermark: boolean;
};

function num(v: unknown, fallback: number): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
  return fallback;
}

/** 从请求 body 解析；缺省字段用 defaults 补全 */
export function formFieldsFromAsyncBody(
  body: Record<string, unknown>,
  defaults: TtsAsyncFormFields
): TtsAsyncFormFields {
  const vs = body.voice_setting;
  const voice =
    vs && typeof vs === "object" && vs !== null ? (vs as Record<string, unknown>) : {};
  const au = body.audio_setting;
  const audio =
    au && typeof au === "object" && au !== null ? (au as Record<string, unknown>) : {};
  const pr = body.pronunciation_dict;
  const dict =
    pr && typeof pr === "object" && pr !== null ? (pr as Record<string, unknown>) : {};

  let pronunciationLines = defaults.pronunciationLines;
  const tone = dict.tone;
  if (Array.isArray(tone)) {
    pronunciationLines = tone.filter((t): t is string => typeof t === "string").join("\n");
  }

  const em = voice.emotion;
  const emotion =
    em === null || em === undefined || em === ""
      ? null
      : typeof em === "string"
        ? em
        : defaults.emotion;

  const sr =
    typeof audio.audio_sample_rate === "number"
      ? audio.audio_sample_rate
      : typeof audio.sample_rate === "number"
        ? (audio.sample_rate as number)
        : defaults.sampleRate;

  return {
    text: typeof body.text === "string" ? body.text : defaults.text,
    model: typeof body.model === "string" ? body.model : defaults.model,
    voiceId: typeof voice.voice_id === "string" ? voice.voice_id : defaults.voiceId,
    speed: num(voice.speed, defaults.speed),
    vol: num(voice.vol, defaults.vol),
    pitch: Math.round(num(voice.pitch, defaults.pitch)),
    emotion,
    languageBoost:
      typeof body.language_boost === "string" ? body.language_boost : defaults.languageBoost,
    sampleRate: Math.round(sr),
    bitrate: Math.round(num(audio.bitrate, defaults.bitrate)),
    channel: Math.round(num(audio.channel, defaults.channel)),
    format: typeof audio.format === "string" ? audio.format : defaults.format,
    pronunciationLines,
    aigcWatermark:
      typeof body.aigc_watermark === "boolean" ? body.aigc_watermark : defaults.aigcWatermark,
  };
}

/** 尝试解析 json 字符串为 body，失败返回 null */
export function tryParseAsyncBodyJson(jsonText: string): Record<string, unknown> | null {
  try {
    const v = JSON.parse(jsonText) as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    return v as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** 历史条目顶层（旧版快照）上的表单字段 */
export function partialFormFromTopLevelPayload(p: Record<string, unknown>): Partial<TtsAsyncFormFields> {
  const o: Partial<TtsAsyncFormFields> = {};
  if (typeof p.text === "string") o.text = p.text;
  if (typeof p.model === "string") o.model = p.model;
  if (typeof p.voiceId === "string") o.voiceId = p.voiceId;
  if (typeof p.speed === "number") o.speed = p.speed;
  if (typeof p.vol === "number") o.vol = p.vol;
  if (typeof p.pitch === "number") o.pitch = p.pitch;
  if (p.emotion === null || typeof p.emotion === "string") o.emotion = p.emotion as string | null;
  if (typeof p.languageBoost === "string") o.languageBoost = p.languageBoost;
  if (typeof p.sampleRate === "number") o.sampleRate = p.sampleRate;
  if (typeof p.bitrate === "number") o.bitrate = p.bitrate;
  if (typeof p.channel === "number") o.channel = p.channel;
  if (typeof p.format === "string") o.format = p.format;
  if (typeof p.pronunciationLines === "string") o.pronunciationLines = p.pronunciationLines;
  if (typeof p.aigcWatermark === "boolean") o.aigcWatermark = p.aigcWatermark;
  return o;
}

export function previewTextFromTtsAsyncHistoryPayload(payload: unknown, maxLen = 96): string {
  if (!payload || typeof payload !== "object") return "";
  const p = payload as Record<string, unknown>;
  if (typeof p.text === "string" && p.text.trim()) return p.text.trim().slice(0, maxLen);
  if (typeof p.lastCreatePreview === "string" && p.lastCreatePreview.trim())
    return p.lastCreatePreview.trim().slice(0, maxLen);
  const j = typeof p.jsonText === "string" ? tryParseAsyncBodyJson(p.jsonText) : null;
  if (j && typeof j.text === "string" && j.text.trim()) return j.text.trim().slice(0, maxLen);
  return "";
}

export function voiceModelFromTtsAsyncHistoryPayload(payload: unknown): {
  voiceId?: string;
  model?: string;
} {
  if (!payload || typeof payload !== "object") return {};
  const p = payload as Record<string, unknown>;
  let voiceId = typeof p.voiceId === "string" ? p.voiceId : undefined;
  let model = typeof p.model === "string" ? p.model : undefined;
  const j = typeof p.jsonText === "string" ? tryParseAsyncBodyJson(p.jsonText) : null;
  if (j) {
    if (!model && typeof j.model === "string") model = j.model;
    if (!voiceId) {
      const vs = j.voice_setting;
      if (vs && typeof vs === "object" && vs !== null) {
        const vid = (vs as Record<string, unknown>).voice_id;
        if (typeof vid === "string") voiceId = vid;
      }
    }
  }
  return { voiceId, model };
}
