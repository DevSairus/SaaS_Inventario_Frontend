// frontend/src/components/accounting/ImportChartModal.jsx
// Importar el plan de cuentas desde Excel: plantilla → validar (sin guardar) →
// importar. Con errores no se importa nada. Ver
// backend/src/services/accounting/chartImport.service.js.
import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import { chartOfAccountsAPI } from '../../api/accounting';

const ACTIONS = {
  create: { label: 'Nueva', cls: 'bg-green-100 text-green-700' },
  update: { label: 'Se actualiza', cls: 'bg-blue-100 text-blue-700' },
  unchanged: { label: 'Sin cambios', cls: 'bg-gray-100 text-gray-600' },
  error: { label: 'Error', cls: 'bg-red-100 text-red-700' },
};

export default function ImportChartModal({ isOpen, onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const reset = () => { setFile(null); setResult(null); setDone(false); };
  const close = () => { reset(); onClose(); };

  const template = async () => {
    try {
      const blob = await chartOfAccountsAPI.importTemplate();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Plantilla_Plan_de_Cuentas_Pitbox.xlsx';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      toast.error('No se pudo descargar la plantilla');
    }
  };

  const send = async (dryRun) => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await chartOfAccountsAPI.importFile(file, { dryRun, updateExisting });
      setResult(r.data);
      if (!dryRun) {
        setDone(true);
        toast.success(`Plan de cuentas importado: ${r.data.summary.create} nueva(s), ${r.data.summary.update} actualizada(s)`);
        onImported?.();
      }
    } catch (e) {
      const d = e.response?.data;
      if (d?.data?.rows) setResult({ summary: null, rows: d.data.rows });
      toast.error(d?.message || 'No se pudo procesar el archivo', { duration: 7000 });
    } finally {
      setBusy(false);
    }
  };

  const s = result?.summary;
  const errors = result?.rows?.filter((r) => r.action === 'error').length || 0;

  return (
    <Modal isOpen={isOpen} onClose={close} title="Importar plan de cuentas desde Excel" size="lg">
      <div className="space-y-4 text-sm">
        <ol className="list-decimal pl-5 space-y-1 text-gray-600">
          <li>Descarga la plantilla y llena una cuenta por fila: código y nombre. El tipo y la cuenta padre salen del código según el PUC.</li>
          <li>Valida el archivo: no guarda nada y muestra qué pasará con cada fila.</li>
          <li>Si no hay errores, impórtalo. Las cuentas que ya existen se reconocen por el código.</li>
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={template} className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">Descargar plantilla</button>
          <input type="file" accept=".xlsx" onChange={(e) => { setFile(e.target.files?.[0] || null); setResult(null); setDone(false); }} className="text-sm" />
        </div>
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={updateExisting} onChange={(e) => { setUpdateExisting(e.target.checked); setResult(null); }} />
          <span>Actualizar las cuentas que ya existen (nombre, rubro NIIF, si acepta movimientos y si está activa). El código y el tipo nunca se cambian.</span>
        </label>

        {s && (
          <div className="flex flex-wrap gap-2">
            <span className="px-2 py-1 rounded bg-green-50 text-green-700">{s.create} nueva(s)</span>
            <span className="px-2 py-1 rounded bg-blue-50 text-blue-700">{s.update} se actualiza(n)</span>
            <span className="px-2 py-1 rounded bg-gray-50 text-gray-600">{s.unchanged} sin cambios</span>
            <span className={`px-2 py-1 rounded ${s.error ? 'bg-red-50 text-red-700' : 'bg-gray-50 text-gray-500'}`}>{s.error} con error</span>
          </div>
        )}
        {result?.rows?.length > 0 && (
          <div className="max-h-80 overflow-auto border border-gray-200 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 sticky top-0">
                <tr className="text-left text-gray-500"><th className="px-2 py-1.5">Fila</th><th className="px-2 py-1.5">Código</th><th className="px-2 py-1.5">Nombre</th><th className="px-2 py-1.5">Resultado</th><th className="px-2 py-1.5">Detalle</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[...result.rows].sort((a, b) => (a.action === 'error' ? -1 : 0) - (b.action === 'error' ? -1 : 0)).map((r) => (
                  <tr key={`${r.row}-${r.code}`}>
                    <td className="px-2 py-1">{r.row}</td>
                    <td className="px-2 py-1 font-mono">{r.code}</td>
                    <td className="px-2 py-1">{r.name}</td>
                    <td className="px-2 py-1"><span className={`px-1.5 py-0.5 rounded ${ACTIONS[r.action]?.cls}`}>{ACTIONS[r.action]?.label}</span></td>
                    <td className="px-2 py-1 text-gray-600">{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={close} className="px-4 py-2 text-gray-600">{done ? 'Cerrar' : 'Cancelar'}</button>
          {!done && <button type="button" disabled={!file || busy} onClick={() => send(true)} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">{busy ? 'Procesando…' : 'Validar'}</button>}
          {!done && (
            <button type="button" disabled={!file || busy || !s || errors > 0 || (s.create + s.update === 0)} onClick={() => send(false)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">
              Importar
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
