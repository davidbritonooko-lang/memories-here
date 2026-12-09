'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarHeart, Clock, Sparkles } from 'lucide-react';
import { useWorldIdentity } from '@/features/identity';
import { momentsRepo } from '@/lib/neon/db';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { formatMomentDate, type MomentWithMedia } from '@/features/moments/utils';

export default function RediscoverPage() {
  const { identity } = useWorldIdentity();
  const { showToast } = useToast();
  const worldId = identity?.worldId ?? '';
  const [memories, setMemories] = useState<MomentWithMedia[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const today = new Date();
  const year = today.getFullYear();

  const loadMemories = useCallback(async () => {
    if (!worldId) return;
    await Promise.resolve();
    setIsLoading(true);
    try {
      const currentDate = new Date();
      const data = await momentsRepo.listOnThisDay(currentDate.getMonth() + 1, currentDate.getDate(), currentDate.getFullYear());
      setMemories((data ?? []) as unknown as MomentWithMedia[]);
    } catch {
      showToast("Couldn't rediscover your memories.", 'error');
    } finally {
      setIsLoading(false);
    }
  }, [worldId, showToast]);

  useEffect(() => { void Promise.resolve().then(loadMemories); }, [loadMemories]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-7 p-4 pb-28 md:p-8">
      <header className="flex flex-col gap-2"><div className="flex items-center gap-2"><CalendarHeart className="h-5 w-5 text-accent" /><span className="text-xs font-semibold uppercase tracking-wider text-accent">A look back</span></div><h1 className="font-editorial text-3xl font-semibold text-primary-text sm:text-4xl">On This Day</h1><p className="text-sm text-secondary-text">Memories you saved on {today.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} in previous years.</p></header>

      {isLoading ? <div className="flex justify-center p-12"><Spinner size="lg" /></div> : memories.length === 0 ? (
        <EmptyState icon={<Sparkles className="h-6 w-6" />} title="Nothing from this date yet" description="As you save memories, this space will help you revisit experiences from the same day in earlier years." />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-secondary-text">{memories.length} {memories.length === 1 ? 'memory' : 'memories'} from previous years.</p>
          {memories.map((memory) => (
            <Link key={memory.id} href={`/memories/${memory.id}`} className="block">
              <Card interactive className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><span className="flex items-center gap-1.5 text-xs text-accent"><Clock className="h-3.5 w-3.5" />{formatMomentDate(memory.date)}</span><h2 className="mt-1 font-editorial text-xl font-semibold text-primary-text">{memory.title}</h2>{memory.description && <p className="mt-1 line-clamp-2 text-sm text-secondary-text">{memory.description}</p>}</div>
                <span className="shrink-0 rounded-full bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent">{year - new Date(memory.date).getFullYear()} {year - new Date(memory.date).getFullYear() === 1 ? 'year ago' : 'years ago'}</span>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
