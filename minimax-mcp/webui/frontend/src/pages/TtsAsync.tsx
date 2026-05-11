import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Send, RotateCcw, RefreshCw, Download } from "lucide-react";
import { ModelSelect } from "@/components/ModelSelect";
import { SpeechCustomVoiceHelper } from "@/components/SpeechCustomVoiceHelper";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import PageModuleHistory from "@/components/PageModuleHistory";
import { api } from "@/lib/api";
import { TTS_MODELS } from "@/lib/pricingModels";
import { webOrigin } from "@/lib/curlSnippet";
import { addModuleHistory, patchModuleHistoryTtsAsyncByTaskId } from "@/lib/moduleHistory";
import { fileServiceContentUrl } from "@/lib/fileServiceUrls";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";
import {
  ASYNC_TEXT_MAX,
  SPEECH_INTERJECTION_TAGS,
  SPEECH_EMOTIONS,
  VOICE_PRESETS,
  insertAtCursor,
  emotionAllowed,
  isSpeech28Model,
} from "@/lib/speechUi";
import {
  formFieldsFromAsyncBody,
  tryParseAsyncBodyJson,
  partialFormFromTopLevelPayload,
  type TtsAsyncFormFields,
} from "@/lib/ttsAsyncFormHydrate";
import {
  pickTaskId,
  pickFileId,
  pickTraceId,
  readStatusLabel,
  classifyTtsAsyncQueryStatus,
} from "@/lib/ttsAsyncApiResponse";

/** 历史里保存的下载格式（与表单「格式」下拉一致） */
const HISTORY_AUDIO_FORMATS = new Set(["mp3", "pcm", "flac"]);

function normalizeHistoryAudioFormat(v: unknown): string | null {
  if (typeof v !== "string" || !v.trim()) return null;
  const x = v.trim().replace(/^\./, "").toLowerCase();
  return HISTORY_AUDIO_FORMATS.has(x) ? x : null;
}

function applyFormFieldsToState(f: TtsAsyncFormFields, setters: {
  setText: (v: string) => void;
  setModel: (v: string) => void;
  setVoiceId: (v: string) => void;
  setSpeed: (v: number) => void;
  setVol: (v: number) => void;
  setPitch: (v: number) => void;
  setEmotion: (v: string | null) => void;
  setLanguageBoost: (v: string) => void;
  setSampleRate: (v: number) => void;
  setBitrate: (v: number) => void;
  setChannel: (v: number) => void;
  setFormat: (v: string) => void;
  setPronunciationLines: (v: string) => void;
  setAigcWatermark: (v: boolean) => void;
}) {
  setters.setText(f.text);
  setters.setModel(f.model);
  setters.setVoiceId(f.voiceId);
  setters.setSpeed(f.speed);
  setters.setVol(f.vol);
  setters.setPitch(f.pitch);
  setters.setEmotion(f.emotion);
  setters.setLanguageBoost(f.languageBoost);
  setters.setSampleRate(f.sampleRate);
  setters.setBitrate(f.bitrate);
  setters.setChannel(f.channel);
  setters.setFormat(f.format);
  setters.setPronunciationLines(f.pronunciationLines);
  setters.setAigcWatermark(f.aigcWatermark);
}

function buildAsyncBodyFromForm(s: {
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
}): Record<string, unknown> {
  const tones = s.pronunciationLines
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const voice_setting: Record<string, unknown> = {
    voice_id: s.voiceId,
    speed: s.speed,
    vol: s.vol,
    pitch: s.pitch,
  };
  if (s.emotion) voice_setting.emotion = s.emotion;
  return {
    model: s.model,
    text: s.text,
    voice_setting,
    audio_setting: {
      audio_sample_rate: s.sampleRate,
      bitrate: s.bitrate,
      format: s.format,
      channel: s.channel,
    },
    pronunciation_dict: { tone: tones },
    aigc_watermark: s.aigcWatermark,
    language_boost: s.languageBoost.trim() || "auto",
  };
}

const DEFAULT_LONG_TEXT =
  "真正的危险不是计算机开始像人一样思考，而是人开始像计算机一样思考。计算机只是可以帮我们处理一些简单事务。";

