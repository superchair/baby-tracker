import { useEffect, useRef, useState } from 'react';
import type { Photo } from '../../api/types';

/** Shows one photo full screen, using a native dialog for focus and Escape handling. */
export function PhotoViewer({ photo, alt, onClose }: { photo: Photo; alt: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label={alt}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={onClose}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/90 p-0 backdrop:bg-transparent"
    >
      <div className="flex h-full w-full items-center justify-center">
        {failed ? (
          <p role="alert" className="px-6 text-center text-sm text-white">
            Couldn't load this photo. Close it, refresh the page and try again.
          </p>
        ) : (
          <img src={photo.url} alt={alt} onError={() => setFailed(true)} className="max-h-full max-w-full object-contain" />
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photo"
        className="absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)] flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-lg text-white ring-1 ring-white/40"
      >
        ✕
      </button>
    </dialog>
  );
}
