/**
 * 쿠폰 미디어/수량 규칙 (명세)
 * - 사진 최대 5장(대표 지정·개별 삭제)
 * - 영상 최대 1개·30초 이내(미리보기·재생)
 * - 개수 표시(사진 n/5, 영상 n/1)
 * - 수량 스테퍼(−/+)
 */

export const MAX_PHOTOS = 5;
export const MAX_VIDEOS = 1;
export const MAX_VIDEO_SECONDS = 30;

export function canAddPhoto(current: number): boolean {
  return current < MAX_PHOTOS;
}

export function canAddVideo(current: number, durationSeconds?: number): { ok: boolean; reason?: string } {
  if (current >= MAX_VIDEOS) return { ok: false, reason: '영상은 최대 1개까지 등록할 수 있습니다.' };
  if (durationSeconds !== undefined && durationSeconds > MAX_VIDEO_SECONDS) {
    return { ok: false, reason: '영상은 30초 이내만 등록할 수 있습니다.' };
  }
  return { ok: true };
}

export function photoCounter(n: number): string {
  return `사진 ${n}/${MAX_PHOTOS}`;
}

export function videoCounter(n: number): string {
  return `영상 ${n}/${MAX_VIDEOS}`;
}

export function clampQuantity(v: number, min = 1, max = 9999): number {
  if (Number.isNaN(v)) return min;
  return Math.min(max, Math.max(min, Math.floor(v)));
}

export interface PickedMediaAsset {
  uri: string;
  type?: 'image' | 'video' | 'livePhoto' | 'pairedVideo' | null;
  mimeType?: string;
  duration?: number | null;
}

export function planPickedPhotos(
  currentCount: number,
  assets: readonly PickedMediaAsset[],
): { accepted: PickedMediaAsset[]; rejectedCount: number } {
  const imageAssets = assets.filter((asset) => asset.type === 'image' || asset.mimeType?.startsWith('image/'));
  const acceptedCount = Math.max(0, Math.min(imageAssets.length, MAX_PHOTOS - currentCount));
  return {
    accepted: imageAssets.slice(0, acceptedCount),
    rejectedCount: imageAssets.length - acceptedCount,
  };
}

export function videoDurationSeconds(durationMs?: number | null): number | undefined {
  return typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs >= 0
    ? durationMs / 1000
    : undefined;
}

export function planPickedVideo(
  currentCount: number,
  asset?: PickedMediaAsset | null,
): { ok: boolean; reason?: string } {
  if (!asset) return { ok: false, reason: '선택한 영상을 확인해 주세요.' };
  const isVideo = asset.type === 'video' || asset.mimeType?.startsWith('video/');
  if (!isVideo) return { ok: false, reason: '영상 보관함에서 영상을 선택해 주세요.' };
  return canAddVideo(currentCount, videoDurationSeconds(asset.duration));
}

/** 보관함 복사: 초안으로 복사, 통계 미복제 */
export function copyAsDraft<
  T extends { issued: number; used: number; remaining: number; status: string },
>(source: T): Omit<T, 'status'> & { status: 'DRAFT' } {
  return { ...source, issued: 0, used: 0, remaining: (source as { goal?: number }).goal ?? source.remaining, status: 'DRAFT' as const };
}
