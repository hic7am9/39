import { useSyncExternalStore, useCallback, useState } from 'react';
import { Undo2, Loader2 } from 'lucide-react';
import { subscribeUndo, getCurrentUndo, performUndo, dismissUndo } from '@/lib/undo';

export function UndoButton() {
  const entry = useSyncExternalStore(subscribeUndo, getCurrentUndo, getCurrentUndo);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleUndo = useCallback(async () => {
    if (!entry || busy) return;
    setBusy(true);
    setFailed(false);
    const ok = await performUndo();
    setBusy(false);
    if (!ok) {
      setFailed(true);
      setTimeout(() => setFailed(false), 3000);
    }
  }, [entry, busy]);

  if (!entry) {
    return (
      <div
        className="fixed bottom-24 sm:bottom-6 right-4 z-50 flex items-center gap-2 ps-3 pe-2 py-2 rounded-2xl shadow-sm border bg-white/60 dark:bg-slate-900/60 border-slate-200/60 dark:border-slate-800 backdrop-blur-md opacity-60"
        role="status"
        title="لا توجد عمليات للتراجع"
      >
        <p className="text-xs font-bold text-slate-400">التراجع</p>
        <button
          disabled
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-300 dark:bg-slate-700 text-white dark:text-slate-400 text-xs font-bold cursor-not-allowed"
        >
          <Undo2 size={14} />
          تراجع
        </button>
      </div>
    );
  }

  const age = Date.now() - entry.at;
  const fresh = age < 10000;

  return (
    <div
      className={`fixed bottom-24 sm:bottom-6 right-4 z-50 flex items-center gap-2 ps-3 pe-2 py-2 rounded-2xl shadow-lg border transition-all animate-slide-up ${
        failed
          ? 'bg-red-50 border-red-200 dark:bg-red-950/90 dark:border-red-800'
          : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700 backdrop-blur-md'
      }`}
      role="status"
    >
      <div className="max-w-[45vw] sm:max-w-xs">
        <p className={`text-xs font-bold truncate ${failed ? 'text-red-600' : 'text-slate-700 dark:text-slate-200'}`}>
          {failed ? 'تعذر التراجع، حاول مرة أخرى' : entry.label}
        </p>
        <p className="text-[10px] text-slate-400">تم للتو{fresh ? '' : ` · ${Math.floor(age / 60000)} د`}</p>
      </div>
      <button
        onClick={handleUndo}
        disabled={busy}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
        title="تراجع (Ctrl+Z)"
      >
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />}
        تراجع
      </button>
      {busy && (
        <button onClick={dismissUndo} className="text-[10px] text-slate-400 hover:text-slate-600 px-1" title="إخفاء">
          ×
        </button>
      )}
    </div>
  );
}
