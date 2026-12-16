import { Undo2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function UndoToast() {
  const { toast, dismissToast } = useApp();
  if (!toast) return null;

  const toneClasses =
    toast.tone === 'error'
      ? 'border-rose-500/40 bg-rose-950 text-rose-50 dark:bg-rose-950'
      : 'border-slate-700/80 bg-slate-900 text-slate-50 dark:border-slate-700 dark:bg-slate-800';

  return (
    <div
      role="status"
      aria-live="polite"
      className="toast-bottom-offset fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 md:left-auto md:right-6 md:translate-x-0"
    >
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-md ${toneClasses}`}
      >
        <p className="text-sm font-medium leading-snug">{toast.message}</p>
        <div className="flex shrink-0 items-center gap-1.5">
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => void toast.onUndo?.()}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95"
            >
              <Undo2 className="h-3.5 w-3.5" />
              {toast.undoLabel ?? 'Undo'}
            </button>
          )}
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
