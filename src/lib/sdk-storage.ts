import { Storage } from "@apps-in-toss/web-framework";
import { KEYS, localBackend, type StorageBackend } from "./storage";

const sdkBackend: StorageBackend = {
  name: "sdk",
  getItem: (key) => Storage.getItem(key),
  setItem: (key, value) => Storage.setItem(key, value),
  removeItem: (key) => Storage.removeItem(key),
};

const PROBE_MS = 1500;

/**
 * 앱인토스 공식 저장소를 쓸 수 있으면 그것을, 아니면(토스 앱 밖, 응답 없음) localStorage를 쓴다.
 * 한 번만 물어보고, 답이 늦으면 기다리지 않는다.
 */
export async function pickBackend(): Promise<StorageBackend> {
  try {
    const probe = Storage.getItem(KEYS.started).then(() => true);
    const timeout = new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), PROBE_MS));
    return (await Promise.race([probe, timeout])) ? sdkBackend : localBackend;
  } catch {
    return localBackend;
  }
}
