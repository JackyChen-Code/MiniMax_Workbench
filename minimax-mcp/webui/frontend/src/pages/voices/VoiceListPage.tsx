import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Copy, Loader2, RefreshCw, Search, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { addModuleHistory } from "@/lib/moduleHistory";
import { useHistoryRestore } from "@/hooks/useHistoryRestore";
import voiceCatalog from "@/data/systemVoiceCatalog.json";
import {
  baseRespMessage,
  mergeSystemWithCatalog,
  rowsFromPayload,
  type VoiceCatalogEntry,
  type VoiceRow,
} from "@/lib/voiceListMerge";

const CATALOG = voiceCatalog as readonly VoiceCatalogEntry[];
const DOCS_SYSTEM_VOICES =
  "https://platform.minimaxi.com/docs/faq/system-voice-id";
const DOCS_GET_VOICE =
  "https://platform.minimaxi.com/docs/api-reference/voice-management-get";

type VoiceTypeFilter = "all" | "system" | "voice_cloning" | "voice_generation";

const FILTER_TABS: { id: VoiceTypeFilter; label: string; hint: string }[] = [
  { id: "all", label: "全部音色", hint: "系统（含文档全量）+ 克隆 + 生成" },
  { id: "system", label: "系统音色", hint: "与《系统音色列表》一致，并与接口结果合并" },
  { id: "voice_cloning", label: "克隆音色", hint: "仅接口；成功用于语音合成后才可查询" },
  { id: "voice_generation", label: "生成音色", hint: "仅接口；文生音色成功用于合成后才可查询" },
];

function sourceLabel(s: VoiceRow["source"]): string {
  if (s === "doc") return "文档";
  if (s === "merged") return "文档+接口";
  return "接口";
}

