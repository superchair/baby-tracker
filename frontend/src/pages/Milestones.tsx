import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, clearMilestone, getConfig, getMilestones } from '../api/client';
import type { Milestone, MilestoneId } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingScreen } from '../components/LoadingScreen';
import { Confetti } from '../components/milestones/Confetti';
import { MilestoneForm } from '../components/milestones/MilestoneForm';
import { MILESTONE_GROUPS } from '../utils/milestones';
import type { MilestoneInfo } from '../utils/milestones';
import { formatAgeInWeeks, formatCalendarDate } from '../utils/time';

type Reached = Partial<Record<MilestoneId, Milestone>>;

const TOTAL = MILESTONE_GROUPS.reduce((sum, group) => sum + group.milestones.length, 0);

function countReached(milestones: MilestoneInfo[], reached: Reached): number {
  return milestones.filter(({ id }) => reached[id]).length;
}

export default function Milestones() {
  const [reached, setReached] = useState<Reached | null>(null);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [clearError, setClearError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<MilestoneId | null>(null);
  const [clearingId, setClearingId] = useState<MilestoneId | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const stopCelebrating = useCallback(() => setCelebrating(false), []);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [{ milestones }, config] = await Promise.all([getMilestones(), getConfig()]);
      setReached(Object.fromEntries(milestones.map((m) => [m.id, m])));
      setBirthDate(config.babyBirthDate);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Failed to load milestones.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function handleSaved(saved: Milestone) {
    if (!reached?.[saved.id]) setCelebrating(true);
    setReached((prev) => ({ ...prev, [saved.id]: saved }));
    setEditingId(null);
  }

  async function handleClear({ id, label }: MilestoneInfo) {
    if (!window.confirm(`Clear "${label}"? This deletes its date and description.`)) return;
    setClearingId(id);
    setClearError(null);
    try {
      await clearMilestone(id);
      setReached((prev) => ({ ...prev, [id]: undefined }));
    } catch (err) {
      setClearError(err instanceof ApiError ? err.message : 'Failed to clear the milestone.');
    } finally {
      setClearingId(null);
    }
  }

  if (!reached) {
    return loadError ? <ErrorBanner message={loadError} onRetry={load} /> : <LoadingScreen label="Loading milestones…" />;
  }

  const total = MILESTONE_GROUPS.reduce((sum, group) => sum + countReached(group.milestones, reached), 0);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {celebrating && <Confetti onDone={stopCelebrating} />}
      <h1 className="text-lg font-semibold text-slate-800">Milestones</h1>

      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <p className="text-sm font-semibold text-slate-700">
          🏆 {total} of {TOTAL} reached
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-violet-600" style={{ width: `${(total / TOTAL) * 100}%` }} />
        </div>
        {!birthDate && (
          <p className="mt-3 text-sm text-slate-600">
            <Link to="/settings" className="font-medium text-violet-700 underline">
              Add the birth date
            </Link>{' '}
            to see how old baby was at each one.
          </p>
        )}
      </div>

      {clearError && <ErrorBanner message={clearError} />}

      {MILESTONE_GROUPS.map((group) => (
        <section key={group.title} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">{group.title}</h2>
            <span className="text-xs tabular-nums text-slate-500">
              {countReached(group.milestones, reached)} of {group.milestones.length}
            </span>
          </div>
          <ul className="mt-1 divide-y divide-slate-100">
            {group.milestones.map((info) => {
              const milestone = reached[info.id];
              const isEditing = editingId === info.id;
              return (
                <li key={info.id} className="flex gap-3 py-3">
                  <span
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg ${
                      milestone ? 'bg-violet-200' : 'bg-slate-100 opacity-50 grayscale'
                    }`}
                  >
                    {group.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <div className="min-w-32 flex-1">
                        <p className={`text-sm font-medium ${milestone ? 'text-slate-800' : 'text-slate-500'}`}>
                          {info.label}
                        </p>
                        {milestone ? (
                          <p className="text-xs text-violet-700">
                            {formatCalendarDate(milestone.date)}
                            {birthDate && milestone.date >= birthDate && ` · ${formatAgeInWeeks(birthDate, milestone.date)}`}
                          </p>
                        ) : (
                          info.typicalAge && <p className="text-xs text-slate-500">{info.typicalAge}</p>
                        )}
                      </div>
                      {!isEditing && (
                        <div className="flex shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingId(info.id)}
                            aria-label={`${milestone ? 'Edit' : 'Mark reached'}: ${info.label}`}
                            className={`rounded-full px-3 py-2 text-xs font-medium ${
                              milestone
                                ? 'text-slate-600 active:bg-slate-100'
                                : 'bg-violet-50 text-violet-700 active:bg-violet-100'
                            }`}
                          >
                            {milestone ? 'Edit' : 'Mark'}
                          </button>
                          {milestone && (
                            <button
                              type="button"
                              onClick={() => handleClear(info)}
                              disabled={clearingId === info.id}
                              aria-label={`Clear: ${info.label}`}
                              className="rounded-full px-3 py-2 text-xs font-medium text-red-600 active:bg-red-50 disabled:opacity-50"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {isEditing ? (
                      <MilestoneForm
                        id={info.id}
                        existing={milestone}
                        birthDate={birthDate}
                        onSaved={handleSaved}
                        onCancel={() => setEditingId(null)}
                      />
                    ) : (
                      milestone && (
                        <>
                          {milestone.description && (
                            <p className="mt-1 whitespace-pre-line break-words text-sm text-slate-600">
                              {milestone.description}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-slate-500">Added by {milestone.createdBy}</p>
                        </>
                      )
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <p className="px-2 text-center text-xs text-slate-500">
        Typical ages are a rough guide from the CDC, WHO and MyHealth Alberta. Every baby is different, and this isn't a
        developmental screening tool. If something worries you, talk to your doctor.
      </p>
    </div>
  );
}
