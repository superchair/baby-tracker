import { useState } from 'react';
import { ApiError, setMilestone } from '../../api/client';
import type { Milestone, MilestoneId } from '../../api/types';
import { toDateInputValue } from '../../utils/time';

export function MilestoneForm({
  id,
  existing,
  birthDate,
  onSaved,
  onCancel,
}: {
  id: MilestoneId;
  existing?: Milestone;
  birthDate: string | null;
  onSaved: (saved: Milestone) => void;
  onCancel: () => void;
}) {
  const today = toDateInputValue(new Date());
  const [date, setDate] = useState(existing?.date ?? today);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

    setBusy(true);
    setError(null);
    try {
      onSaved(await setMilestone(id, { date, description: description.trim() }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the milestone.');
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 space-y-2">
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
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-lg bg-slate-100 py-2.5 text-sm font-semibold text-slate-600 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={busy}
          className="rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white active:bg-violet-700 disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}
