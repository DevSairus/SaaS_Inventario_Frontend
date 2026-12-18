// Pendientes por facturar de un cliente: OT listas sin documento y remisiones
// del mes sin facturar. Se marcan las que van juntas y se emite UNA factura
// electrónica (POST /sales/bill-pending: cada OT se cierra con remisión y
// todo se agrupa). Lo usan el aviso antes de facturar (OT / venta), la
// selección del listado de OT y la página "Pendientes por facturar".
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import salesApi from '../../api/sales';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { confirmDialog } from '../../utils/dialogs';

const keyOf = (kind, id) => `${kind}:${id}`;
export const STATUS_LABELS = { recibido: 'Recibida', en_proceso: 'En proceso', en_espera: 'En espera' };

export function technicianWarningFor(docs) {
  const names = [...new Set(docs.map((d) => d.technician_name || null))];
  if (names.length <= 1) return null;
  return `Documentos de técnicos distintos (${names.map((n) => n || 'sin técnico').join(', ')}). Las comisiones no cambian: se liquidan por cada OT o remisión.`;
}

// Pendientes facturables del cliente aparte de los excluidos (la OT o venta
// que se está cerrando) y sus OT aún en trabajo. null si no hay nada o la
// agrupación no aplica.
// allowDisabled: avisar aunque la empresa no pueda agrupar (feature apagada o
// remisiones ocultas) -- el aviso dice por qué y deja esperar a las OT abiertas.
export async function fetchOtherPending(customerId, { excludeWorkOrderId, excludeSaleId, allowDisabled = false } = {}) {
  if (!customerId) return null;
  try {
    const { data } = await salesApi.pendingBilling(customerId);
    const pending = data?.data;
    if (!pending) return null;
    const disabledReason = pending.enabled ? null : (pending.disabled_reason || 'feature_off');
    if (disabledReason && !allowDisabled) return null;
    const others = [
      ...pending.work_orders.filter((o) => (disabledReason || o.eligible) && o.id !== excludeWorkOrderId),
      ...(disabledReason ? [] : pending.remisiones.filter((r) => r.eligible && r.id !== excludeSaleId)),
    ];
    // OT del cliente todavía en trabajo: no se facturan aún, pero se puede esperar.
    const open = (pending.open_work_orders || []).filter((o) => o.id !== excludeWorkOrderId);
    return others.length || open.length ? { pending, others, open, disabledReason } : null;
  } catch {
    return null; // el aviso es una ayuda: si falla, se factura como siempre
  }
}

function Row({ checked, disabled, onToggle, title, subtitle, amount, reasons }) {
  return (
    <label className={`flex items-start gap-3 px-3 py-2 rounded-lg border ${checked ? 'border-blue-300 bg-blue-50/60 dark:bg-blue-900/20 dark:border-blue-700/50' : 'border-gray-200 dark:border-white/10'} ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5'}`}>
      <input type="checkbox" className="mt-1" checked={checked} disabled={disabled} onChange={onToggle} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-sm text-gray-900 dark:text-gray-100">{title}</span>
          <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{formatCurrency(amount)}</span>
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-400">{subtitle}</div>
        {reasons?.length > 0 && <div className="text-xs text-red-600 dark:text-red-400 mt-0.5">{reasons.join('. ')}</div>}
      </div>
    </label>
  );
}

