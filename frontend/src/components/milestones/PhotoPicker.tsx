import { useState } from 'react';
import { MAX_PHOTOS_PER_MILESTONE } from '../../api/types';
import type { Photo } from '../../api/types';
import { preparePhoto } from '../../utils/photos';
import type { PreparedPhoto } from '../../utils/photos';

function Preview({ src, onRemove, disabled }: { src: string; onRemove: () => void; disabled: boolean }) {
  return (
    <li className="relative">
      <img src={src} alt="" className="h-20 w-20 rounded-lg bg-slate-100 object-cover" />
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label="Remove photo"
        className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-sm text-white ring-2 ring-white disabled:opacity-50"
      >
        ✕
      </button>
    </li>
  );
}

/** Chooses photos to add and remove. Nothing is uploaded or deleted until the form is saved. */
export function PhotoPicker({
  existing,
  added,
  disabled,
  onRemoveExisting,
  onChangeAdded,
  onBusyChange,
}: {
  existing: Photo[];
  added: PreparedPhoto[];
  disabled: boolean;
  onRemoveExisting: (id: string) => void;
  onChangeAdded: (update: (added: PreparedPhoto[]) => PreparedPhoto[]) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [preparing, setPreparing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const room = MAX_PHOTOS_PER_MILESTONE - existing.length - added.length;

  async function handleFiles(files: File[]) {
    if (files.length === 0) return;
    setProblem(null);
    setPreparing(true);
    onBusyChange(true);

    const prepared: PreparedPhoto[] = [];
    let unreadable = 0;
    // One at a time: full-size photos use a lot of memory on a phone.
    for (const file of files.slice(0, room)) {
      try {
        prepared.push(await preparePhoto(file));
      } catch {
        unreadable += 1;
      }
    }

    onChangeAdded((prev) => [...prev, ...prepared]);
    const problems = [];
    if (unreadable > 0) problems.push(`${unreadable === 1 ? 'One file' : `${unreadable} files`} couldn't be read as a photo.`);
    if (files.length > room) problems.push(`Only ${MAX_PHOTOS_PER_MILESTONE} photos fit, so the rest were left out.`);
    setProblem(problems.join(' ') || null);
    setPreparing(false);
    onBusyChange(false);
  }

  return (
    <div className="text-sm text-slate-600">
      <p id="photos-label">Photos (optional, up to {MAX_PHOTOS_PER_MILESTONE})</p>
      {existing.length + added.length > 0 && (
        <ul aria-labelledby="photos-label" className="mt-3 flex flex-wrap gap-4">
          {existing.map((photo) => (
            <Preview
              key={photo.id}
              src={photo.thumbnailUrl}
              disabled={disabled}
              onRemove={() => onRemoveExisting(photo.id)}
            />
          ))}
          {added.map((photo) => (
            <Preview
              key={photo.key}
              src={photo.previewUrl}
              disabled={disabled}
              onRemove={() => onChangeAdded((prev) => prev.filter(({ key }) => key !== photo.key))}
            />
          ))}
        </ul>
      )}
      {room > 0 && (
        <label
          className={`mt-2 block rounded-lg border border-dashed border-slate-300 py-2.5 text-center font-medium text-violet-700 focus-within:ring-2 focus-within:ring-violet-600 ${
            disabled || preparing ? 'opacity-50' : 'cursor-pointer active:bg-violet-50'
          }`}
        >
          {preparing ? 'Preparing…' : 'Add photos'}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={disabled || preparing}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              // Lets the same file be picked again after removing it.
              e.target.value = '';
              handleFiles(files);
            }}
            className="sr-only"
          />
        </label>
      )}
      {problem && (
        <p role="alert" className="mt-1 text-red-600">
          {problem}
        </p>
      )}
    </div>
  );
}
