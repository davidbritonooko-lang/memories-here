import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  generateKeyPairSync,
  verify,
  type KeyObject,
} from 'node:crypto';

vi.mock('server-only', () => ({}));

import {
  clearWorldAccessCookie,
  createWorldAccessCookie,
  createWorldAccessToken,
  getAccessIdentityFromRequest,
  isValidAccessIdentity,
  WORLD_ACCESS_COOKIE,
} from '@/lib/neon/server';
import {
  isStorageBucket,
  isWorldScopedStoragePath,
} from '@/lib/neon/storage';

describe('Neon world authentication', () => {
  const worldId = '2f1f1a2c-4c55-4a5e-a6e9-2a6d7d45c9ab';
  let testPublicKey: KeyObject;

  beforeEach(() => {
    const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    testPublicKey = pair.publicKey;
    const pem = pair.privateKey.export({ type: 'pkcs8', format: 'pem' });
    process.env.WORLD_JWT_PRIVATE_KEY_B64 = Buffer.from(pem).toString('base64');
    process.env.WORLD_JWT_AUDIENCE = 'peshie-preview';
  });

  it('issues a verifiable ES256 JWT scoped to the world and Neon audience', () => {
    const { token, expiresAt } = createWorldAccessToken(worldId);
    const [encodedHeader, encodedPayload, encodedSignature] = token.split('.');
    const header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    const signingInput = encodedHeader + '.' + encodedPayload;

    expect(header).toMatchObject({
      alg: 'ES256',
      typ: 'JWT',
      kid: 'peshie-preview-2026-01',
    });
    expect(payload).toMatchObject({
      aud: 'peshie-preview',
      role: 'authenticated',
      sub: worldId,
    });
    expect(payload.exp).toBe(expiresAt);
    expect(payload.exp - payload.iat).toBe(600);
    expect(verify(
      'sha256',
      Buffer.from(signingInput),
      { key: testPublicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(encodedSignature, 'base64url')
    )).toBe(true);
  });

  it('rejects missing signing configuration', () => {
    delete process.env.WORLD_JWT_PRIVATE_KEY_B64;
    expect(() => createWorldAccessToken(worldId)).toThrow(
      'World session signing is not configured.'
    );
  });

  it('parses only the private-world cookie from the request', () => {
    const accessIdentity = 'a'.repeat(64);
    const cookie = createWorldAccessCookie(accessIdentity);
    const request = {
      headers: new Headers({ cookie: 'theme=dark; ' + cookie }),
    } as Request;

    expect(getAccessIdentityFromRequest(request)).toBe(accessIdentity);
    expect(isValidAccessIdentity(accessIdentity)).toBe(true);
    expect(WORLD_ACCESS_COOKIE).toBe('peshie_access_token');
    expect(clearWorldAccessCookie()).toContain('Max-Age=0');
  });

  it('rejects malformed recovery values', () => {
    const request = {
      headers: new Headers({ cookie: 'peshie_access_token=%E0%A4%A' }),
    } as Request;

    expect(getAccessIdentityFromRequest(request)).toBeNull();
    expect(isValidAccessIdentity('not-a-recovery-key')).toBe(false);
  });
});

describe('Neon private object storage path authorization', () => {
  const worldId = '2f1f1a2c-4c55-4a5e-a6e9-2a6d7d45c9ab';

  it('accepts only known buckets and paths owned by the authenticated world', () => {
    expect(isStorageBucket('photos')).toBe(true);
    expect(isStorageBucket('public')).toBe(false);
    expect(isWorldScopedStoragePath(worldId, 'photos', worldId + '/photos/image.jpg')).toBe(true);
    expect(isWorldScopedStoragePath(worldId, 'photos', 'another-world/photos/image.jpg')).toBe(false);
  });

  it('rejects traversal and path separator tricks', () => {
    expect(isWorldScopedStoragePath(worldId, 'photos', worldId + '/photos/../other/file.jpg')).toBe(false);
    expect(isWorldScopedStoragePath(worldId, 'photos', worldId + '/photos/..\\\\other.jpg')).toBe(false);
    expect(isWorldScopedStoragePath(worldId, 'photos', '/' + worldId + '/photos/image.jpg')).toBe(false);
  });
});
