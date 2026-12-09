import 'server-only';

import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { STORAGE_BUCKETS, type StorageBucket } from '@/lib/storage/constants';

let storageClient: S3Client | null = null;

function getStorageConfig() {
  const endpoint = process.env.NEON_STORAGE_ENDPOINT;
  const region = process.env.NEON_STORAGE_REGION;
  const accessKeyId = process.env.NEON_STORAGE_ACCESS_KEY_ID;
  const secretAccessKey = process.env.NEON_STORAGE_SECRET_ACCESS_KEY;
  const bucket = process.env.NEON_STORAGE_BUCKET;

  if (!endpoint || !region || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error('Neon private object storage is not configured.');
  }

  return { endpoint, region, accessKeyId, secretAccessKey, bucket };
}

function getStorageClient() {
  if (!storageClient) {
    const config = getStorageConfig();
    storageClient = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: true,
      maxAttempts: 2,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  return storageClient;
}

export function isStorageBucket(value: unknown): value is StorageBucket {
  return typeof value === 'string' &&
    Object.values(STORAGE_BUCKETS).includes(value as StorageBucket);
}

export function isWorldScopedStoragePath(
  worldId: string,
  bucket: StorageBucket,
  objectPath: string
): boolean {
  if (
    !objectPath.startsWith(`${worldId}/${bucket}/`) ||
    objectPath.includes('..') ||
    objectPath.includes('\\') ||
    objectPath.startsWith('/')
  ) {
    return false;
  }

  return objectPath.split('/').every((segment) => segment.length > 0);
}

export async function createStorageUploadUrl(
  objectPath: string,
  contentType: string,
  contentLength: number
): Promise<string> {
  const { bucket } = getStorageConfig();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: objectPath,
    ContentType: contentType,
    ContentLength: contentLength,
  });

  return getSignedUrl(getStorageClient(), command, { expiresIn: 300 });
}

export async function createStorageDownloadUrl(
  objectPath: string,
  expiresInSeconds = 3600
): Promise<string> {
  const { bucket } = getStorageConfig();
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: objectPath,
  });

  return getSignedUrl(getStorageClient(), command, {
    expiresIn: Math.min(Math.max(expiresInSeconds, 60), 3600),
  });
}

export async function deleteStorageObject(objectPath: string): Promise<void> {
  const { bucket } = getStorageConfig();
  await getStorageClient().send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: objectPath,
    })
  );
}

export async function deleteStorageObjects(objectPaths: string[]): Promise<void> {
  if (objectPaths.length === 0) return;

  const { bucket } = getStorageConfig();
  for (let offset = 0; offset < objectPaths.length; offset += 1000) {
    const batch = objectPaths.slice(offset, offset + 1000);
    await getStorageClient().send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: {
          Objects: batch.map((Key) => ({ Key })),
          Quiet: true,
        },
      })
    );
  }
}
