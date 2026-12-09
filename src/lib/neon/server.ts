import 'server-only';

import { createHash, createPrivateKey, sign as signJwt } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

export const WORLD_ACCESS_COOKIE = 'peshie_access_token';

export interface WorldSessionRecord {
  id: string;
  display_name: string;
  created_at: string;
}

let sqlClient: ReturnType<typeof neon<false, false>> | null = null;

export function getNeonSql() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Neon PostgreSQL server credentials are not configured.');
  }

  if (!sqlClient) sqlClient = neon<false, false>(connectionString);
  return sqlClient;
}

export function hashAccessIdentity(accessIdentity: string): string {
  return createHash('sha256').update(accessIdentity).digest('hex');
}

export function isValidAccessIdentity(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);
}

export async function getWorldForAccessIdentity(
  accessIdentity: string
): Promise<WorldSessionRecord | null> {
  const hash = hashAccessIdentity(accessIdentity);
  const rows = await getNeonSql()`
    SELECT
      id::text AS id,
      display_name,
      created_at::text AS created_at
    FROM public.worlds
    WHERE access_identity_hash = ${hash}
    LIMIT 1
  `;

  return (rows[0] as WorldSessionRecord | undefined) ?? null;
}

function base64Url(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

export function createWorldAccessToken(worldId: string) {
  const privateKeyEncoded = process.env.WORLD_JWT_PRIVATE_KEY_B64;
  const audience = process.env.WORLD_JWT_AUDIENCE;

  if (!privateKeyEncoded || !audience) {
    throw new Error('World session signing is not configured.');
  }

  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + 10 * 60;
  const header = {
    alg: 'ES256',
    typ: 'JWT',
    kid: 'peshie-preview-2026-01',
  };
  const payload = {
    aud: audience,
    exp: expiresAt,
    iat: now,
    iss: 'https://peshie.app',
    role: 'authenticated',
    sub: worldId,
  };
  const signingInput = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(payload))}`;
  const privateKey = createPrivateKey(
    Buffer.from(privateKeyEncoded, 'base64').toString('utf8')
  );
  const signature = signJwt('sha256', Buffer.from(signingInput), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');

  return {
    token: `${signingInput}.${signature}`,
    expiresAt,
  };
}

export function getAccessIdentityFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get('cookie') ?? '';
  for (const item of cookieHeader.split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0) continue;
    const name = item.slice(0, separator).trim();
    if (name !== WORLD_ACCESS_COOKIE) continue;
    try {
      return decodeURIComponent(item.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export function createWorldAccessCookie(accessIdentity: string): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${WORLD_ACCESS_COOKIE}=${encodeURIComponent(accessIdentity)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=5184000${secure}`;
}

export function clearWorldAccessCookie(): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${WORLD_ACCESS_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
}

export function isNextPrerenderInterrupted(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'digest' in error &&
    (error as { digest?: unknown }).digest === 'NEXT_PRERENDER_INTERRUPTED'
  );
}
