/** 浏览器本地：仅保存当前区域（国内 / 海外）。密钥从服务端 .env 读取，见 MINIMAX_API_KEY_CN / MINIMAX_API_KEY_OVERSEAS。 */

export type MinimaxRegion = "cn" | "overseas";

const STORAGE_REGION = "minimax-web-region";

export const API_HOST_CN = "https://api.minimaxi.com";
export const API_HOST_OVERSEAS = "https://api.minimax.io";

export const PLATFORM_URL_CN = "https://platform.minimaxi.com/";
export const PLATFORM_URL_OVERSEAS = "https://platform.minimax.io/";

export function notifyMinimaxSessionChanged(): void {
  window.dispatchEvent(new Event("minimax-session-changed"));
}

export function getRegion(): MinimaxRegion {
  if (typeof window === "undefined") return "overseas";
  const v = localStorage.getItem(STORAGE_REGION);
  return v === "cn" ? "cn" : "overseas";
}

export function setRegion(r: MinimaxRegion): void {
  localStorage.setItem(STORAGE_REGION, r);
  notifyMinimaxSessionChanged();
}

export function getActiveApiHost(): string {
  return getRegion() === "cn" ? API_HOST_CN : API_HOST_OVERSEAS;
}

/** 每个 /api 请求带上当前区域对应官方域名，服务端按域名选用 .env 中的密钥。 */
export function getSessionFetchHeaders(): Record<string, string> {
  return { "X-Minimax-Api-Host": getActiveApiHost() };
}
