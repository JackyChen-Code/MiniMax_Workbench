import { getSessionFetchHeaders } from "./minimaxSession";

const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const sessionHeaders = getSessionFetchHeaders();
  const headers = new Headers(init?.headers ?? undefined);
  for (const [k, v] of Object.entries(sessionHeaders)) {
    headers.set(k, v);
  }
  const resp = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!resp.ok) {
    let msg = `${resp.status} ${resp.statusText}`;
    try {
      const body = await resp.json();
      msg = body.detail || body.message || msg;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  return (await resp.json()) as T;
}

export interface ConfigStatus {
  /** 当前顶栏区域（请求头域名）下是否已有可用密钥 */
  api_key_configured: boolean;
  api_key_cn_configured: boolean;
  api_key_overseas_configured: boolean;
  api_host: string;
  default_text_model: string;
  /** 解析后的历史目录（绝对路径） */
  web_history_dir: string;
  /** web_module_history.json 绝对路径 */
  web_history_file: string;
  /** .env 中的 MINIMAX_WEB_HISTORY_DIR 原文，未配置时为 null */
  web_history_dir_raw: string | null;
  /** 解析后的生成物根目录（含 tts / tts_async / videos 等子目录） */
  output_dir: string;
  /** .env 中的 MINIMAX_OUTPUT_DIR 原文 */
  output_dir_raw: string | null;
}

export type HealthResult = ConfigStatus & {
  base_url_reachable?: boolean | null;
  auth_valid?: boolean | null;
  notes?: string[];
};

export const api = {
  configStatus: () => request<ConfigStatus>("/config/status"),

  /** 本机打开系统文件夹选择（仅回环地址；后端 PowerShell / zenity / tkinter） */
  browseDataRoot: () => request<{ path: string }>("/config/browse-data-root", { method: "POST" }),

  updateConfig: (cfg: {
    api_key_cn?: string;
    api_key_overseas?: string;
    api_host?: string;
    default_text_model?: string;
    /** 数据根目录：同时写入 WEB_HISTORY 与 OUTPUT_DIR=根/artifacts；空字符串则删除两项恢复默认 */
    data_root?: string;
    web_history_dir?: string;
  }) =>
    request<ConfigStatus>("/config/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cfg),
    }),

  health: () => request<HealthResult>("/config/status"),

  chat: (body: {
    messages: { role: string; content: string }[];
    model?: string;
    temperature?: number;
    top_p?: number;
    max_tokens?: number;
  }) =>
    request<Record<string, unknown>>("/chat/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  /** 同步 T2A：字段与 TTSRequest / 开放平台 t2a_v2 一致 */
  tts: (body: Record<string, unknown>) =>
    request<{ audio_path: string; model: string }>("/tts/synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  image: (body: {
    prompt: string;
    model?: string;
    aspect_ratio?: string;
    n?: number;
    response_format?: string;
  }) =>
    request<{ data: { image_base64: string[] }; local_paths?: string[] }>(
      "/image/generate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    ),

  /** 视频生成，body 与官方 POST /v1/video_generation 一致 */
  video: (body: Record<string, unknown>) =>
    request<Record<string, unknown>>("/video/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  videoQuery: (task_id: string) =>
    request<Record<string, unknown>>(`/video/query/${encodeURIComponent(task_id)}`),

  videoArchive: (body: { file_id: string; task_id?: string }) =>
    request<{
      local_relative_path: string;
      local_url: string;
      bytes: number;
      filename: string;
      saved_at: number;
    }>("/video/archive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  videoLocalList: () =>
    request<{
      directory: string;
      files: { name: string; relative_path: string; url: string; bytes: number; mtime: number }[];
    }>("/video/local"),

  videoLocalDelete: (name: string) =>
    request<{ ok: boolean }>(`/video/local/${encodeURIComponent(name)}`, {
      method: "DELETE",
    }),

  music: (body: {
    prompt: string;
    lyrics?: string;
    model?: string;
    format?: string;
    sample_rate?: number;
    bitrate?: number;
    output_format?: "url" | "hex";
    is_instrumental?: boolean;
    lyrics_optimizer?: boolean;
    audio_url?: string;
    cover_feature_id?: string;
  }) =>
    request<unknown>("/music/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  musicLyrics: (body: {
    prompt: string;
    mode?: "write_full_song" | "edit" | "continuation";
    lyrics?: string;
    structure_result?: string;
  }) =>
    request<unknown>("/music/lyrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  musicCoverPreprocess: (body: { audio_url: string; model?: string }) =>
    request<unknown>("/music/cover-preprocess", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  /** 异步长文本语音：请求体与官方 POST /v1/t2a_async_v2 一致 */
  ttsAsyncCreate: (body: Record<string, unknown>) =>
    request<Record<string, unknown>>("/tts-async/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  ttsAsyncQuery: (taskId: string) =>
    request<Record<string, unknown>>(`/tts-async/query/${encodeURIComponent(taskId)}`),

  /** 将异步任务产出的 file_id 下载到本机 output_dir/tts_async，经 /api/files 提供访问 */
  ttsAsyncArchive: (body: { file_id: string; task_id?: string; format?: string }) =>
    request<{
      local_relative_path: string;
      local_url: string;
      bytes: number;
      filename: string;
      saved_at: number;
    }>("/tts-async/archive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  ttsAsyncLocalList: () =>
    request<{
      directory: string;
      files: { name: string; relative_path: string; url: string; bytes: number; mtime: number }[];
    }>("/tts-async/local"),

  ttsAsyncLocalDelete: (name: string) =>
    request<{ ok: boolean }>(`/tts-async/local/${encodeURIComponent(name)}`, {
      method: "DELETE",
    }),

  /** 视频 Agent（模板视频）：请求体与官方 POST /v1/video_template_generation 一致 */
  videoAgentCreate: (body: Record<string, unknown>) =>
    request<Record<string, unknown>>("/video-agent/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  videoAgentQuery: (taskId: string) =>
    request<Record<string, unknown>>(`/video-agent/query/${encodeURIComponent(taskId)}`),

  listVoices: (voiceType?: string) =>
    request<Record<string, unknown>>(
      `/voice/voices${voiceType ? `?voice_type=${encodeURIComponent(voiceType)}` : ""}`
    ),

  voiceDesign: (body: {
    prompt: string;
    preview_text: string;
    voice_id?: string;
    model?: string;
  }) =>
    request<Record<string, unknown>>("/voice/design", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  voiceClone: (form: FormData) =>
    request<Record<string, unknown>>("/voice/clone", {
      method: "POST",
      body: form,
    }),

  fileServiceUpload: (form: FormData) =>
    request<Record<string, unknown>>("/file-service/upload", {
      method: "POST",
      body: form,
    }),

  fileServiceRetrieve: (fileId: string) =>
    request<Record<string, unknown>>(`/file-service/retrieve/${encodeURIComponent(fileId)}`),

  /** 本地数据目录文件列表（分页 + purpose 筛选子目录）；根目录见设置中的数据文件夹 */
  fileServiceList: (params: { page?: number; size?: number; purpose?: string }) => {
    const sp = new URLSearchParams();
    if (params.page != null) sp.set("page", String(params.page));
    if (params.size != null) sp.set("size", String(params.size));
    sp.set("purpose", params.purpose ?? "all");
    return request<Record<string, unknown>>(`/file-service/list?${sp}`);
  },

  fileServiceDelete: (body: { file_id: string; purpose: string }) =>
    request<Record<string, unknown>>("/file-service/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  /** 模块调试历史（服务端 data/web_module_history.json） */
  moduleHistoryGetStore: () =>
    request<{
      paths: Record<
        string,
        { id: string; pathname: string; at: number; title: string; payload?: unknown }[]
      >;
    }>("/module-history/store"),

  moduleHistoryPutStore: (body: { paths: Record<string, unknown> }) =>
    request<{
      paths: Record<
        string,
        { id: string; pathname: string; at: number; title: string; payload?: unknown }[]
      >;
    }>("/module-history/store", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
};