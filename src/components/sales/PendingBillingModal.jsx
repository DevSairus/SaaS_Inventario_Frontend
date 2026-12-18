// Modal con el panel de pendientes por facturar, y el aviso previo que sale
// al ir a emitir una factura cuando el cliente tiene otras OT listas o
// remisiones del mes sin facturar.
import Modal from '../common/Modal';
import PendingBillingPanel, { STATUS_LABELS } from './PendingBillingPanel';
import { formatCurrency } from '../../utils/formatters';

export default function PendingBillingModal({ open, customerId, preselect, selectAllEligible, creditDays, initialPickedUp, onClose, onBilled }) {
  return (
    <Modal isOpen={open} onClose={onClose} title="Facturar en una sola factura" size="lg">
      {open && (
        <PendingBillingPanel
          customerId={customerId}
          preselect={preselect}
          selectAllEligible={selectAllEligible}
          creditDays={creditDays}
          initialPickedUp={initialPickedUp}
          onCancel={onClose}
          onBilled={onBilled}
        />
      )}
    </Modal>
  );
}

// choices: [{ key, label, description, primary? }]
// others = OT listas / remisiones facturables; openOrders = OT aún en trabajo.
const DISABLED_TEXT = {
  feature_off: 'Para emitir una sola factura con varias OT o remisiones, un administrador debe activar «Permitir facturar remisiones» en Configuración de la empresa.',
  remisiones_hidden: 'Esta empresa tiene ocultas las remisiones, por eso no se pueden agrupar en una factura. Esa opción solo la puede desactivar soporte.',
};

export function PendingBillingNotice({ open, others = [], openOrders = [], customerName, choices, onChoose, onClose, disabledReason = null }) {
  const workOrders = others.filter((d) => d.order_number);
  const remisiones = others.filter((d) => d.sale_number);
  const total = others.reduce((s, d) => s + Number(d.total_amount || 0), 0);
  const who = customerName ? <span className="font-semibold">{customerName}</span> : 'El cliente';
  const parts = [
    workOrders.length > 0 && `${workOrders.length} OT lista${workOrders.length !== 1 ? 's' : ''} sin documento`,
    remisiones.length > 0 && `${remisiones.length} remisi${remisiones.length !== 1 ? 'ones' : 'ón'} del mes sin facturar`,
  ].filter(Boolean);
  const canGroup = !disabledReason;
  return (
    <Modal isOpen={open} onClose={onClose} title="Este cliente tiene más documentos por facturar" size="sm">
      <div className="space-y-4">
        {others.length > 0 && (
          <div>
            <p className="text-sm text-gray-700 dark:text-gray-300">
              {who} tiene {parts.join(' y ')} ({formatCurrency(total)}).{canGroup ? ' Puede emitir una sola factura con todo.' : ''}
            </p>
            <ul className="mt-2 text-xs text-gray-500 dark:text-gray-400 list-disc pl-5 max-h-32 overflow-y-auto">
              {others.map((d) => (
                <li key={d.id}>{d.order_number || d.sale_number}{d.vehicle_plate ? ` · ${d.vehicle_plate}` : ''} · {formatCurrency(d.total_amount)}</li>
              ))}
            </ul>
          </div>
        )}
        {openOrders.length > 0 && (
          <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 px-3 py-2">
            <p className="text-sm text-amber-900 dark:text-amber-200">
              {others.length > 0 ? 'Además tiene' : <>{who} tiene</>} {openOrders.length} OT todavía en trabajo.{canGroup ? ' Si espera a que estén listas, puede facturarlas todas juntas.' : ''}
            </p>
            <ul className="mt-1 text-xs text-amber-800 dark:text-amber-300 list-disc pl-5 max-h-24 overflow-y-auto">
              {openOrders.map((o) => (
                <li key={o.id}>{o.order_number}{o.vehicle_plate ? ` · ${o.vehicle_plate}` : ''} · {STATUS_LABELS[o.status] || o.status}</li>
              ))}
            </ul>
          </div>
        )}
        {disabledReason && (
          <p className="text-xs rounded-lg bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 px-3 py-2">
            {DISABLED_TEXT[disabledReason] || DISABLED_TEXT.feature_off}
          </p>
        )}
        <div className="space-y-2">
          {choices.map((c) => (
            <button key={c.key} type="button" onClick={() => onChoose(c.key)}
              className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm ${c.primary
                ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
                : 'border-gray-300 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-gray-800 dark:text-gray-100'}`}>
              <div className="font-medium">{c.label}</div>
              {c.description && <div className={`text-xs ${c.primary ? 'text-blue-100' : 'text-gray-500 dark:text-gray-400'}`}>{c.description}</div>}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
