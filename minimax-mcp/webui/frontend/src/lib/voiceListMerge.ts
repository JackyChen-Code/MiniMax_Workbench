/** 开放平台《系统音色列表》文档行（由 FAQ 页表格生成） */
export interface VoiceCatalogEntry {
  seq: number;
  language: string;
  voice_id: string;
  voice_name: string;
}

export type VoiceRow = {
  kind: "系统" | "克隆" | "生成";
  voice_id: string;
  voice_name: string;
  description: string;
  created_time: string;
  /** 来自开放平台《系统音色列表》文档的语言列 */
  language?: string;
  /** 接口返回 / 文档目录 / 与接口合并 */
  source: "api" | "doc" | "merged";
};

export function descText(d: unknown): string {
  if (Array.isArray(d)) return d.map((x) => String(x)).join(" ");
  if (typeof d === "string") return d;
  return "";
}

export function rowsFromPayload(data: Record<string, unknown> | undefined): VoiceRow[] {
  if (!data) return [];
  const out: VoiceRow[] = [];
  const pushArr = (arr: unknown, kind: VoiceRow["kind"]) => {
    if (!Array.isArray(arr)) return;
    for (const raw of arr) {
      if (!raw || typeof raw !== "object") continue;
      const o = raw as Record<string, unknown>;
      const id = o.voice_id != null ? String(o.voice_id).trim() : "";
      if (!id) continue;
      const name =
        o.voice_name != null && String(o.voice_name).trim()
          ? String(o.voice_name).trim()
          : id;
      out.push({
        kind,
        voice_id: id,
        voice_name: name,
        description: descText(o.description),
        created_time: o.created_time != null ? String(o.created_time) : "—",
        source: "api",
      });
    }
  };
  pushArr(data.system_voice, "系统");
  pushArr(data.voice_cloning, "克隆");
  pushArr(data.voice_generation, "生成");
  return out;
}

/** 文档系统音色 + 接口系统音色合并（接口优先补充描述/时间） */
export function mergeSystemWithCatalog(
  apiRows: VoiceRow[],
  catalog: readonly VoiceCatalogEntry[]
): VoiceRow[] {
  const apiSystem = new Map(apiRows.filter((r) => r.kind === "系统").map((r) => [r.voice_id.trim(), r]));
  const catalogIds = new Set(catalog.map((c) => c.voice_id.trim()));
  const merged: VoiceRow[] = [];

  for (const c of catalog) {
    const id = c.voice_id.trim();
    const api = apiSystem.get(id);
    const descApi = api?.description?.trim();
    merged.push({
      kind: "系统",
      voice_id: id,
      voice_name: (api?.voice_name?.trim() || c.voice_name).trim(),
      description: descApi || `系统预设 · ${c.language}`,
      created_time: api?.created_time && api.created_time !== "—" ? api.created_time : "—",
      language: c.language,
      source: api ? "merged" : "doc",
    });
  }

  for (const r of apiRows) {
    if (r.kind !== "系统" || catalogIds.has(r.voice_id.trim())) continue;
    merged.push({ ...r, source: "api" });
  }
  return merged;
}

export function baseRespMessage(data: Record<string, unknown> | undefined): string | null {
  if (!data) return null;
  const br = data.base_resp;
  if (!br || typeof br !== "object") return null;
  const o = br as Record<string, unknown>;
  const code = o.status_code;
  if (code === undefined || code === null) return null;
  if (Number(code) === 0) return null;
  const msg = o.status_msg != null ? String(o.status_msg) : "";
  return `接口 base_resp：status_code=${code}${msg ? `，${msg}` : ""}`;
}
