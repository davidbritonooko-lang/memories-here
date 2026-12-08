/**
 * Phase 17 to 21 Acceptance Tests
 * Validates Installation Engine, Offline Engine, Theme System, Settings, and Home Experience.
 * Specification Sections: 6, 7, 29, 30, 31, 32, 48
 */

import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest';
import { InstallationEngine } from '@/engines/installation/engine';
import { OfflineEngine, buildOfflineMediaCacheUrl, isWorldScopedMediaPath } from '@/engines/offline/engine';
import { getAmbientGreeting } from '@/features/home/greeting';
import { worldRepo } from '@/lib/supabase/db';

describe('Phase 17 to 21 Acceptance Tests', () => {
  // ---------------------------------------------------------------------------
  // Phase 17: Installation Engine
  // ---------------------------------------------------------------------------
  describe('Phase 17: Installation Engine (Spec Section 31, 32)', () => {
    let engine: InstallationEngine;

    beforeEach(() => {
      engine = new InstallationEngine();
    });

    afterEach(() => {
      engine.destroy();
    });

    it('initializes with platform detection and install state', () => {
      const state = engine.getState();
      expect(typeof state.isStandalone).toBe('boolean');
      expect(typeof state.isInstallable).toBe('boolean');
      expect(typeof state.isInstalled).toBe('boolean');
      expect(['ios', 'android', 'desktop', 'unknown']).toContain(state.platform);
    });

    it('subscribes to state updates and fires immediately with current state', () => {
      let notified = false;
      const unsubscribe = engine.subscribe((s) => {
        if (s) notified = true;
      });
      expect(notified).toBe(true);
      unsubscribe();
    });

    it('returns false for promptInstall when no deferred prompt is captured', async () => {
      const result = await engine.promptInstall();
      expect(result).toBe(false);
    });

    it('consumes a dismissed install prompt and does not reuse it', async () => {
      const prompt = vi.fn().mockResolvedValue(undefined);
      const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
      };
      event.prompt = prompt;
      event.userChoice = Promise.resolve({ outcome: 'dismissed' });
      window.dispatchEvent(event);

      expect(engine.getState().isInstallable).toBe(true);
      await expect(engine.promptInstall()).resolves.toBe(false);
      expect(prompt).toHaveBeenCalledTimes(1);
      expect(engine.getState().isInstallable).toBe(false);
      await expect(engine.promptInstall()).resolves.toBe(false);
      expect(prompt).toHaveBeenCalledTimes(1);
    });
  });

  // ---------------------------------------------------------------------------
  // Phase 18: Offline Engine
  // ---------------------------------------------------------------------------
  describe('Phase 18: Offline Engine (Spec Section 29, 30)', () => {
    let engine: OfflineEngine;

    beforeEach(() => {
      engine = new OfflineEngine();
    });

    afterEach(() => {
      engine.destroy();
    });

    it('accepts only media paths scoped to the requested world and bucket', () => {
      expect(isWorldScopedMediaPath('world-1', 'photos', 'world-1/photos/image.jpg')).toBe(true);
      expect(isWorldScopedMediaPath('world-1', 'photos', 'world-2/photos/image.jpg')).toBe(false);
      expect(isWorldScopedMediaPath('world-1', 'photos', 'world-1/videos/clip.mp4')).toBe(false);
      expect(isWorldScopedMediaPath('world-1', 'photos', 'world-1/photos/../other/file.jpg')).toBe(false);
    });

    it('builds a same-origin cache key without losing path identity', () => {
      const key = new URL(buildOfflineMediaCacheUrl(
        'https://peshie.example',
        'world-1',
        'photos',
        'world-1/photos/a photo.jpg'
      ));
      expect(key.origin).toBe('https://peshie.example');
      expect(key.pathname).toBe('/__peshie_media_cache__');
      expect(key.searchParams.get('world')).toBe('world-1');
      expect(key.searchParams.get('bucket')).toBe('photos');
      expect(key.searchParams.get('path')).toBe('world-1/photos/a photo.jpg');
    });

    it('tracks online status and storage estimates', () => {
      const state = engine.getState();
      expect(typeof state.isOnline).toBe('boolean');
      expect(typeof state.usedBytes).toBe('number');
      expect(typeof state.quotaBytes).toBe('number');
    });

    it('estimateStorage returns valid storage numbers', async () => {
      const estimate = await engine.estimateStorage();
      expect(estimate.usedBytes).toBeGreaterThanOrEqual(0);
      expect(estimate.quotaBytes).toBeGreaterThanOrEqual(0);
    });

    it('caches generated thumbnails when their metadata size is unknown', async () => {
      const cache = { put: vi.fn().mockResolvedValue(undefined) };
      const cacheApi = { open: vi.fn().mockResolvedValue(cache) };
      const fetchMock = vi.fn().mockResolvedValue(
        new Response('thumb', { status: 200, headers: { 'content-length': '0' } })
      );
      Object.defineProperty(window, 'caches', { configurable: true, value: cacheApi });
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
      vi.stubGlobal('caches', cacheApi);
      vi.stubGlobal('fetch', fetchMock);

      try {
        const result = await engine.cacheMediaAsset({
          worldId: 'world-1',
          bucket: 'thumbnails',
          storagePath: 'world-1/thumbnails/video.jpg',
          signedUrl: 'https://storage.example/video.jpg',
          sizeBytes: 0,
        });

        expect(result).toEqual({ success: true, bytes: 5 });
        expect(cache.put).toHaveBeenCalledOnce();
        const cachedResponse = cache.put.mock.calls[0][1] as Response;
        expect(cachedResponse.headers.get('content-length')).toBe('5');
        expect(await cachedResponse.text()).toBe('thumb');
      } finally {
        Reflect.deleteProperty(window, 'caches');
        vi.unstubAllGlobals();
      }
    });

    it('clearCache removes only caches owned by this app', async () => {
      const cacheApi = {
        keys: vi.fn().mockResolvedValue(['other-app-cache', 'peshie-media-v1']),
        delete: vi.fn().mockImplementation(async (key: string) => key === 'peshie-media-v1'),
      };
      Object.defineProperty(window, 'caches', {
        configurable: true,
        value: cacheApi,
      });
      vi.stubGlobal('caches', cacheApi);

      try {
        const ok = await engine.clearCache();

        expect(ok).toBe(true);
        expect(cacheApi.delete).toHaveBeenCalledTimes(1);
        expect(cacheApi.delete).toHaveBeenCalledWith('peshie-media-v1');
        expect(cacheApi.delete).not.toHaveBeenCalledWith('other-app-cache');
      } finally {
        Reflect.deleteProperty(window, 'caches');
        vi.unstubAllGlobals();
      }
    });
  });

  // ---------------------------------------------------------------------------
  // Phase 20: Settings & World Preferences
  // ---------------------------------------------------------------------------
  describe('Phase 20: Settings Preferences (Spec Section 6, 7)', () => {
    it('worldRepo exposes updatePreferences method', () => {
      expect(typeof worldRepo.updatePreferences).toBe('function');
    });
  });

  // ---------------------------------------------------------------------------
  // Phase 21: Home Ambient Greetings
  // ---------------------------------------------------------------------------
  describe('Phase 21: Home Ambient Experience (Spec Section 1)', () => {
    it('getAmbientGreeting produces personalized greetings with title and subtitle', () => {
      const greeting = getAmbientGreeting('Taylor');
      expect(typeof greeting.title).toBe('string');
      expect(greeting.title).toContain('Taylor');
      expect(typeof greeting.subtitle).toBe('string');
      expect(greeting.subtitle.length).toBeGreaterThan(10);
    });

    it('getAmbientGreeting falls back to default name when omitted', () => {
      const greeting = getAmbientGreeting();
      expect(greeting.title).toContain('there');
    });
  });
});
