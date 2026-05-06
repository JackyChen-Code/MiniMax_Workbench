import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Send } from "lucide-react";
import { api } from "@/lib/api";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState("MiniMax-M2.7");

  const chatMutation = useMutation({
    mutationFn: (body: { messages: { role: string; content: string }[]; model?: string }) =>
      api.chat(body),
    onSuccess: (data) => {
      const content = data.choices?.[0]?.message?.content || "无响应";
      setMessages((prev) => [...prev, { role: "assistant", content }]);
    },
    onError: (err: Error) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `错误: ${err.message}` },
      ]);
    },
  });

  const handleSend = () => {
    if (!input.trim()) return;

    const userMessage: Message = { role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);

    chatMutation.mutate({
      messages: [...messages, userMessage].map((m) => ({ role: m.role, content: m.content })),
      model,
    });

    setInput("");
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">文本对话</h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          使用 MiniMax 文本生成模型进行对话
        </p>
      </div>

      <div className="flex gap-2">
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm"
        >
          <option value="MiniMax-M2.7">MiniMax-M2.7</option>
          <option value="MiniMax-M2.5">MiniMax-M2.5</option>
          <option value="MiniMax-M2.1">MiniMax-M2.1</option>
          <option value="MiniMax-M2">MiniMax-M2</option>
        </select>
      </div>

      <div className="space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-4 min-h-[400px]">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                msg.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-[var(--color-panel-2)]"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {chatMutation.isPending && (
          <div className="flex items-center gap-2 text-[var(--color-fg-muted)]">
            <Loader2 size={16} className="animate-spin" />
            <span>思考中...</span>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="输入消息..."
          className="flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-4 py-2 text-sm placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || chatMutation.isPending}
          className="flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          <Send size={16} />
          发送
        </button>
      </div>
    </div>
  );
}