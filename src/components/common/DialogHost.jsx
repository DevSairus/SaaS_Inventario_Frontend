// components/common/DialogHost.jsx
//
// Diálogos de la aplicación en lugar de los del navegador (window.confirm /
// window.prompt / window.alert, que muestran "localhost dice…").
// Se usan igual de simple, pero devuelven una promesa:
//
//   import { confirmDialog, promptDialog, alertDialog } from '../../utils/dialogs';
//   if (!(await confirmDialog('¿Eliminar el producto?'))) return;
//   const reason = await promptDialog('Motivo de la anulación', { required: true });  // null si cancela
//   await alertDialog('Listo');
//
// <DialogHost /> va montado una sola vez en App.jsx.
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle, Info, X } from 'lucide-react';
import useDialogStore from '../../utils/dialogs';

const TONES = {
  danger: { icon: AlertTriangle, iconCls: 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400', btn: 'bg-red-600 hover:bg-red-700' },
  primary: { icon: HelpCircle, iconCls: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300', btn: 'bg-indigo-600 hover:bg-indigo-700' },
  info: { icon: Info, iconCls: 'bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300', btn: 'bg-blue-600 hover:bg-blue-700' },
};

function Dialog({ dialog, onClose }) {
  const { kind, message, title, confirmText, cancelText, tone, defaultValue, placeholder, required, multiline } = dialog;
  const [value, setValue] = useState(defaultValue ?? '');
  const inputRef = useRef(null);
  const okRef = useRef(null);
  const t = TONES[tone] || TONES.primary;
  const Icon = t.icon;
  const invalid = kind === 'prompt' && required && !String(value).trim();

  useEffect(() => {
    const el = kind === 'prompt' ? inputRef.current : okRef.current;
    el?.focus();
    if (kind === 'prompt') inputRef.current?.select();
  }, [kind]);

  const cancel = () => onClose(kind === 'confirm' ? false : kind === 'prompt' ? null : undefined);
  const accept = () => {
    if (invalid) return;
    onClose(kind === 'confirm' ? true : kind === 'prompt' ? value : undefined);
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    if (e.key === 'Enter' && !(multiline && e.target.tagName === 'TEXTAREA' && !e.ctrlKey)) { e.preventDefault(); accept(); }
  };

  const inputCls = 'mt-3 w-full border border-gray-300 dark:border-white/10 rounded-lg px-3 py-2 text-sm dark:bg-graphite-2 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

  return (
    // Encima de todo: modales (z-[9999]) y listas desplegables (z-[1100]).
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4" role="dialog" aria-modal="true" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-black/50" onClick={cancel} />
      <div className="relative w-full max-w-md bg-white dark:bg-graphite rounded-xl shadow-2xl p-5">
        <button type="button" onClick={cancel} className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" aria-label="Cerrar">
          <X className="w-5 h-5" />
        </button>
        <div className="flex gap-4">
          <div className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${t.iconCls}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 pr-4">
            <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
            {message && <p className="mt-1 text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line break-words">{message}</p>}
            {kind === 'prompt' && (multiline
              ? <textarea ref={inputRef} rows={3} value={value} placeholder={placeholder} onChange={(e) => setValue(e.target.value)} className={inputCls} />
              : <input ref={inputRef} value={value} placeholder={placeholder} onChange={(e) => setValue(e.target.value)} className={inputCls} />)}
            {invalid && <p className="mt-1 text-xs text-gray-500">Este dato es obligatorio.</p>}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          {kind !== 'alert' && (
            <button type="button" onClick={cancel} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5">
              {cancelText}
            </button>
          )}
          <button ref={okRef} type="button" onClick={accept} disabled={invalid}
            className={`px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50 ${t.btn}`}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DialogHost() {
  const queue = useDialogStore((s) => s.queue);
  const close = useDialogStore((s) => s.close);
  const current = queue[0];
  if (!current) return null;
  return <Dialog key={current.id} dialog={current} onClose={(result) => close(current.id, result)} />;
}
