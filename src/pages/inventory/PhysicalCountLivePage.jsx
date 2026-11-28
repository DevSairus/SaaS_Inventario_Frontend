// pages/inventory/PhysicalCountLivePage.jsx
//
// Inventario físico EN LÍNEA: se buscan (o escanean) los productos y se va
// registrando lo contado, en uno o varios días y por varias personas. Al
// terminar, quien tenga permiso revisa las diferencias y genera los ajustes.
// La diferencia de cada línea es conteo − stock al momento de contarla
// (backend: services/inventory/physicalCountLive.service.js).
import { confirmDialog } from '../../utils/dialogs';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Barcode, Check, Loader2, Pencil, RefreshCw, Search, Trash2, X } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import ProductSearchInput from '../../components/common/ProductSearchInput';
import { physicalCountsAPI } from '../../api/physicalCounts';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { getPreferredPageSize } from '../../utils/pageSize';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const qty = (v) => (v == null ? '—' : Number(v).toLocaleString('es-CO', { maximumFractionDigits: 4 }));
const inputCls = 'border border-gray-300 dark:border-white/10 rounded-lg px-3 py-2 text-sm dark:bg-graphite-2 dark:text-gray-100';
const STATUS = { open: ['Abierto', 'bg-yellow-100 text-yellow-800'], applied: ['Aplicado', 'bg-green-100 text-green-800'], cancelled: ['Cancelado', 'bg-red-100 text-red-800'] };
const diffCls = (d) => (d > 0 ? 'text-green-700' : d < 0 ? 'text-red-600' : 'text-gray-400');

