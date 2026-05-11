/** 当前页所在源（Vite 开发或打包后同源），用于生成 curl 示例 */
export function webOrigin(): string {
  if (typeof window !== "undefined") return window.location.origin;
  return "http://127.0.0.1:5173";
}
