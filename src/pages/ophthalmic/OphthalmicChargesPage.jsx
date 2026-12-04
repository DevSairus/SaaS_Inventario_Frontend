// frontend/src/pages/ophthalmic/OphthalmicChargesPage.jsx
// Consultorio oftálmico — cobros (Fase 3): consultas facturadas en un período
// con lo recibido de particulares, los pagos moderadores y lo que queda por
// cobrar a los pagadores. Cada fila enlaza a su factura en Ventas (cartera,
// notas crédito y reenvíos a la DIAN se hacen allá).
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Receipt } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import useAuthStore from '../../store/authStore';
import useBranchStore from '../../store/branchStore';
import { formatDateTime } from '../../utils/formatters';
import { ophthalmicApi, COP } from '../../api/ophthalmic';

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function Stat({ label, value, hint }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-xl font-semibold text-gray-900 dark:text-gray-100 mt-1">{value}</p>
      {hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}
    </div>
  );
}

export default function OphthalmicChargesPage() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = ['admin', 'super_admin'].includes(user?.role);
  const { branches } = useBranchStore();
  const [from, setFrom] = useState(todayStr());
  const [to, setTo] = useState(todayStr());
  const [branchId, setBranchId] = useState('');
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    setData(null);
    ophthalmicApi.listCharges({ from, to, branch_id: isAdmin && branchId ? branchId : undefined })
      .then((r) => setData(r.data))
      .catch((e) => { setData({ data: [], totals: {} }); toast.error(e.response?.data?.message || 'No se pudieron cargar los cobros'); });
  }, [from, to, branchId, isAdmin]);
  useEffect(() => { load(); }, [load]);

  const t = data?.totals || {};
  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><Receipt className="w-6 h-6" /> Cobros de consultas</h1>
          <p className="text-sm text-gray-500 mt-0.5">Facturas emitidas desde la agenda. Las notas crédito, abonos de los pagadores y reenvíos a la DIAN se hacen en Ventas y Cartera.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800" />
          <span className="text-gray-500">a</span>
          <input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800" />
          {isAdmin && branches.length > 1 && (
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
              <option value="">Todas las sedes</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="Consultas facturadas" value={COP(t.tariffs)} />
          <Stat label="Recibido de particulares" value={COP(t.particular)} />
          <Stat label="Copagos y cuotas moderadoras" value={COP(t.copays)} />
          <Stat label="Por cobrar a pagadores" value={COP(t.payer_receivable)} hint="Facturado a EPS y aseguradoras menos los pagos moderadores" />
        </div>
        {t.failed > 0 && <p className="text-sm text-red-600">{t.failed} cobro(s) fallido(s): vuelve a cobrarlos desde la agenda.</p>}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Fecha</th><th className="px-4 py-2">Paciente</th><th className="px-4 py-2">Facturado a</th>
                <th className="px-4 py-2 text-right">Tarifa</th><th className="px-4 py-2">Pago moderador</th><th className="px-4 py-2 text-right">Recibido</th><th className="px-4 py-2">Factura</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!data && <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {data?.data.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-500">Sin cobros en el período.</td></tr>}
              {data?.data.map((c) => (
                <tr key={c.id} className={c.status === 'fallido' ? 'bg-red-50/50 dark:bg-red-900/10' : ''}>
                  <td className="px-4 py-2 whitespace-nowrap">{formatDateTime(c.created_at)}</td>
                  <td className="px-4 py-2"><Link to={`/ophthalmic/patients/${c.patient_id}`} className="hover:underline">{c.patient_name}</Link></td>
                  <td className="px-4 py-2">{c.customer_name}<span className="block text-xs text-gray-500">{c.billed_to === 'patient' ? 'Particular' : 'Pagador'}</span></td>
                  <td className="px-4 py-2 text-right">{COP(c.tariff_amount)}</td>
                  <td className="px-4 py-2">{c.copay_concept === '05' ? '—' : `${c.copay_label} ${COP(c.copay_amount)}`}</td>
                  <td className="px-4 py-2 text-right">{COP(c.paid_amount)}{c.payment_method && <span className="block text-xs text-gray-500">{c.payment_method}</span>}</td>
                  <td className="px-4 py-2">
                    {c.sale ? <Link to={`/sales/${c.sale.id}`} className="font-mono text-orange-700 hover:underline">{c.sale.sale_number || 'Borrador'}</Link> : '—'}
                    {c.copay_sale && (
                      <span className="block text-xs text-gray-500">
                        {c.copay_label}: <Link to={`/sales/${c.copay_sale.id}`} className="font-mono text-orange-700 hover:underline">{c.copay_sale.sale_number || 'Borrador'}</Link>
                      </span>
                    )}
                    {c.status === 'fallido' && <span className="block text-xs text-red-600" title={c.message}>Falló: {c.message}</span>}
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
