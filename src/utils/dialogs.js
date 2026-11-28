// utils/dialogs.js
//
// Reemplazo de window.confirm / window.prompt / window.alert por diálogos de
// la aplicación (components/common/DialogHost.jsx). Devuelven promesas:
//
//   if (!(await confirmDialog('¿Eliminar el producto?'))) return;
//   const reason = await promptDialog('Motivo de la anulación', { required: true }); // null = canceló
//   await alertDialog('No se pudo…');
//
// Opciones: title, confirmText, cancelText, tone ('danger' | 'primary' | 'info'),
// y en prompt: defaultValue, placeholder, required, multiline.
// Si no se da tone, las acciones destructivas (eliminar, anular, cancelar…)
// salen en rojo.
import { create } from 'zustand';

let seq = 0;
const DESTRUCTIVE = /\b(elimin|borr|anul|cancel|quitar|quita|revoc|rechaz|desactiv|descart|revers|deshac|vaciar|bloque|retir|desconect)/i;

const useDialogStore = create((set, get) => ({
  queue: [],
  open: (dialog) => new Promise((resolve) => {
    set({ queue: [...get().queue, { ...dialog, id: ++seq, resolve }] });
  }),
  close: (id, result) => {
    const d = get().queue.find((x) => x.id === id);
    set({ queue: get().queue.filter((x) => x.id !== id) });
    d?.resolve(result);
  },
}));

const toneFor = (message, opts) => opts.tone || (DESTRUCTIVE.test(`${opts.title || ''} ${message || ''}`) ? 'danger' : 'primary');

export function confirmDialog(message, opts = {}) {
  return useDialogStore.getState().open({
    kind: 'confirm',
    message,
    title: opts.title || 'Confirmar',
    confirmText: opts.confirmText || 'Aceptar',
    cancelText: opts.cancelText || 'Cancelar',
    tone: toneFor(message, opts),
  });
}

export function promptDialog(message, opts = {}) {
  return useDialogStore.getState().open({
    kind: 'prompt',
    message: opts.title ? message : null,
    title: opts.title || message || 'Escribe un valor',
    confirmText: opts.confirmText || 'Aceptar',
    cancelText: opts.cancelText || 'Cancelar',
    tone: toneFor(message, opts),
    defaultValue: opts.defaultValue ?? '',
    placeholder: opts.placeholder || '',
    required: !!opts.required,
    multiline: !!opts.multiline,
  });
}

export function alertDialog(message, opts = {}) {
  return useDialogStore.getState().open({
    kind: 'alert',
    message,
    title: opts.title || 'Aviso',
    confirmText: opts.confirmText || 'Entendido',
    tone: opts.tone || 'info',
  });
}

export default useDialogStore;
