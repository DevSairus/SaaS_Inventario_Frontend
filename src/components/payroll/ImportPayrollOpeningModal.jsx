// frontend/src/components/payroll/ImportPayrollOpeningModal.jsx
// Saldos iniciales de nómina desde Excel: plantilla con los empleados del año,
// validar (no guarda) e importar. Con errores no se importa nada. Backend:
// services/payroll/payrollOpeningBalanceImport.service.js.
import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import { payrollOpeningBalancesAPI } from '../../api/payroll';

const ACTIONS = {
  create: { label: 'Nuevo', cls: 'bg-green-50 text-green-700' },
  update: { label: 'Se actualiza', cls: 'bg-blue-50 text-blue-700' },
  unchanged: { label: 'Sin cambios', cls: 'bg-gray-50 text-gray-600' },
  skip: { label: 'Omitida', cls: 'bg-gray-50 text-gray-400' },
  error: { label: 'Error', cls: 'bg-red-50 text-red-700' },
};

export default function ImportPayrollOpeningModal({ isOpen, onClose, year, onImported }) {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const reset = () => { setFile(null); setResult(null); setDone(false); };
  const close = () => { reset(); onClose(); };

  const template = async () => {
    try {
      const blob = await payrollOpeningBalancesAPI.importTemplate(year);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Saldos_iniciales_nomina_${year}.xlsx`;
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
      const r = await payrollOpeningBalancesAPI.importFile(file, { year, dryRun });
      setResult(r.data);
      if (!dryRun) {
        setDone(true);
        toast.success(`Saldos iniciales importados: ${r.data.summary.create} nuevo(s), ${r.data.summary.update} actualizado(s)`);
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
  const visibleRows = (result?.rows || []).filter((r) => r.action !== 'skip');
  const order = { error: 0, create: 1, update: 2, unchanged: 3 };

  return (
    <Modal isOpen={isOpen} onClose={close} title={`Importar saldos iniciales de nómina ${year} desde Excel`} size="lg">
      <div className="space-y-4 text-sm">
        <ol className="list-decimal pl-5 space-y-1 text-gray-600">
          <li>Descargue la plantilla: trae los empleados del año (y sus saldos, si ya los cargó). Llene una fila por empleado; a quien no trae saldo déjelo sin fecha ni valores.</li>
          <li>Valide el archivo: no guarda nada y muestra qué pasará con cada empleado.</li>
          <li>Si no hay errores, impórtelo. Los empleados se reconocen por el número de documento; si ya tienen saldo, se actualiza.</li>
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={template} className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">Descargar plantilla {year}</button>
          <input type="file" accept=".xlsx" onChange={(e) => { setFile(e.target.files?.[0] || null); setResult(null); setDone(false); }} className="text-sm" />
        </div>

        {s && (
          <div className="flex flex-wrap gap-2">
            <span className="px-2 py-1 rounded bg-green-50 text-green-700">{s.create} nuevo(s)</span>
            <span className="px-2 py-1 rounded bg-blue-50 text-blue-700">{s.update} se actualiza(n)</span>
            <span className="px-2 py-1 rounded bg-gray-50 text-gray-600">{s.unchanged} sin cambios</span>
            <span className="px-2 py-1 rounded bg-gray-50 text-gray-400">{s.skip} sin saldo (omitidos)</span>
            <span className={`px-2 py-1 rounded ${s.error ? 'bg-red-50 text-red-700' : 'bg-gray-50 text-gray-500'}`}>{s.error} con error</span>
          </div>
        )}
        {visibleRows.length > 0 && (
          <div className="max-h-80 overflow-auto border border-gray-200 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 sticky top-0">
                <tr className="text-left text-gray-500"><th className="px-2 py-1.5">Fila</th><th className="px-2 py-1.5">Documento</th><th className="px-2 py-1.5">Empleado</th><th className="px-2 py-1.5">Resultado</th><th className="px-2 py-1.5">Detalle</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[...visibleRows].sort((a, b) => (order[a.action] ?? 9) - (order[b.action] ?? 9)).map((r) => (
                  <tr key={`${r.row}-${r.document}`}>
                    <td className="px-2 py-1">{r.row}</td>
                    <td className="px-2 py-1 font-mono">{r.document}</td>
                    <td className="px-2 py-1">{r.employee}</td>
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
            <button type="button" disabled={!file || busy || !s || s.error > 0 || (s.create + s.update === 0)} onClick={() => send(false)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">
              Importar
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
