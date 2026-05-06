import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Image as ImageIcon } from "lucide-react";
import { api } from "@/lib/api";

export default function Image() {
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [images, setImages] = useState<string[]>([]);

  const imageMutation = useMutation({
    mutationFn: (body: { prompt: string; aspect_ratio: string; n: number }) =>
      api.image(body),
    onSuccess: (data) => {
      if (data.data?.image_base64?.length) {
        setImages(data.data.image_base64);
      }
    },
  });

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    imageMutation.mutate({ prompt, aspect_ratio: aspectRatio, n: 1 });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">图像生成</h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          使用 MiniMax 模型生成图像
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
        <div>
          <label className="block text-sm font-medium mb-2">描述</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="描述你想要生成的图像..."
            rows={3}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">宽高比</label>
          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value)}
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
          >
            <option value="1:1">1:1 (方形)</option>
            <option value="16:9">16:9 (宽屏)</option>
            <option value="4:3">4:3</option>
            <option value="9:16">9:16 (竖屏)</option>
          </select>
        </div>

        <button
          onClick={handleGenerate}
          disabled={!prompt.trim() || imageMutation.isPending}
          className="flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {imageMutation.isPending && <Loader2 size={16} className="animate-spin" />}
          <ImageIcon size={16} />
          生成
        </button>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {images.map((img, i) => (
            <div key={i} className="rounded-lg border border-[var(--color-border)] overflow-hidden">
              <img
                src={`data:image/jpeg;base64,${img}`}
                alt={`Generated ${i + 1}`}
                className="w-full h-auto"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}