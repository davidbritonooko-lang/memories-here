'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Home, Sparkles, BookOpen, CalendarDays, MoreHorizontal, Clapperboard, Music2, FolderOpen, Archive, Settings } from 'lucide-react';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/utils/cn';

const PRIMARY_ITEMS = [
  { id: 'home', label: 'Home', href: '/', icon: <Home className="w-5 h-5" /> },
  { id: 'memories', label: 'Memories', href: '/memories', icon: <Sparkles className="w-5 h-5" /> },
  { id: 'journey', label: 'Journey', href: '/journey', icon: <BookOpen className="w-5 h-5" /> },
  { id: 'rediscover', label: 'Rediscover', href: '/rediscover', icon: <CalendarDays className="w-5 h-5" /> },
];

const MORE_ITEMS = [
  { label: 'Collections', href: '/collections', icon: <FolderOpen className="w-4 h-4" /> },
  { label: 'Peshtok', href: '/peshtok', icon: <Clapperboard className="w-4 h-4" /> },
  { label: 'Soundtrack', href: '/soundtrack', icon: <Music2 className="w-4 h-4" /> },
  { label: 'Archive', href: '/archive', icon: <Archive className="w-4 h-4" /> },
  { label: 'Settings', href: '/settings', icon: <Settings className="w-4 h-4" /> },
];

export function BottomNav() {
  const pathname = usePathname();
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const isActive = (href: string) => href === '/' ? pathname === '/' : pathname.startsWith(href) || (href === '/memories' && pathname.startsWith('/moments'));
  const moreIsActive = MORE_ITEMS.some((item) => isActive(item.href));

  return (
    <>
      <nav
        aria-label="Main navigation"
        className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around bg-[#FFFFFF]/90 dark:bg-[#0C0B0F]/90 backdrop-blur-xl border-t border-[#E8E3E6] dark:border-[#29252C] pb-safe px-2 pt-1 lg:hidden"
      >
        {PRIMARY_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[52px] px-2 py-1.5 rounded-2xl transition-all duration-200 select-none tap-target',
                active ? 'text-[#B96F91] dark:text-[#D59AB6]' : 'text-[#9A949B] dark:text-[#77717A]'
              )}
            >
              {active && <motion.div layoutId="nav-active-bg" transition={{ type: 'spring', damping: 28, stiffness: 300 }} className="absolute inset-0 rounded-2xl bg-[#EEDCE4]/50 dark:bg-[#3A2934]/60" />}
              <span className="relative z-10">{item.icon}</span>
              <span className={cn('relative z-10 text-[10px] font-medium tracking-wide leading-none font-ui', active ? 'opacity-100' : 'opacity-80')}>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          aria-label="Open more destinations"
          aria-expanded={isMoreOpen}
          onClick={() => setIsMoreOpen(true)}
          className={cn('relative flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[52px] px-2 py-1.5 rounded-2xl tap-target', moreIsActive ? 'text-[#B96F91] dark:text-[#D59AB6]' : 'text-[#9A949B] dark:text-[#77717A]')}
        >
          {moreIsActive && <span className="absolute inset-0 rounded-2xl bg-[#EEDCE4]/50 dark:bg-[#3A2934]/60" />}
          <MoreHorizontal className="relative z-10 w-5 h-5" />
          <span className="relative z-10 text-[10px] font-medium">More</span>
        </button>
      </nav>

      <Sheet isOpen={isMoreOpen} onClose={() => setIsMoreOpen(false)} title="More" description="Other areas of your personal world.">
        <nav aria-label="More destinations" className="grid grid-cols-1 gap-2">
          {MORE_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setIsMoreOpen(false)}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={cn('flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors', isActive(item.href) ? 'bg-accent/10 text-accent' : 'text-primary-text hover:bg-elevated')}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </Sheet>
    </>
  );
}
