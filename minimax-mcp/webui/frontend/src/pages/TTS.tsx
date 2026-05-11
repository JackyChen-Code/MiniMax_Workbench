import { useCallback, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, Play, Download, RotateCcw } from "lucide-react";
import { ModelSelect } from "@/components/ModelSelect";
import { SpeechCustomVoiceHelper } from "@/components/SpeechCustomVoiceHelper";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import PageModuleHistory from "@/components/PageModuleHistory";
import { api } from "@/lib/api";
import { TTS_MODELS } from "@/lib/pricingModels";
import { webOrigin } from "@/lib/curlSnippet";
import { addModuleHistory } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";
import {
  SYNC_TEXT_MAX,
  SPEECH_INTERJECTION_TAGS,
  SPEECH_EMOTIONS,
  VOICE_PRESETS,
  insertAtCursor,
  emotionAllowed,
  isSpeech28Model,
} from "@/lib/speechUi";

type TtsHistoryPayload = {
  kind: "tts";
  text: string;
  voiceId: string;
  model: string;
  speed: number;
  vol: number;
  pitch: number;
  emotion: string | null;
  sampleRate: number;
  bitrate: number;
  channel: number;
  outputFormat: "mp3" | "pcm" | "flac" | "wav";
  languageBoost: string;
  subtitleEnable: boolean;
  latexRead: boolean;
  textNormalization: boolean;
  pronunciationLines: string;
  audioPath: string | null;
  error: string | null;
};

function buildTtsApiBody(s: Omit<TtsHistoryPayload, "kind" | "audioPath" | "error">): Record<string, unknown> {
  const tones = s.pronunciationLines
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const body: Record<string, unknown> = {
    text: s.text,
    voice_id: s.voiceId,
    model: s.model,
    speed: s.speed,
    vol: s.vol,
    pitch: s.pitch,
    sample_rate: s.sampleRate,
    bitrate: s.bitrate,
    channel: s.channel,
    output_format: s.outputFormat,
    stream: false,
    subtitle_enable: s.subtitleEnable,
    latex_read: s.latexRead,
    text_normalization: s.textNormalization,
    pronunciation_tone: tones,
  };
  if (s.emotion) body.emotion = s.emotion;
  if (s.languageBoost.trim()) body.language_boost = s.languageBoost.trim();
  return body;
}

