// Informe detallado de ventas: facturas, remisiones, notas y devoluciones del
// período con cliente, vendedor, impuestos, pagos, costo y utilidad.
// Backend: GET /sales/reports/detailed (services/sales/salesReports.service.js).
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Download, Loader2, ListTree, AlertCircle } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Pagination from '../../components/common/Pagination';
import CustomerSearchInput from '../../components/common/CustomerSearchInput';
import usePaginatedList from '../../hooks/usePaginatedList';
import useBranchStore from '../../store/branchStore';
import salesApi from '../../api/sales';
import { exportSalesReportToExcel } from '../../utils/excelExport';
import { formatDate, toLocalDateString } from '../../utils/formatters';
import { PAYMENT_METHOD_LABELS } from '../../utils/constants';

const COP = (n) => (n === null || n === undefined
  ? '—'
  : new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n));

const DOC_TYPES = [
  { value: '', label: 'Todos' },
  { value: 'factura', label: 'Facturas' },
  { value: 'remision', label: 'Remisiones' },
  { value: 'nota_credito', label: 'Notas crédito' },
  { value: 'nota_debito', label: 'Notas débito' },
  { value: 'devolucion', label: 'Devoluciones sin nota' },
];
const STATUSES = [
  { value: 'valid', label: 'Vigentes' },
  { value: 'cancelled', label: 'Anuladas' },
  { value: 'all', label: 'Todas' },
];
const TYPE_BADGE = {
  factura: 'bg-blue-100 text-blue-700',
  remision: 'bg-amber-100 text-amber-700',
  nota_credito: 'bg-red-100 text-red-700',
  nota_debito: 'bg-purple-100 text-purple-700',
  devolucion: 'bg-orange-100 text-orange-700',
  venta: 'bg-gray-100 text-gray-700',
};
const STATUS_LABEL = { completed: 'Confirmada', pending: 'Pendiente', cancelled: 'Anulada', draft: 'Borrador' };
const PAYMENT_FORM_LABEL = { contado: 'Contado', credito: 'Crédito' };
const methodLabel = (m) => PAYMENT_METHOD_LABELS[m] || ({ cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia', mixed: 'Mixto', mixto: 'Mixto', credit: 'Crédito', credito: 'Crédito' })[m] || m;
const LINE_TYPE_LABEL = { product: 'Repuesto', service: 'Servicio', free_line: 'Línea libre' };

const firstOfMonth = () => `${toLocalDateString().slice(0, 7)}-01`;

const inputCls = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white';
const labelCls = 'block text-xs font-medium text-gray-600 mb-1';
const th = 'px-3 py-2 text-xs font-medium text-gray-500 uppercase whitespace-nowrap';

const docLink = (r) => (r.source === 'return' ? `/sales/customer-returns/${r.id}` : `/sales/${r.id}`);

export default function SalesReportPage() {
  const { branches, fetchBranches } = useBranchStore();
  const [sellers, setSellers] = useState([]);
  const [filters, setFilters] = useState({
    from_date: firstOfMonth(),
    to_date: toLocalDateString(),
    branch_id: '',
    seller_id: '',
    customer_id: '',
    document_type: '',
    status: 'valid',
  });
  const [showLines, setShowLines] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!branches?.length) fetchBranches?.();
    salesApi.getSellers()
      .then((res) => setSellers(Array.isArray(res?.data?.data) ? res.data.data : []))
      .catch(() => setSellers([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const listFilters = useMemo(() => ({ ...filters, lines: showLines ? '1' : '' }), [filters, showLines]);
  const list = usePaginatedList(
    (params, { signal }) => salesApi.getDetailedReport(params, { signal }),
    { filters: listFilters, onError: (e) => toast.error(e?.response?.data?.message || 'Error al generar el informe') },
  );
  const totals = list.meta?.totals;
  const byType = list.meta?.by_type || [];
  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const exportExcel = async () => {
    setExporting(true);
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v != null));
      const res = await salesApi.getDetailedReport({ ...params, all: '1', lines: showLines ? '1' : '' });
      await exportSalesReportToExcel({ rows: res.data.data || [], totals: res.data.totals, period: res.data.period });
    } catch (e) {
      toast.error(e?.response?.data?.message || 'No se pudo exportar');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Layout>
      <div className="p-4 md:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Informe de ventas</h1>
            <p className="text-sm text-gray-500">
              Facturas, remisiones, notas y devoluciones del período, con vendedor, impuestos, pagos, costo y utilidad.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/sales/seller-commissions"
              className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
              Comisión vendedores
            </Link>
            <button onClick={exportExcel} disabled={exporting || !list.total}
              className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50">
              {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              Excel
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white border border-gray-100 rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 items-end">
          <div>
            <label className={labelCls}>Desde</label>
            <input type="date" value={filters.from_date} onChange={set('from_date')} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Hasta</label>
            <input type="date" value={filters.to_date} onChange={set('to_date')} className={inputCls} />
          </div>
          {branches?.length > 1 && (
            <div>
              <label className={labelCls}>Sede</label>
              <select value={filters.branch_id} onChange={set('branch_id')} className={inputCls}>
                <option value="">Todas</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className={labelCls}>Vendedor</label>
            <select value={filters.seller_id} onChange={set('seller_id')} className={inputCls}>
              <option value="">Todos</option>
              {sellers.map((u) => <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Cliente</label>
            <CustomerSearchInput value={filters.customer_id} onChange={set('customer_id')} placeholder="Todos los clientes" />
          </div>
          <div>
            <label className={labelCls}>Tipo</label>
            <select value={filters.document_type} onChange={set('document_type')} className={inputCls}>
              {DOC_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Estado</label>
            <select value={filters.status} onChange={set('status')} className={inputCls}>
              {STATUSES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <label className="col-span-2 md:col-span-4 lg:col-span-8 flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={showLines} onChange={(e) => setShowLines(e.target.checked)} />
            <ListTree size={15} /> Detalle por línea (producto / servicio de cada documento)
          </label>
        </div>

        {/* Resumen */}
        {totals && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: 'Documentos', value: totals.documents, color: 'text-indigo-600', raw: true },
              { label: 'Ventas netas sin IVA', value: totals.net, color: 'text-emerald-600' },
              { label: 'Total con impuestos', value: totals.total, color: 'text-blue-600' },
              { label: 'Saldo por cobrar', value: totals.balance, color: 'text-amber-600' },
              { label: `Utilidad${totals.margin !== null && totals.margin !== undefined ? ` (${totals.margin}%)` : ''}`, value: totals.profit, color: 'text-purple-600' },
            ].map((c) => (
              <div key={c.label} className="bg-white border border-gray-100 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">{c.label}</p>
                <p className={`text-lg font-bold ${c.color}`}>{c.raw ? c.value : COP(c.value)}</p>
              </div>
            ))}
          </div>
        )}
        {byType.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs">
            {byType.map((t) => (
              <span key={t.doc_type} className={`px-2.5 py-1 rounded-full ${TYPE_BADGE[t.doc_type] || 'bg-gray-100 text-gray-700'}`}>
                {t.label}: {t.documents} · {COP(t.net)} sin IVA
              </span>
            ))}
          </div>
        )}
        {list.meta && (
          <p className="text-xs text-gray-500 flex items-start gap-1.5">
            <AlertCircle size={13} className="mt-0.5 shrink-0" />
            {list.meta.consolidated_counted
              ? 'Las remisiones están ocultas en esta empresa: las facturas que agrupan remisiones suman en los totales.'
              : 'Las facturas que agrupan remisiones se listan pero no suman (su venta ya está en las remisiones). Las notas crédito y devoluciones restan.'}
          </p>
        )}

        {/* Tabla */}
        <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
          <Pagination variant="top" {...list.paginationProps} />
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm divide-y divide-gray-100">
              <thead className="bg-gray-50">
                <tr>
                  <th className={`${th} text-left`}>Fecha</th>
                  <th className={`${th} text-left`}>Número</th>
                  <th className={`${th} text-left`}>Tipo</th>
                  <th className={`${th} text-left`}>Cliente</th>
                  <th className={`${th} text-left`}>Vendedor</th>
                  {branches?.length > 1 && <th className={`${th} text-left`}>Sede</th>}
                  <th className={`${th} text-right`}>Subtotal</th>
                  <th className={`${th} text-right`}>Descuento</th>
                  <th className={`${th} text-right`}>IVA</th>
                  <th className={`${th} text-right`}>Otros imp.</th>
                  <th className={`${th} text-right`}>Total</th>
                  <th className={`${th} text-right`}>Pagado</th>
                  <th className={`${th} text-right`}>Saldo</th>
                  <th className={`${th} text-right`}>Costo</th>
                  <th className={`${th} text-right`}>Utilidad</th>
                  <th className={`${th} text-left`}>Forma de pago</th>
                  <th className={`${th} text-left`}>Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {list.loading && !list.rows.length && (
                  <tr><td colSpan={17} className="py-10 text-center text-gray-400"><Loader2 className="inline animate-spin" size={18} /> Cargando…</td></tr>
                )}
                {!list.loading && !list.rows.length && (
                  <tr><td colSpan={17} className="py-10 text-center text-gray-400">No hay documentos con estos filtros</td></tr>
                )}
                {list.rows.map((r) => (
                  <DocRow key={`${r.source}-${r.id}`} r={r} showBranch={branches?.length > 1} showLines={showLines} />
                ))}
              </tbody>
              {totals && list.rows.length > 0 && (
                <tfoot className="bg-gray-50 font-semibold">
                  <tr>
                    <td className="px-3 py-2" colSpan={branches?.length > 1 ? 6 : 5}>
                      Totales del período ({totals.documents} documentos que suman)
                    </td>
                    <td className="px-3 py-2 text-right">{COP(totals.subtotal)}</td>
                    <td className="px-3 py-2 text-right">{COP(totals.discount)}</td>
                    <td className="px-3 py-2 text-right">{COP(totals.iva)}</td>
                    <td className="px-3 py-2 text-right">{COP(totals.other_taxes)}</td>
                    <td className="px-3 py-2 text-right">{COP(totals.total)}</td>
                    <td className="px-3 py-2 text-right">{COP(totals.paid)}</td>
                    <td className="px-3 py-2 text-right">{COP(totals.balance)}</td>
                    <td className="px-3 py-2 text-right">{COP(totals.cost)}</td>
                    <td className="px-3 py-2 text-right">{COP(totals.profit)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <Pagination {...list.paginationProps} />
        </div>
      </div>
    </Layout>
  );
}

function DocRow({ r, showBranch, showLines }) {
  const muted = !r.counted ? 'text-gray-400' : '';
  return (
    <>
      <tr className={`hover:bg-gray-50 ${muted}`}>
        <td className="px-3 py-2 whitespace-nowrap">{formatDate(r.day)}</td>
        <td className="px-3 py-2 whitespace-nowrap">
          <Link to={docLink(r)} className="text-indigo-600 hover:underline font-medium">{r.number}</Link>
          {r.dian_number && r.dian_number !== r.number && <div className="text-xs text-gray-500">DIAN {r.dian_number}</div>}
          {r.reference_number && <div className="text-xs text-gray-500">Ref. {r.reference_number}</div>}
        </td>
        <td className="px-3 py-2 whitespace-nowrap">
          <span className={`px-2 py-0.5 rounded-full text-xs ${TYPE_BADGE[r.doc_type] || 'bg-gray-100 text-gray-700'}`}>{r.doc_type_label}</span>
          {r.is_consolidated_invoice && <div className="text-xs text-gray-500 mt-0.5">Agrupa remisiones</div>}
          {!r.counted && !r.is_consolidated_invoice && r.status !== 'cancelled' && <div className="text-xs text-gray-500 mt-0.5">No suma</div>}
        </td>
        <td className="px-3 py-2 min-w-[180px]">
          <div className="truncate max-w-[240px]">{r.customer_name}</div>
          {r.customer_tax_id && <div className="text-xs text-gray-500">{r.customer_tax_id}</div>}
        </td>
        <td className="px-3 py-2 whitespace-nowrap">{r.seller_name}</td>
        {showBranch && <td className="px-3 py-2 whitespace-nowrap">{r.branch_name}</td>}
        <td className="px-3 py-2 text-right whitespace-nowrap">{COP(r.subtotal)}</td>
        <td className="px-3 py-2 text-right whitespace-nowrap">{r.discount ? COP(r.discount) : '—'}</td>
        <td className="px-3 py-2 text-right whitespace-nowrap">{COP(r.iva)}</td>
        <td className="px-3 py-2 text-right whitespace-nowrap">{r.other_taxes ? COP(r.other_taxes) : '—'}</td>
        <td className="px-3 py-2 text-right whitespace-nowrap font-medium">{COP(r.total)}</td>
        <td className="px-3 py-2 text-right whitespace-nowrap">{r.paid ? COP(r.paid) : '—'}</td>
        <td className="px-3 py-2 text-right whitespace-nowrap">{r.balance ? COP(r.balance) : '—'}</td>
        <td className="px-3 py-2 text-right whitespace-nowrap">{COP(r.cost)}</td>
        <td className="px-3 py-2 text-right whitespace-nowrap">
          {COP(r.profit)}
          {r.margin !== null && r.margin !== undefined && <div className="text-xs text-gray-500">{r.margin}%</div>}
        </td>
        <td className="px-3 py-2 whitespace-nowrap">
          {[PAYMENT_FORM_LABEL[r.payment_form] || r.payment_form, r.payment_method && methodLabel(r.payment_method)].filter(Boolean).join(' · ') || '—'}
        </td>
        <td className="px-3 py-2 whitespace-nowrap">{STATUS_LABEL[r.status] || r.status}</td>
      </tr>
      {showLines && (r.lines || []).map((l, i) => (
        <tr key={i} className="bg-slate-50/60 text-xs text-gray-600">
          <td />
          <td className="px-3 py-1" colSpan={showBranch ? 5 : 4}>
            <span className="text-gray-400 mr-1">{LINE_TYPE_LABEL[l.item_type] || l.item_type}</span>
            {l.product_name}{l.product_sku ? ` (${l.product_sku})` : ''} · {l.quantity} × {COP(l.unit_price)}
          </td>
          <td className="px-3 py-1 text-right">{COP((l.net || 0) + (l.discount || 0))}</td>
          <td className="px-3 py-1 text-right">{l.discount ? COP(l.discount) : '—'}</td>
          <td className="px-3 py-1 text-right">{COP(l.iva)}</td>
          <td className="px-3 py-1 text-right">{l.other_taxes ? COP(l.other_taxes) : '—'}</td>
          <td className="px-3 py-1 text-right">{COP(l.total)}</td>
          <td colSpan={2} />
          <td className="px-3 py-1 text-right">{COP(l.cost)}</td>
          <td className="px-3 py-1 text-right">{COP(l.profit)}</td>
          <td colSpan={2} />
        </tr>
      ))}
    </>
  );
}
