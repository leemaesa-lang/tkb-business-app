import { ApiError } from './errors';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function invalidResponse(): ApiError {
  return new ApiError(502, 'UNKNOWN', '서버 응답 형식이 계약 초안과 다릅니다.');
}

/** Read an entity without inventing defaults or silently converting malformed responses. */
export function parseExtendedEntity<T>(value: unknown, wrapperKeys: string[] = []): T {
  if (!isRecord(value)) throw invalidResponse();
  for (const key of wrapperKeys) {
    const wrapped = value[key];
    if (isRecord(wrapped)) return wrapped as T;
  }
  return value as T;
}

/** Accept a raw array, `{ items: [...] }`, or a named collection wrapper. */
export function parseExtendedList<T>(value: unknown, collectionKeys: string[] = []): T[] {
  let list: unknown;
  if (Array.isArray(value)) {
    list = value;
  } else if (isRecord(value)) {
    list = Array.isArray(value.items)
      ? value.items
      : collectionKeys.map((key) => value[key]).find(Array.isArray);
  }
  if (!Array.isArray(list) || !list.every(isRecord)) throw invalidResponse();
  return list as T[];
}
