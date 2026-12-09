import { type StorageBucket } from '@/lib/storage/constants';
import {
  createStorageDownloadUrl,
  isStorageBucket,
  isWorldScopedStoragePath,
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
      path?: unknown;
      expiresInSeconds?: unknown;
    };
    if (
      !isStorageBucket(body.bucket) ||
      typeof body.path !== 'string' ||
      !isWorldScopedStoragePath(world.id, body.bucket as StorageBucket, body.path)
    ) {
      return errorResponse('The requested media path is not available.', 404);
    }

    const expiresInSeconds = typeof body.expiresInSeconds === 'number' &&
      Number.isSafeInteger(body.expiresInSeconds)
      ? body.expiresInSeconds
      : 3600;
    const url = await createStorageDownloadUrl(body.path, expiresInSeconds);
    return Response.json({ url }, { headers: noStore });
  } catch (error) {
    console.error('Private media URL creation failed.', error);
    return errorResponse('A private media URL could not be created.', 503);
  }
}