export default function VoiceListPage() {
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const [voiceType, setVoiceType] = useState<VoiceTypeFilter>("all");
  const [search, setSearch] = useState("");

  const listQuery = useQuery({
    queryKey: ["voices", voiceType],
    queryFn: () => api.listVoices(voiceType),
    retry: 1,
  });

  const payload = listQuery.data as Record<string, unknown> | undefined;
  const apiRows = useMemo(() => rowsFromPayload(payload), [payload]);
  const mergedSystem = useMemo(
    () => mergeSystemWithCatalog(apiRows, CATALOG),
    [apiRows]
  );

  const baseRows = useMemo((): VoiceRow[] => {
    const clones = apiRows.filter((r) => r.kind === "克隆");
    const gens = apiRows.filter((r) => r.kind === "生成");
    if (voiceType === "all") return [...mergedSystem, ...clones, ...gens];
    if (voiceType === "system") return mergedSystem;
    if (voiceType === "voice_cloning") return clones;
    return gens;
  }, [voiceType, apiRows, mergedSystem]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return baseRows;
    return baseRows.filter(
      (r) =>
        r.voice_id.toLowerCase().includes(q) ||
        r.voice_name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        (r.language?.toLowerCase().includes(q) ?? false)
    );
  }, [baseRows, search]);

  const statsMerged = useMemo(() => {
    const clones = apiRows.filter((r) => r.kind === "克隆");
    const gens = apiRows.filter((r) => r.kind === "生成");
    return {
      total: mergedSystem.length + clones.length + gens.length,
      system: mergedSystem.length,
      cloning: clones.length,
      generation: gens.length,
    };
  }, [apiRows, mergedSystem]);

  const brHint = useMemo(() => baseRespMessage(payload), [payload]);

  const applyRestore = useCallback((p: unknown) => {
    if (!p || typeof p !== "object") return;
    const o = p as Record<string, unknown>;
    if (o.kind !== "voices") return;
    if (o.tab === "list" && typeof o.voiceType === "string") {
      const vt = o.voiceType;
      if (vt === "all" || vt === "system" || vt === "voice_cloning" || vt === "voice_generation")
        setVoiceType(vt);
    }
    if (typeof o.voiceSearch === "string") setSearch(o.voiceSearch);
  }, []);

  useHistoryRestore("/voices/list", applyRestore);

  const pushSnapshot = useCallback(
    (title: string) => {
      addModuleHistory("/voices/list", title, {
        kind: "voices",
        tab: "list",
        voiceType,
        voiceSearch: search,
      });
    },
    [voiceType, search]
  );

  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">音色列表</h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          系统音色已内置开放平台{" "}
          <a className="text-[var(--color-accent)] underline-offset-2 hover:underline" href={DOCS_SYSTEM_VOICES} target="_blank" rel="noreferrer">
            《系统音色列表》
          </a>{" "}
          共 {CATALOG.length} 条，并与{" "}
          <a className="text-[var(--color-accent)] underline-offset-2 hover:underline" href={DOCS_GET_VOICE} target="_blank" rel="noreferrer">
            查询可用音色 ID
          </a>{" "}
          接口结果合并展示。克隆 / 生成类仅来自接口。
        </p>
        {!cfg?.api_key_configured && (
          <p className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
            请先在右上角配置 <strong>API Key</strong>；未配置时仍可浏览文档中的系统音色 ID。
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3">
        {FILTER_TABS.map(({ id, label, hint }) => (
          <button
            key={id}
            type="button"
            title={hint}
            onClick={() => setVoiceType(id)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              voiceType === id
                ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)] ring-1 ring-[var(--color-accent)]/30"
                : "bg-[var(--color-panel-2)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {voiceType === "all" ? (
          <>
            {[
              { label: "全部（展示）", value: statsMerged.total },
              { label: "系统（文档+接口）", value: statsMerged.system },
              { label: "克隆（接口）", value: statsMerged.cloning },
              { label: "生成（接口）", value: statsMerged.generation },
            ].map((c) => (
              <div
                key={c.label}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] px-4 py-3"
              >
                <div className="text-2xl font-semibold tabular-nums text-[var(--color-fg)]">{c.value}</div>
                <div className="text-[11px] text-[var(--color-fg-muted)]">{c.label}</div>
              </div>
            ))}
          </>
        ) : (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] px-4 py-3 sm:col-span-2 lg:col-span-4">
            <div className="text-2xl font-semibold tabular-nums text-[var(--color-fg)]">{filteredRows.length}</div>
            <div className="text-[11px] text-[var(--color-fg-muted)]">
              当前「{FILTER_TABS.find((t) => t.id === voiceType)?.label ?? voiceType}」条数（含搜索）
            </div>
          </div>
        )}
      </div>

      {(listQuery.isError || brHint) && (
        <div className="space-y-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-100/95">
          {listQuery.isError && (
            <p>
              <strong>接口请求失败</strong>：{(listQuery.error as Error).message}
              <span className="block mt-1 text-xs text-amber-200/80">
                请确认右上角「国内 / 海外」与密钥一致；系统音色仍可参考下方表格（文档目录）。官方路径为{" "}
                <code className="rounded bg-black/30 px-1">POST /v1/get_voice</code>。
                若提示 <code className="rounded bg-black/30 px-1">404 page not found</code>，请检查{" "}
                <code className="rounded bg-black/30 px-1">MINIMAX_API_HOST</code> 是否误含{" "}
                <code className="rounded bg-black/30 px-1">/v1</code>（应为域名根，如{" "}
                <code className="rounded bg-black/30 px-1">https://api.minimaxi.com</code>）。
              </span>
            </p>
          )}
          {brHint && <p className="text-xs">{brHint}</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-[var(--color-fg-muted)] opacity-60" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索 voice_id、名称、语言或描述…"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={async () => {
            await listQuery.refetch();
            pushSnapshot(`列表 · ${voiceType}`);
          }}
          disabled={listQuery.isFetching}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm hover:border-[var(--color-accent)] disabled:opacity-50"
        >
          {listQuery.isFetching ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          刷新
        </button>
        <a
          href={DOCS_SYSTEM_VOICES}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs text-[var(--color-fg-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-fg)]"
        >
          <BookOpen size={14} />
          官方系统音色表
        </a>
      </div>

      {(voiceType === "voice_cloning" || voiceType === "voice_generation") && (
        <p className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/50 px-3 py-2 text-xs leading-relaxed text-[var(--color-fg-muted)]">
          {voiceType === "voice_cloning"
            ? "克隆音色来自账号下「快速复刻」且已成功用于至少一次语音合成后，才会出现在接口结果中。若为空，请先到「音色复刻」完成复刻并在 TTS 中试听一次。"
            : "生成音色来自「音色设计」等文生音色能力，成功用于语音合成后才可查。若为空，请先到「音色设计」生成并在 TTS 中调用。"}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)]">
        {listQuery.isFetching && (
          <div className="flex items-center gap-2 border-b border-[var(--color-border)] px-4 py-3 text-sm text-[var(--color-fg-muted)]">
            <Loader2 size={16} className="animate-spin" />
            加载中…
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-panel-2)]/80 text-[var(--color-fg-muted)]">
              <tr>
                <th className="px-3 py-2 font-medium">类型</th>
                <th className="px-3 py-2 font-medium">来源</th>
                <th className="px-3 py-2 font-medium">语言</th>
                <th className="px-3 py-2 font-medium">名称</th>
                <th className="px-3 py-2 font-medium">VOICE ID</th>
                <th className="px-3 py-2 font-medium">描述</th>
                <th className="px-3 py-2 font-medium">创建时间</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 && !listQuery.isFetching ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[var(--color-fg-muted)]">
                    {voiceType === "voice_cloning" || voiceType === "voice_generation"
                      ? "暂无接口数据。请完成复刻/设计并在语音合成中成功调用后再试，或切换到「全部/系统」查看系统音色。"
                      : "暂无匹配数据，请调整搜索或筛选。"}
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr
                    key={`${r.kind}-${r.voice_id}-${r.source}`}
                    className="border-b border-[var(--color-border)]/60 hover:bg-[var(--color-panel-2)]/40"
                  >
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          r.kind === "系统"
                            ? "bg-sky-500/15 text-sky-200"
                            : r.kind === "克隆"
                              ? "bg-violet-500/15 text-violet-200"
                              : "bg-amber-500/15 text-amber-200"
                        }`}
                      >
                        {r.kind}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-[10px] text-[var(--color-fg-muted)]">
                      {sourceLabel(r.source)}
                    </td>
                    <td className="max-w-[120px] truncate px-3 py-2 text-[var(--color-fg-muted)]" title={r.language}>
                      {r.language ?? "—"}
                    </td>
                    <td className="max-w-[140px] truncate px-3 py-2 font-medium text-[var(--color-fg)]" title={r.voice_name}>
                      {r.voice_name}
                    </td>
                    <td className="px-3 py-2 font-mono text-[10px] text-violet-300/95">{r.voice_id}</td>
                    <td className="max-w-xs px-3 py-2 text-[var(--color-fg-muted)]" title={r.description}>
                      <span className="line-clamp-2">{r.description || "—"}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-[var(--color-fg-muted)]">{r.created_time}</td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        title="复制 voice_id"
                        onClick={() => void copyId(r.voice_id)}
                        className="inline-flex items-center gap-1 rounded-md p-1 text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-accent)]"
                      >
                        <Copy size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <details className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel-2)]/40 px-3 py-2">
        <summary className="cursor-pointer text-xs text-[var(--color-fg-muted)]">原始 JSON（接口）</summary>
        <pre className="mt-2 max-h-48 overflow-auto rounded-md bg-[var(--color-bg)] p-3 text-[10px] leading-relaxed">
          {JSON.stringify(payload ?? {}, null, 2)}
        </pre>
      </details>
    </div>
  );
}
