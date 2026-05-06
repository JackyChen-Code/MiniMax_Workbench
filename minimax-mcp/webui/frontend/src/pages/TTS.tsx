import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Play } from "lucide-react";
import { api } from "@/lib/api";

export default function TTS() {
  const [text, setText] = useState("");
  const [voiceId, setVoiceId] = useState("female-shaonv");
  const [result, setResult] = useState<string | null>(null);

  const ttsMutation = useMutation({
    mutationFn: (body: { text: string; voice_id?: string }) =>
      api.tts(body),
    onSuccess: (data) => {
      setResult(data.audio_path || "合成完成");
    },
    onError: (err: Error) => {
      setResult(`错误: ${err.message}`);
    },
  });

  const handleSynthesize = () => {
    if (!text.trim()) return;
    ttsMutation.mutate({ text, voice_id: voiceId });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">语音合成</h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          将文本转换为语音
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
        <div>
          <label className="block text-sm font-medium mb-2">文本</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="输入要合成的文本..."
            rows={4}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">音色</label>
          <select
            value={voiceId}
            onChange={(e) => setVoiceId(e.target.value)}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
          >
            <option value="female-shaonv">女声 - 少女</option>
            <option value="male-shaonian">男声 - 少年</option>
            <option value="female-tian王女">女声 - 天真</option>
            <option value="male-boli">男声 - 博士</option>
          </select>
        </div>

        <button
          onClick={handleSynthesize}
          disabled={!text.trim() || ttsMutation.isPending}
          className="flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {ttsMutation.isPending && <Loader2 size={16} className="animate-spin" />}
          <Play size={16} />
          合成
        </button>

        {result && (
          <div className="mt-4 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] p-4">
            <div className="text-sm text-[var(--color-fg-muted)]">结果</div>
            <div className="mt-1 text-sm">{result}</div>
          </div>
        )}
      </div>
    </div>
  );
}