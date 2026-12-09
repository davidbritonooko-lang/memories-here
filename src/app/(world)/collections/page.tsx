'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { FolderOpen, Plus, Trash2, BookHeart } from 'lucide-react';
import { useWorldIdentity } from '@/features/identity';
import { collectionsRepo, momentsRepo } from '@/lib/neon/db';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import type { MomentWithMedia } from '@/features/moments/utils';

interface CollectionWithItems {
  id: string;
  world_id: string;
  title: string;
  description: string | null;
  collection_moments?: Array<{ id: string; moment_id: string; sort_order: number }>;
}

export default function CollectionsPage() {
  const { identity } = useWorldIdentity();
  const { showToast } = useToast();
  const worldId = identity?.worldId ?? '';
  const [collections, setCollections] = useState<CollectionWithItems[]>([]);
  const [memories, setMemories] = useState<MomentWithMedia[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [selectedMemoryId, setSelectedMemoryId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!worldId) return;
    await Promise.resolve();
    setIsLoading(true);
    try {
      const [collectionData, memoryData] = await Promise.all([
        collectionsRepo.listByWorld(worldId),
        momentsRepo.listTimeline(worldId, 100, 0),
      ]);
      setCollections((collectionData ?? []) as unknown as CollectionWithItems[]);
      setMemories((memoryData ?? []) as unknown as MomentWithMedia[]);
    } catch {
      showToast("Couldn't load your collections.", 'error');
    } finally {
      setIsLoading(false);
    }
  }, [worldId, showToast]);

  useEffect(() => { void Promise.resolve().then(loadData); }, [loadData]);

  const selectedCollection = collections.find((collection) => collection.id === selectedId) ?? null;
  const memoryMap = useMemo(() => new Map(memories.map((memory) => [memory.id, memory])), [memories]);
  const collectionMemoryIds = new Set(selectedCollection?.collection_moments?.map((item) => item.moment_id) ?? []);
  const availableMemories = memories.filter((memory) => !collectionMemoryIds.has(memory.id));
  const selectedMemories = (selectedCollection?.collection_moments ?? [])
    .map((item) => memoryMap.get(item.moment_id))
    .filter((memory): memory is MomentWithMedia => Boolean(memory));

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!worldId || !title.trim()) return;
    try {
      setIsSaving(true);
      const created = await collectionsRepo.create({ world_id: worldId, title: title.trim(), description: description.trim() || null });
      setCollections((previous) => [{ ...created, collection_moments: [] } as CollectionWithItems, ...previous]);
      setSelectedId(created.id);
      setTitle('');
      setDescription('');
      setIsCreateOpen(false);
      showToast('Collection created.', 'success');
    } catch {
      showToast("Couldn't create this collection.", 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddMemory = async () => {
    if (!worldId || !selectedCollection || !selectedMemoryId) return;
    try {
      await collectionsRepo.addMoment(worldId, selectedCollection.id, selectedMemoryId);
      setSelectedMemoryId('');
      await loadData();
      showToast('Memory added to collection.', 'success');
    } catch {
      showToast("Couldn't add this memory. It may already be in the collection.", 'error');
    }
  };

  const handleRemoveMemory = async (memoryId: string) => {
    if (!selectedCollection) return;
    try {
      await collectionsRepo.removeMoment(selectedCollection.id, memoryId);
      await loadData();
      showToast('Memory removed from collection.', 'success');
    } catch {
      showToast("Couldn't remove this memory.", 'error');
    }
  };

  const handleDelete = async () => {
    if (!selectedCollection || !window.confirm(`Delete the collection “${selectedCollection.title}”? Memories themselves will not be deleted.`)) return;
    try {
      await collectionsRepo.delete(selectedCollection.id);
      setSelectedId('');
      await loadData();
      showToast('Collection deleted. Your memories are unchanged.', 'success');
    } catch {
      showToast("Couldn't delete this collection.", 'error');
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 pb-28 md:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2"><FolderOpen className="h-5 w-5 text-accent" /><h1 className="font-editorial text-3xl font-semibold text-primary-text">Collections</h1></div>
          <p className="mt-1 text-sm text-secondary-text">Group memories by the themes and experiences that matter to you.</p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)}><Plus className="mr-1.5 h-4 w-4" />New collection</Button>
      </header>

      {isLoading ? <div className="flex justify-center p-12"><Spinner size="lg" /></div> : collections.length === 0 ? (
        <EmptyState icon={<FolderOpen className="h-6 w-6" />} title="No collections yet" description="Create a collection to bring related memories together without duplicating them." action={<Button onClick={() => setIsCreateOpen(true)}>Create your first collection</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section className="flex flex-col gap-3" aria-label="Your collections">
            {collections.map((collection) => {
              const active = selectedId === collection.id;
              return (
                <button key={collection.id} type="button" onClick={() => setSelectedId(collection.id)} aria-pressed={active} className="text-left">
                  <Card className={`p-4 transition-colors ${active ? 'border-accent bg-accent/5' : 'hover:border-accent/40'}`}>
                    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-editorial text-lg font-semibold text-primary-text">{collection.title}</h2>{collection.description && <p className="mt-1 text-sm text-secondary-text">{collection.description}</p>}</div><span className="shrink-0 rounded-full bg-elevated px-2.5 py-1 text-xs text-muted-text">{collection.collection_moments?.length ?? 0} memories</span></div>
                  </Card>
                </button>
              );
            })}
          </section>

          <section className="min-w-0 rounded-2xl border border-border bg-surface p-4 md:p-5">
            {selectedCollection ? (
              <>
                <div className="flex items-start justify-between gap-3"><div><h2 className="font-editorial text-2xl font-semibold text-primary-text">{selectedCollection.title}</h2><p className="mt-1 text-sm text-secondary-text">{selectedMemories.length} memories in this collection</p></div><Button variant="ghost" size="sm" onClick={handleDelete} aria-label="Delete collection"><Trash2 className="h-4 w-4" /></Button></div>
                <div className="mt-5 flex flex-col gap-2 sm:flex-row"><label className="sr-only" htmlFor="collection-memory-select">Choose a memory to add</label><select id="collection-memory-select" value={selectedMemoryId} onChange={(event) => setSelectedMemoryId(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm text-primary-text"><option value="">Choose a memory to add</option>{availableMemories.map((memory) => <option key={memory.id} value={memory.id}>{memory.title}</option>)}</select><Button size="sm" onClick={handleAddMemory} disabled={!selectedMemoryId}>Add memory</Button></div>
                <div className="mt-5 flex flex-col gap-2">
                  {selectedMemories.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-text">This collection is empty. Add a memory from your archive above.</p> : selectedMemories.map((memory) => (
                    <div key={memory.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background p-3"><Link href={`/memories/${memory.id}`} className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-primary-text hover:text-accent">{memory.title}</span><span className="text-xs text-muted-text">{new Date(memory.date).toLocaleDateString()}</span></Link><Button size="sm" variant="ghost" onClick={() => handleRemoveMemory(memory.id)} aria-label={`Remove ${memory.title}`}><Trash2 className="h-4 w-4" /></Button></div>
                  ))}
                </div>
              </>
            ) : <EmptyState icon={<BookHeart className="h-6 w-6" />} title="Choose a collection" description="Select a collection to view its memories and add more." />}
          </section>
        </div>
      )}

      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="Create a collection" description="Give a group of memories a name and a purpose.">
        <form onSubmit={handleCreate} className="mt-4 flex flex-col gap-4"><Input label="Collection name" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={100} autoFocus /><Textarea label="Description (optional)" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} /><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setIsCreateOpen(false)}>Cancel</Button><Button type="submit" disabled={isSaving || !title.trim()}>{isSaving ? <Spinner size="sm" /> : 'Create collection'}</Button></div></form>
      </Modal>
    </div>
  );
}
