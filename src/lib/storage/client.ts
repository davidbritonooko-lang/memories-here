/**
 * Private media storage utilities backed by Neon Object Storage.
 * Upload authorization and signed URL issuance are handled by same-origin
 * server routes that validate the active world cookie and object-path scope.
 */

import { type StorageBucket, buildStoragePath } from './constants';
import { validateFile, type ValidationResult } from './validation';
import { getCachedMediaUrl, type OfflineMediaBucket } from '@/engines/offline/engine';

export interface UploadResult {
  path: string;
  url: string;
}

export interface StorageError {
  message: string;
  userMessage: string;
}

type ApiError = { error?: string };

async function readApiError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as ApiError;
    return typeof body.error === 'string' ? body.error : fallback;
  } catch {
    return fallback;
  }
}

async function requestSignedUrl(
  bucket: StorageBucket,
  storagePath: string,
  expiresInSeconds = 3600
): Promise<string> {
  const response = await fetch('/api/storage/signed-url', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ bucket, path: storagePath, expiresInSeconds }),
  });

  if (!response.ok) {
    throw new Error(await readApiError(response, 'The private media URL could not be created.'));
  }

  const result = (await response.json()) as { url?: unknown };
  if (typeof result.url !== 'string') {
    throw new Error('The private media URL response was invalid.');
  }

  return result.url;
}

export async function uploadFile(
  bucket: StorageBucket,
  _worldId: string,
  file: File,
): Promise<{ data: UploadResult | null; error: StorageError | null }> {
  const validation: ValidationResult = validateFile(bucket, file);
  if (!validation.valid) {
    return {
      data: null,
      error: {
        message: validation.error || 'Validation failed',
        userMessage: validation.error || "That file couldn't be uploaded.",
      },
    };
  }

  try {
    const response = await fetch('/api/storage/upload-url', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        bucket,
        filename: file.name,
        mimeType: file.type,
        size: file.size,
      }),
    });

    if (!response.ok) {
      const message = await readApiError(response, 'The private upload could not be prepared.');
      return {
        data: null,
        error: { message, userMessage: "That upload couldn't be prepared. Try again." },
      };
    }

    const result = (await response.json()) as {
      path?: unknown;
      uploadUrl?: unknown;
    };
    if (typeof result.path !== 'string' || typeof result.uploadUrl !== 'string') {
      throw new Error('The private upload response was invalid.');
    }

    const uploadResponse = await fetch(result.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });

    if (!uploadResponse.ok) {
      return {
        data: null,
        error: {
          message: `Object storage upload failed with status ${uploadResponse.status}.`,
          userMessage: "That upload didn't finish. Try again.",
        },
      };
    }

    try {
      const url = await requestSignedUrl(bucket, result.path);
      return { data: { path: result.path, url }, error: null };
    } catch (cause) {
      const cleanup = await deleteFile(bucket, result.path);
      const cleanupError = cleanup.error
        ? ` The uploaded file could not be removed: ${cleanup.error.message}`
        : '';
      return {
        data: null,
        error: {
          message: cause instanceof Error ? cause.message : 'The private URL could not be created.',
          userMessage: `The upload completed, but its private link could not be created.${cleanupError}`,
        },
      };
    }
  } catch (cause) {
    return {
      data: null,
      error: {
        message: cause instanceof Error ? cause.message : 'Storage request failed.',
        userMessage: "That upload didn't finish. Try again.",
      },
    };
  }
}

export async function uploadFiles(
  bucket: StorageBucket,
  worldId: string,
  files: File[],
): Promise<{ results: { data: UploadResult | null; error: StorageError | null }[] }> {
  const results = await Promise.all(files.map((file) => uploadFile(bucket, worldId, file)));
  return { results };
}

export async function getSignedUrl(
  bucket: StorageBucket,
  storagePath: string,
  expiresInSeconds = 3600,
): Promise<{ url: string | null; error: StorageError | null }> {
  const worldId = storagePath.split('/')[0];

  try {
    return { url: await requestSignedUrl(bucket, storagePath, expiresInSeconds), error: null };
  } catch (cause) {
    const cachedUrl = await getCachedMediaUrl(
      worldId,
      bucket as OfflineMediaBucket,
      storagePath
    );
    if (cachedUrl) return { url: cachedUrl, error: null };

    return {
      url: null,
      error: {
        message: cause instanceof Error ? cause.message : 'Storage request failed.',
        userMessage: "Couldn't load this file right now. Try again.",
      },
    };
  }
}

export async function getSignedUrls(
  bucket: StorageBucket,
  storagePaths: string[],
  expiresInSeconds = 3600,
): Promise<{ urls: (string | null)[]; error: StorageError | null }> {
  const results = await Promise.all(
    storagePaths.map((storagePath) => getSignedUrl(bucket, storagePath, expiresInSeconds))
  );
  const urls = results.map((result) => result.url);
  const failed = results.find((result) => result.error);

  return {
    urls,
    error: failed?.error ?? null,
  };
}

export async function downloadFile(
  bucket: StorageBucket,
  storagePath: string,
): Promise<{ data: Blob | null; error: StorageError | null }> {
  const signed = await getSignedUrl(bucket, storagePath);
  if (!signed.url) return { data: null, error: signed.error };

  try {
    const response = await fetch(signed.url, { cache: 'no-store' });
    if (!response.ok) {
      return {
        data: null,
        error: {
          message: `Object storage download failed with status ${response.status}.`,
          userMessage: "This file couldn't be downloaded. Try again.",
        },
      };
    }
    return { data: await response.blob(), error: null };
  } catch (cause) {
    return {
      data: null,
      error: {
        message: cause instanceof Error ? cause.message : 'Storage download failed.',
        userMessage: "This file couldn't be downloaded. Try again.",
      },
    };
  }
}

export async function deleteFile(
  bucket: StorageBucket,
  storagePath: string,
): Promise<{ error: StorageError | null }> {
  try {
    const response = await fetch('/api/storage/delete', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ bucket, path: storagePath }),
    });

    if (!response.ok) {
      return {
        error: {
          message: await readApiError(response, 'Private media deletion failed.'),
          userMessage: "Couldn't remove this file. Try again.",
        },
      };
    }

    return { error: null };
  } catch (cause) {
    return {
      error: {
        message: cause instanceof Error ? cause.message : 'Storage deletion failed.',
        userMessage: "Couldn't remove this file. Try again.",
      },
    };
  }
}

export async function deleteFiles(
  bucket: StorageBucket,
  storagePaths: string[],
): Promise<{ error: StorageError | null }> {
  if (storagePaths.length === 0) return { error: null };

  const results = await Promise.all(storagePaths.map((path) => deleteFile(bucket, path)));
  const failed = results.find((result) => result.error);
  return { error: failed?.error ?? null };
}

export { buildStoragePath };
