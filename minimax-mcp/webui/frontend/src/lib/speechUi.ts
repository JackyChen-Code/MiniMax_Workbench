/** 与 solutions.minimaxi.com 调试台「语音」页面对齐的常量与工具 */

export const SYNC_TEXT_MAX = 10_000;
export const ASYNC_TEXT_MAX = 50_000;

/** 官方 T2A 2.8 支持的语气标签（插入到文本中） */
export const SPEECH_INTERJECTION_TAGS: { label: string; tag: string }[] = [
  { label: "笑声", tag: "(laughs)" },
  { label: "轻笑", tag: "(chuckle)" },
  { label: "咳嗽", tag: "(coughs)" },
  { label: "清嗓子", tag: "(clear-throat)" },
  { label: "呻吟", tag: "(groans)" },
  { label: "换气", tag: "(breath)" },
  { label: "喘气", tag: "(pant)" },
  { label: "吸气", tag: "(inhale)" },
  { label: "呼气", tag: "(exhale)" },
  { label: "倒吸气", tag: "(gasps)" },
  { label: "吸鼻子", tag: "(sniffs)" },
  { label: "叹气", tag: "(sighs)" },
  { label: "喷鼻息", tag: "(snorts)" },
  { label: "打嗝", tag: "(burps)" },
  { label: "咂嘴", tag: "(lip-smacking)" },
  { label: "哼唱", tag: "(humming)" },
  { label: "嘶嘶声", tag: "(hissing)" },
  { label: "嗯", tag: "(emm)" },
  { label: "喷嚏", tag: "(sneezes)" },
];

/** 情绪 → API voice_setting.emotion；null 表示自动 */
export const SPEECH_EMOTIONS: { label: string; value: string | null }[] = [
  { label: "自动", value: null },
  { label: "开心", value: "happy" },
  { label: "悲伤", value: "sad" },
  { label: "愤怒", value: "angry" },
  { label: "恐惧", value: "fearful" },
  { label: "厌恶", value: "disgusted" },
  { label: "惊讶", value: "surprised" },
  { label: "中性", value: "calm" },
  { label: "生动", value: "fluent" },
  { label: "低语", value: "whisper" },
];

export const VOICE_PRESETS: { label: string; id: string }[] = [
  { label: "女声 · 少女", id: "female-shaonv" },
  { label: "男声 · 少年", id: "male-shaonian" },
  { label: "女声 · 天真", id: "female-tianmei" },
  { label: "男声 · 博士", id: "male-boli" },
  { label: "青涩青年-男（示例）", id: "male-qn-qingse" },
  { label: "有声书男声1（示例）", id: "audiobook_male_1" },
];

export function isSpeech28Model(model: string): boolean {
  return model.startsWith("speech-2.8");
}

export function isSpeech26Model(model: string): boolean {
  return model.startsWith("speech-2.6");
}

export function emotionAllowed(model: string, emotion: string | null): boolean {
  if (emotion === null || emotion === "calm") return true;
  if (emotion === "whisper") return isSpeech26Model(model);
  if (emotion === "fluent") return isSpeech26Model(model) || isSpeech28Model(model);
  return true;
}

export function insertAtCursor(
  el: HTMLTextAreaElement | null,
  text: string,
  setValue: (s: string) => void,
  current: string
): void {
  if (!el) {
    setValue(current + text);
    return;
  }
  const start = el.selectionStart ?? current.length;
  const end = el.selectionEnd ?? current.length;
  const next = current.slice(0, start) + text + current.slice(end);
  setValue(next);
  requestAnimationFrame(() => {
    el.focus();
    const pos = start + text.length;
    el.setSelectionRange(pos, pos);
  });
}
