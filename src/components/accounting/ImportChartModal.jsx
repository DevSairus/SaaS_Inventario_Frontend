// frontend/src/components/accounting/ImportChartModal.jsx
// Importar el plan de cuentas desde Excel: plantilla → validar (sin guardar) →
// importar. Con errores no se importa nada. Si una cuenta que ya tiene
// movimientos recibe subcuentas, la validación propone a dónde pasan sus
// movimientos (traslados) y aquí se puede cambiar el destino. Ver
// backend/src/services/accounting/chartImport.service.js.
import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import { chartOfAccountsAPI } from '../../api/accounting';
import { confirmDialog } from '../../utils/dialogs';
import { MAPPING_EVENT_LABELS } from '../../constants/accountMappingEvents';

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
  // Destinos elegidos en pantalla: { códigoOrigen: códigoDestino }.
  const [moveTo, setMoveTo] = useState({});
  const [destinations, setDestinations] = useState([]);

  const reset = () => { setFile(null); setResult(null); setDone(false); setMoveTo({}); setDestinations([]); };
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

  const send = async (dryRun, targets = moveTo) => {
    if (!file) return;
    if (!dryRun) {
      const moves = (result?.transfers || []).filter((t) => t.movements > 0);
      if (moves.length) {
        const ok = await confirmDialog(
          `Se crearán las cuentas y se pasarán los movimientos de ${moves.length} cuenta(s) a su destino (${moves.map((t) => `${t.from_code} → ${t.to_code}`).join(', ')}). La configuración contable de esas cuentas también pasa al destino. Cada traslado queda en Migración de cuentas. ¿Continuar?`,
          { title: 'Importar y trasladar movimientos', confirmText: 'Importar' },
        );
        if (!ok) return;
      }
    }
    setBusy(true);
    try {
      const r = await chartOfAccountsAPI.importFile(file, { dryRun, updateExisting, moveTo: targets });
      setResult(r.data);
      if (r.data.destinations) setDestinations(r.data.destinations);
      if (!dryRun) {
        setDone(true);
        const moved = r.data.transfers?.length || 0;
        toast.success(`Plan de cuentas importado: ${r.data.summary.create} nueva(s), ${r.data.summary.update} actualizada(s)${moved ? `, ${moved} traslado(s)` : ''}`);
        onImported?.();
      }
    } catch (e) {
      const d = e.response?.data;
      if (d?.data?.rows) setResult({ summary: null, rows: d.data.rows, transfers: d.data.transfers || [] });
      toast.error(d?.message || 'No se pudo procesar el archivo', { duration: 7000 });
    } finally {
      setBusy(false);
    }
  };

  // Cambiar un destino vuelve a validar para ver el resultado al instante.
  const changeTarget = (fromCode, toCode) => {
    const next = { ...moveTo, [fromCode]: toCode };
    setMoveTo(next);
    send(true, next);
  };

  const s = result?.summary;
  const transfers = result?.transfers || [];
  const errors = (result?.rows?.filter((r) => r.action === 'error').length || 0) + transfers.filter((t) => t.error).length;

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
          <input type="file" accept=".xlsx" onChange={(e) => { setFile(e.target.files?.[0] || null); setResult(null); setDone(false); setMoveTo({}); }} className="text-sm" />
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
            {s.transfers > 0 && <span className={`px-2 py-1 rounded ${s.transfer_errors ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>{s.transfers} traslado(s)</span>}
          </div>
        )}
        {transfers.length > 0 && (
          <div className="border border-amber-200 rounded-lg">
            <div className="px-3 py-2 bg-amber-50 text-amber-800 rounded-t-lg">
              <p className="font-medium">Cuentas con movimientos que pasan a otra cuenta</p>
              <p className="text-xs">Estas cuentas ya se usan y quedan como agrupadoras (o así lo pediste). Sus movimientos y su uso en la configuración contable pasan a la cuenta destino. Revisa que cada destino sea el correcto; puedes cambiarlo.</p>
            </div>
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 sticky top-0">
                  <tr className="text-left text-gray-500"><th className="px-2 py-1.5">Cuenta actual</th><th className="px-2 py-1.5">Movimientos</th><th className="px-2 py-1.5">Pasan a</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {transfers.map((t) => (
                    <tr key={t.from_code} className="align-top">
                      <td className="px-2 py-1.5">
                        <div><span className="font-mono">{t.from_code}</span> {t.from_name}</div>
                        {t.mappings?.length > 0 && <div className="text-gray-500">Se usa para: {t.mappings.map((m) => MAPPING_EVENT_LABELS[m] || m).join('; ')}</div>}
                      </td>
                      <td className="px-2 py-1.5">{t.movements || 'Ninguno'}</td>
                      <td className="px-2 py-1.5">
                        {done ? (
                          <span><span className="font-mono">{t.to_code}</span> {t.to_name}</span>
                        ) : (
                          <select value={t.to_code || ''} disabled={busy} onChange={(e) => changeTarget(t.from_code, e.target.value)} className="w-full max-w-xs border border-gray-300 rounded px-1 py-0.5">
                            {!t.to_code && <option value="">Elige la cuenta…</option>}
                            {t.to_code && !destinations.some((d) => d.code === t.to_code) && <option value={t.to_code}>{t.to_code}</option>}
                            <optgroup label={`Subcuentas de ${t.from_code}`}>
                              {destinations.filter((d) => d.code.startsWith(t.from_code)).map((d) => <option key={d.code} value={d.code}>{d.code} {d.name}</option>)}
                            </optgroup>
                            <optgroup label="Otras cuentas">
                              {destinations.filter((d) => !d.code.startsWith(t.from_code)).map((d) => <option key={d.code} value={d.code}>{d.code} {d.name}</option>)}
                            </optgroup>
                          </select>
                        )}
                        {t.auto && !done && t.to_code && <div className="text-gray-500">Propuesta: primera subcuenta</div>}
                        {t.warning && <div className="text-amber-700">{t.warning}</div>}
                        {t.error && <div className="text-red-700">{t.error}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
            <button type="button" disabled={!file || busy || !s || errors > 0 || (s.create + s.update + (s.transfers || 0) === 0)} onClick={() => send(false)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">
              Importar
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
