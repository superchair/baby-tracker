import { useCallback, useEffect, useState } from 'react';
import { ApiError, getExposures } from '../../api/client';
import type { AllergenExposure } from '../../api/types';
import { ALLERGEN_LABELS } from '../../utils/allergens';
import { formatDate } from '../../utils/time';
import { ErrorBanner } from '../ErrorBanner';

function exposureDates({ firstAt, lastAt }: AllergenExposure): string {
  if (!firstAt || !lastAt) return 'Not yet';
  const first = formatDate(firstAt);
  const last = formatDate(lastAt);
  return first === last ? first : `First ${first} · Last ${last}`;
}

/** All-time allergen exposures; independent of the page's date range. */
export function ExposureCard() {
  const [exposures, setExposures] = useState<AllergenExposure[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setExposures((await getExposures()).exposures);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load allergen exposures.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <h2 className="text-sm font-semibold text-slate-700">Allergen exposures</h2>
      <p className="mb-2 text-xs text-slate-500">Times each allergen was in solids, all time</p>
      {error && <ErrorBanner message={error} onRetry={load} />}
      {!exposures && !error && <p className="py-4 text-center text-sm text-slate-500">Loading…</p>}
      {exposures && (
        <ul className="divide-y divide-slate-100">
          {exposures.map((exposure) => (
            <li key={exposure.allergen} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className={`text-sm font-medium ${exposure.count > 0 ? 'text-slate-800' : 'text-slate-500'}`}>
                  {ALLERGEN_LABELS[exposure.allergen]}
                </p>
                <p className="text-xs text-slate-500">{exposureDates(exposure)}</p>
              </div>
              {exposure.count > 0 && (
                <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-800">{exposure.count}×</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
