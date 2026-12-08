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

    it('subscribes to state updates and fires immediately with current state', () => {¶»§q«^