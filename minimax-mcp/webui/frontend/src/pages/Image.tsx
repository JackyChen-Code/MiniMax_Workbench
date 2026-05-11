import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, Image as ImageIcon, RotateCcw } from "lucide-react";
import { ModelSelect } from "@/components/ModelSelect";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import PageModuleHistory from "@/components/PageModuleHistory";
import { api } from "@/lib/api";
import { IMAGE_MODELS } from "@/lib/pricingModels";
import { webOrigin } from "@/lib/curlSnippet";
import { addModuleHistory } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";

export default function Image() {
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("image-01");
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [images, setImages] = useState<string[]>([]);

  const applyRestore = useCallback((payload: unknown) => {
    if (!payload || typeof payload !== "object") return;
    const p = payload as Record<string, unknown>;
    if (p.kind !== "image") return;
    if (typeof p.prompt === "string") setPrompt(p.prompt);
    if (typeof p.model === "string") setModel(p.model);
    if (typeof p.aspectRatio === "string") setAspectRatio(p.aspectRatio);
    setImages([]);
  }, []);

  useHistoryRestore("/image", applyRestore);

  // 重置所有状态
  const handleReset = useCallback(() => {
    if (!window.confirm("确定重置所有内容？这将清空当前输入和生成结果。")) return;
    setPrompt("");
    setModel("image-01");
    setAspectRatio("1:1");
    setImages([]);
  }, []);

  const imageMutation = useMutation({
    mutationFn: (body: {
      prompt: string;
      model: string;
      aspect_ratio: string;
      n: number;
    }) => api.image(body),
    onSuccess: (data) => {
      if (data.data?.image_base64?.length) {
        setImages(data.data.image_base64);
      }
      addModuleHistory("/image", prompt.slice(0, 36) || "图片", {
        kind: "image",
        prompt,
        model,
        aspectRatio,
      });
    },
  });

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    imageMutation.mutate({ prompt, model, aspect_ratio: aspectRatio, n: 1 });
  };

  const curlExample = useMemo(() => {
    const origin = webOrigin();
    const body = JSON.stringify(
      {
        prompt: prompt.trim() || "一只在月光下的猫",
        model,
        aspect_ratio: aspectRatio,
        n: 1,
        response_format: "base64",
      },
      null,
      2
    );
    return `${body}

curl --request POST \\
  --url '${origin}/api/image/generate' \\
  --header 'Content-Type: application/json' \\
  --data @image.json`;
  }, [prompt, model, aspectRatio]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">图片生成</h1>
          <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
            文本生成图像，支持宽高比与模型选择。
          </p>
          {!cfg?.api_key_configured && (
            <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
              请先在右上角配置 <strong>API Key</strong>。
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-panel)] px-3 py-1.5 text-xs font-medium text-[var(--color-fg-muted)] hover:border-red-500/40 hover:text-red-400 transition-colors"
          title="重置所有内容"
        >
          <RotateCcw size={14} />
          重置
        </button>
      </div>

      <CurlCopyBlock title="请求体与 curl 示例" code={curlExample} />

      <div className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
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

        <ModelSelect
          label="模型（计费见 pay.md · 图像）"
          value={model}
          onChange={setModel}
          options={IMAGE_MODELS}
        />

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
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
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

      {/* 历史记录面板 */}
      <PageModuleHistory pathname="/image" title="生成历史" showClear />
    </div>
  );
}