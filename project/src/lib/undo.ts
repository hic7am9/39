import { supabase } from '@/lib/supabase';

export interface UndoOp {
  type: 'insert' | 'update' | 'delete' | 'delete_marker' | 'local';
  table: string;
  id?: string;
  row?: Record<string, unknown>;
  old?: Record<string, unknown>;
  marker?: Record<string, unknown>;
  apply?: () => void;
  revert?: () => void;
}

export interface UndoEntry {
  id: number;
  label: string;
  ops: UndoOp[];
  at: number;
}

export interface UndoGroup {
  add: (op: UndoOp) => void;
  addLocal: (apply: () => void, revert: () => void) => void;
  commit: () => void;
}

const MAX_ENTRIES = 10;
const stack: UndoEntry[] = [];
const listeners = new Set<() => void>();
let nextId = 1;

function notify(): void {
  for (const l of listeners) l();
}

export function subscribeUndo(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getCurrentUndo(): UndoEntry | null {
  return stack.length > 0 ? stack[stack.length - 1] : null;
}

export function startUndo(label: string): UndoGroup {
  const ops: UndoOp[] = [];
  let committed = false;
  return {
    add(op) {
      if (!committed) ops.push(op);
    },
    addLocal(apply, revert) {
      if (!committed) ops.push({ type: 'local', table: '_local', apply, revert });
    },
    commit() {
      if (committed || ops.length === 0) return;
      committed = true;
      stack.push({ id: nextId++, label, ops, at: Date.now() });
      if (stack.length > MAX_ENTRIES) stack.shift();
      notify();
    },
  };
}

export function dismissUndo(): void {
  if (stack.length > 0) {
    stack.pop();
    notify();
  }
}

export async function performUndo(): Promise<boolean> {
  const entry = getCurrentUndo();
  if (!entry) return false;
  try {
    for (const op of [...entry.ops].reverse()) {
      if (op.type === 'insert' && op.id) {
        const { error } = await supabase.from(op.table).delete().eq('id', op.id);
        if (error) throw error;
      } else if (op.type === 'delete' && op.row) {
        const { error } = await supabase.from(op.table).insert(op.row);
        if (error) throw error;
      } else if (op.type === 'delete_marker' && op.marker) {
        const m = op.marker as { apartment_id?: string; ical_uid?: string };
        if (m.ical_uid) {
          await supabase.from(op.table).delete().eq('ical_uid', m.ical_uid);
        }
      } else if (op.type === 'update' && op.id && op.old) {
        const { error } = await supabase.from(op.table).update(op.old).eq('id', op.id);
        if (error) throw error;
      } else if (op.type === 'local') {
        if (!op.revert) throw new Error('local undo op missing revert');
        op.revert();
      }
    }
    stack.pop();
    notify();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app-undo-completed'));
    }
    return true;
  } catch (err) {
    console.error('Undo failed:', err);
    return false;
  }
}
