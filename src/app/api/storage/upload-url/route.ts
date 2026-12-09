import { buildStoragePath, type StorageBucket } from '@/lib/storage/constants';
import { validateFile } from '@/lib/storage/validation';
import {
  createStorageUploadUrl,
  isStorageBucket,
} from '@/lib/neon/storage';
import {
  clearWorldAccessCookie,
  getAccessIdentityFromRequest,
  getWorldForAccessIdentity,
  isValidAccessIdentity,
} from '@/lib/neon/server';

const noStore = { 'Cache-Control': 'no-store' };

function errorResponse(message: string, status: number, clearCookie = false) {
  const headers = new Headers(noStore);
  if (clearCookie) headers.set('Set-Cookie', clearWorldAccessCookie());
  return Response.json({ error: message }, { status, headers });
}

function isSameOrigin(request: Request): boolean {
  return request.headers.get('origin') === new URL(request.url).origin;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return errorResponse('Cross-origin requests are not allowed.', 403);
  }

  try {
    const accessIdentity = getAccessIdentityFromRequest(request);
    if (!isValidAccessIdentity(accessIdentity)) {
      return errorResponse('An active private-world session is required.', 401);
    }

    const world = await getWorldForAccessIdentity(accessIdentity);
    if (!world) {
      return errorResponse('The private-world session is no longer valid.', 401, true);
    }

    const body = await request.json() as {
      bucket?: unknown;
      filename?: unknown;
      mimeType?: unknown;
      size?: unknown;
    };

    if (
      !isStorageBucket(body.bucket) ||
      typeof body.filename !== 'string' ||
      body.filename.trim().length === 0 ||
      body.filename.length > 255 ||
      typeof body.mimeType !== 'string' ||
      typeof body.size !== 'number' ||
      !Number.isSafeInteger(body.size)
    ) {
      return errorResponse('The upload details are invalid.', 400);
    }

    const bucket = body.bucket as StorageBucket;
    const validation = validateFile(bucket, {
      type: body.mimeType,
      size: body.size,
      name: body.filename,
    });
    if (!validation.valid) {
      return errorResponse(validation.error ?? 'The file is not supported.', 400);
    }

    const objectPath = buildStoragePath(world.id, bucket, body.filename);
    const uploadUrl = await createStorageUploadUrl(objectPath, body.mimeType, body.size);

    return Response.json({ path: objectPath, uploadUrl }, { headers: noStore });
  } catch (error) {
    console.error('Private media upload URL creation failed.', error);
    return errorResponse('A private upload could not be prepared.', 503);
  }
}
