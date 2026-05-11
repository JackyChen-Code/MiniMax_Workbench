import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, Send, Trash2, RotateCcw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { ModelSelect } from "@/components/ModelSelect";
import { CurlCopyBlock } from "@/components/CurlCopyBlock";
import { api } from "@/lib/api";
import { TEXT_CHAT_MODELS } from "@/lib/pricingModels";
import { CHAT_MODEL_DESCRIPTIONS, SYSTEM_PRESET_TABS, type SystemPresetId } from "@/lib/chatPresets";
import { cn } from "@/lib/utils";
import { addModuleHistory } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function Chat() {
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState("MiniMax-M2.7");
  const [activePreset, setActivePreset] = useState<SystemPresetId | null>("general");
  const [systemPrompt, setSystemPrompt] = useState(
    () => SYSTEM_PRESET_TABS.find((p) => p.id === "general")!.content
  );
  const [temperature, setTemperature] = useState(1);
  const [topP, setTopP] = useState(0.95);
  const [maxTokens, setMaxTokens] = useState(4096);

  const applyRestore = useCallback((payload: unknown) => {
    if (!payload || typeof payload !== "object") return;
    const p = payload as Record<string, unknown>;
    if (p.kind !== "chat") return;
    if (Array.isArray(p.messages))
      setMessages(p.messages as Message[]);
    if (typeof p.input === "string") setInput(p.input);
    if (typeof p.model === "string") setModel(p.model);
    if (p.activePreset === null || typeof p.activePreset === "string")
      setActivePreset(p.activePreset as SystemPresetId | null);
    if (typeof p.systemPrompt === "string") setSystemPrompt(p.systemPrompt);
    if (typeof p.temperature === "number") setTemperature(p.temperature);
    if (typeof p.topP === "number") setTopP(p.topP);
    if (typeof p.maxTokens === "number") setMaxTokens(p.maxTokens);
  }, []);

  useHistoryRestore("/chat", applyRestore);

  const applyPreset = (id: SystemPresetId) => {
    setActivePreset(id);
    const tab = SYSTEM_PRESET_TABS.find((p) => p.id === id);
    if (tab) setSystemPrompt(tab.content);
  };

  const chatMutation = useMutation({
    mutationFn: (body: {
      messages: { role: string; content: string }[];
      model?: string;
      temperature?: number;
      top_p?: number;
      max_tokens?: number;
    }) => api.chat(body),
    onSuccess: (data) => {
      let content = "无响应";
      const resp = data as Record<string, unknown>;
      if (Array.isArray(resp.content)) {
        const blocks = resp.content as { type: string; text?: string }[];
        const textBlock = blocks.find((b) => b.type === "text");
        if (textBlock?.text) content = textBlock.text;
      } else if (resp.choices) {
        const choices = resp.choices as { message: { content: string } }[];
        if (choices[0]?.message?.content) content = choices[0].message.content;
      }
      setMessages((prev) => {
        const withAssistant = [...prev, { role: "assistant" as const, content }];
        const lastUser = [...withAssistant].reverse().find((m) => m.role === "user");
        const title = (lastUser?.content ?? "对话").slice(0, 40);
        addModuleHistory("/chat", title, {
          kind: "chat",
          messages: withAssistant.slice(-50),
          input: "",
          model,
          activePreset,
          systemPrompt,
          temperature,
          topP,
          maxTokens,
        });
        return withAssistant;
      });
    },
    onError: (err: Error) => {
      setMessages((prev) => {
        const withAssistant = [...prev, { role: "assistant" as const, content: `错误: ${err.message}` }];
        const lastUser = [...withAssistant].reverse().find((m) => m.role === "user");
        const title = `错误 · ${(lastUser?.content ?? "").slice(0, 28)}`;
        addModuleHistory("/chat", title, {
          kind: "chat",
          messages: withAssistant.slice(-50),
          input: "",
          model,
          activePreset,
          systemPrompt,
          temperature,
          topP,
          maxTokens,
        });
        return withAssistant;
      });
    },
  });

  const requestPreview = useMemo(() => {
    const payload = {
      model,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      temperature,
      top_p: topP,
      max_tokens: maxTokens,
    };
    const json = JSON.stringify(payload, null, 2);
    const origin =
      typeof window !== "undefined" ? window.location.origin : "http://127.0.0.1:5173";
    return `${json}

# 示例：将上方 JSON 保存为 chat.json 后执行
curl --request POST \\
  --url '${origin}/api/chat/chat' \\
  --header 'Content-Type: application/json' \\
  --data @chat.json`;
  }, [model, systemPrompt, messages, temperature, topP, maxTokens]);

  const handleSend = () => {
    if (!input.trim()) return;
    const userMessage: Message = { role: "user", content: input };
    const next = [...messages, userMessage];
    setMessages(next);
    chatMutation.mutate({
      messages: [
        { role: "system", content: systemPrompt },
        ...next.map((m) => ({ role: m.role, content: m.content })),
      ],
      model,
      temperature,
      top_p: topP,
      max_tokens: maxTokens,
    });
    setInput("");
  };

  const newSession = () => {
    setMessages([]);
    setInput("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-fg)]">文本生成</h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          使用 MiniMax 文本模型进行对话，支持多轮与 System Prompt；交互参考{" "}
          <a
            href="https://solutions.minimaxi.com/debug/text"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--color-accent)] underline-offset-2 hover:underline"
          >
            官方调试台
          </a>
          。
        </p>
        {!cfg?.api_key_configured && (
          <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
            请先在右上角 <strong>API Key</strong> 或「设置」中配置密钥，否则无法调用模型。
          </p>
        )}
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium text-[var(--color-fg)]">System Prompt 模板</div>
        <div className="flex flex-wrap gap-1.5">
          {SYSTEM_PRESET_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyPreset(t.id)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                activePreset === t.id
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                  : "border-[var(--color-border)] text-[var(--color-fg-muted)] hover:border-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <textarea
          value={systemPrompt}
          onChange={(e) => {
            setSystemPrompt(e.target.value);
            setActivePreset(null);
          }}
          rows={3}
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm text-[var(--color-fg)] placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          placeholder="系统提示词…"
        />
      </div>

      <div className="space-y-2">
        <ModelSelect
          label="模型"
          value={model}
          onChange={setModel}
          options={TEXT_CHAT_MODELS}
        />
        <p className="text-xs text-[var(--color-fg-muted)]">
          {CHAT_MODEL_DESCRIPTIONS[model] ?? "选择适合业务场景的模型。"}
        </p>
      </div>

      <details className="group rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] open:bg-[var(--color-panel-2)]">
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium text-[var(--color-fg)] marker:text-[var(--color-fg-muted)]">
          高级设置
        </summary>
        <div className="grid gap-4 border-t border-[var(--color-border)] px-4 py-4 sm:grid-cols-3">
          <label className="block text-xs">
            <span className="mb-1 block text-[var(--color-fg-muted)]">temperature</span>
            <input
              type="number"
              step={0.1}
              min={0}
              max={2}
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1.5 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block text-[var(--color-fg-muted)]">top_p</span>
            <input
              type="number"
              step={0.05}
              min={0}
              max={1}
              value={topP}
              onChange={(e) => setTopP(Number(e.target.value))}
              className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1.5 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block text-[var(--color-fg-muted)]">max_tokens</span>
            <input
              type="number"
              step={256}
              min={256}
              max={32768}
              value={maxTokens}
              onChange={(e) => setMaxTokens(Number(e.target.value))}
              className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1.5 text-sm"
            />
          </label>
        </div>
      </details>

      <CurlCopyBlock title="请求体与 curl 示例（复制）" code={requestPreview} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-fg-muted)]">
        <span>对话 {messages.length} 条消息</span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={newSession}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-medium text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
          >
            <RotateCcw size={14} />
            新建对话
          </button>
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setInput("");
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-medium text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
          >
            <Trash2 size={14} />
            清空
          </button>
        </div>
      </div>

      <div className="min-h-[320px] space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
        {messages.length === 0 && !chatMutation.isPending && (
          <div className="flex h-48 flex-col items-center justify-center text-center text-sm text-[var(--color-fg-muted)]">
            开始对话吧
            <span className="mt-1 text-xs">输入消息后按 Enter 或点击发送</span>
          </div>
        )}
        {messages.map((msg, i) => (
          <div 
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={cn(
                "max-w-[85%] rounded-xl px-4 py-2.5 text-sm shadow-sm",
                msg.role === "user"
                  ? "bg-emerald-600/90 text-white"
                  : "border border-[var(--color-border)] bg-[var(--color-panel-2)] text-[var(--color-fg)]"
              )}
            >
              {msg.role === "assistant" ? (
                <div className="prose prose-sm prose-invert max-w-none">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              ) : (
                msg.content
              )}
            </div>
          </div>
        ))}
        {chatMutation.isPending && (
          <div className="flex items-center gap-2 text-[var(--color-fg-muted)]">
            <Loader2 size={16} className="animate-spin text-[var(--color-accent)]" />
            <span>生成中…</span>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
          placeholder="输入消息后按 Enter 发送"
          className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-2.5 text-sm text-[var(--color-fg)] placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!input.trim() || chatMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
        >
          <Send size={16} />
          发送
        </button>
      </div>
    </div>
  );
}
