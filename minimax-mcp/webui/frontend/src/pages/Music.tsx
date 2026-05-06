import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Music as MusicIcon } from "lucide-react";
import { api } from "@/lib/api";

export default function Music() {
  const [prompt, setPrompt] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [result, setResult] = useState<unknown>(null);

  const musicMutation = useMutation({
    mutationFn: (body: { prompt: string; lyrics: string }) =>
      api.music(body),
    onSuccess: (data) => {
      setResult(data);
    },
    onError: (err: Error) => {
      setResult({ error: err.message });
    },
  });

  const handleGenerate = () => {
    if (!prompt.trim() || !lyrics.trim()) return;
    musicMutation.mutate({ prompt, lyrics });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">音乐生成</h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          使用 MiniMax 模型生成音乐
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
        <div>
          <label className="block text-sm font-medium mb-2">音乐描述</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="描述音乐风格、氛围等..."
            rows={2}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">歌词</label>
          <textarea
            value={lyrics}
            onChange={(e) => setLyrics(e.target.value)}
            placeholder="输入歌词，每行一行..."
            rows={6}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          onClick={handleGenerate}
          disabled={!prompt.trim() || !lyrics.trim() || musicMutation.isPending}
          className="flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {musicMutation.isPending && <Loader2 size={16} className="animate-spin" />}
          <MusicIcon size={16} />
          生成
        </button>

        {result && (
          <div className="mt-4 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] p-4">
            <pre className="text-xs overflow-auto">
              {JSON.stringify(result, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}