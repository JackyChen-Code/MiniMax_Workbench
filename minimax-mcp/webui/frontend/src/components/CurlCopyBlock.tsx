import { useState } from "react";
import { Check, Copy } from "lucide-react";

type Props = {
  title?: string;
  code: string;
};

export function CurlCopyBlock({ title = "Curl 命令", code }: Props) {
  const [done, setDone] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-3 py-2">
        <span className="text-xs font-medium text-[var(--color-fg-muted)]">{title}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
        >
          {done ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          {done ? "已复制" : "复制"}
        </button>
      </div>
      <pre className="max-h-48 overflow-auto break-all p-3 text-[11px] leading-relaxed text-[var(--color-fg-muted)] font-mono">
        {code}
      </pre>
    </div>
  );
}
