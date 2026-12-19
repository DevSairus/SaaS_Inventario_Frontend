// Comisión de vendedores sobre facturación: base = facturado sin IVA (facturas,
// remisiones y notas débito) menos notas crédito y devoluciones del período,
// por vendedor, con el desglose repuestos / mano de obra / otros.
// Backend: GET /sales/reports/seller-commissions (services/sales/salesReports.service.js).
import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search, Loader2, Download, ChevronDown, ChevronRight, Percent, AlertCircle } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import useBranchStore from '../../store/branchStore';
import salesApi from '../../api/sales';
import { exportSellerCommissionsToExcel } from '../../utils/excelExport';
import { formatDate, toLocalDateString } from '../../utils/formatters';

const COP = (n) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n || 0);
const inputCls = 'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white';
const labelCls = 'block text-xs font-medium text-gray-600 mb-1';
const th = 'px-4 py-3 text-xs font-medium text-gray-500 uppercase whitespace-nowrap';

export default function SellerCommissionsPage() {
  const { branches, fetchBranches } = useBranchStore();
  const [sellers, setSellers] = useState([]);
  const [dateFrom, setDateFrom] = useState(`${toLocalDateString().slice(0, 7)}-01`);
  const [dateTo, setDateTo] = useState(toLocalDateString());
  const [branchId, setBranchId] = useState('');
  const [sellerId, setSellerId] = useState('');
  const [percentage, setPercentage] = useState('');
  const [report, setReport] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);
  // % por vendedor (si alguno tiene uno distinto al general)
  const [rates, setRates] = useState({});

  useEffect(() => {
    if (!branches?.length) fetchBranches?.();
    salesApi.getSellers()
      .then((res) => setSellers(Array.isArray(res?.data?.data) ? res.data.data : []))
      .catch(() => setSellers([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { from_date: dateFrom, to_date: dateTo };
      if (branchId) params.branch_id = branchId;
      if (sellerId) params.seller_id = sellerId;
      const res = await salesApi.getSellerCommissions(params);
      setReport(res.data.data || []);
      setMeta(res.data);
      setRates({});
      setExpanded(null);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Error al generar el informe');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, branchId, sellerId]);

  const rateOf = (s) => {
    const own = rates[s.seller_id || 'none'];
    return own !== undefined && own !== '' ? Number(own) || 0 : Number(percentage) || 0;
  };
  const commissionOf = (s) => Math.round((s.base * rateOf(s)) / 100);
  const rows = (report || []).map((s) => ({ ...s, commission_percentage: rateOf(s), commission: commissionOf(s) }));
  const total = (k) => rows.reduce((t, s) => t + (Number(s[k]) || 0), 0);
  const totalType = (k) => rows.reduce((t, s) => t + (Number(s.by_type?.[k]) || 0), 0);

  const exportExcel = async () => {
    try {
      await exportSellerCommissionsToExcel({ sellers: rows, period: meta?.period || { from_date: dateFrom, to_date: dateTo } });
    } catch {
      toast.error('No se pudo exportar');
    }
  };

  return (
    <Layout>
      <div className="p-4 md:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Comisión de vendedores</h1>
            <p className="text-sm text-gray-500">
              Sobre lo facturado sin IVA (repuestos, mano de obra, servicios y líneas libres), menos notas crédito y devoluciones del período.
            </p>
          </div>
          <Link to="/sales/report" className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 self-start">
            Informe de ventas
          </Link>
        </div>

        <div className="bg-white border border-gray-100 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className={labelCls}>Desde</label>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Hasta</label>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={inputCls} />
            </div>
            {branches?.length > 1 && (
              <div>
                <label className={labelCls}>Sede</label>
                <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputCls}>
                  <option value="">Todas</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className={labelCls}>Vendedor</label>
              <select value={sellerId} onChange={(e) => setSellerId(e.target.value)} className={inputCls}>
                <option value="">Todos</option>
                {sellers.map((u) => <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}><Percent size={11} className="inline mr-1" />% Comisión</label>
              <input type="number" min="0" max="100" step="0.1" placeholder="Ej: 2" value={percentage}
                onChange={(e) => setPercentage(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={load} disabled={loading}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
              {loading ? 'Generando…' : 'Generar informe'}
            </button>
            {rows.length > 0 && (
              <button onClick={exportExcel}
                className="flex items-center gap-2 border border-gray-200 text-gray-600 px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50">
                <Download size={15} /> Excel
              </button>
            )}
          </div>
          <p className="text-xs text-gray-500 flex items-start gap-1.5">
            <AlertCircle size={13} className="mt-0.5 shrink-0" />
            Por fecha del documento. El vendedor es el de la venta (o quien la registró si no tiene); las notas crédito y devoluciones
            se le restan al vendedor de la venta original. Una factura que agrupa remisiones no se cuenta dos veces.
          </p>
        </div>

        {report && (
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
            {[
              { label: 'Facturado sin IVA', value: total('invoiced'), color: 'text-blue-600' },
              { label: 'Notas crédito y devoluciones', value: -total('credits'), color: 'text-red-600' },
              { label: 'Base de comisión', value: total('base'), color: 'text-emerald-600' },
              { label: 'IVA (no comisiona)', value: total('tax'), color: 'text-gray-500' },
              { label: 'Total con IVA', value: total('total_with_tax'), color: 'text-gray-800' },
              { label: 'Repuestos / mano de obra', value: null, text: `${COP(totalType('product'))} / ${COP(totalType('service'))}`, color: 'text-gray-700' },
              { label: 'Comisión total', value: total('commission'), color: 'text-amber-600' },
            ].map((c) => (
              <div key={c.label} className="bg-white border border-gray-100 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">{c.label}</p>
                <p className={`text-lg font-bold ${c.color}`}>{c.text || COP(c.value)}</p>
              </div>
            ))}
          </div>
        )}

        {report && rows.length === 0 && (
          <div className="text-center py-16 bg-white border border-gray-100 rounded-xl text-gray-400 text-sm">
            No hay documentos facturados en el período
          </div>
        )}

        {rows.length > 0 && (
          <div className="bg-white border border-gray-100 rounded-xl overflow-x-auto">
            <table className="min-w-full text-sm divide-y divide-gray-100">
              <thead className="bg-gray-50">
                <tr>
                  <th className={`${th} text-left`}>Vendedor</th>
                  <th className={`${th} text-right`}>Docs.</th>
                  <th className={`${th} text-right`}>Facturado sin IVA</th>
                  <th className={`${th} text-right`}>NC / devol.</th>
                  <th className={`${th} text-right`}>Repuestos</th>
                  <th className={`${th} text-right`}>Mano de obra / serv.</th>
                  <th className={`${th} text-right`}>Otros</th>
                  <th className={`${th} text-right`}>Base comisión</th>
                  <th className={`${th} text-right`} title="Incluye INC si aplica. No entra en la comisión.">IVA</th>
                  <th className={`${th} text-right`}>Total con IVA</th>
                  <th className={`${th} text-right`}>%</th>
                  <th className={`${th} text-right`}>Comisión</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {rows.map((s) => {
                  const key = s.seller_id || 'none';
                  const open = expanded === key;
                  return (
                    <SellerRows key={key} s={s} open={open}
                      onToggle={() => setExpanded(open ? null : key)}
                      rate={rates[key] ?? ''} placeholder={percentage || '0'}
                      onRate={(v) => setRates((r) => ({ ...r, [key]: v }))} />
                  );
                })}
              </tbody>
              <tfoot className="bg-gray-50 font-semibold">
                <tr>
                  <td className="px-4 py-3">Totales</td>
                  <td className="px-4 py-3 text-right">{total('documents')}</td>
                  <td className="px-4 py-3 text-right">{COP(total('invoiced'))}</td>
                  <td className="px-4 py-3 text-right text-red-600">{COP(-total('credits'))}</td>
                  <td className="px-4 py-3 text-right">{COP(totalType('product'))}</td>
                  <td className="px-4 py-3 text-right">{COP(totalType('service'))}</td>
                  <td className="px-4 py-3 text-right">{COP(totalType('free_line'))}</td>
                  <td className="px-4 py-3 text-right">{COP(total('base'))}</td>
                  <td className="px-4 py-3 text-right text-gray-500">{COP(total('tax'))}</td>
                  <td className="px-4 py-3 text-right">{COP(total('total_with_tax'))}</td>
                  <td />
                  <td className="px-4 py-3 text-right text-amber-700">{COP(total('commission'))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}

function SellerRows({ s, open, onToggle, rate, placeholder, onRate }) {
  return (
    <>
      <tr className="hover:bg-gray-50">
        <td className="px-4 py-3">
          <button type="button" onClick={onToggle} className="flex items-center gap-1.5 font-medium text-gray-800">
            {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            {s.seller_name}
          </button>
        </td>
        <td className="px-4 py-3 text-right">{s.documents}</td>
        <td className="px-4 py-3 text-right">{COP(s.invoiced)}</td>
        <td className="px-4 py-3 text-right text-red-600">{s.credits ? COP(-s.credits) : '—'}</td>
        <td className="px-4 py-3 text-right">{COP(s.by_type.product)}</td>
        <td className="px-4 py-3 text-right">{COP(s.by_type.service)}</td>
        <td className="px-4 py-3 text-right">{COP(s.by_type.free_line)}</td>
        <td className="px-4 py-3 text-right font-semibold">{COP(s.base)}</td>
        <td className="px-4 py-3 text-right text-gray-500">{COP(s.tax)}</td>
        <td className="px-4 py-3 text-right">{COP(s.total_with_tax)}</td>
        <td className="px-4 py-3 text-right">
          <input type="number" min="0" max="100" step="0.1" value={rate} placeholder={placeholder}
            onChange={(e) => onRate(e.target.value)}
            title="% para este vendedor (vacío = el % general)"
            className="w-20 border border-gray-200 rounded px-2 py-1 text-right text-sm" />
        </td>
        <td className="px-4 py-3 text-right font-semibold text-amber-700">{COP(s.commission)}</td>
      </tr>
      {open && (
        <tr>
          <td colSpan={12} className="bg-slate-50 px-6 py-3">
            <table className="min-w-full text-xs">
              <thead>
                <tr className="text-gray-500">
                  <th className="text-left py-1 pr-3">Fecha</th>
                  <th className="text-left py-1 pr-3">Documento</th>
                  <th className="text-left py-1 pr-3">Cliente</th>
                  <th className="text-right py-1 pr-3">Repuestos</th>
                  <th className="text-right py-1 pr-3">Mano de obra / serv.</th>
                  <th className="text-right py-1 pr-3">Otros</th>
                  <th className="text-right py-1 pr-3">Base sin IVA</th>
                  <th className="text-right py-1 pr-3">IVA</th>
                  <th className="text-right py-1">Total con IVA</th>
                </tr>
              </thead>
              <tbody>
                {s.details.map((d) => (
                  <tr key={`${d.source}-${d.id}`} className="border-t border-gray-200">
                    <td className="py-1 pr-3 whitespace-nowrap">{formatDate(d.day)}</td>
                    <td className="py-1 pr-3 whitespace-nowrap">
                      <Link to={d.source === 'return' ? `/sales/customer-returns/${d.id}` : `/sales/${d.id}`} className="text-indigo-600 hover:underline">
                        {d.doc_type_label} {d.number}
                      </Link>
                      {d.dian_number && d.dian_number !== d.number && <span className="text-gray-400"> · DIAN {d.dian_number}</span>}
                    </td>
                    <td className="py-1 pr-3">{d.customer_name}</td>
                    <td className="py-1 pr-3 text-right">{COP(d.by_type?.product)}</td>
                    <td className="py-1 pr-3 text-right">{COP(d.by_type?.service)}</td>
                    <td className="py-1 pr-3 text-right">{COP(d.by_type?.free_line)}</td>
                    <td className={`py-1 pr-3 text-right font-medium ${d.net < 0 ? 'text-red-600' : ''}`}>{COP(d.net)}</td>
                    <td className={`py-1 pr-3 text-right ${d.tax < 0 ? 'text-red-600' : 'text-gray-500'}`}>{COP(d.tax)}</td>
                    <td className={`py-1 text-right ${d.total < 0 ? 'text-red-600' : ''}`}>{COP(d.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
}
