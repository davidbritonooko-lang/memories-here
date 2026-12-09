import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getNeonBrowserClient } from '@/lib/neon/client';
import {
  momentsRepo,
  soundtrackRepo,
  peshtokRepo,
  archiveRepo,
  worldRepo,
} from '@/lib/neon/db';

describe('Neon PostgreSQL foundation', () => {
  const migrations = path.resolve(process.cwd(), 'neon/migrations');

  it('contains the complete relational schema and ordered Neon migrations', () => {
    const schema = fs.readFileSync(path.join(migrations, '001_initial_schema.sql'), 'utf8');
    const auth = fs.readFileSync(path.join(migrations, '003_private_world_auth.sql'), 'utf8');

    for (const table of [
      'worlds', 'user_profiles', 'locations', 'captions', 'caption_groups',
      'photos', 'videos', 'tracks', 'playlists', 'playlist_tracks', 'moments',
      'moment_photos', 'moment_videos', 'moment_tracks', 'peshtok_videos',
      'comments', 'likes', 'archive_items', 'offline_assets',
    ]) {
      expect(schema).toContain('CREATE TABLE IF NOT EXISTS ' + table);
    }

    expect(auth).toContain('access_identity_hash');
    expect(auth).toContain('id = (SELECT internal.current_world_id())');
    expect(auth).toContain('world_id = (SELECT internal.current_world_id())');
    expect(auth).toContain('create_next_track');
    expect(auth).toContain('archive_world_entity');
    expect(auth).not.toContain('storage.objects');
  });

  it('documents private Neon Object Storage and world-scoped object keys', () => {
    const storage = fs.readFileSync(path.join(migrations, '002_storage_buckets.sql'), 'utf8');
    expect(storage).toContain('peshie-media');
    expect(storage).toContain('Access level: private');
    expect(storage).toContain('{world_id}/{photos|videos|audio|thumbnails}/{filename}');
  });

  it('initializes a Neon PostgREST client without exposing server credentials', () => {
    const client = getNeonBrowserClient();
    expect(client).toBeDefined();
    expect(typeof client.from).toBe('function');
    expect((client as unknown as { apiKey?: string }).apiKey).toBeUndefined();
  });

  it('exposes the core typed repository operations', () => {
    expect(typeof momentsRepo.listByWorld).toBe('function');
    expect(typeof momentsRepo.getById).toBe('function');
    expect(typeof momentsRepo.create).toBe('function');
    expect(typeof soundtrackRepo.listTracks).toBe('function');
    expect(typeof soundtrackRepo.createNextTrack).toBe('function');
    expect(typeof peshtokRepo.listFeed).toBe('function');
    expect(typeof peshtokRepo.addComment).toBe('function');
    expect(typeof archiveRepo.listArchive).toBe('function');
    expect(typeof worldRepo.updatePreferences).toBe('function');
  });
});