export default function PhysicalCountLivePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const can = usePermissions();
  const canCount = can('inventory.physical_counts.create');
  const canApprove = can('inventory.physical_counts.approve');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      const r = await physicalCountsAPI.getLive(id);
      setData(r.data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo cargar el conteo');
    } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const count = data?.count;
  const isOpen = count?.status === 'open';
  const showSystem = !!data?.show_system;
  const items = data?.items || [];
  const byProduct = useMemo(() => new Map(items.map((i) => [i.product_id, i])), [items]);

  // ── Captura ──
  const [mode, setMode] = useState('search'); // 'search' | 'scan'
  const [searchText, setSearchText] = useState('');
  const [picked, setPicked] = useState(null);
  const [countQty, setCountQty] = useState('');
  const [addMode, setAddMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastId, setLastId] = useState(null);
  const qtyRef = useRef(null);
  const scanRef = useRef(null);
  const [scanCode, setScanCode] = useState('');
  const [scanQty, setScanQty] = useState('1');

  const pickedLine = picked ? byProduct.get(picked.id) : null;
  const onPick = (p) => {
    setPicked(p);
    setSearchText(`${p.sku} — ${p.name}`);
    setCountQty('');
    setAddMode(false);
    setTimeout(() => qtyRef.current?.focus(), 50);
  };
  const resetPick = () => { setPicked(null); setSearchText(''); setCountQty(''); };

  const record = async (payload, okMsg) => {
    setSaving(true);
    try {
      const r = await physicalCountsAPI.recordLive(id, payload);
      setLastId(r.data.product_id);
      toast.success(okMsg(r.data), { duration: 1500 });
      await load();
      return true;
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo registrar');
      return false;
    } finally { setSaving(false); }
  };

  const savePicked = async (e) => {
    e?.preventDefault();
    if (!picked) return;
    if (countQty === '' || !Number.isFinite(Number(countQty))) { toast.error('Escribe la cantidad contada'); return; }
    const ok = await record(
      { product_id: picked.id, quantity: Number(countQty), mode: addMode ? 'add' : 'set' },
      (d) => `${d.sku}: ${qty(d.counted_qty)} contado(s)`,
    );
    if (ok) resetPick();
  };

  const saveScan = async (e) => {
    e?.preventDefault();
    const code = scanCode.trim();
    if (!code) return;
    const ok = await record(
      { code, quantity: Number(scanQty) || 1, mode: 'add' },
      (d) => `${d.sku} ${d.name}: ${qty(d.counted_qty)}`,
    );
    setScanCode('');
    if (!ok) scanRef.current?.select();
    scanRef.current?.focus();
  };

  // ── Líneas ──
  const [filter, setFilter] = useState('');
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(getPreferredPageSize);
  const filtered = useMemo(() => {
    const words = filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((i) => (!onlyDiff || (i.diff_qty || 0) !== 0)
      && words.every((w) => `${i.sku} ${i.name} ${i.barcode || ''}`.toLowerCase().includes(w)));
  }, [items, filter, onlyDiff]);
  useEffect(() => { setPage(1); }, [filter, onlyDiff]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const pagerProps = {
    currentPage: page, totalPages: pages, onPageChange: setPage, totalItems: filtered.length, pageSize,
    onPageSizeChange: (n) => { setPageSize(n); setPage(1); },
  };

  const [editing, setEditing] = useState(null); // { id, product_id, value }
  const saveEdit = async () => {
    if (!editing || editing.value === '' || !Number.isFinite(Number(editing.value))) return;
    const ok = await record({ product_id: editing.product_id, quantity: Number(editing.value), mode: 'set' }, (d) => `${d.sku}: ${qty(d.counted_qty)}`);
    if (ok) setEditing(null);
  };
  const removeLine = async (i) => {
    if (!(await confirmDialog(`${i.sku} — ${i.name}`, { title: '¿Quitar del conteo?', confirmText: 'Quitar', tone: 'danger' }))) return;
    try { await physicalCountsAPI.removeLiveItem(id, i.id); await load(); } catch (e) { toast.error(e.response?.data?.message || 'No se pudo quitar'); }
  };

  // ── Revisión y aplicación ──
  const [reviewOpen, setReviewOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState(null);
  const diffs = items.filter((i) => (i.diff_qty || 0) !== 0);
  const s = data?.summary;
  const apply = async () => {
    if (!(await confirmDialog('Se generarán los ajustes de inventario con las diferencias contadas y el conteo quedará cerrado.', { title: 'Generar ajustes', confirmText: 'Generar ajustes' }))) return;
    setApplying(true);
    try {
      const r = await physicalCountsAPI.applyLive(id);
      setResult(r.data);
      toast.success('Conteo aplicado. Inventario ajustado.');
      await load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo aplicar el conteo');
    } finally { setApplying(false); }
  };
  const cancel = async () => {
    if (!(await confirmDialog('Lo contado no se aplicará al inventario.', { title: '¿Cancelar este conteo?', confirmText: 'Cancelar conteo', cancelText: 'Volver', tone: 'danger' }))) return;
    try { await physicalCountsAPI.cancelLive(id); toast.success('Conteo cancelado'); await load(); } catch (e) { toast.error(e.response?.data?.message || 'No se pudo cancelar'); }
  };

  if (loading) return <Layout><div className="p-10 text-center"><Loader2 className="w-6 h-6 animate-spin inline text-gray-400" /></div></Layout>;
  if (!count) return <Layout><div className="p-10 text-center text-gray-500">Conteo no encontrado</div></Layout>;
  const [statusLabel, statusCls] = STATUS[count.status] || [count.status, 'bg-gray-100 text-gray-700'];

  return (
    <Layout>
      <div className="space-y-4 max-w-6xl mx-auto">
        {/* Encabezado */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <button type="button" onClick={() => navigate('/inventory/physical-counts')} className="text-sm text-gray-500 hover:text-gray-700 inline-flex items-center gap-1 mb-1">
              <ArrowLeft className="w-4 h-4" /> Inventario físico
            </button>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex flex-wrap items-center gap-2">
              {count.count_number}
              <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${statusCls}`}>{statusLabel}</span>
              {count.blind && <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-700">Ciego</span>}
            </h1>
            <p className="text-sm text-gray-500">
              Conteo en línea · {count.warehouse?.name || 'Bodega por defecto'} · iniciado {formatDateTime(count.generated_at)}
              {count.notes ? ` · ${count.notes}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={load} className="px-3 py-2 rounded-lg border border-gray-300 dark:border-white/10 text-sm inline-flex items-center gap-1.5 text-gray-700 dark:text-gray-200">
              <RefreshCw className="w-4 h-4" /> Actualizar
            </button>
            {isOpen && canCount && (
              <button type="button" onClick={cancel} className="px-3 py-2 rounded-lg border border-red-300 text-red-600 text-sm hover:bg-red-50">Cancelar conteo</button>
            )}
            {isOpen && canApprove && (
              <button type="button" onClick={() => setReviewOpen(true)} disabled={!items.length}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">
                Revisar y generar ajuste
              </button>
            )}
          </div>
        </div>

        {count.status === 'applied' && (
          <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-sm text-green-800">
            Aplicado el {formatDateTime(count.applied_at)}.
            {count.entry_adjustment && <> Ajuste de entrada <b>{count.entry_adjustment.adjustment_number}</b>.</>}
            {count.exit_adjustment && <> Ajuste de salida <b>{count.exit_adjustment.adjustment_number}</b>.</>}
            {!count.entry_adjustment && !count.exit_adjustment && ' Sin diferencias: no se generaron ajustes.'}
          </div>
        )}

        {/* Captura */}
        {isOpen && canCount && (
          <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-4 space-y-3">
            <div className="flex gap-2">
              {[['search', 'Buscar producto', Search], ['scan', 'Escáner / código', Barcode]].map(([k, label, Icon]) => (
                <button key={k} type="button" onClick={() => { setMode(k); if (k === 'scan') setTimeout(() => scanRef.current?.focus(), 50); }}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 ${mode === k ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-200'}`}>
                  <Icon className="w-4 h-4" /> {label}
                </button>
              ))}
            </div>

            {mode === 'search' ? (
              <form onSubmit={savePicked} className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-start">
                <div className="space-y-1">
                  <ProductSearchInput
                    value={searchText}
                    onChange={(t) => { setSearchText(t); if (picked) setPicked(null); }}
                    onSelect={onPick}
                    onClear={resetPick}
                    hasSelection={!!picked}
                    show={showSystem ? { stock: true } : {}}
                    autoFocus
                    placeholder="Buscar por nombre, SKU o código de barras…"
                  />
                  {picked && (
                    <p className="text-xs text-gray-500">
                      {pickedLine ? <>Ya contado: <b>{qty(pickedLine.counted_qty)}</b>{pickedLine.counted_by_name ? ` (${pickedLine.counted_by_name})` : ''}. </> : 'Aún no contado. '}
                      {showSystem && <>Stock en sistema: <b>{qty(picked.current_stock)}</b> {picked.unit_of_measure || ''}</>}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input ref={qtyRef} type="number" step="any" min="0" inputMode="decimal" value={countQty} onChange={(e) => setCountQty(e.target.value)}
                    disabled={!picked} placeholder="Cantidad" className={`${inputCls} w-32 text-right`} />
                  {pickedLine && (
                    <label className="flex items-center gap-1.5 text-sm text-gray-700 dark:text-gray-300">
                      <input type="checkbox" checked={addMode} onChange={(e) => setAddMode(e.target.checked)} />
                      Sumar a lo ya contado
                    </label>
                  )}
                  <button type="submit" disabled={!picked || saving} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 inline-flex items-center gap-1.5">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Guardar
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={saveScan} className="flex flex-wrap items-center gap-2">
                <input ref={scanRef} value={scanCode} onChange={(e) => setScanCode(e.target.value)} autoFocus
                  placeholder="Escanea o escribe el código de barras / SKU y Enter" className={`${inputCls} flex-1 min-w-[240px]`} />
                <label className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
                  Cantidad por lectura
                  <input type="number" step="any" min="0" value={scanQty} onChange={(e) => setScanQty(e.target.value)} className={`${inputCls} w-20 text-right`} />
                </label>
                <button type="submit" disabled={saving || !scanCode.trim()} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold disabled:opacity-50">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Agregar'}
                </button>
                <p className="w-full text-xs text-gray-500">Cada lectura suma la cantidad al producto. Para corregir un total, edita la línea abajo.</p>
              </form>
            )}
          </div>
        )}

        {/* Resumen */}
        {s && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ['Productos contados', qty(s.lines), `${qty(s.counted_units)} und contadas`],
              ...(showSystem ? [
                ['Sobrantes', formatCurrency(s.surplus.value), `${s.surplus.products} ref. · ${qty(s.surplus.qty)} und`, 'text-green-700'],
                ['Faltantes', formatCurrency(s.shortage.value), `${s.shortage.products} ref. · ${qty(s.shortage.qty)} und`, 'text-red-600'],
                ['Sin diferencia', qty(s.matches), 'coinciden con el sistema'],
              ] : [['Conteo ciego', '—', 'las diferencias las ve quien aplica']]),
            ].map(([label, value, sub, tone]) => (
              <div key={label} className="bg-white dark:bg-graphite border border-gray-200 dark:border-white/10 rounded-xl p-3">
                <p className="text-xs text-gray-500">{label}</p>
                <p className={`text-lg font-bold ${tone || 'text-gray-900 dark:text-gray-100'}`}>{value}</p>
                <p className="text-xs text-gray-400">{sub}</p>
              </div>
            ))}
          </div>
        )}

        {/* Líneas contadas */}
        <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-white/10">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar lo contado…" className={`${inputCls} w-full pl-9`} />
            </div>
            {showSystem && (
              <label className="text-sm text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} /> Solo con diferencia
              </label>
            )}
          </div>
          {filtered.length > 0 && <Pagination variant="top" className="px-4 py-2 border-b border-gray-100 dark:border-white/10" {...pagerProps} />}
          {filtered.length === 0 ? (
            <p className="p-8 text-center text-gray-500 text-sm">{items.length ? 'Ninguna línea coincide con el filtro.' : 'Aún no hay productos contados. Búscalos o escanéalos arriba.'}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 dark:bg-graphite-2 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-2 text-left">Producto</th>
                    <th className="px-3 py-2 text-right">Contado</th>
                    {showSystem && <>
                      <th className="px-3 py-2 text-right" title="Stock en el sistema cuando se contó">Sistema al contar</th>
                      <th className="px-3 py-2 text-right">Diferencia</th>
                      <th className="px-3 py-2 text-right">Valor dif.</th>
                    </>}
                    <th className="px-3 py-2 text-left">Contado por</th>
                    {isOpen && canCount && <th className="px-3 py-2" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {pageRows.map((i) => (
                    <tr key={i.id} className={lastId === i.product_id ? 'bg-indigo-50/60 dark:bg-indigo-500/10' : ''}>
                      <td className="px-3 py-2 min-w-[240px]">
                        <div className="font-medium text-gray-900 dark:text-gray-100">{i.name}</div>
                        <div className="text-xs text-gray-500">{i.sku}{i.barcode && i.barcode !== i.sku ? ` · ${i.barcode}` : ''}</div>
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {editing?.id === i.id ? (
                          <span className="inline-flex items-center gap-1">
                            <input type="number" step="any" min="0" autoFocus value={editing.value}
                              onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                              onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditing(null); }}
                              className={`${inputCls} w-24 text-right py-1`} />
                            <button type="button" onClick={saveEdit} className="text-green-600"><Check className="w-4 h-4" /></button>
                            <button type="button" onClick={() => setEditing(null)} className="text-gray-400"><X className="w-4 h-4" /></button>
                          </span>
                        ) : <span className="font-semibold">{qty(i.counted_qty)}</span>}
                      </td>
                      {showSystem && <>
                        <td className="px-3 py-2 text-right text-gray-600">
                          {qty(i.system_qty)}
                          {i.moved_after_count && <div className="text-[11px] text-amber-600" title="El producto tuvo movimientos después de contarlo: se ajusta la diferencia del momento del conteo">hoy {qty(i.current_stock)} → queda {qty(i.stock_after_apply)}</div>}
                        </td>
                        <td className={`px-3 py-2 text-right font-semibold ${diffCls(i.diff_qty)}`}>{i.diff_qty > 0 ? '+' : ''}{qty(i.diff_qty)}</td>
                        <td className={`px-3 py-2 text-right ${diffCls(i.diff_qty)}`}>{i.diff_value ? formatCurrency(i.diff_value) : '—'}</td>
                      </>}
                      <td className="px-3 py-2 text-xs text-gray-500 whitespace-nowrap">
                        {i.counted_by_name || '—'}<div>{i.counted_at ? formatDateTime(i.counted_at) : ''}</div>
                      </td>
                      {isOpen && canCount && (
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <button type="button" title="Corregir cantidad" onClick={() => setEditing({ id: i.id, product_id: i.product_id, value: String(i.counted_qty) })} className="text-blue-600 hover:text-blue-800 mr-2"><Pencil className="w-4 h-4" /></button>
                          <button type="button" title="Quitar del conteo" onClick={() => removeLine(i)} className="text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {filtered.length > 0 && <Pagination className="px-4 py-3 border-t border-gray-100 dark:border-white/10" {...pagerProps} />}
        </div>
      </div>

      {/* Revisión antes de aplicar */}
      <Modal isOpen={reviewOpen} onClose={() => { setReviewOpen(false); setResult(null); }} title={`Revisar ${count.count_number}`} size="lg">
        {result ? (
          <div className="space-y-3 text-sm">
            <p className="text-green-700 font-semibold">Conteo aplicado. Inventario ajustado.</p>
            <ul className="list-disc pl-5 space-y-1">
              {result.entry_adjustment && <li>Ajuste de entrada <b>{result.entry_adjustment.adjustment_number}</b>: {result.surplus.products} ref., {qty(result.surplus.qty)} und, {formatCurrency(result.surplus.value)}</li>}
              {result.exit_adjustment && <li>Ajuste de salida <b>{result.exit_adjustment.adjustment_number}</b>: {result.shortage.products} ref., {qty(result.shortage.qty)} und, {formatCurrency(result.shortage.value)}</li>}
              {!result.entry_adjustment && !result.exit_adjustment && <li>Sin diferencias: no se generaron ajustes.</li>}
            </ul>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => navigate('/adjustments')} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700">Ver ajustes</button>
              <button type="button" onClick={() => { setReviewOpen(false); setResult(null); }} className="px-4 py-2 rounded-lg bg-indigo-600 text-white">Cerrar</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <p className="text-gray-600 dark:text-gray-300">
              Se ajustan solo los <b>{s?.lines}</b> productos contados; el resto del inventario no se toca. La diferencia de cada uno es lo contado menos el stock
              que tenía el sistema <b>cuando se contó</b>, así lo vendido o comprado después no se pierde.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="border border-green-200 bg-green-50 rounded-lg p-3">
                <p className="text-xs text-green-800">Entrada (sobrantes)</p>
                <p className="font-bold text-green-800">{formatCurrency(s?.surplus.value || 0)}</p>
                <p className="text-xs text-green-700">{s?.surplus.products} ref. · {qty(s?.surplus.qty)} und</p>
              </div>
              <div className="border border-red-200 bg-red-50 rounded-lg p-3">
                <p className="text-xs text-red-800">Salida (faltantes)</p>
                <p className="font-bold text-red-700">{formatCurrency(s?.shortage.value || 0)}</p>
                <p className="text-xs text-red-600">{s?.shortage.products} ref. · {qty(s?.shortage.qty)} und</p>
              </div>
            </div>
            {s?.moved_after_count > 0 && <p className="text-xs text-amber-700">{s.moved_after_count} producto(s) se movieron después de contarlos: el ajuste corrige la diferencia del momento del conteo.</p>}
            {s?.zero_cost > 0 && <p className="text-xs text-amber-700">{s.zero_cost} producto(s) con diferencia tienen costo promedio en 0: su ajuste no tendrá valor contable.</p>}
            {diffs.length > 0 ? (
              <div className="max-h-72 overflow-auto border border-gray-200 rounded-lg">
                <table className="min-w-full text-xs">
                  <thead className="bg-gray-50 sticky top-0 text-gray-500 uppercase">
                    <tr><th className="px-2 py-1.5 text-left">Producto</th><th className="px-2 py-1.5 text-right">Contado</th><th className="px-2 py-1.5 text-right">Sistema al contar</th><th className="px-2 py-1.5 text-right">Diferencia</th><th className="px-2 py-1.5 text-right">Valor</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {diffs.map((i) => (
                      <tr key={i.id}>
                        <td className="px-2 py-1.5"><span className="text-gray-400 mr-1">{i.sku}</span>{i.name}</td>
                        <td className="px-2 py-1.5 text-right">{qty(i.counted_qty)}</td>
                        <td className="px-2 py-1.5 text-right">{qty(i.system_qty)}</td>
                        <td className={`px-2 py-1.5 text-right font-semibold ${diffCls(i.diff_qty)}`}>{i.diff_qty > 0 ? '+' : ''}{qty(i.diff_qty)}</td>
                        <td className={`px-2 py-1.5 text-right ${diffCls(i.diff_qty)}`}>{formatCurrency(i.diff_value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-green-700">Todo lo contado coincide con el sistema: el conteo se cerrará sin ajustes.</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewOpen(false)} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700">Seguir contando</button>
              <button type="button" onClick={apply} disabled={applying} className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold disabled:opacity-50 inline-flex items-center gap-2">
                {applying && <Loader2 className="w-4 h-4 animate-spin" />} {diffs.length ? 'Generar ajustes y cerrar' : 'Cerrar conteo'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
