const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE}${path}`, init);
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
  api_key_configured: boolean;
  api_host: string;
  default_text_model: string;
}

export interface HealthResult {
  api_key_configured: boolean;
  api_host: string;
  base_url_reachable: boolean | null;
  auth_valid: boolean | null;
  notes: string[];
}

export const api = {
  configStatus: () => request<ConfigStatus>("/config/status"),

  updateConfig: (cfg: { api_key?: string; api_host?: string; default_text_model?: string }) =>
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
    max_tokens?: number;
  }) =>
    request<{ choices: { message: { content: string } }[] }>("/chat/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  tts: (body: {
    text: string;
    voice_id?: string;
    model?: string;
    speed?: number;
    output_format?: string;
  }) =>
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

  video: (body: {
    prompt?: string;
    model?: string;
    first_frame_image?: string;
    duration?: number;
    resolution?: string;
    async_mode?: boolean;
  }) =>
    request<{ task_id: string }>("/video/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  videoQuery: (task_id: string) =>
    request<{ status: string; file_id?: string }>(`/video/query/${task_id}`),

  music: (body: { prompt: string; lyrics: string; format?: string }) =>
    request<unknown>("/music/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
};