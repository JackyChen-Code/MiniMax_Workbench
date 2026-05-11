import { getActiveApiHost } from "./minimaxSession";

/** 本机下载：数据根下相对路径文件，或云端 file_id 代理（GET /api/file-service/content/{file_id}） */

export function fileServiceContentUrl(fileId: string, filename?: string): string {
  const id = encodeURIComponent(fileId);
  const sp = new URLSearchParams();
  if (filename) sp.set("filename", filename);
  // 与顶栏国内/海外一致；浏览器对 <video>/<a> 不会带 X-Minimax-Api-Host，后端中间件会读此参数
  sp.set("minimax_api_host", getActiveApiHost());
  return `/api/file-service/content/${id}?${sp.toString()}`;
}
