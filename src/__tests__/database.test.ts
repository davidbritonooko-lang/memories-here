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
  collectionsRepo,
  chaptersRepo,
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

  it('hardens Peshtok engagement and child-row ownership policies', () => {
    const engagement = fs.readFileSync(path.join(migrations, '008_peshtok_engagement_integrity.sql'), 'utf8');
    const policies = fs.readFileSync(path.join(migrations, '009_fix_peshtok_child_rls.sql'), 'utf8');
    expect(engagement).toContain('idx_likes_world_video_unique');
    expect(engagement).toContain('set_peshtok_like');
    expect(engagement).toContain('refresh_peshtok_comment_count');
    expect(policies).toContain('pv.id = comments.video_id');
    expect(policies).toContain('pv.id = likes.video_id');
  });

  it('defines world-safe memory organisation, search and rediscovery', () => {
    const organisation = fs.readFileSync(path.join(migrations, '010_memory_organisation.sql'), 'utf8');
    expect(organisation).toContain('CREATE TABLE IF NOT EXISTS public.collections');
    expect(organisation).toContain('CREATE TABLE IF NOT EXISTS public.life_chapters');
    expect(organisation).toContain('REFERENCES public.moments(id, world_id)');
    expect(organisation).toContain('idx_moments_search_document');
    expect(organisation).toContain('list_world_moments_on_this_day');
  });

  it('requires and records Soundtrack upload-rights confirmation', () => {
    const rights = fs.readFileSync(path.join(migrations, '011_soundtrack_rights_attestation.sql'), 'utf8');
    expect(rights).toContain('rights_confirmed_at');
    expect(rights).toContain('p_rights_confirmed IS DISTINCT FROM TRUE');
    expect(rights).toContain('REVOKE ALL ON FUNCTION public.create_next_track(TEXT, TEXT, TEXT, BIGINT)');
    const enforcement = fs.readFileSync(path.join(migrations, '012_enforce_soundtrack_attestation.sql'), 'utf8');
    expect(enforcement).toContain('REVOKE INSERT ON TABLE public.tracks');
    expect(enforcement).toContain('SECURITY DEFINER');
    expect(enforcement).toContain('rights_confirmed_at IS DISTINCT FROM OLD.rights_confirmed_at');
    const commentCounts = fs.readFileSync(path.join(migrations, '013_comment_count_update_integrity.sql'), 'utf8');
    expect(commentCounts).toContain('OLD.video_id');
    expect(commentCounts).toContain('NEW.video_id');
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
    expect(typeof momentsRepo.searchByWorld).toBe('function');
    expect(typeof momentsRepo.listTimeline).toBe('function');
    expect(typeof momentsRepo.listOnThisDay).toBe('function');
    expect(typeof soundtrackRepo.listTracks).toBe('function');
    expect(typeof soundtrackRepo.createNextTrack).toBe('function');
    expect(typeof soundtrackRepo.countTracks).toBe('function');
    expect(typeof collectionsRepo.create).toBe('function');
    expect(typeof collectionsRepo.addMoment).toBe('function');
    expect(typeof chaptersRepo.create).toBe('function');
    expect(typeof chaptersRepo.assignMoment).toBe('function');
    expect(typeof peshtokRepo.listFeed).toBe('function');
    expect(typeof peshtokRepo.addComment).toBe('function');
    expect(typeof peshtokRepo.setLike).toBe('function');
    expect(typeof archiveRepo.listArchive).toBe('function');
    expect(typeof worldRepo.updatePreferences).toBe('function');
  });
});