export default function PendingBillingPanel({ customerId, preselect = {}, selectAllEligible = false, onBilled, onCancel, creditDays, initialPickedUp = false }) {
  const [pending, setPending] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(new Set());
  const [notes, setNotes] = useState('');
  const [billing, setBilling] = useState(false);
  // ¿Los vehículos se retiran ya? Si no, sus OT quedan "Por retirar".
  const [pickedUp, setPickedUp] = useState(initialPickedUp);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await salesApi.pendingBilling(customerId);
      const p = data.data;
      setPending(p);
      const initial = new Set();
      const want = (kind, doc) => doc.eligible && (selectAllEligible
        || (kind === 'wo' ? preselect.workOrderIds : preselect.saleIds)?.includes(doc.id));
      p.work_orders.forEach((o) => want('wo', o) && initial.add(keyOf('wo', o.id)));
      p.remisiones.forEach((r) => want('rem', r) && initial.add(keyOf('rem', r.id)));
      setSelected(initial);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudieron cargar los pendientes');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { if (customerId) load(); }, [customerId]);

  const docs = useMemo(() => {
    if (!pending) return [];
    return [
      ...pending.work_orders.map((o) => ({ ...o, kind: 'wo', key: keyOf('wo', o.id) })),
      ...pending.remisiones.map((r) => ({ ...r, kind: 'rem', key: keyOf('rem', r.id) })),
    ];
  }, [pending]);
  const chosen = docs.filter((d) => selected.has(d.key));
  const total = chosen.reduce((s, d) => s + Number(d.total_amount || 0), 0);
  const branchMismatch = new Set(chosen.map((d) => d.branch_id || null)).size > 1;
  const techWarning = technicianWarningFor(chosen);

  const toggle = (key) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  const handleBill = async () => {
    const ok = await confirmDialog(
      `Se emitirá UNA factura electrónica por ${formatCurrency(total)} con ${chosen.length} documentos de ${pending.customer.name}.`
      + `${chosen.some((d) => d.kind === 'wo') ? ` Las OT seleccionadas se cierran con remisión y quedan ${pickedUp ? 'entregadas' : 'por retirar'}.` : ''}`
      + `${techWarning ? `\n\n${techWarning}` : ''}`,
      { title: 'Facturar en una sola factura', confirmText: 'Emitir factura' },
    );
    if (!ok) return;
    setBilling(true);
    try {
      const { data } = await salesApi.billPending({
        workOrderIds: chosen.filter((d) => d.kind === 'wo').map((d) => d.id),
        saleIds: chosen.filter((d) => d.kind === 'rem').map((d) => d.id),
        notes,
        creditDays,
        vehiclePickedUp: pickedUp,
      });
      toast.success(data.message || 'Factura creada', { duration: 6000 });
      onBilled?.(data.data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo emitir la factura', { duration: 10000 });
      // Si alguna OT alcanzó a cerrarse, la lista cambió.
      if (e.response?.data?.created_remisiones?.length) load();
    } finally {
      setBilling(false);
    }
  };

  if (loading) return <div className="py-10 text-center text-sm text-gray-400">Cargando pendientes...</div>;
  if (!pending) return null;
  if (!pending.enabled) {
    return (
      <div className="text-sm text-gray-600 dark:text-gray-300">
        La facturación de varias remisiones en una factura no está habilitada para esta empresa
        (Ajustes → Facturar remisiones), o las remisiones están ocultas.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-sm text-gray-600 dark:text-gray-300">
        Cliente: <span className="font-semibold text-gray-900 dark:text-gray-100">{pending.customer.name}</span>
        {pending.customer.tax_id && <span className="text-gray-400"> · {pending.customer.tax_id}</span>}
      </div>

      {docs.length === 0 && <div className="text-sm text-gray-500">Este cliente no tiene OT ni remisiones pendientes por facturar.</div>}

      {pending.work_orders.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">Órdenes de trabajo listas sin documento</h4>
          <div className="space-y-1.5">
            {docs.filter((d) => d.kind === 'wo').map((o) => (
              <Row key={o.key} checked={selected.has(o.key)} disabled={!o.eligible} onToggle={() => toggle(o.key)}
                title={`${o.order_number}${o.vehicle_plate ? ` · ${o.vehicle_plate}` : ''}`}
                subtitle={[{ listo: 'Lista', por_retirar: 'Por retirar' }[o.status] || 'Entregada', o.technician_name && `Técnico: ${o.technician_name}`, Number(o.paid_amount) > 0 && `Abonado ${formatCurrency(o.paid_amount)}`].filter(Boolean).join(' · ')}
                amount={o.total_amount} reasons={o.reasons} />
            ))}
          </div>
        </div>
      )}

      {pending.remisiones.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">Remisiones del mes sin facturar</h4>
          <div className="space-y-1.5">
            {docs.filter((d) => d.kind === 'rem').map((r) => (
              <Row key={r.key} checked={selected.has(r.key)} disabled={!r.eligible} onToggle={() => toggle(r.key)}
                title={`${r.sale_number}${r.vehicle_plate ? ` · ${r.vehicle_plate}` : ''}`}
                subtitle={[formatDate(r.sale_date), r.technician_name && `Técnico: ${r.technician_name}`, Number(r.paid_amount) > 0 && `Pagado ${formatCurrency(r.paid_amount)}`].filter(Boolean).join(' · ')}
                amount={r.total_amount} reasons={r.reasons} />
            ))}
          </div>
        </div>
      )}

      {pending.open_work_orders?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">OT en curso (todavía no se pueden facturar)</h4>
          <ul className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
            {pending.open_work_orders.map((o) => (
              <li key={o.id}>{o.order_number}{o.vehicle_plate ? ` · ${o.vehicle_plate}` : ''} · {STATUS_LABELS[o.status] || o.status} · {formatCurrency(o.total_amount)}</li>
            ))}
          </ul>
        </div>
      )}

      {docs.length > 0 && (
        <>
          <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
            placeholder="Nota para la factura (opcional)"
            className="w-full rounded-lg border border-gray-300 dark:border-white/10 dark:bg-white/5 px-3 py-2 text-sm" />
          {chosen.some((d) => d.kind === 'wo' && d.status !== 'entregado') && (
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="checkbox" checked={pickedUp} onChange={(e) => setPickedUp(e.target.checked)} />
              El cliente retira los vehículos ahora <span className="text-xs text-gray-500">(si no, las OT quedan Por retirar)</span>
            </label>
          )}
          {techWarning && <div className="text-xs rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300 px-3 py-2">{techWarning}</div>}
          {branchMismatch && <div className="text-xs rounded-lg bg-red-50 text-red-700 px-3 py-2">Los documentos seleccionados son de sedes distintas: solo se pueden agrupar los de una misma sede.</div>}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-sm text-gray-600 dark:text-gray-300">
              {chosen.length} seleccionado{chosen.length !== 1 ? 's' : ''} · <span className="font-semibold">{formatCurrency(total)}</span>
            </div>
            <div className="flex gap-2">
              {onCancel && (
                <button type="button" onClick={onCancel} className="px-4 py-2 rounded-lg text-sm border border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5">
                  Cancelar
                </button>
              )}
              <button type="button" onClick={handleBill} disabled={billing || chosen.length < 2 || branchMismatch}
                title={chosen.length < 2 ? 'Selecciona al menos dos documentos' : undefined}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">
                {billing ? 'Facturando...' : `Facturar ${chosen.length} en una factura`}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
