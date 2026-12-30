import { useRef, useState } from 'react';
import { ApiError, clearMilestone, setMilestone, uploadPhoto } from '../../api/client';
import type { Milestone, MilestoneId } from '../../api/types';
import { ConfirmDialog } from '../ConfirmDialog';
import type { PreparedPhoto } from '../../utils/photos';
import { toDateInputValue } from '../../utils/time';
import { PhotoPicker } from './PhotoPicker';

/** A full view for marking one milestone as reached, editing it or clearing it. */
export function MilestoneForm({
  id,
  label,
  existing,
  birthDate,
  onSaved,
  onCleared,
  onCancel,
}: {
  id: MilestoneId;
  label: string;
  existing?: Milestone;
  birthDate: string | null;
  /** The milestone is saved even if some of its new photos didn't upload. */
  onSaved: (saved: Milestone, failedPhotos: number) => void;
  onCleared: (id: MilestoneId) => void;
  onCancel: () => void;
}) {
  const today = toDateInputValue(new Date());
  const [date, setDate] = useState(existing?.date ?? today);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [added, setAdded] = useState<PreparedPhoto[]>([]);
  const [preparing, setPreparing] = useState(false);
  // Upload ids by photo key, so saving again after an error doesn't add a photo twice.
  const uploadedIds = useRef(new Map<string, string>());
  const [busy, setBusy] = useState<'saving' | 'clearing' | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Uploads the new photos, leaving out any that fail. */
  async function uploadAdded(): Promise<string[]> {
    const results = await Promise.allSettled(
      added.map(async ({ key, photo, thumbnail }) => {
        const id = uploadedIds.current.get(key) ?? (await uploadPhoto(photo, thumbnail));
        uploadedIds.current.set(key, id);
        return id;
      }),
    );
    return results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
  }

  async function submit() {
    if (!date) {
      setError('Enter the date.');
      return;
    }
    if (date > today) {
      setError("The date can't be in the future.");
      return;
    }
    if (birthDate && date < birthDate) {
      setError("The date can't be before the birth date.");
      return;
    }

    setBusy('saving');
    setError(null);
    try {
      const addPhotoIds = await uploadAdded();
      const saved = await setMilestone(id, {
        date,
        description: description.trim(),
        ...(addPhotoIds.length > 0 && { addPhotoIds }),
        ...(removedIds.length > 0 && { removePhotoIds: removedIds }),
      });
      onSaved(saved, added.length - addPhotoIds.length);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the milestone.');
      setBusy(null);
    }
  }

  async function clear() {
    setConfirmingClear(false);
    setBusy('clearing');
    setError(null);
    try {
      await clearMilestone(id);
      onCleared(id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not clear the milestone.');
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
      {confirmingClear && (
        <ConfirmDialog
          title={`Clear “${label}”?`}
          message="Are you sure? This deletes its date, description and photos, and can't be undone."
          confirmLabel="Clear"
          onConfirm={clear}
          onCancel={() => setConfirmingClear(false)}
        />
      )}
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-lg font-semibold text-slate-800">{label}</h1>
        {existing && (
          <button
            type="button"
            onClick={() => setConfirmingClear(true)}
            disabled={busy !== null || preparing}
            className="-mr-2 -mt-1 shrink-0 rounded-full px-3 py-2 text-sm font-medium text-red-600 active:bg-red-50 disabled:opacity-50"
          >
            {busy === 'clearing' ? 'Clearing…' : 'Clear'}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <label className="block text-sm text-slate-600">
        Date
        <input
          type="date"
          value={date}
          min={birthDate ?? undefined}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-base"
        />
      </label>
      <label className="block text-sm text-slate-600">
        What happened? (optional)
        <textarea
          value={description}
          maxLength={2000}
          rows={3}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-base"
        />
      </label>
      <PhotoPicker
        existing={(existing?.photos ?? []).filter((photo) => !removedIds.includes(photo.id))}
        added={added}
        disabled={busy !== null}
        onRemoveExisting={(photoId) => setRemovedIds((prev) => [...prev, photoId])}
        onChangeAdded={setAdded}
        onBusyChange={setPreparing}
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy !== null}
          className="rounded-lg bg-slate-100 py-2.5 text-sm font-semibold text-slate-600 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={busy !== null || preparing}
          className="rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white active:bg-violet-700 disabled:opacity-50"
        >
          {busy === 'saving' ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}
