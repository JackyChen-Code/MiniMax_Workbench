import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import {
  loadSavedVoiceDesigns,
  SAVED_VOICE_DESIGNS_UPDATED_EVENT,
  type SavedVoiceDesign,
} from "@/lib/voiceDesignSaved";

const DOCS_T2A =
  "https://platform.minimaxi.com/docs/api-reference/speech-t2a-http.md";

type Props = {
  /** 填入上方请求体的 voice_setting.voice_id */
  onPickVoiceId: (voiceId: string) => void;
  currentVoiceId?: string;
};

function shorten(s: string, max = 36): string {
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max)}…`;
}

export function SpeechCustomVoiceHelper({ onPickVoiceId, currentVoiceId }: Props) {
  const [saved, setSaved] = useState<SavedVoiceDesign[]>(() => loadSavedVoiceDesigns());

  const reload = useCallback(() => setSaved(loadSavedVoiceDesigns()), []);

  useEffect(() => {
    reload();
    const onEvt = () => reload();
    window.addEventListener(SAVED_VOICE_DESIGNS_UPDATED_EVENT, onEvt);
    window.addEventListener("storage", onEvt);
    return () => {
      window.removeEventListener(SAVED_VOICE_DESIGNS_UPDATED_EVENT, onEvt);
      window.removeEventListener("storage", onEvt);
    };
  }, [reload]);

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/40 px-3 py-2.5 text-[11px] leading-relaxed text-[var(--color-fg-muted)]">
      <p>
        开放平台在请求体的{" "}
        <code className="rounded bg-black/25 px-1 py-0.5 font-mono text-[var(--color-fg)]">
          voice_setting.voice_id
        </code>{" "}
        中传入音色 ID 即可；支持<strong className="text-[var(--color-fg)]">系统音色</strong>、
        <strong className="text-[var(--color-fg)]">复刻音色</strong>与<strong className="text-[var(--color-fg)]">文生音色</strong>
        （音色设计返回的 <code className="font-mono">ttv-voice-…</code>）。可参考官方文档{" "}
        <a
          href={DOCS_T2A}
          target="_blank"
          rel="noreferrer"
          className="text-emerald-400/95 underline-offset-2 hover:underline"
        >
          同步语音合成 HTTP（t2a_v2）
        </a>
        。
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-[var(--color-fg)]">快捷填入：</span>
        <Link
          to="/voices/list"
          className="rounded border border-[var(--color-border)] px-2 py-0.5 text-[var(--color-fg)] hover:border-emerald-500/50"
        >
          音色列表
        </Link>
        <Link
          to="/voices/design"
          className="rounded border border-[var(--color-border)] px-2 py-0.5 text-[var(--color-fg)] hover:border-emerald-500/50"
        >
          音色设计
        </Link>
        <button
          type="button"
          onClick={reload}
          title="重新读取本机已保存列表"
          className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] px-2 py-0.5 text-[var(--color-fg)] hover:border-emerald-500/50"
        >
          <RefreshCw className="size-3" />
          刷新
        </button>
      </div>
      {saved.length > 0 ? (
        <div>
          <div className="mb-1 font-medium text-[var(--color-fg)]">本机已保存的文生音色</div>
          <div className="flex flex-wrap gap-1.5">
            {saved.map((s) => {
              const active = currentVoiceId === s.voiceId;
              return (
                <button
                  key={s.voiceId}
                  type="button"
                  title={`${s.voiceId}\n${s.prompt}`}
                  onClick={() => onPickVoiceId(s.voiceId)}
                  className={`max-w-full truncate rounded-full border px-2 py-0.5 text-left font-mono text-[10px] transition-colors ${
                    active
                      ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-100"
                      : "border-[var(--color-border)] text-[var(--color-fg)] hover:border-emerald-500/45"
                  }`}
                >
                  {shorten(s.prompt, 20)}
                  <span className="ml-1 opacity-70">·</span>
                  <span className="opacity-80">{shorten(s.voiceId, 22)}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="text-[10px] opacity-90">
          暂无本机保存项：在「音色设计」生成后点「保存此音色」，即可在此处一键填入 voice_id。
        </p>
      )}
    </div>
  );
}
