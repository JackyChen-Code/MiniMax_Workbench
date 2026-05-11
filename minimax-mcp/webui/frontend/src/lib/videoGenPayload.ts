export type VideoGenMode = "t2v" | "i2v" | "start_end" | "subject";

export type VideoGenFormState = {
  mode: VideoGenMode;
  prompt: string;
  model: string;
  duration: number;
  resolution: string;
  firstFrameImage: string;
  lastFrameImage: string;
  /** 主体参考：每行或逗号分隔的图片 URL */
  subjectRefImages: string;
};

const MODE_LABEL: Record<VideoGenMode, string> = {
  t2v: "文生视频",
  i2v: "图生视频",
  start_end: "首尾帧",
  subject: "主体参考",
};

export function videoModeLabel(mode: VideoGenMode): string {
  return MODE_LABEL[mode];
}

/** 构建 POST /v1/video_generation 与本地 /api/video/generate 的请求体 */
export function buildVideoGeneratePayload(s: VideoGenFormState): Record<string, unknown> {
  const base: Record<string, unknown> = {
    model: s.model,
    duration: s.duration,
    resolution: s.resolution,
    async_mode: false,
  };
  if (s.prompt.trim()) base.prompt = s.prompt.trim();

  switch (s.mode) {
    case "t2v":
      return base;
    case "i2v":
      if (s.firstFrameImage.trim()) base.first_frame_image = s.firstFrameImage.trim();
      return base;
    case "start_end":
      if (s.firstFrameImage.trim()) base.first_frame_image = s.firstFrameImage.trim();
      if (s.lastFrameImage.trim()) base.last_frame_image = s.lastFrameImage.trim();
      return base;
    case "subject": {
      const urls = s.subjectRefImages
        .split(/[\n,]+/)
        .map((x) => x.trim())
        .filter(Boolean);
      if (urls.length) {
        base.subject_reference = [{ type: "character", image: urls }];
      }
      return base;
    }
    default:
      return base;
  }
}

export function validateVideoForm(s: VideoGenFormState): string | null {
  if (s.mode === "t2v" && !s.prompt.trim()) return "请输入视频描述。";
  if (s.mode === "i2v") {
    if (!s.prompt.trim()) return "图生视频需要填写描述。";
    if (!s.firstFrameImage.trim()) return "请填写首帧图片 URL（或可先上传文件拿到 URL）。";
  }
  if (s.mode === "start_end") {
    if (!s.prompt.trim()) return "首尾帧模式需要填写描述。";
    if (!s.firstFrameImage.trim() || !s.lastFrameImage.trim()) return "请同时填写首帧与尾帧图片 URL。";
  }
  if (s.mode === "subject") {
    if (!s.prompt.trim()) return "主体参考模式需要填写描述。";
    if (!s.subjectRefImages.trim()) return "请至少填写一张人物参考图 URL（每行或逗号分隔）。";
  }
  return null;
}
