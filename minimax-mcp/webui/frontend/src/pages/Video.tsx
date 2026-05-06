import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, Video as VideoIcon } from "lucide-react";
import { api } from "@/lib/api";

export default function Video() {
  const [prompt, setPrompt] = useState("");
  const [duration, setDuration] = useState(6);
  const [resolution, setResolution] = useState("768P");
  const [taskId, setTaskId] = useState<string | null>(null);

  const videoMutation = useMutation({
    mutationFn: (body: { prompt?: string; duration: number; resolution: string }) =>
      api.video(body),
    onSuccess: (data) => {
      setTaskId(data.task_id);
    },
  });

  const { data: queryData, isFetching } = useQuery({
    queryKey: ["videoQuery", taskId],
    queryFn: () => api.videoQuery(taskId!),
    enabled: !!taskId,
    refetchInterval: (q) =>
      q.state.data?.status === "Success" || q.state.data?.status === "Fail"
        ? false
        : 5000,
  });

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    videoMutation.mutate({ prompt, duration, resolution });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">视频生成</h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          使用 MiniMax 模型生成视频（异步）
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
        <div>
          <label className="block text-sm font-medium mb-2">描述</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="描述你想要生成的视频内容..."
            rows={3}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">时长</label>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
            >
              <option value={6}>6 秒</option>
              <option value={10}>10 秒</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">分辨率</label>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
            >
              <option value="512P">512P</option>
              <option value="768P">768P</option>
              <option value="1080P">1080P</option>
            </select>
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={!prompt.trim() || videoMutation.isPending}
          className="flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {videoMutation.isPending && <Loader2 size={16} className="animate-spin" />}
          <VideoIcon size={16} />
          生成
        </button>
      </div>

      {taskId && (
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
          <div className="flex items-center gap-2">
            {isFetching && <Loader2 size={16} className="animate-spin" />}
            <span className="text-sm">
              状态: {queryData?.status || "处理中..."}
            </span>
          </div>
          <div className="mt-1 text-xs text-[var(--color-fg-muted)]">
            Task ID: {taskId}
          </div>
        </div>
      )}
    </div>
  );
}