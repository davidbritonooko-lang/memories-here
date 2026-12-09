/**
 * Product identity and approved structure.
 * Keep the production-facing product name in APP_NAME so a future rebrand
 * can update one source of truth.
 */

export const APP_NAME = 'Peshie' as const;

export const PRODUCT_IDENTITY = {
  name: APP_NAME,
  category: 'Private personal archive / installable progressive web application',
  positioning: 'A private-first personal memory platform for preserving, organising and rediscovering life experiences.',
  statement: 'Capture the moments that matter, keep their context, and rediscover them over time.',
} as const;

export interface NavItem {
  id: string;
  label: string;
  href: string;
  description: string;
}

export const APPROVED_NAVIGATION: readonly NavItem[] = [
  { id: 'home', label: 'Home', href: '/', description: 'Entry to your private world' },
  { id: 'memories', label: 'Memories', href: '/memories', description: 'Capture, organise and revisit personal memories' },
  { id: 'journey', label: 'Journey', href: '/journey', description: 'Personal timeline and life chapters' },
  { id: 'rediscover', label: 'Rediscover', href: '/rediscover', description: 'Memories from this day in previous years' },
  { id: 'collections', label: 'Collections', href: '/collections', description: 'Curated groups of memories' },
  { id: 'peshtok', label: 'Peshtok', href: '/peshtok', description: 'Private short-form expression' },
  { id: 'soundtrack', label: 'Soundtrack', href: '/soundtrack', description: 'Personal music and memory associations' },
  { id: 'archive', label: 'Archive', href: '/archive', description: 'Preserved and archived memories' },
  { id: 'settings', label: 'Settings', href: '/settings', description: 'Preferences, security and account controls' },
] as const;
