import { useEffect, useState } from 'react';
import { ApiError, createEvent, getEvents } from '../../api/client';
import type { SolidsDetails } from '../../api/types';
import { summarizeAllergens } from '../../utils/allergens';
import { distinctRecentSolids } from '../../utils/recentSolids';
import { dateTimeInputValueToIso, startOfDaysAgo, toDateTimeInputValue } from '../../utils/time';
import { SolidsFields } from '../SolidsFields';

const RECENT_DAYS = 90; // the most GET /events will return
const MAX_RECENT = 10;

export function SolidsLogger({ onClose, onLogged }: { onClose: () => void; onLogged: () => void }) {
  const [time, setTime] = useState(() => toDateTimeInputValue(new Date()));
  const [details, setDetails] = useState<SolidsDetails>({ description: '', allergens: [] });
  const [recent, setRecent] = useState<SolidsDetails[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getEvents({ type: 'SOLIDS', from: startOfDaysAgo(RECENT_DAYS).toISOString() })
      .then((res) => {
        if (!cancelled) setRecent(distinctRecentSolids(res.events, MAX_RECENT));
      })
      // Only a shortcut: without it, solids can still be typed in.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit() {
    const description = details.description.trim();
    if (!description) {
      setError('Enter what it was.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const iso = dateTimeInputValueToIso(time);
      await createEvent({
        type: 'SOLIDS',
        startTime: iso,
        endTime: iso,
        details: { ...details, description },
      });
      onClose();
      onLogged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not log solids.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      <div className="space-y-3">
        {error && <p className="text-sm text-red-600">{error}</p>}
        <label className="block text-sm text-slate-600">
          Time
          <input
            type="datetime-local"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-base"
          />
        </label>
        {recent.length > 0 && (
          <div>
            <p className="mb-1 text-sm text-slate-600">Recent</p>
            <ul className="space-y-2">
              {recent.map((solids) => (
                <li key={solids.description}>
                  <button
                    type="button"
                    onClick={() => setDetails(solids)}
                    className="w-full rounded-xl bg-emerald-50 px-3 py-2 text-left active:bg-emerald-100"
                  >
                    <span className="block truncate text-sm font-semibold text-emerald-800">{solids.description}</span>
                    <span className="block truncate text-xs text-slate-600">{summarizeAllergens(solids.allergens)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <SolidsFields value={details} onChange={setDetails} />
        <div className="grid grid-cols-2 gap-2 pt-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl bg-slate-100 py-3 text-sm font-semibold text-slate-600 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="rounded-xl bg-slate-800 py-3 text-sm font-semibold text-white active:bg-slate-900 disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
