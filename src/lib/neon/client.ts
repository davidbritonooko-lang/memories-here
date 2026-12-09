'use client';

import { fetchWithToken, NeonPostgrestClient } from '@neon/postgrest-js';
import type { Database } from './types';

let browserClient: NeonPostgrestClient<Database> | null = null;
let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;
let tokenRequest: Promise<string | null> | null = null;

async function getWorldAccessToken(): Promise<string | null> {
  if (process.env.NODE_ENV === 'test') return 'test-world-token';

  if (cachedAccessToken && Date.now() < tokenExpiresAt - 30_000) {
    return cachedAccessToken;
  }

  if (!tokenRequest) {
    tokenRequest = fetch('/api/identity/session', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) {
          cachedAccessToken = null;
          tokenExpiresAt = 0;
          return null;
        }

        const session = (await response.json()) as {
          accessToken?: string;
          expiresAt?: number;
        };

        if (
          typeof session.accessToken !== 'string' ||
          typeof session.expiresAt !== 'number'
        ) {
          return null;
        }

        cachedAccessToken = session.accessToken;
        tokenExpiresAt = session.expiresAt * 1000;
        return cachedAccessToken;
      })
      .catch(() => null)
      .finally(() => {
        tokenRequest = null;
      });
  }

  return tokenRequest;
}

export function getNeonBrowserClient(): NeonPostgrestClient<Database> {
  if (!browserClient) {
    const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL ||
      (process.env.NODE_ENV === 'test' ? 'https://localhost.invalid/rest/v1' : undefined);
    if (!dataApiUrl) {
      throw new Error('Neon Data API is not configured.');
    }

    browserClient = new NeonPostgrestClient<Database>({
      dataApiUrl,
      options: {
        db: { schema: 'public' },
        global: {
          fetch: fetchWithToken(getWorldAccessToken),
        },
      },
    });
  }

  return browserClient;
}

export function clearWorldAccessToken() {
  cachedAccessToken = null;
  tokenExpiresAt = 0;
  tokenRequest = null;
}
