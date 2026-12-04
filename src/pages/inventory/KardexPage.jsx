// pages/inventory/KardexPage.jsx
//
// Inventario → Kardex, en tres pestañas:
//   - Kardex general: todas las referencias en un periodo (saldo inicial,
//     entradas, salidas, traslados y saldo final en cantidad y valor).
//   - Movimientos: detalle de todos los movimientos con su documento.
//   - Por referencia: el kardex valorizado de un producto (KardexView).
// Filtros compartidos y exportación a Excel. Acepta ?tab= y ?product=<id>.
// Backend: services/inventory/inventoryReport.service.js.
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Download, Loader2, Search, ChevronUp, ChevronDown, Info } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import ProductSearchInput from '../../components/common/ProductSearchInput';
import KardexView from '../../components/inventory/KardexView';
import StockRegularizationModal from '../../components/inventory/StockRegularizationModal';
import useAuthStore from '../../store/authStore';
import Pagination from '../../components/common/Pagination';
import { productsAPI } from '../../api/products';
import { movementsAPI } from '../../api/movements';
import { warehousesService } from '../../api/warehouses';
import { categoriesAPI } from '../../api/categories';
import { formatCurrency } from '../../utils/formatters';
import { getPreferredPageSize } from '../../utils/pageSize';

const localToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
const qty = (v) => (v == null ? '' : Number(v).toLocaleString('es-CO', { maximumFractionDigits: 2 }));
// Residuos de centavos (p. ej. -0,3) se muestran como $ 0, no "-$ 0".
const money = (v) => (v == null ? '' : formatCurrency(Math.round(Number(v)) === 0 ? 0 : v));
const inputCls = 'w-full border border-gray-300 dark:border-white/10 rounded-lg px-3 py-2 text-sm dark:bg-graphite-2 dark:text-gray-100';
const GROUP_OPTIONS = [
  ['', 'Todos los tipos'], ['purchases', 'Compras'], ['sales', 'Ventas y taller'], ['returns', 'Devoluciones'],
  ['adjustments', 'Ajustes e inventario inicial'], ['consumption', 'Consumo interno'], ['transfers', 'Traslados'], ['other', 'Otros'],
];

function useCatalogs() {
  const [warehouses, setWarehouses] = useState([]);
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    warehousesService.getAll({ limit: 200 }).then((r) => setWarehouses(r?.data || r || [])).catch(() => {});
    categoriesAPI.getAll().then((r) => setCategories(r?.data || r || [])).catch(() => {});
  }, []);
  return { warehouses: Array.isArray(warehouses) ? warehouses : [], categories: Array.isArray(categories) ? categories : [] };
}

