'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Plus, Trash2, CalendarRange } from 'lucide-react';
import { useWorldIdentity } from '@/features/identity';
import { chaptersRepo, momentsRepo } from '@/lib/neon/db';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { formatMomentDate, type MomentWithMedia } from '@/features/moments/utils';

interface ChapterWithItems {
  id: string;
  world_id: string;
  title: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  chapter_moments?: Array<{ id: string; moment_id: string; sort_order: number }>;
}

export default function JourneyPage() {
  const { identity } = useWorldIdentity();
  const { showToast } = useToast();
  const worldId = identity?.worldId ?? '';
  const [chapters, setChapters] = useState<ChapterWithItems[]>([]);
  const [memories, setMemories] = useState<MomentWithMedia[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState('');
  const [selectedMemoryId, setSelectedMemoryId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!worldId) return;
    await Promise.resolve();
    setIsLoading(true);
    try {
      const [chapterData, memoryData] = await Promise.all([
        chaptersRepo.listByWorld(worldId),
        momentsRepo.listTimeline(worldId, 100, 0),
      ]);
      setChapters((chapterData ?? []) as unknown as ChapterWithItems[]);
      setMemories((memoryData ?? []) as unknown as MomentWithMedia[]);
    } catch {
      showToast("Couldn't load your journey.", 'error');
    } finally {
      setIsLoading(false);
    }
  }, [worldId, showToast]);

  useEffect(() => { void Promise.resolve().then(loadData); }, [loadData]);

  const selectedChapter = chapters.find((chapter) => chapter.id === selectedChapterId) ?? null;
  const memoryMap = useMemo(() => new Map(memories.map((memory) => [memory.id, memory])), [memories]);
  const assignedMemoryIds = new Set(chapters.flatMap((chapter) => chapter.chapter_moments?.map((item) => item.moment_id) ?? []));
  const availableMemories = memories.filter((memory) => !assignedMemoryIds.has(memory.id));
  const chapterMemories = (selectedChapter?.chapter_moments ?? [])
    .map((item) => memoryMap.get(item.moment_id))
    .filter((memory): memory is MomentWithMedia => Boolean(memory));

  const timelineGroups = useMemo(() => {
    const groups = new Map<string, MomentWithMedia[]>();
    for (const memory of memories) {
      const year = new Date(memory.date).getFullYear().toString();
      groups.set(year, [...(groups.get(year) ?? []), memory]);
    }
    return [...groups.entries()].sort(([a], [b]) => Number(b) - Number(a));
  }, [memories]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!worldId || !title.trim()) return;
    if (startDate && endDate && startDate > endDate) {
      showToast('The end date must be on or after the start date.', 'error');
      return;
    }
    try {
      setIsSaving(true);
      const created = await chaptersRepo.create({
        world_id: worldId,
        title: title.trim(),
        description: description.trim() || null,
        start_date: startDate || null,
        end_date: endDate || null,
      });
      setChapters((previous) => [{ ...created, chapter_moments: [] } as ChapterWithItems, ...previous]);
      setSelectedChapterId(created.id);
      setTitle(''); setDescription(''); setStartDate(''); setEndDate('');
      setIsCreateOpen(false);
      showToast('Life chapter created.', 'success');
    } catch {
      showToast("Couldn't create this chapter.", 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAssign = async () => {
    if (!worldId || !selectedChapter || !selectedMemoryId) return;
    try {
      await chaptersRepo.assignMoment(worldId, selectedChapter.id, selectedMemoryId);
      setSelectedMemoryId('');
      await loadData();
      showToast('Memory added to this chapter.', 'success');
    } catch {
      showToast("Couldn't add this memory. A memory can belong to one primary chapter.", 'error');
    }
  };

  const handleUnassign = async (memoryId: string) => {
    if (!selectedChapter) return;
    try {
      await chaptersRepo.unassignMoment(selectedChapter.id, memoryId);
      await loadData();
      showToast('Memory removed from this chapter.', 'success');
    } catch {
      showToast("Couldn't remove this memory.", 'error');
    }
  };

  const handleDelete = async () => {
    if (!selectedChapter || !window.confirm(`Delete the chapter “${selectedChapter.title}”? Its memories will remain in your archive.`)) return;
    try {
      await chaptersRepo.delete(selectedChapter.id);
      setSelectedChapterId('');
      await loadData();
      showToast('Chapter deleted. Your memories are unchanged.', 'success');
    } catch {
      showToast("Couldn't delete this chapter.", 'error');
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 p-4 pb-28 md:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-accent" /><h1 className="font-editorial text-3xl font-semibold text-primary-text">Your Journey</h1></div><p className="mt-1 text-sm text-secondary-text">Explore your memories over time and group them into life chapters.</p></div><Button onClick={() => setIsCreateOpen(true)}><Plus className="mr-1.5 h-4 w-4" />New chapter</Button></header>

      {isLoading ? <div className="flex justify-center p-12"><Spinner size="lg" /></div> : (
        <>
          <section className="flex flex-col gap-3"><h2 className="font-editorial text-xl font-semibold text-primary-text">Life Chapters</h2>{chapters.length === 0 ? <EmptyState icon={<BookOpen className="h-6 w-6" />} title="Your chapters are waiting" description="Create optional chapters for periods such as university, a new city or a personal milestone." action={<Button onClick={() => setIsCreateOpen(true)}>Create a chapter</Button>} /> : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{chapters.map((chapter) => <button key={chapter.id} type="button" onClick={() => setSelectedChapterId(chapter.id)} aria-pressed={selectedChapterId === chapter.id} className="text-left"><Card className={`h-full p-4 transition-colors ${selectedChapterId === chapter.id ? 'border-accent bg-accent/5' : 'hover:border-accent/40'}`}><div className="flex items-start justify-between gap-3"><h3 className="font-editorial text-lg font-semibold text-primary-text">{chapter.title}</h3><span className="rounded-full bg-elevated px-2.5 py-1 text-xs text-muted-text">{chapter.chapter_moments?.length ?? 0}</span></div>{chapter.description && <p className="mt-1 text-sm text-secondary-text">{chapter.description}</p>}<p className="mt-3 flex items-center gap-1.5 text-xs text-muted-text"><CalendarRange className="h-3.5 w-3.5" />{chapter.start_date ? formatMomentDate(chapter.start_date, 'short') : 'Start not set'} – {chapter.end_date ? formatMomentDate(chapter.end_date, 'short') : 'Ongoing'}</p></Card></button>)}</div>}</section>

          {selectedChapter && <section className="rounded-2xl border border-border bg-surface p-4 md:p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="font-editorial text-2xl font-semibold text-primary-text">{selectedChapter.title}</h2><p className="mt-1 text-sm text-secondary-text">{chapterMemories.length} memories in this chapter</p></div><Button size="sm" variant="ghost" onClick={handleDelete} aria-label="Delete chapter"><Trash2 className="h-4 w-4" /></Button></div><div className="mt-4 flex flex-col gap-2 sm:flex-row"><label htmlFor="chapter-memory-select" className="sr-only">Choose a memory to add</label><select id="chapter-memory-select" value={selectedMemoryId} onChange={(event) => setSelectedMemoryId(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm text-primary-text"><option value="">Choose a memory to add</option>{availableMemories.map((memory) => <option key={memory.id} value={memory.id}>{memory.title}</option>)}</select><Button size="sm" onClick={handleAssign} disabled={!selectedMemoryId}>Add memory</Button></div><div className="mt-4 flex flex-col gap-2">{chapterMemories.length === 0 ? <p className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-text">No memories assigned yet.</p> : chapterMemories.map((memory) => <div key={memory.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background p-3"><Link href={`/memories/${memory.id}`} className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-primary-text hover:text-accent">{memory.title}</span><span className="text-xs text-muted-text">{formatMomentDate(memory.date)}</span></Link><Button size="sm" variant="ghost" onClick={() => handleUnassign(memory.id)} aria-label={`Remove ${memory.title} from chapter`}><Trash2 className="h-4 w-4" /></Button></div>)}</div></section>}

          <section className="flex flex-col gap-4"><div><h2 className="font-editorial text-xl font-semibold text-primary-text">Timeline</h2><p className="mt-1 text-sm text-secondary-text">Your saved memories, grouped by year.</p></div>{memories.length === 0 ? <EmptyState icon={<CalendarRange className="h-6 w-6" />} title="Your timeline is empty" description="Create a memory to start building your personal history." /> : timelineGroups.map(([year, yearMemories]) => <div key={year} className="grid grid-cols-[64px_minmax(0,1fr)] gap-3"><div className="pt-3 font-editorial text-xl font-semibold text-accent">{year}</div><div className="flex flex-col gap-2 border-l border-border pl-4">{yearMemories.map((memory) => <Link key={memory.id} href={`/memories/${memory.id}`} className="rounded-xl border border-border/70 bg-surface p-3 transition-colors hover:border-accent/50"><span className="text-[11px] text-muted-text">{formatMomentDate(memory.date)}</span><span className="mt-0.5 block text-sm font-medium text-primary-text">{memory.title}</span>{memory.description && <span className="mt-1 block line-clamp-2 text-xs text-secondary-text">{memory.description}</span>}</Link>)}</div></div>)}</section>
        </>
      )}

      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="Create a life chapter" description="Organise memories around a period of your life. Chapters are optional."><form onSubmit={handleCreate} className="mt-4 flex flex-col gap-4"><Input label="Chapter title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={100} autoFocus /><Textarea label="Description (optional)" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} /><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Input label="Start date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /><Input label="End date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></div><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setIsCreateOpen(false)}>Cancel</Button><Button type="submit" disabled={isSaving || !title.trim()}>{isSaving ? <Spinner size="sm" /> : 'Create chapter'}</Button></div></form></Modal>
    </div>
  );
}
