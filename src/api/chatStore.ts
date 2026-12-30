/**
 * 1:1 채팅 목업 저장소.
 * 미리보기 안에서만 유지되는 로컬 대화입니다. 실제 소비자·지원자에게 전달되지 않습니다.
 */
export interface StoredChatMessage {
  id: string;
  from: 'me' | 'visitor';
  text: string;
  at: string;
}

const store = new Map<string, StoredChatMessage[]>();

export function getChatMessages(key: string): StoredChatMessage[] {
  return (store.get(key) ?? []).map((m) => ({ ...m }));
}

export function appendChatMessage(key: string, from: 'me' | 'visitor', text: string): StoredChatMessage {
  const msg: StoredChatMessage = { id: `c-${Date.now()}-${Math.floor(Math.random() * 100000)}`, from, text, at: new Date().toISOString() };
  const list = store.get(key) ?? [];
  list.push(msg);
  store.set(key, list);
  return { ...msg };
}

export function hasChatMessages(key: string): boolean {
  return (store.get(key) ?? []).length > 0;
}

export function clearChatMessages(key: string): void {
  store.delete(key);
}