const INITIAL_FORM: TtsAsyncFormFields = {
  text: DEFAULT_LONG_TEXT,
  model: "speech-2.8-hd",
  voiceId: "audiobook_male_1",
  speed: 1,
  vol: 1,
  pitch: 0,
  emotion: null,
  languageBoost: "auto",
  sampleRate: 32000,
  bitrate: 128000,
  channel: 2,
  format: "mp3",
  pronunciationLines: "危险/dangerous",
  aigcWatermark: false,
};

export default function TtsAsync() {
  const queryClient = useQueryClient();
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const taRef = useRef<HTMLTextAreaElement>(null);
  const lastSubmittedRef = useRef<Record<string, unknown>>({});
  const lastHistoryFilePatchRef = useRef<{ sig: string } | null>(null);
  const lastArchiveAttemptRef = useRef<string | null>(null);

  const [inputTab, setInputTab] = useState<"text" | "file">("text");
  const [editorMode, setEditorMode] = useState<"form" | "raw">("form");

  const [text, setText] = useState(DEFAULT_LONG_TEXT);
  const [voiceId, setVoiceId] = useState("audiobook_male_1");
  const [model, setModel] = useState("speech-2.8-hd");
  const [speed, setSpeed] = useState(1);
  const [vol, setVol] = useState(1);
  const [pitch, setPitch] = useState(0);
  const [emotion, setEmotion] = useState<string | null>(null);
  const [languageBoost, setLanguageBoost] = useState("auto");
  const [sampleRate, setSampleRate] = useState(32000);
  const [bitrate, setBitrate] = useState(128000);
  const [channel, setChannel] = useState(2);
  const [format, setFormat] = useState("mp3");
  const [pronunciationLines, setPronunciationLines] = useState("危险/dangerous");
  const [aigcWatermark, setAigcWatermark] = useState(false);

  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify(buildAsyncBodyFromForm(INITIAL_FORM), null, 2)
  );
  const [taskId, setTaskId] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const buildFormSnapshot = () => ({
    text,
    model,
    voiceId,
    speed,
    vol,
    pitch,
    emotion,
    languageBoost,
    sampleRate,
    bitrate,
    channel,
    format,
    pronunciationLines,
    aigcWatermark,
  });

  const syncJsonFromForm = useCallback(() => {
    setJsonText(JSON.stringify(buildAsyncBodyFromForm(buildFormSnapshot()), null, 2));
  }, [
    text,
    model,
    voiceId,
    speed,
    vol,
    pitch,
    emotion,
    languageBoost,
    sampleRate,
    bitrate,
    channel,
    format,
    pronunciationLines,
    aigcWatermark,
  ]);

  const applyRestore = useCallback((payload: unknown) => {
    if (!payload || typeof payload !== "object") return;
    const p = payload as Record<string, unknown>;
    if (p.kind !== "tts-async") return;

    const partialTop = partialFormFromTopLevelPayload(p);
    const defaults: TtsAsyncFormFields = { ...INITIAL_FORM, ...partialTop };

    const body =
      typeof p.jsonText === "string" && p.jsonText.trim()
        ? tryParseAsyncBodyJson(p.jsonText.trim())
        : null;

    const fmtFromHistory = normalizeHistoryAudioFormat(p.resultAudioFormat);

    if (body) {
      const f0 = formFieldsFromAsyncBody(body, defaults);
      const f = fmtFromHistory ? { ...f0, format: fmtFromHistory } : f0;
      setEditorMode("form");
      applyFormFieldsToState(f, {
        setText,
        setModel,
        setVoiceId,
        setSpeed,
        setVol,
        setPitch,
        setEmotion,
        setLanguageBoost,
        setSampleRate,
        setBitrate,
        setChannel,
        setFormat,
        setPronunciationLines,
        setAigcWatermark,
      });
      setJsonText(JSON.stringify(buildAsyncBodyFromForm(f), null, 2));
    } else if (Object.keys(partialTop).length > 0 || p.mode === "form") {
      setEditorMode("form");
      const f0: TtsAsyncFormFields = { ...defaults };
      const f = fmtFromHistory ? { ...f0, format: fmtFromHistory } : f0;
      applyFormFieldsToState(f, {
        setText,
        setModel,
        setVoiceId,
        setSpeed,
        setVol,
        setPitch,
        setEmotion,
        setLanguageBoost,
        setSampleRate,
        setBitrate,
        setChannel,
        setFormat,
        setPronunciationLines,
        setAigcWatermark,
      });
      setJsonText(JSON.stringify(buildAsyncBodyFromForm(f), null, 2));
    } else if (typeof p.jsonText === "string") {
      setEditorMode("raw");
      setJsonText(p.jsonText);
      if (fmtFromHistory) setFormat(fmtFromHistory);
    }

    if (p.inputTab === "text" || p.inputTab === "file") setInputTab(p.inputTab);

    if (typeof p.taskId === "string" && p.taskId) {
      setTaskId(p.taskId);
      void queryClient.invalidateQueries({ queryKey: ["ttsAsyncQuery", p.taskId] });
    } else if (p.taskId === null || p.taskId === "") setTaskId(null);

    if (typeof p.parseError === "string" || p.parseError === null)
      setParseError((p.parseError as string | null) ?? null);
  }, [queryClient]);

  useHistoryRestore("/tts-async", applyRestore);

  useEffect(() => {
    lastHistoryFilePatchRef.current = null;
    lastArchiveAttemptRef.current = null;
  }, [taskId]);

  const pushAsyncHistory = (
    title: string,
    tid: string | null,
    err: string | null,
    preview: string,
    submitted: Record<string, unknown>
  ) => {
    const fromApi = formFieldsFromAsyncBody(submitted, INITIAL_FORM);
    addModuleHistory("/tts-async", title, {
      kind: "tts-async",
      mode: editorMode,
      inputTab,
      ...fromApi,
      jsonText: JSON.stringify(submitted, null, 2),
      taskId: tid,
      parseError: err,
      lastCreatePreview: preview,
    });
  };

  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.ttsAsyncCreate(body),
    onSuccess: (data) => {
      const id = pickTaskId(data);
      if (id) setTaskId(id);
      setParseError(null);
      let raw = "";
      try {
        raw = JSON.stringify(data).slice(0, 4000);
      } catch {
        raw = "";
      }
      pushAsyncHistory(id ? `任务 ${id}` : "异步 TTS 创建", id, null, raw, lastSubmittedRef.current);
    },
    onError: (e: Error) => {
      setParseError(e.message);
      pushAsyncHistory(`失败 · ${text.slice(0, 18)}`, null, e.message, "", lastSubmittedRef.current);
    },
  });

  const { data: queryData, isFetching, refetch: refetchTaskQuery } = useQuery({
    queryKey: ["ttsAsyncQuery", taskId],
    queryFn: () => api.ttsAsyncQuery(taskId!),
    enabled: !!taskId,
    refetchInterval: (q) => {
      const s = readStatusLabel(q.state.data).toLowerCase();
      if (
        s.includes("success") ||
        s.includes("fail") ||
        s.includes("complete") ||
        s.includes("error") ||
        s.includes("成功") ||
        s.includes("失败")
      )
        return false;
      return 4000;
    },
  });

  useEffect(() => {
    if (!taskId || queryData == null) return;
    const cls = classifyTtsAsyncQueryStatus(queryData);
    const fid = pickFileId(queryData as Record<string, unknown>);
    const sig = `${taskId}|${fid ?? ""}|${cls.progress}|${format}|${cls.displayLabel}`;
    const prev = lastHistoryFilePatchRef.current;
    if (prev?.sig === sig) return;
    lastHistoryFilePatchRef.current = { sig };
    const patch: Record<string, unknown> = {
      lastQueryProgress: cls.progress,
      lastQueryStatusRaw: cls.displayLabel,
      lastQueriedAt: Date.now(),
    };
    if (fid) {
      patch.resultFileId = fid;
      patch.resultAudioFormat = format;
    }
    patchModuleHistoryTtsAsyncByTaskId("/tts-async", taskId, patch);
  }, [taskId, queryData, format]);

  useEffect(() => {
    if (!taskId || queryData == null) return;
    const fid = pickFileId(queryData as Record<string, unknown>);
    if (!fid) return;
    const archSig = `${taskId}|${fid}|${format}`;
    if (lastArchiveAttemptRef.current === archSig) return;
    lastArchiveAttemptRef.current = archSig;
    let cancelled = false;
    void (async () => {
      try {
        const r = await api.ttsAsyncArchive({ file_id: fid, task_id: taskId, format });
        if (cancelled) return;
        patchModuleHistoryTtsAsyncByTaskId("/tts-async", taskId, {
          localAudioUrl: r.local_url,
          localRelativePath: r.local_relative_path,
          archivedFileId: fid,
          archivedBytes: r.bytes,
          archivedAt: r.saved_at,
        });
        void queryClient.invalidateQueries({ queryKey: ["ttsAsyncLocalList"] });
      } catch {
        if (!cancelled) lastArchiveAttemptRef.current = null;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [taskId, queryData, format]);

  const taskMeta = useMemo(() => {
    if (!taskId) return null;
    const created = (createMutation.data ?? {}) as Record<string, unknown>;
    const queried = (queryData ?? {}) as Record<string, unknown>;
    const fileId = pickFileId(queried) ?? pickFileId(created);
    const traceId = pickTraceId(queried) ?? pickTraceId(created);
    const status = readStatusLabel(queryData) || readStatusLabel(createMutation.data) || "—";
    return { fileId, traceId, status };
  }, [taskId, createMutation.data, queryData]);

  const asyncDownloadFilename = useMemo(() => {
    if (!taskId) return `minimax-async.${format}`;
    const ext = format.replace(/^\./, "") || "mp3";
    return `minimax-async-tts-${taskId}.${ext}`;
  }, [taskId, format]);

  const asyncAudioSrc = useMemo(() => {
    const fid = taskMeta?.fileId;
    if (!fid) return null;
    return fileServiceContentUrl(fid, asyncDownloadFilename);
  }, [taskMeta?.fileId, asyncDownloadFilename]);

  const asyncAudioBrowserPlayable = useMemo(() => {
    const f = format.toLowerCase();
    return f === "mp3" || f === "flac" || f === "wav";
  }, [format]);

  const queryAndRetrieveCurl = useMemo(() => {
    if (!taskId) return "";
    const host = cfg?.api_host ?? "https://api.minimaxi.com";
    const origin = webOrigin();
    const tid = taskId.replace(/'/g, "'\\''");
    return `# 查询任务状态（官方）
curl --request POST \\
  --url '${host}/v1/query/t2a_async_query_v2' \\
  --header 'Authorization: Bearer YOUR_API_KEY' \\
  --header 'Content-Type: application/json' \\
  --data '{"task_id":"${tid}"}'

# 文件检索（获取下载链接，链接约 9 小时有效）
curl --request POST \\
  --url '${host}/v1/files/retrieve' \\
  --header 'Authorization: Bearer YOUR_API_KEY' \\
  --header 'Content-Type: application/json' \\
  --data '{"file_id":"FILE_ID"}'

# 本机代理 · 查询
curl --request GET \\
  --url '${origin}/api/tts-async/query/${encodeURIComponent(taskId)}' \\
  --header 'Content-Type: application/json'`;
  }, [taskId, cfg?.api_host]);

  const curlExample = useMemo(() => {
    const origin = webOrigin();
    const sample =
      editorMode === "form"
        ? JSON.stringify(buildAsyncBodyFromForm(buildFormSnapshot()), null, 2)
        : jsonText;
    return `${sample}

curl --request POST \\
  --url '${cfg?.api_host ?? "https://api.minimaxi.com"}/v1/t2a_async_v2' \\
  --header 'Authorization: Bearer YOUR_API_KEY' \\
  --header 'Content-Type: application/json' \\
  --data @tts-async.json

curl --request POST \\
  --url '${origin}/api/tts-async/create' \\
  --header 'Content-Type: application/json' \\
  --data @tts-async.json`;
  }, [editorMode, jsonText, cfg?.api_host, text, model, voiceId, speed, vol, pitch, emotion, languageBoost, sampleRate, bitrate, channel, format, pronunciationLines, aigcWatermark]);

  const handleSubmit = () => {
    setParseError(null);
    let body: Record<string, unknown>;
    if (editorMode === "form") {
      body = buildAsyncBodyFromForm(buildFormSnapshot());
      lastSubmittedRef.current = body;
    } else {
      try {
        body = JSON.parse(jsonText) as Record<string, unknown>;
        lastSubmittedRef.current = body;
      } catch {
        setParseError("JSON 解析失败，请检查语法");
        return;
      }
    }
    if (!emotionAllowed(model, emotion)) {
      setParseError("当前模型不支持所选情绪（低语仅 2.6；生动为 2.6/2.8）。");
      return;
    }
    createMutation.mutate(body);
  };

  const resetAll = () => {
    setInputTab("text");
    setEditorMode("form");
    setText(DEFAULT_LONG_TEXT);
    setVoiceId("audiobook_male_1");
    setModel("speech-2.8-hd");
    setSpeed(1);
    setVol(1);
    setPitch(0);
    setEmotion(null);
    setLanguageBoost("auto");
    setSampleRate(32000);
    setBitrate(128000);
    setChannel(2);
    setFormat("mp3");
    setPronunciationLines("危险/dangerous");
    setAigcWatermark(false);
    setTaskId(null);
    setParseError(null);
    setJsonText(JSON.stringify(buildAsyncBodyFromForm(INITIAL_FORM), null, 2));
  };

  const onPickTxtFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      setText(raw.slice(0, ASYNC_TEXT_MAX));
      setInputTab("text");
    };
    reader.readAsText(f, "UTF-8");
    e.target.value = "";
  };

  const charCount = text.length;

  return (
    <div className="min-w-0 space-y-6">
      <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_min(100%,320px)]">
        <div className="min-w-0 space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">异步语音生成</h1>
              <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-2 py-0.5 text-[10px] text-[var(--color-fg-muted)]">
                任务历史
              </span>
              <button
                type="button"
                onClick={resetAll}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-panel)] px-3 py-1.5 text-xs font-medium text-[var(--color-fg-muted)] hover:border-red-500/40 hover:text-red-400 transition-colors"
                title="重置所有内容"
              >
                <RotateCcw size={14} />
                重置
              </button>
            </div>
            <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
              参考{" "}
              <a
                className="text-[var(--color-accent)] underline-offset-2 hover:underline"
                href="https://solutions.minimaxi.com/debug/speech-async"
                target="_blank"
                rel="noreferrer"
              >
                MiniMax 解决方案 · 异步语音
              </a>
              ；长文本最大 {ASYNC_TEXT_MAX.toLocaleString()} 字符；创建任务后返回{" "}
              <code className="rounded bg-[var(--color-panel-2)] px-1">task_id</code> 等，请轮询查询接口。
            </p>
            {!cfg?.api_key_configured && (
              <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
                请在右上角配置 <strong>API Key</strong>。
              </p>
            )}
          </div>

          <CurlCopyBlock title="curl 示例（创建任务）" code={curlExample} />

          <div className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3">
            <button
              type="button"
              onClick={() => setInputTab("text")}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                inputTab === "text"
                  ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                  : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)]"
              }`}
            >
              文本输入
            </button>
            <button
              type="button"
              onClick={() => setInputTab("file")}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                inputTab === "file"
                  ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                  : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)]"
              }`}
            >
              文件上传
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorMode("form");
                syncJsonFromForm();
              }}
              className={`ml-auto rounded-lg px-3 py-2 text-sm ${
                editorMode === "form"
                  ? "bg-emerald-600/20 text-emerald-300"
                  : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)]"
              }`}
            >
              表单模式
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("raw")}
              className={`rounded-lg px-3 py-2 text-sm ${
                editorMode === "raw"
                  ? "bg-emerald-600/20 text-emerald-300"
                  : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)]"
              }`}
            >
              原始 JSON
            </button>
          </div>

          {inputTab === "file" && (
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] p-4 text-sm text-[var(--color-fg-muted)]">
              <p className="mb-2">选择 .txt 文件将内容读入下方文本框（UTF-8，最多 {ASYNC_TEXT_MAX.toLocaleString()} 字符）。</p>
              <p className="text-xs">zip / 超大文件请使用「原始 JSON」自行上传 file_id 后按官方文档组请求。</p>
              <input type="file" accept=".txt,text/plain" onChange={onPickTxtFile} className="mt-2 text-xs" />
            </div>
          )}

          {editorMode === "form" ? (
            <div className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
              <div>
                <div className="mb-1 flex justify-between text-sm font-medium">
                  <label>合成文本</label>
                  <span className={charCount > ASYNC_TEXT_MAX ? "text-red-400" : "text-[var(--color-fg-muted)]"}>
                    {charCount} / {ASYNC_TEXT_MAX.toLocaleString()}
                  </span>
                </div>
                <textarea
                  ref={taRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={8}
                  maxLength={ASYNC_TEXT_MAX}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
                <p className="mt-1 text-[11px] text-[var(--color-fg-muted)]">
                  支持停顿 <code className="rounded bg-[var(--color-panel-2)] px-0.5">&lt;#0.5#&gt;</code>；语气词见下（2.8 系列）。
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {["0.3", "0.5", "0.8", "1"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => insertAtCursor(taRef.current, `<#${s}#>`, setText, text)}
                    className="rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-2 py-1 text-xs"
                  >
                    &lt;#{s}#&gt;
                  </button>
                ))}
              </div>

              <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                {SPEECH_INTERJECTION_TAGS.map(({ label, tag }) => (
                  <button
                    key={tag}
                    type="button"
                    disabled={!isSpeech28Model(model)}
                    onClick={() => insertAtCursor(taRef.current, tag, setText, text)}
                    className="rounded-full border border-[var(--color-border)] bg-[var(--color-panel-2)] px-2 py-0.5 text-[11px] disabled:opacity-40"
                  >
                    {label}
                  </button>
                ))}
              </div>

              <ModelSelect label="模型选择" value={model} onChange={setModel} options={TTS_MODELS} />

              <div>
                <label className="mb-2 block text-sm font-medium">音色（voice_setting.voice_id）</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    value={VOICE_PRESETS.some((v) => v.id === voiceId) ? voiceId : "__custom__"}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v !== "__custom__") setVoiceId(v);
                    }}
                    className="flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                  >
                    {VOICE_PRESETS.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                    <option value="__custom__">自定义音色（手动填写或下方快捷填入）</option>
                  </select>
                  <input
                    type="text"
                    value={voiceId}
                    onChange={(e) => setVoiceId(e.target.value)}
                    className="flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
                    placeholder="系统 / 复刻 / 文生 voice_id"
                  />
                </div>
                <SpeechCustomVoiceHelper currentVoiceId={voiceId} onPickVoiceId={setVoiceId} />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">情绪</label>
                <div className="flex flex-wrap gap-1.5">
                  {SPEECH_EMOTIONS.map(({ label, value: ev }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setEmotion(ev)}
                      className={`rounded-full border px-2.5 py-1 text-xs ${
                        emotion === ev
                          ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
                          : "border-[var(--color-border)] text-[var(--color-fg-muted)]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="text-xs">
                  <span className="mb-1 block text-[var(--color-fg-muted)]">语速 ({speed})</span>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.05}
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <label className="text-xs">
                  <span className="mb-1 block text-[var(--color-fg-muted)]">音量 ({vol})</span>
                  <input
                    type="range"
                    min={0.1}
                    max={10}
                    step={0.05}
                    value={vol}
                    onChange={(e) => setVol(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <label className="text-xs">
                  <span className="mb-1 block text-[var(--color-fg-muted)]">音调 ({pitch})</span>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={pitch}
                    onChange={(e) => setPitch(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">language_boost</label>
                  <input
                    value={languageBoost}
                    onChange={(e) => setLanguageBoost(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={aigcWatermark}
                    onChange={(e) => setAigcWatermark(e.target.checked)}
                    className="rounded"
                  />
                  aigc_watermark
                </label>
                <div>
                  <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">采样率</label>
                  <select
                    value={sampleRate}
                    onChange={(e) => setSampleRate(Number(e.target.value))}
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                  >
                    {[8000, 16000, 22050, 24000, 32000, 44100].map((r) => (
                      <option key={r} value={r}>
                        {r} Hz
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">比特率</label>
                  <select
                    value={bitrate}
                    onChange={(e) => setBitrate(Number(e.target.value))}
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                  >
                    {[32000, 64000, 128000, 256000].map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">格式</label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                  >
                    <option value="mp3">mp3</option>
                    <option value="pcm">pcm</option>
                    <option value="flac">flac</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">声道</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(Number(e.target.value))}
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                  >
                    <option value={1}>单声道</option>
                    <option value={2}>立体声</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">发音词典 tone（每行一条）</label>
                <textarea
                  value={pronunciationLines}
                  onChange={(e) => setPronunciationLines(e.target.value)}
                  rows={2}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={createMutation.isPending || !text.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {createMutation.isPending && <Loader2 size={16} className="animate-spin" />}
                  <Send size={16} />
                  创建任务
                </button>
                <button
                  type="button"
                  onClick={() => syncJsonFromForm()}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-2 text-sm hover:border-[var(--color-accent)]"
                >
                  同步到 JSON 预览
                </button>
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm"
                >
                  <RotateCcw size={16} />
                  重置
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
              <label className="mb-2 block text-sm font-medium">请求体（JSON）</label>
              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                rows={18}
                spellCheck={false}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={createMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {createMutation.isPending && <Loader2 size={16} className="animate-spin" />}
                  <Send size={16} />
                  创建任务
                </button>
              </div>
            </div>
          )}

          {(parseError || createMutation.isError) && (
            <p className="text-sm text-red-400">{parseError || (createMutation.error as Error)?.message}</p>
          )}

          {createMutation.data && (
            <div className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
              <div className="mb-2 text-sm font-medium">创建响应</div>
              <pre className="max-h-64 overflow-auto break-all rounded-md bg-[var(--color-panel-2)] p-3 text-xs">
                {JSON.stringify(createMutation.data, null, 2)}
              </pre>
            </div>
          )}

          <div className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
            <div className="mb-2 text-sm font-medium">任务 ID</div>
            <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">
              创建任务后自动填入，也可手动粘贴以继续查询
            </label>
            <input
              value={taskId ?? ""}
              onChange={(e) => setTaskId(e.target.value.trim() || null)}
              className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
            />
          </div>

          {taskId && taskMeta && (
            <div className="min-w-0 space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium">任务信息</div>
                <button
                  type="button"
                  onClick={() => void refetchTaskQuery()}
                  disabled={isFetching}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-1.5 text-xs font-medium hover:border-[var(--color-accent)] disabled:opacity-50"
                >
                  {isFetching ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                  查询状态
                </button>
              </div>
              <dl className="grid gap-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[var(--color-fg-muted)]">任务 ID</dt>
                  <dd className="mt-0.5 font-mono text-[var(--color-fg)]">{taskId}</dd>
                </div>
                <div>
                  <dt className="text-[var(--color-fg-muted)]">文件 ID</dt>
                  <dd className="mt-0.5 font-mono text-[var(--color-fg)]">{taskMeta.fileId ?? "—"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[var(--color-fg-muted)]">Trace ID</dt>
                  <dd className="mt-0.5 break-all font-mono text-[10px] text-[var(--color-fg)]">
                    {taskMeta.traceId ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-fg-muted)]">状态</dt>
                  <dd className="mt-0.5 text-[var(--color-fg)]">{taskMeta.status}</dd>
                </div>
              </dl>
              {!taskMeta.fileId && (
                <p className="text-xs leading-relaxed text-[var(--color-fg-muted)]">
                  处理完成后，查询结果中会出现 <code className="rounded bg-[var(--color-panel-2)] px-1">file_id</code>
                  ，届时下方将显示<strong className="text-[var(--color-fg)]">试听与下载</strong>（与同步语音页一致，走本机文件代理）。
                </p>
              )}
              <CurlCopyBlock title="查询任务 / 文件检索（curl 参考）" code={queryAndRetrieveCurl} />
            </div>
          )}

          {taskId && taskMeta?.fileId && asyncAudioSrc && (
            <div className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
              <div className="text-sm font-medium">合成结果</div>
              <p className="text-xs leading-relaxed text-[var(--color-fg-muted)]">
                使用与「文件管理」相同的本机代理{" "}
                <code className="rounded bg-[var(--color-panel-2)] px-1">/api/file-service/content</code>{" "}
                拉取音频，避免浏览器无法携带 API Key 直接访问外站链接。
              </p>
              {asyncAudioBrowserPlayable ? (
                <audio controls src={asyncAudioSrc} className="w-full" />
              ) : (
                <p className="text-xs text-amber-200/90">
                  当前格式为 <code className="rounded bg-[var(--color-panel-2)] px-1">{format}</code>
                  ，部分浏览器内联试听可能不支持，请直接下载后本地播放。
                </p>
              )}
              <a
                href={asyncAudioSrc}
                download={asyncDownloadFilename}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
              >
                <Download size={16} />
                下载音频
              </a>
            </div>
          )}

          {taskId && (
            <div className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                查询响应
                {isFetching && <Loader2 size={14} className="animate-spin text-[var(--color-fg-muted)]" />}
              </div>
              <pre className="max-h-80 overflow-auto break-all rounded-md bg-[var(--color-panel-2)] p-3 text-xs">
                {JSON.stringify(queryData ?? {}, null, 2)}
              </pre>
            </div>
          )}
        </div>

        <PageModuleHistory pathname="/tts-async" title="任务历史" variant="tts-async" showClear />
      </div>
    </div>
  );
}
