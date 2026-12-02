// frontend/src/pages/ophthalmic/OphthalmicRipsPage.jsx
// Consultorio, Fase 6 — bandeja de facturas en salud: estado del RIPS (CUV),
// radicación ante el pagador (22 días hábiles) y glosas abiertas.
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileCheck2 } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import { formatDate, formatDateTime } from '../../utils/formatters';
import { ophthalmicApi, RIPS_STATUS, COP } from '../../api/ophthalmic';

const TABS = [
  { value: 'pendientes', label: 'RIPS pendientes' },
  { value: 'por_radicar', label: 'Por radicar' },
  { value: '', label: 'Todas' },
];

export default function OphthalmicRipsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('pendientes');
  const [rows, setRows] = useState(null);
  const load = useCallback(() => {
    setRows(null);
    ophthalmicApi.listRipsInvoices({ status: tab || undefined }).then((r) => setRows(r.data.data || [])).catch(() => setRows([]));
  }, [tab]);
  useEffect(() => { load(); }, [load]);
  const overdue = (rows || []).filter((r) => r.filing_overdue).length;

  return (
    <Layout>
      <div className="space-y-5 max-w-6xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><FileCheck2 className="w-6 h-6" /> RIPS y radicación</h1>
            <p className="text-sm text-gray-500 mt-0.5">Cada factura en salud lleva su RIPS validado por el MUV (CUV). A un pagador se le radica dentro de 22 días hábiles desde la expedición.</p>
          </div>
          <Link to="/ophthalmic/payers" className="text-sm text-orange-700 hover:underline">Pagadores, contratos y conexión al MUV</Link>
        </div>
        {overdue > 0 && (
          <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-200">
            {overdue} factura(s) con el plazo de radicación vencido: la norma obliga a anularlas (nota crédito) y expedir una nueva.
          </div>
        )}
        <div className="flex rounded-lg border border-gray-300 dark:border-gray-600 overflow-hidden text-sm w-fit">
          {TABS.map((t) => <button key={t.value} type="button" onClick={() => setTab(t.value)} className={`px-3 py-1.5 ${tab === t.value ? 'bg-orange-600 text-white' : 'bg-white dark:bg-gray-800'}`}>{t.label}</button>)}
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase"><th className="px-4 py-2">Factura</th><th className="px-4 py-2">Paciente</th><th className="px-4 py-2">Se factura a</th><th className="px-4 py-2 text-right">Total</th><th className="px-4 py-2">RIPS</th><th className="px-4 py-2">Radicación</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!rows && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {rows?.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">No hay facturas en esta vista.</td></tr>}
              {rows?.map((r) => (
                <tr key={r.sale_id} onClick={() => navigate(`/ophthalmic/rips/${r.sale_id}`)} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/40">
                  <td className="px-4 py-2"><span className="font-mono text-orange-700">{r.invoice_number}</span><span className="block text-xs text-gray-500">{formatDateTime(r.created_at)}</span></td>
                  <td className="px-4 py-2">{r.patient}</td>
                  <td className="px-4 py-2">{r.payer}<span className="block text-xs text-gray-500">{r.coverage_label}</span></td>
                  <td className="px-4 py-2 text-right">{r.total !== null ? COP(r.total) : '—'}</td>
                  <td className="px-4 py-2">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded ${RIPS_STATUS[r.rips_status]?.cls}`}>{RIPS_STATUS[r.rips_status]?.label}</span>
                    {r.simulated && <span className="block text-xs text-amber-700">CUV de simulación</span>}
                    {r.errors > 0 && <span className="block text-xs text-red-600">{r.errors} error(es)</span>}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {!r.needs_filing && <span className="text-gray-400">Particular (no se radica)</span>}
                    {r.needs_filing && r.filed_at && <span className="text-green-700">Radicada {formatDate(`${r.filed_at}T12:00:00`)}</span>}
                    {r.needs_filing && !r.filed_at && r.filing_deadline && <span className={r.filing_overdue ? 'text-red-600 font-medium' : 'text-amber-700'}>Radicar antes del {formatDate(r.filing_deadline)}</span>}
                    {r.glosas_open > 0 && <span className="block text-red-600">{r.glosas_open} glosa(s) abiertas</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
