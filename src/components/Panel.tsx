import { useEffect, useRef, type ReactNode } from 'react';

/** A sheet that slides over the letters: a working demo, or the message to me. */
export function Panel({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (open && !d?.open) d?.showModal();
    else if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={dialog} className="panel" aria-label={title} onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <div className="flex max-h-[88svh] flex-col">
        <div className="flex h-14 flex-none items-center justify-between border-b border-line pr-2 pl-5">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <button type="button" className="min-h-11 px-3 text-soft hover:text-ink" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain p-5 pb-8">{children}</div>
      </div>
    </dialog>
  );
}
