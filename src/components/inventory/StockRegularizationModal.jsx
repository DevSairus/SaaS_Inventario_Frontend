// components/inventory/StockRegularizationModal.jsx
//
// Regularización de saldos sin movimiento de soporte (Inventario → Kardex).
// Vista previa de lo que se registraría, aplicar y deshacer lotes anteriores.
// Backend: services/inventory/stockRegularization.service.js.
import { confirmDialog } from '../../utils/dialogs';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, Undo2 } from 'lucide-react';
import Modal from '../common/Modal';
import { movementsAPI } from '../../api/movements';
import { formatCurrency } from '../../utils/formatters';

const qty = (v) => Number(v || 0).toLocaleString('es-CO', { maximumFractionDigits: 4 });
const fmtDate = (d) => (d ? String(d).slice(0, 10) : '');

export default function StockRegularizationModal({ isOpen, onClose, preview, onChanged }) {
  const [busy, setBusy] = useState(null);
  if (!preview) return null;
  const t = preview.totals || {};
  const rows = preview.rows || [];
  const batches = preview.batches || [];

  const apply = async () => {
    if (!(await confirmDialog(`Se registrarán ${t.products} movimiento(s) de saldo inicial con fecha anterior a cada kardex. No cambia existencias ni contabilidad, y se puede deshacer.`, { title: 'Regularizar saldos', confirmText: 'Regularizar' }))) return;
    setBusy('apply');
    try {
      const r = await movementsAPI.applyStockRegularization();
      toast.success(`Regularización ${r.data.reference}: ${r.data.totals.products} referencia(s)`);
      await onChanged?.();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo regularizar');
    } finally { setBusy(null); }
  };

  const undo = async (b) => {
    if (!(await confirmDialog(`El kardex vuelve a mostrar esos saldos como "sin soporte".`, { title: `¿Deshacer la regularización ${b.reference} (${b.products} movimiento(s))?`, confirmText: 'Deshacer', tone: 'danger' }))) return;
    setBusy(b.batch_id);
    try {
      await movementsAPI.undoStockRegularization(b.batch_id);
      toast.success('Regularización deshecha');
      await onChanged?.();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo deshacer');
    } finally { setBusy(null); }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Regularizar saldos sin soporte" size="xl">
      <div className="space-y-4 text-sm">
        <div className="text-gray-600 dark:text-gray-300 space-y-1">
          <p>Estas referencias tienen existencia que ningún movimiento del kardex explica (stock cargado directo en la ficha, por ejemplo al migrar datos).</p>
          <p>Al regularizar se registra, por cada una, un movimiento de <b>Inventario inicial</b> (o <b>Ajuste salida</b> si el kardex tiene de más),
            en la bodega del producto y con fecha <b>anterior a su primer movimiento</b>, por la cantidad y el valor que faltan para que el kardex
            termine en la existencia y el costo promedio actuales.</p>
          <p className="text-gray-500">No cambia existencias ni costos y <b>no genera asientos contables</b>. Queda como un lote que se puede deshacer.</p>
        </div>

        {t.products > 0 ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                ['Referencias', qty(t.products), t.without_warehouse ? `${t.without_warehouse} sin bodega (se omiten)` : ''],
                ['Entradas (inventario inicial)', `${qty(t.in_qty)} und`, `${t.in_products} ref. · ${formatCurrency(t.in_value)}`],
                ['Salidas (ajuste)', `${qty(t.out_qty)} und`, `${t.out_products} ref. · ${formatCurrency(t.out_value)}`],
                ['Valor neto', formatCurrency((t.in_value || 0) - (t.out_value || 0)), 'ya incluido en el inventario'],
              ].map(([label, value, sub]) => (
                <div key={label} className="border border-gray-200 dark:border-white/10 rounded-lg p-3">
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="font-bold text-gray-900 dark:text-gray-100">{value}</p>
                  {sub && <p className="text-xs text-gray-400">{sub}</p>}
                </div>
              ))}
            </div>

            <div className="border border-gray-200 dark:border-white/10 rounded-lg overflow-auto max-h-80">
              <table className="min-w-full text-xs">
                <thead className="bg-gray-50 dark:bg-graphite-2 sticky top-0">
                  <tr>{['Referencia', 'Bodega', 'Fecha', 'Movimiento', 'Cantidad', 'Costo unit.', 'Valor', 'Stock actual'].map((h, i) => (
                    <th key={h} className={`px-2 py-2 font-medium text-gray-500 uppercase ${i > 3 ? 'text-right' : 'text-left'}`}>{h}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {rows.map((r) => (
                    <tr key={r.product_id}>
                      <td className="px-2 py-1.5 min-w-[220px]"><span className="text-gray-400 mr-1">{r.sku}</span>{r.name}</td>
                      <td className="px-2 py-1.5">{r.warehouse || <span className="text-red-600">Sin bodega</span>}</td>
                      <td className="px-2 py-1.5 whitespace-nowrap">{fmtDate(r.date)}</td>
                      <td className="px-2 py-1.5">{r.direction === 'in' ? 'Inventario inicial' : 'Ajuste salida'}</td>
                      <td className={`px-2 py-1.5 text-right ${r.direction === 'out' ? 'text-red-600' : ''}`}>{r.direction === 'out' ? '-' : ''}{qty(r.quantity)}</td>
                      <td className="px-2 py-1.5 text-right">{formatCurrency(r.unit_cost)}</td>
                      <td className="px-2 py-1.5 text-right">{formatCurrency(r.value)}</td>
                      <td className="px-2 py-1.5 text-right">{qty(r.current_stock)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {t.products > rows.length && (
                <p className="px-3 py-2 text-xs text-gray-500 border-t border-gray-100 dark:border-white/10">
                  Se muestran las {rows.length} de mayor valor; se regularizan las {qty(t.products)}.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/10 text-gray-700 dark:text-gray-200">Cerrar</button>
              <button type="button" onClick={apply} disabled={!!busy}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-2">
                {busy === 'apply' && <Loader2 className="w-4 h-4 animate-spin" />} Regularizar {qty(t.products)} referencia(s)
              </button>
            </div>
          </>
        ) : (
          <p className="text-green-700 dark:text-green-400">Todas las existencias tienen movimiento de soporte en el kardex.</p>
        )}

        {batches.length > 0 && (
          <div>
            <h4 className="font-semibold text-gray-800 dark:text-gray-100 mb-2">Regularizaciones anteriores</h4>
            <div className="border border-gray-200 dark:border-white/10 rounded-lg divide-y divide-gray-100 dark:divide-white/10">
              {batches.map((b) => (
                <div key={b.batch_id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                  <span className="font-medium">{b.reference}</span>
                  <span className="text-gray-500">{new Date(b.created_at).toLocaleString('es-CO')}</span>
                  <span className="text-gray-500">{b.user_name}</span>
                  <span>{qty(b.products)} ref. · {qty(b.net_qty)} und · {formatCurrency(b.net_value)}</span>
                  <button type="button" onClick={() => undo(b)} disabled={!!busy}
                    className="ml-auto inline-flex items-center gap-1 text-red-600 hover:underline disabled:opacity-50">
                    {busy === b.batch_id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Undo2 className="w-4 h-4" />} Deshacer
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
