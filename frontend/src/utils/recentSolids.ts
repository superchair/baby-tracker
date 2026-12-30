import type { Event, SolidsDetails } from '../api/types';

/**
 * Distinct solids from `events` (which the API returns newest first), matching
 * descriptions regardless of case and spacing. The newest entry wins, so its
 * allergens are the ones offered for reuse.
 */
export function distinctRecentSolids(events: Event[], max: number): SolidsDetails[] {
  const byDescription = new Map<string, SolidsDetails>();
  for (const event of events) {
    if (event.type !== 'SOLIDS') continue;
    const key = event.details.description.trim().replace(/\s+/g, ' ').toLowerCase();
    if (!byDescription.has(key)) byDescription.set(key, event.details);
    if (byDescription.size === max) break;
  }
  return [...byDescription.values()];
}
