/**
 * 与仓库内 pay.md（按量计费）主推模型对齐，便于选择对应计费档。
 */

export type ModelOption = { value: string; label: string };

/** 文本对话 / Anthropic 兼容 messages */
export const TEXT_CHAT_MODELS: ModelOption[] = [
  { value: "MiniMax-M2.7", label: "MiniMax-M2.7" },
  { value: "MiniMax-M2.7-highspeed", label: "MiniMax-M2.7-highspeed" },
  { value: "MiniMax-M2.5", label: "MiniMax-M2.5" },
  { value: "MiniMax-M2.5-highspeed", label: "MiniMax-M2.5-highspeed" },
  { value: "M2-her", label: "M2-her（角色扮演 / 多轮）" },
  { value: "MiniMax-M2.1", label: "MiniMax-M2.1（历史）" },
  { value: "MiniMax-M2.1-highspeed", label: "MiniMax-M2.1-highspeed（历史）" },
  { value: "MiniMax-M2", label: "MiniMax-M2（历史）" },
  { value: "MiniMax-Text-01", label: "MiniMax-Text-01（经典）" },
];

/** 同步语音合成 T2A（命名对齐 solutions / platform 文档） */
export const TTS_MODELS: ModelOption[] = [
  { value: "speech-2.8-hd", label: "Speech 2.8 HD · 最新旗舰音质" },
  { value: "speech-2.8-turbo", label: "Speech 2.8 Turbo · 最新低时延" },
  { value: "speech-2.6-hd", label: "Speech 2.6 HD · 极致音质与韵律" },
  { value: "speech-2.6-turbo", label: "Speech 2.6 Turbo · 超低时延" },
  { value: "speech-02-hd", label: "Speech 02 HD · 稳定性好" },
  { value: "speech-02-turbo", label: "Speech 02 Turbo · 性能出色" },
  { value: "speech-01-hd", label: "Speech 01 HD · 经典" },
  { value: "speech-01-turbo", label: "Speech 01 Turbo · 经典快速" },
];

/** 图像生成 */
export const IMAGE_MODELS: ModelOption[] = [
  { value: "image-01", label: "image-01" },
  { value: "image-01-live", label: "image-01-live" },
];

/** 视频生成 */
export const VIDEO_MODELS: ModelOption[] = [
  { value: "MiniMax-Hailuo-2.3-Fast", label: "MiniMax-Hailuo-2.3-Fast" },
  { value: "MiniMax-Hailuo-2.3", label: "MiniMax-Hailuo-2.3" },
  { value: "MiniMax-Hailuo-02", label: "MiniMax-Hailuo-02（首尾帧等）" },
  { value: "S2V-01", label: "S2V-01（主体参考）" },
];

/** 音乐生成（与 MiniMax /v1/music_generation 的 model 枚举一致；pay.md 里为计费宣传名） */
export const MUSIC_MODELS: ModelOption[] = [
  { value: "music-2.6", label: "music-2.6（文生音乐 · 推荐）" },
  { value: "music-2.6-free", label: "music-2.6-free（免费档 · 限流）" },
  { value: "music-cover", label: "music-cover（翻唱 · 需参考音频）" },
  { value: "music-cover-free", label: "music-cover-free（翻唱免费档）" },
];
