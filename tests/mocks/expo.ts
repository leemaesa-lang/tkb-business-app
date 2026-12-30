// Vitest(노드 환경)용 expo-secure-store / expo-crypto 목업
const mem = new Map<string, string>();
export async function getItemAsync(key: string) { return mem.get(key) ?? null; }
export async function setItemAsync(key: string, value: string) { mem.set(key, value); }
export async function deleteItemAsync(key: string) { mem.delete(key); }
export function randomUUID() {
  return '00000000-0000-4000-8000-000000000001';
}