export default function TTS() {
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const taRef = useRef<HTMLTextAreaElement>(null);

  const [text, setText] = useState("今天是不是很开心呀，当然了！");
  const [voiceId, setVoiceId] = useState("male-qn-qingse");
  const [model, setModel] = useState("speech-2.8-hd");
  const [speed, setSpeed] = useState(1);
  const [vol, setVol] = useState(1);
  const [pitch, setPitch] = useState(0);
  const [emotion, setEmotion] = useState<string | null>(null);
  const [sampleRate, setSampleRate] = useState(32000);
  const [bitrate, setBitrate] = useState(128000);
  const [channel, setChannel] = useState(1);
  const [outputFormat, setOutputFormat] = useState<"mp3" | "pcm" | "flac" | "wav">("mp3");
  const [languageBoost, setLanguageBoost] = useState("auto");
  const [subtitleEnable, setSubtitleEnable] = useState(false);
  const [latexRead, setLatexRead] = useState(false);
  const [textNormalization, setTextNormalization] = useState(false);
  const [pronunciationLines, setPronunciationLines] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [audioPath, setAudioPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const snapshot = useCallback((): Omit<TtsHistoryPayload, "kind" | "audioPath" | "error"> => {
    return {
      text,
      voiceId,
      model,
      speed,
      vol,
      pitch,
      emotion,
      sampleRate,
      bitrate,
      channel,
      outputFormat,
      languageBoost,
      subtitleEnable,
      latexRead,
      textNormalization,
      pronunciationLines,
    };
  }, [
    text,
    voiceId,
    model,
    speed,
    vol,
    pitch,
    emotion,
    sampleRate,
    bitrate,
    channel,
    outputFormat,
    languageBoost,
    subtitleEnable,
    latexRead,
    textNormalization,
    pronunciationLines,
  ]);

  const applyRestore = useCallback((payload: unknown) => {
    if (!payload || typeof payload !== "object") return;
    const p = payload as Record<string, unknown>;
    if (p.kind !== "tts") return;
    if (typeof p.text === "string") setText(p.text);
    if (typeof p.voiceId === "string") setVoiceId(p.voiceId);
    if (typeof p.model === "string") setModel(p.model);
    if (typeof p.speed === "number") setSpeed(p.speed);
    if (typeof p.vol === "number") setVol(p.vol);
    if (typeof p.pitch === "number") setPitch(p.pitch);
    if (p.emotion === null || typeof p.emotion === "string") setEmotion(p.emotion as string | null);
    if (typeof p.sampleRate === "number") setSampleRate(p.sampleRate);
    if (typeof p.bitrate === "number") setBitrate(p.bitrate);
    if (typeof p.channel === "number") setChannel(p.channel);
    if (p.outputFormat === "mp3" || p.outputFormat === "pcm" || p.outputFormat === "flac" || p.outputFormat === "wav")
      setOutputFormat(p.outputFormat);
    if (typeof p.languageBoost === "string") setLanguageBoost(p.languageBoost);
    if (typeof p.subtitleEnable === "boolean") setSubtitleEnable(p.subtitleEnable);
    if (typeof p.latexRead === "boolean") setLatexRead(p.latexRead);
    if (typeof p.textNormalization === "boolean") setTextNormalization(p.textNormalization);
    if (typeof p.pronunciationLines === "string") setPronunciationLines(p.pronunciationLines);
    if (typeof p.audioPath === "string" || p.audioPath === null)
      setAudioPath((p.audioPath as string | null) ?? null);
    if (typeof p.error === "string" || p.error === null) setError((p.error as string | null) ?? null);
  }, []);

  useHistoryRestore("/tts", applyRestore);

  const curlExample = useMemo(() => {
    const origin = webOrigin();
    const body = JSON.stringify(buildTtsApiBody(snapshot()), null, 2);
    return `${body}

# 直连开放平台（与 solutions 调试台一致）：
curl --request POST \\
  --url '${cfg?.api_host ?? "https://api.minimaxi.com"}/v1/t2a_v2' \\
  --header 'Authorization: Bearer YOUR_API_KEY' \\
  --header 'Content-Type: application/json' \\
  --data @tts.json

# 经本地代理：
curl --request POST \\
  --url '${origin}/api/tts/synthesize' \\
  --header 'Content-Type: application/json' \\
  --data @tts.json`;
  }, [snapshot, cfg?.api_host]);

  const pushHistory = useCallback(
    (title: string, audioPathVal: string | null, err: string | null) => {
      addModuleHistory("/tts", title, {
        kind: "tts",
        ...snapshot(),
        audioPath: audioPathVal,
        error: err,
      } satisfies TtsHistoryPayload);
    },
    [snapshot]
  );

  const ttsMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.tts(body),
    onSuccess: (data) => {
      let nextPath: string | null = null;
      if (data.audio_path) {
        const normalized = data.audio_path.replace(/\\/g, "/");
        const match = normalized.match(/data[\\/]artifacts[\\/](.+)/);
        if (match) nextPath = `/api/files/${match[1]}`;
        else nextPath = `/api/files/${normalized.split("/").pop()}`;
        setAudioPath(nextPath);
      }
      setError(null);
      pushHistory(text.slice(0, 36) || "TTS", nextPath, null);
    },
    onError: (err: Error) => {
      setError(err.message);
      setAudioPath(null);
      pushHistory(`失败 · ${text.slice(0, 24)}`, null, err.message);
    },
  });

  const handleSynthesize = () => {
    if (!text.trim()) return;
    if (!emotionAllowed(model, emotion)) {
      setError("当前模型不支持所选情绪（低语仅 2.6；生动为 2.6/2.8）。");
      return;
    }
    setAudioPath(null);
    setError(null);
    ttsMutation.mutate(buildTtsApiBody(snapshot()));
  };

  const resetForm = () => {
    setText("今天是不是很开心呀，当然了！");
    setVoiceId("male-qn-qingse");
    setModel("speech-2.8-hd");
    setSpeed(1);
    setVol(1);
    setPitch(0);
    setEmotion(null);
    setSampleRate(32000);
    setBitrate(128000);
    setChannel(1);
    setOutputFormat("mp3");
    setLanguageBoost("auto");
    setSubtitleEnable(false);
    setLatexRead(false);
    setTextNormalization(false);
    setPronunciationLines("");
    setAudioPath(null);
    setError(null);
  };

  const charCount = text.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">同步语音生成</h1>
            <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-2 py-0.5 text-[10px] text-[var(--color-fg-muted)]">
              历史
            </span>
          </div>
          <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
            参考{" "}
            <a
              className="text-[var(--color-accent)] underline-offset-2 hover:underline"
              href="https://solutions.minimaxi.com/debug/speech"
              target="_blank"
              rel="noreferrer"
            >
              MiniMax 解决方案 · 同步语音
            </a>
            ；停顿使用 <code className="rounded bg-[var(--color-panel-2)] px-1">&lt;#0.5#&gt;</code>{" "}
            格式。本地仅支持 <code className="rounded bg-[var(--color-panel-2)] px-1">stream=false</code>。
          </p>
          {!cfg?.api_key_configured && (
            <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
              请在右上角配置 <strong>API Key</strong>。
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_min(100%,320px)]">
        <div className="space-y-4">
          <CurlCopyBlock title="请求体与 curl（国内 / 本地）" code={curlExample} />

          <div className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
            <div>
              <div className="mb-1 flex justify-between text-sm font-medium">
                <label>合成文本</label>
                <span
                  className={
                    charCount > SYNC_TEXT_MAX ? "text-red-400" : "text-[var(--color-fg-muted)]"
                  }
                >
                  {charCount} / {SYNC_TEXT_MAX.toLocaleString()}
                </span>
              </div>
              <textarea
                ref={taRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={6}
                maxLength={SYNC_TEXT_MAX}
                placeholder="输入要合成的文本…"
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
              <p className="mt-1 text-[11px] text-[var(--color-fg-muted)]">
                支持停顿控制：<code className="rounded bg-[var(--color-panel-2)] px-0.5">&lt;#x#&gt;</code>{" "}
                表示停顿时长（秒）。语气词标签见下方（2.8 模型，与{" "}
                <a
                  className="text-[var(--color-accent)] underline-offset-2 hover:underline"
                  href="https://platform.minimax.io/docs/api-reference/speech-t2a-http"
                  target="_blank"
                  rel="noreferrer"
                >
                  官方文档
                </a>
                一致）。
              </p>
            </div>

            <div>
              <div className="mb-2 text-xs font-medium text-[var(--color-fg-muted)]">插入停顿</div>
              <div className="flex flex-wrap gap-1.5">
                {["0.3", "0.5", "0.8", "1"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => insertAtCursor(taRef.current, `<#${s}#>`, setText, text)}
                    className="rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-2 py-1 text-xs hover:border-[var(--color-accent)]"
                  >
                    &lt;#{s}#&gt;
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-medium text-[var(--color-fg-muted)]">
                语气词（点击插入到光标；建议 speech-2.8 系列）
              </div>
              <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto">
                {SPEECH_INTERJECTION_TAGS.map(({ label, tag }) => (
                  <button
                    key={tag}
                    type="button"
                    disabled={!isSpeech28Model(model)}
                    title={!isSpeech28Model(model) ? "当前模型非 2.8 系列时官方不推荐语气标签" : tag}
                    onClick={() => insertAtCursor(taRef.current, tag, setText, text)}
                    className="rounded-full border border-[var(--color-border)] bg-[var(--color-panel-2)] px-2 py-0.5 text-[11px] hover:border-emerald-500/50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {label}
                  </button>
                ))}
              </div>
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
                  placeholder="系统 / 复刻 / 文生 voice_id"
                  className="flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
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
                    className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      emotion === ev
                        ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
                        : "border-[var(--color-border)] text-[var(--color-fg-muted)] hover:border-[var(--color-fg-muted)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-amber-200/80">
                注意：低语（whisper）仅对 Speech 2.6 系列生效；生动（fluent）对 2.6 与 2.8 系列生效。
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-xs">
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
              <label className="block text-xs">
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
              <label className="block text-xs">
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

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={latexRead}
                onChange={(e) => setLatexRead(e.target.checked)}
                className="rounded border-[var(--color-border)]"
              />
              LaTeX 公式朗读（启用后服务端会将 language_boost 设为 Chinese；公式用 $$ 包裹）
            </label>

            <div>
              <div className="mb-2 text-sm font-medium">发音词典 tone（每行一条）</div>
              <textarea
                value={pronunciationLines}
                onChange={(e) => setPronunciationLines(e.target.value)}
                rows={2}
                placeholder={"例如：危险/dangerous"}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 font-mono text-xs"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">音频格式</label>
                <select
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as typeof outputFormat)}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                >
                  <option value="mp3">MP3</option>
                  <option value="pcm">PCM</option>
                  <option value="flac">FLAC</option>
                  <option value="wav">WAV</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">language_boost</label>
                <input
                  value={languageBoost}
                  onChange={(e) => setLanguageBoost(e.target.value)}
                  placeholder="auto / Chinese / English …"
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--color-fg-muted)]">采样率 Hz</label>
                <select
                  value={sampleRate}
                  onChange={(e) => setSampleRate(Number(e.target.value))}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
                >
                  {[8000, 16000, 22050, 24000, 32000, 44100].map((r) => (
                    <option key={r} value={r}>
                      {r}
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

            <details open={advancedOpen} onToggle={(e) => setAdvancedOpen((e.target as HTMLDetailsElement).open)}>
              <summary className="cursor-pointer text-sm font-medium text-[var(--color-fg)]">
                展开高级设置
              </summary>
              <div className="mt-3 space-y-3 border-t border-[var(--color-border)] pt-3">
                <label className="flex items-center gap-2 text-sm text-[var(--color-fg-muted)]">
                  <input type="checkbox" disabled checked={false} className="rounded" />
                  流式输出（本地暂不支持，请用官网）
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={subtitleEnable}
                    onChange={(e) => setSubtitleEnable(e.target.checked)}
                    className="rounded"
                  />
                  生成字幕 subtitle_enable
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={textNormalization}
                    onChange={(e) => setTextNormalization(e.target.checked)}
                    className="rounded"
                  />
                  文本规范化 text_normalization
                </label>
              </div>
            </details>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSynthesize}
                disabled={!text.trim() || charCount > SYNC_TEXT_MAX || ttsMutation.isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {ttsMutation.isPending && <Loader2 size={16} className="animate-spin" />}
                <Play size={16} />
                发送请求
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-2 text-sm hover:border-[var(--color-accent)]"
              >
                <RotateCcw size={16} />
                重置
              </button>
            </div>

            {error && (
              <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </div>
            )}

            {audioPath && (
              <div className="space-y-3 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] p-4">
                <div className="text-sm text-[var(--color-fg-muted)]">合成结果</div>
                <audio controls src={audioPath} className="w-full" />
                <a
                  href={audioPath}
                  download
                  className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  <Download size={16} />
                  下载音频
                </a>
              </div>
            )}
          </div>
        </div>

        <PageModuleHistory pathname="/tts" title="历史记录" successAudioOnly />
      </div>
    </div>
  );
}