function Filters({ filters, setFilters, catalogs, extra }) {
  const set = (patch) => setFilters({ ...filters, ...patch, page: 1 });
  const [search, setSearch] = useState(filters.search || '');
  useEffect(() => {
    const t = setTimeout(() => { if (search !== (filters.search || '')) set({ search }); }, 450);
    return () => clearTimeout(t);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="bg-white dark:bg-graphite border border-gray-200 dark:border-white/10 rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
      <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Desde
        <input type="date" value={filters.from} onChange={(e) => set({ from: e.target.value })} className={inputCls} />
      </label>
      <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Hasta
        <input type="date" value={filters.to} onChange={(e) => set({ to: e.target.value })} className={inputCls} />
      </label>
      <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Bodega
        <select value={filters.warehouse_id} onChange={(e) => set({ warehouse_id: e.target.value })} className={inputCls}>
          <option value="">Todas (inventario de la empresa)</option>
          {catalogs.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Categoría
        <select value={filters.category_id} onChange={(e) => set({ category_id: e.target.value })} className={inputCls}>
          <option value="">Todas</option>
          {catalogs.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Marca
        <input value={filters.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Ej. Mobil" className={inputCls} />
      </label>
      <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Producto
        <span className="relative block">
          <Search size={14} className="absolute left-2.5 top-3 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Código o nombre" className={`${inputCls} pl-8`} />
        </span>
      </label>
      {extra?.(set)}
    </div>
  );
}

function SortTh({ label, k, filters, setFilters, align = 'right' }) {
  const active = filters.sort_by === k;
  const next = active && filters.sort_order === 'DESC' ? 'ASC' : 'DESC';
  return (
    <th className={`px-2 py-2 text-xs font-medium text-gray-500 uppercase whitespace-nowrap cursor-pointer select-none text-${align}`}
      onClick={() => setFilters({ ...filters, sort_by: k, sort_order: k === 'name' && !active ? 'ASC' : next, page: 1 })}>
      {label}{active && (filters.sort_order === 'DESC' ? <ChevronDown size={12} className="inline ml-0.5" /> : <ChevronUp size={12} className="inline ml-0.5" />)}
    </th>
  );
}

function GeneralTab({ filters, setFilters, catalogs, onOpenProduct }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const params = useCallback(() => {
    const p = { ...filters };
    Object.keys(p).forEach((k) => { if (p[k] === '' || p[k] == null || p[k] === false) delete p[k]; });
    return p;
  }, [filters]);

  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    setLoading(true);
    movementsAPI.getInventorySummary(params())
      .then((r) => setData(r.data))
      .catch((e) => toast.error(e.response?.data?.message || 'No se pudo calcular el kardex general'))
      .finally(() => setLoading(false));
  }, [params, refresh]);

  // Saldos sin movimiento de soporte: vista previa para quien puede regularizar.
  const role = useAuthStore((s) => s.user?.role);
  const canRegularize = ['admin', 'super_admin', 'accountant', 'accounting_assistant', 'manager'].includes(role);
  const [reg, setReg] = useState(null);
  const [regOpen, setRegOpen] = useState(false);
  const loadReg = useCallback(() => (canRegularize
    ? movementsAPI.getStockRegularization({ limit: 200 }).then((r) => setReg(r.data)).catch(() => {})
    : Promise.resolve()), [canRegularize]);
  useEffect(() => { loadReg(); }, [loadReg]);
  const regPending = reg?.totals?.products || 0;

  const doExport = async () => {
    setExporting(true);
    try { await movementsAPI.exportInventoryReport('summary', { ...params(), page: undefined, limit: undefined }); } catch { toast.error('No se pudo exportar'); } finally { setExporting(false); }
  };

  const t = data?.totals;
  const global = data?.mode !== 'warehouse';
  return (
    <div className="space-y-4">
      <Filters filters={filters} setFilters={setFilters} catalogs={catalogs} extra={(set) => (
        <>
          <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Existencia al cierre
            <select value={filters.stock} onChange={(e) => set({ stock: e.target.value })} className={inputCls}>
              <option value="all">Todas</option><option value="positive">Con existencia</option>
              <option value="zero">En cero</option><option value="negative">Negativa</option>
            </select>
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Estado
            <select value={filters.status} onChange={(e) => set({ status: e.target.value })} className={inputCls}>
              <option value="active">Activos</option><option value="inactive">Inactivos</option><option value="all">Todos</option>
            </select>
          </label>
          <label className="col-span-2 flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 self-end pb-2">
            <input type="checkbox" checked={!!filters.only_moved} onChange={(e) => set({ only_moved: e.target.checked })} />
            Solo referencias con movimiento en el periodo
          </label>
        </>
      )} />

      {t && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            ['Saldo inicial', t.opening_value, `${qty(t.opening_qty)} und`],
            ['Entradas', t.in_value, `${qty(t.in_qty)} und`],
            ['Salidas', t.out_value, `${qty(t.out_qty)} und`],
            ...(global && (t.transfer_qty || t.transfer_value) ? [['Traslados (neto)', t.transfer_value, `${qty(t.transfer_qty)} und · en tránsito o ajustes`]] : []),
            ['Saldo final', t.closing_value, `${qty(t.closing_qty)} und · ${t.products} referencias`],
          ].map(([label, value, sub]) => (
            <div key={label} className="bg-white dark:bg-graphite border border-gray-200 dark:border-white/10 rounded-xl p-3">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-lg font-bold text-gray-900 dark:text-gray-100">{money(value)}</p>
              <p className="text-xs text-gray-400">{sub}</p>
            </div>
          ))}
        </div>
      )}

      {canRegularize && regPending > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-lg px-3 py-2">
          <span className="flex-1 min-w-[240px]">
            {qty(regPending)} referencia(s) tienen existencia sin movimiento de soporte en el kardex ({qty((reg.totals.in_qty || 0) - (reg.totals.out_qty || 0))} und),
            por ejemplo por datos migrados. El informe ya la cuenta como saldo inicial en la bodega del producto; puedes dejarla registrada en el kardex.
          </span>
          <button type="button" onClick={() => setRegOpen(true)} className="px-3 py-1.5 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700">Revisar y regularizar</button>
        </div>
      )}
      {canRegularize && regPending === 0 && reg?.batches?.length > 0 && (
        <p className="text-xs text-gray-500">
          Saldos regularizados ({reg.batches.map((b) => b.reference).join(', ')}).{' '}
          <button type="button" onClick={() => setRegOpen(true)} className="text-blue-600 hover:underline">Ver o deshacer</button>
        </p>
      )}
      <StockRegularizationModal isOpen={regOpen} onClose={() => setRegOpen(false)} preview={reg}
        onChanged={async () => { await loadReg(); setRefresh((n) => n + 1); }} />

      {!(canRegularize && regPending > 0) && t?.undocumented > 0 && (
        <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-lg px-3 py-2">
          {t.undocumented} referencia(s) tienen existencia sin movimiento de soporte ({qty(t.undocumented_qty)} und, cargada sin kardex, por ejemplo al migrar datos).
          Se toma como saldo inicial en la bodega asignada al producto (o la bodega por defecto), para que la suma de las bodegas dé el stock real.
        </p>
      )}

      {data?.by_group?.length > 0 && (
        <div className="bg-white dark:bg-graphite border border-gray-200 dark:border-white/10 rounded-xl overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 dark:bg-graphite-2">
              <tr>{['Tipo de movimiento', 'Movimientos', 'Entradas cant.', 'Entradas valor', 'Salidas cant.', 'Salidas valor'].map((h, i) => (
                <th key={h} className={`px-3 py-2 text-xs font-medium text-gray-500 uppercase ${i ? 'text-right' : 'text-left'}`}>{h}</th>
              ))}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/10">
              {data.by_group.map((g) => (
                <tr key={g.key}>
                  <td className="px-3 py-1.5">{g.label}{g.key === 'transfers' && global && <span className="ml-1 text-xs text-gray-400">(no cambian el total de la empresa)</span>}</td>
                  <td className="px-3 py-1.5 text-right">{g.moves}</td>
                  <td className="px-3 py-1.5 text-right">{qty(g.in_qty)}</td>
                  <td className="px-3 py-1.5 text-right">{money(g.in_value)}</td>
                  <td className="px-3 py-1.5 text-right">{qty(g.out_qty)}</td>
                  <td className="px-3 py-1.5 text-right">{money(g.out_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-white dark:bg-graphite border border-gray-200 dark:border-white/10 rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b border-gray-100 dark:border-white/10">
          <p className="text-xs text-gray-500 flex items-center gap-1">
            <Info size={13} />
            {global
              ? 'Todas las bodegas: el saldo final a hoy es el inventario real; los traslados van aparte porque no cambian el total.'
              : 'Una bodega: calculado con los movimientos de esa bodega (incluye traslados hacia y desde ella).'}
          </p>
          <button onClick={doExport} disabled={exporting || !t?.products}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700 disabled:opacity-60">
            {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Exportar a Excel
          </button>
        </div>
        {data?.pagination?.total > 0 && (
          <Pagination variant="top" className="px-3 py-2 border-b border-gray-100 dark:border-white/10"
            currentPage={filters.page} totalPages={data.pagination.pages} onPageChange={(p) => setFilters({ ...filters, page: p })}
            totalItems={data.pagination.total} pageSize={filters.limit} onPageSizeChange={(n) => setFilters({ ...filters, limit: n, page: 1 })} />
        )}
        {loading && !data ? (
          <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gray-400" /></div>
        ) : !data?.rows?.length ? (
          <div className="text-center py-12 text-gray-400 text-sm">Sin referencias con esos filtros.</div>
        ) : (
          <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="min-w-full text-[13px]">
              <thead className="bg-gray-50 dark:bg-graphite-2">
                <tr>
                  <SortTh label="Código" k="sku" align="left" filters={filters} setFilters={setFilters} />
                  <SortTh label="Producto" k="name" align="left" filters={filters} setFilters={setFilters} />
                  <th className="px-2 py-2 text-xs font-medium text-gray-500 uppercase text-right" colSpan={2}>Saldo inicial</th>
                  <SortTh label="Entradas" k="in_qty" filters={filters} setFilters={setFilters} />
                  <SortTh label="Valor ent." k="in_value" filters={filters} setFilters={setFilters} />
                  <SortTh label="Salidas" k="out_qty" filters={filters} setFilters={setFilters} />
                  <SortTh label="Valor sal." k="out_value" filters={filters} setFilters={setFilters} />
                  {global && <th className="px-2 py-2 text-xs font-medium text-gray-500 uppercase text-right">Trasl.</th>}
                  <SortTh label="Saldo final" k="closing_qty" filters={filters} setFilters={setFilters} />
                  <SortTh label="Valor final" k="closing_value" filters={filters} setFilters={setFilters} />
                  <th className="px-2 py-2 text-xs font-medium text-gray-500 uppercase text-right">Costo prom.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                {data.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                    <td className="px-2 py-1.5 text-gray-500 text-xs whitespace-nowrap max-w-[140px] truncate" title={r.sku}>{r.sku}</td>
                    <td className="px-2 py-1.5 min-w-[240px]">
                      <button onClick={() => onOpenProduct(r)} className="text-left text-gray-900 dark:text-gray-100 hover:text-blue-600 hover:underline" title="Ver kardex de la referencia">{r.name}</button>
                      {(r.category || r.brand) && <span className="block text-[11px] text-gray-400">{[r.category, r.brand].filter(Boolean).join(' · ')}</span>}
                    </td>
                    <td className="px-2 py-1.5 text-right">{qty(r.opening_qty)}</td>
                    <td className="px-2 py-1.5 text-right text-gray-500">{money(r.opening_value)}</td>
                    <td className="px-2 py-1.5 text-right text-green-700">{r.in_qty ? qty(r.in_qty) : '—'}</td>
                    <td className="px-2 py-1.5 text-right text-gray-500">{r.in_value ? money(r.in_value) : '—'}</td>
                    <td className="px-2 py-1.5 text-right text-red-600">{r.out_qty ? qty(r.out_qty) : '—'}</td>
                    <td className="px-2 py-1.5 text-right text-gray-500">{r.out_value ? money(r.out_value) : '—'}</td>
                    {global && <td className="px-2 py-1.5 text-right text-gray-500">{r.transfer_qty ? qty(r.transfer_qty) : '—'}</td>}
                    <td className={`px-2 py-1.5 text-right font-medium ${r.closing_qty < 0 ? 'text-red-600' : ''}`}>{qty(r.closing_qty)}</td>
                    <td className="px-2 py-1.5 text-right font-medium">{money(r.closing_value)}</td>
                    <td className="px-2 py-1.5 text-right text-gray-500">{r.closing_avg_cost != null ? money(r.closing_avg_cost) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              {t && (
                <tfoot className="bg-gray-50 dark:bg-graphite-2 font-semibold">
                  <tr>
                    <td className="px-2 py-2" colSpan={2}>Total ({t.products} referencias{t.negative ? `, ${t.negative} con saldo negativo` : ''})</td>
                    <td className="px-2 py-2 text-right">{qty(t.opening_qty)}</td>
                    <td className="px-2 py-2 text-right">{money(t.opening_value)}</td>
                    <td className="px-2 py-2 text-right">{qty(t.in_qty)}</td>
                    <td className="px-2 py-2 text-right">{money(t.in_value)}</td>
                    <td className="px-2 py-2 text-right">{qty(t.out_qty)}</td>
                    <td className="px-2 py-2 text-right">{money(t.out_value)}</td>
                    {global && <td className="px-2 py-2 text-right">{qty(t.transfer_qty)}</td>}
                    <td className="px-2 py-2 text-right">{qty(t.closing_qty)}</td>
                    <td className="px-2 py-2 text-right">{money(t.closing_value)}</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
        {data?.pagination?.total > 0 && (
          <div className="p-3 border-t border-gray-100 dark:border-white/10">
            <Pagination currentPage={filters.page} totalPages={data.pagination.pages} onPageChange={(p) => setFilters({ ...filters, page: p })}
              totalItems={data.pagination.total} pageSize={filters.limit} onPageSizeChange={(n) => setFilters({ ...filters, limit: n, page: 1 })} />
          </div>
        )}
      </div>
    </div>
  );
}

function MovementsTab({ filters, setFilters, catalogs, onOpenProduct }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const params = useCallback(() => {
    const p = { from: filters.from, to: filters.to, warehouse_id: filters.warehouse_id, category_id: filters.category_id, brand: filters.brand, search: filters.search, group: filters.group, direction: filters.direction, status: 'all', page: filters.page, limit: filters.limit };
    Object.keys(p).forEach((k) => { if (p[k] === '' || p[k] == null) delete p[k]; });
    return p;
  }, [filters]);

  useEffect(() => {
    setLoading(true);
    movementsAPI.getInventoryMovements(params())
      .then((r) => setData(r.data))
      .catch((e) => toast.error(e.response?.data?.message || 'No se pudieron cargar los movimientos'))
      .finally(() => setLoading(false));
  }, [params]);

  const doExport = async () => {
    setExporting(true);
    try { await movementsAPI.exportInventoryReport('movements', { ...params(), page: undefined, limit: undefined }); } catch { toast.error('No se pudo exportar'); } finally { setExporting(false); }
  };
  const t = data?.totals;

  return (
    <div className="space-y-4">
      <Filters filters={filters} setFilters={setFilters} catalogs={catalogs} extra={(set) => (
        <>
          <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Tipo
            <select value={filters.group} onChange={(e) => set({ group: e.target.value })} className={inputCls}>
              {GROUP_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-gray-600 dark:text-gray-300">Dirección
            <select value={filters.direction} onChange={(e) => set({ direction: e.target.value })} className={inputCls}>
              <option value="">Entradas y salidas</option><option value="in">Solo entradas</option><option value="out">Solo salidas</option>
            </select>
          </label>
        </>
      )} />

      <div className="bg-white dark:bg-graphite border border-gray-200 dark:border-white/10 rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b border-gray-100 dark:border-white/10">
          {t ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {t.count} movimientos · Entradas {qty(t.in_qty)} und ({money(t.in_value)}) · Salidas {qty(t.out_qty)} und ({money(t.out_value)})
            </p>
          ) : <span />}
          <button onClick={doExport} disabled={exporting || !t?.count}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700 disabled:opacity-60">
            {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Exportar a Excel
          </button>
        </div>
        {data?.pagination?.total > 0 && (
          <Pagination variant="top" className="px-3 py-2 border-b border-gray-100 dark:border-white/10"
            currentPage={filters.page} totalPages={data.pagination.pages} onPageChange={(p) => setFilters({ ...filters, page: p })}
            totalItems={data.pagination.total} pageSize={filters.limit} onPageSizeChange={(n) => setFilters({ ...filters, limit: n, page: 1 })} />
        )}
        {loading && !data ? (
          <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gray-400" /></div>
        ) : !data?.rows?.length ? (
          <div className="text-center py-12 text-gray-400 text-sm">Sin movimientos con esos filtros.</div>
        ) : (
          <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 dark:bg-graphite-2">
                <tr>{['Fecha', 'Tipo', 'Documento', 'Producto', 'Bodega', 'Entrada', 'Salida', 'Costo unit.', 'Valor', 'Stock', 'Usuario'].map((h, i) => (
                  <th key={h} className={`px-2 py-2 text-xs font-medium text-gray-500 uppercase whitespace-nowrap ${i >= 5 && i <= 9 ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                {data.rows.map((m) => (
                  <tr key={m.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                    <td className="px-2 py-1.5 whitespace-nowrap">{m.date}<span className="block text-[11px] text-gray-400">{m.movement_number}</span></td>
                    <td className="px-2 py-1.5 whitespace-nowrap">{m.reason_label}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap text-xs text-gray-600 dark:text-gray-300 max-w-[200px] truncate" title={m.document || ''}>{m.document || '—'}</td>
                    <td className="px-2 py-1.5 min-w-[220px]">
                      <button onClick={() => onOpenProduct({ id: m.product_id, sku: m.sku, name: m.product_name })} className="text-left hover:text-blue-600 hover:underline">{m.product_name}</button>
                      <span className="block text-[11px] text-gray-400">{m.sku}</span>
                    </td>
                    <td className="px-2 py-1.5 whitespace-nowrap text-gray-500 text-xs max-w-[160px] truncate" title={m.warehouse || ''}>{m.warehouse || '—'}</td>
                    <td className="px-2 py-1.5 text-right text-green-700">{m.direction === 'in' ? qty(m.quantity) : ''}</td>
                    <td className="px-2 py-1.5 text-right text-red-600">{m.direction === 'out' ? qty(m.quantity) : ''}</td>
                    <td className="px-2 py-1.5 text-right text-gray-500">{money(m.unit_cost)}</td>
                    <td className="px-2 py-1.5 text-right">{money(m.direction === 'out' ? -m.total_cost : m.total_cost)}</td>
                    <td className="px-2 py-1.5 text-right text-gray-500 whitespace-nowrap">{m.new_stock != null ? qty(m.new_stock) : '—'}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap text-gray-500">{m.user_name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data?.pagination?.total > 0 && (
          <div className="p-3 border-t border-gray-100 dark:border-white/10">
            <Pagination currentPage={filters.page} totalPages={data.pagination.pages} onPageChange={(p) => setFilters({ ...filters, page: p })}
              totalItems={data.pagination.total} pageSize={filters.limit} onPageSizeChange={(n) => setFilters({ ...filters, limit: n, page: 1 })} />
          </div>
        )}
      </div>
    </div>
  );
}

function ProductTab({ productId, setSearchParams, searchParams }) {
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (!productId || search) return;
    productsAPI.getById(productId)
      .then((r) => { const p = r?.data || r; if (p?.name) setSearch(`${p.sku ? `${p.sku} - ` : ''}${p.name}`); })
      .catch(() => {});
  }, [productId]); // eslint-disable-line react-hooks/exhaustive-deps
  const setProduct = (id) => {
    const params = new URLSearchParams(searchParams);
    if (id) params.set('product', id); else params.delete('product');
    setSearchParams(params);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="max-w-xl flex-1 min-w-[260px]">
          <ProductSearchInput
            value={search}
            onChange={setSearch}
            onSelect={(p) => { setSearch(`${p.sku ? `${p.sku} - ` : ''}${p.name}`); setProduct(p.id); }}
            onClear={() => { setSearch(''); setProduct(null); }}
            hasSelection={!!productId}
            show={{ stock: true, cost: true }}
            autoFocus={!productId}
          />
        </div>
        {productId && <Link to={`/products/${productId}`} className="text-sm text-blue-600 hover:underline">Ver ficha del producto</Link>}
      </div>
      {productId ? (
        <KardexView key={productId} productId={productId} />
      ) : (
        <div className="rounded-xl border border-dashed border-gray-300 dark:border-white/10 bg-white dark:bg-graphite p-10 text-center text-gray-500">
          Busca un producto por código o nombre para ver su kardex, o ábrelo desde el Kardex general.
        </div>
      )}
    </div>
  );
}

export default function KardexPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const productId = searchParams.get('product') || '';
  const tabParam = searchParams.get('tab');
  const tab = ['general', 'movements', 'product'].includes(tabParam) ? tabParam : (productId ? 'product' : 'general');
  const catalogs = useCatalogs();
  const today = localToday();
  const [filters, setFilters] = useState({
    from: `${today.slice(0, 4)}-01-01`, to: today, warehouse_id: '', category_id: '', brand: '', search: '',
    stock: 'all', status: 'active', only_moved: false, group: '', direction: '', sort_by: 'name', sort_order: 'ASC', page: 1, limit: getPreferredPageSize(),
  });

  const changeTab = (next) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    setSearchParams(params);
    setFilters((f) => ({ ...f, page: 1 }));
  };
  const openProduct = (p) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', 'product');
    params.set('product', p.id);
    setSearchParams(params);
  };

  return (
    <Layout>
      <div className="p-4 sm:p-6 max-w-[1400px] mx-auto space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Kardex de inventario</h1>
          <p className="text-sm text-gray-500">Entradas, salidas y saldos valorizados a costo promedio ponderado: de todo el inventario, movimiento por movimiento o por referencia.</p>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-white/10">
          {[['general', 'Kardex general'], ['movements', 'Movimientos'], ['product', 'Por referencia']].map(([key, label]) => (
            <button key={key} onClick={() => changeTab(key)}
              className={`px-4 py-2 -mb-px text-sm font-medium border-b-2 ${tab === key ? 'border-blue-600 text-blue-700 dark:text-blue-300' : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'}`}>
              {label}
            </button>
          ))}
        </div>

        {tab === 'general' && <GeneralTab filters={filters} setFilters={setFilters} catalogs={catalogs} onOpenProduct={openProduct} />}
        {tab === 'movements' && <MovementsTab filters={filters} setFilters={setFilters} catalogs={catalogs} onOpenProduct={openProduct} />}
        {tab === 'product' && <ProductTab productId={productId} searchParams={searchParams} setSearchParams={setSearchParams} />}
      </div>
    </Layout>
  );
}
