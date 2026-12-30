import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ApiError, getConfig, getMilestones } from '../api/client';
import type { Milestone, MilestoneId, Photo } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingScreen } from '../components/LoadingScreen';
import { Confetti } from '../components/milestones/Confetti';
import { MilestoneForm } from '../components/milestones/MilestoneForm';
import { PhotoViewer } from '../components/milestones/PhotoViewer';
import { MILESTONE_GROUPS } from '../utils/milestones';
import type { MilestoneInfo } from '../utils/milestones';
import { formatAgeInWeeks, formatCalendarDate } from '../utils/time';

type Reached = Partial<Record<MilestoneId, Milestone>>;

// Photo links expire an hour after they are fetched.
const PHOTO_LINKS_STALE_MS = 50 * 60 * 1000;

const ALL_MILESTONES = MILESTONE_GROUPS.flatMap((group) => group.milestones);

const TOTAL = ALL_MILESTONES.length;

function countReached(milestones: MilestoneInfo[], reached: Reached): number {
  return milestones.filter(({ id }) => reached[id]).length;
}

/** The checklist at /milestones, and the form for one milestone at /milestones/:id. */
export default function Milestones() {
  const { id: editingId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const openEditor = useRef<string | undefined>(undefined);
  const listScrollY = useRef(0);
  const [reached, setReached] = useState<Reached | null>(null);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failedUpload, setFailedUpload] = useState<{ id: MilestoneId; count: number } | null>(null);
  const [viewing, setViewing] = useState<{ photo: Photo; alt: string } | null>(null);
  const loadedAt = useRef(0);
  const [celebrating, setCelebrating] = useState(false);
  const stopCelebrating = useCallback(() => setCelebrating(false), []);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [{ milestones }, config] = await Promise.all([getMilestones(), getConfig()]);
      setReached(Object.fromEntries(milestones.map((m) => [m.id, m])));
      setBirthDate(config.babyBirthDate);
      loadedAt.current = Date.now();
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Failed to load milestones.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // An installed app can sit in the background for days, so renew the photo
  // links when it comes back.
  useEffect(() => {
    function refreshStaleLinks() {
      if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > PHOTO_LINKS_STALE_MS) load();
    }
    document.addEventListener('visibilitychange', refreshStaleLinks);
    return () => document.removeEventListener('visibilitychange', refreshStaleLinks);
  }, [load]);

  // The form opens at its top, and the list comes back where it was left.
  useLayoutEffect(() => {
    openEditor.current = editingId;
    window.scrollTo(0, editingId ? 0 : listScrollY.current);
    return () => {
      openEditor.current = undefined;
    };
  }, [editingId]);

  function startEditing(id: MilestoneId) {
    setFailedUpload(null);
    listScrollY.current = window.scrollY;
    navigate(`/milestones/${id}`, { state: { fromList: true } });
  }

  function closeEditor(id: MilestoneId) {
    // A slow save can finish after the user has already gone back.
    if (openEditor.current !== id) return;
    if (state?.fromList) navigate(-1);
    else navigate('/milestones', { replace: true });
  }

  function handleSaved(saved: Milestone, failedPhotos: number) {
    if (!reached?.[saved.id]) setCelebrating(true);
    setReached((prev) => ({ ...prev, [saved.id]: saved }));
    setFailedUpload(failedPhotos > 0 ? { id: saved.id, count: failedPhotos } : null);
    closeEditor(saved.id);
  }

  function handleCleared(id: MilestoneId) {
    setReached((prev) => ({ ...prev, [id]: undefined }));
    closeEditor(id);
  }

  if (!reached) {
    return loadError ? <ErrorBanner message={loadError} onRetry={load} /> : <LoadingScreen label="Loading milestones…" />;
  }

  if (editingId) {
    const info = ALL_MILESTONES.find(({ id }) => id === editingId);
    if (!info) return <Navigate to="/milestones" replace />;
    return (
      <MilestoneForm
        key={info.id}
        id={info.id}
        label={info.label}
        existing={reached[info.id]}
        birthDate={birthDate}
        onSaved={handleSaved}
        onCleared={handleCleared}
        onCancel={() => closeEditor(info.id)}
      />
    );
  }

  const total = MILESTONE_GROUPS.reduce((sum, group) => sum + countReached(group.milestones, reached), 0);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {viewing && <PhotoViewer {...viewing} onClose={() => setViewing(null)} />}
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
                      <button
                        type="button"
                        onClick={() => startEditing(info.id)}
                        aria-label={`${milestone ? 'Edit' : 'Mark reached'}: ${info.label}`}
                        className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium ${
                          milestone
                            ? 'text-slate-600 active:bg-slate-100'
                            : 'bg-violet-50 text-violet-700 active:bg-violet-100'
                        }`}
                      >
                        {milestone ? 'Edit' : 'Mark'}
                      </button>
                    </div>
                    {milestone && (
                      <>
                        {milestone.description && (
                          <p className="mt-1 whitespace-pre-line break-words text-sm text-slate-600">
                            {milestone.description}
                          </p>
                        )}
                        {milestone.photos && (
                          <ul className="mt-2 flex flex-wrap gap-2">
                            {milestone.photos.map((photo, i) => {
                              const alt = `${info.label}, photo ${i + 1} of ${milestone.photos?.length}`;
                              return (
                                <li key={photo.id}>
                                  <button
                                    type="button"
                                    onClick={() => setViewing({ photo, alt })}
                                    className="block overflow-hidden rounded-lg"
                                  >
                                    <img
                                      src={photo.thumbnailUrl}
                                      alt={alt}
                                      loading="lazy"
                                      className="h-20 w-20 bg-slate-100 object-cover"
                                    />
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                        {failedUpload?.id === info.id && (
                          <p role="alert" className="mt-1 text-sm text-red-600">
                            Saved, but {failedUpload.count === 1 ? "1 photo didn't" : `${failedUpload.count} photos didn't`}{' '}
                            upload. Tap Edit to add {failedUpload.count === 1 ? 'it' : 'them'} again.
                          </p>
                        )}
                        <p className="mt-1 text-xs text-slate-500">Added by {milestone.createdBy}</p>
                      </>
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
