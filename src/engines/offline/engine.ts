/**
 * Offline Engine
 * Tracks connectivity and browser storage, and provides an opt-in cache for
 * world-scoped private media. App pages still require a network connection.
 */

export const APP_CACHE_PREFIX = 'peshie-' as const;
export const MEDIA_CACHE_NAME = 'peshie-media-v1' as const;
const OFFLINE_MEDIA_PATH = '/__peshie_media_cache__';

export type OfflineMediaBucket = 'photos' | 'videos' | 'audio' | 'thumbnails';

export interface OfflineMediaAsset {
  worldId: string;
  bucket: OfflineMediaBucket;
  storagePath: string;
  signedUrl: string;
  sizeBytes: number;
}

export interface OfflineCacheResult {
  success: boolean;
  bytes: number;
}

export interface OfflineStorageState {
  isOnline: boolean;
  usedBytes: number;
  quotaBytes: number;
}

export function isWorldScopedMediaPath(
  worldId: string,
  bucket: OfflineMediaBucket,
  storagePath: string
): boolean {
  return Boolean(worldId) &&
    storagePath.startsWith(`${worldId}/${bucket}/`) &&
    !storagePath.split('/').some((segment) => segment === '.' || segment === '..');
}

export function buildOfflineMediaCacheUrl(
  origin: string,
  worldId: string,
  bucket: OfflineMediaBucket,
  storagePath: string
): string {
  const url = new URL(OFFLINE_MEDIA_PATH, origin);
  url.searchParams.set('world', worldId);
  url.searchParams.set('bucket', bucket);
  url.searchParams.set('path', storagePath);
  return url.toString();
}

export async function getCachedMediaUrl(
  worldId: string,
  bucket: OfflineMediaBucke¶»§q«^