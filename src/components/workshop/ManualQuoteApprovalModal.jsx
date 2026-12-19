// frontend/src/components/workshop/ManualQuoteApprovalModal.jsx
// El operador registra la respuesta del cliente a la cotización (aprobó en
// persona, por teléfono, WhatsApp...), se haya enviado o no el enlace. Se
// decide cada ítem pendiente; los combos se deciden completos.
import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import { workOrdersApi } from '../../api/workshop';
import { formatQuantity, formatCurrency } from '../../utils/formatters';

const CHANNELS = [
  { value: 'presencial', label: 'En persona' },
  { value: 'telefono',   label: 'Llamada telefónica' },
  { value: 'whatsapp',   label: 'WhatsApp' },
  { value: 'correo',     label: 'Correo' },
  { value: 'otro',       label: 'Otro' },
];

const inputCls = 'w-full border border-gray-200 dark:border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-graphite-2';
const labelCls = 'block text-xs text-gray-500 mb-1';
const customerName = (c) => (c ? (c.business_name || `${c.first_name || ''} ${c.last_name || ''}`.trim()) : '');

// Líneas a decidir: un combo cuenta como una sola (id `combo:<groupId>`).
function decisionLines(items) {
  const lines = [];
  const combos = new Map();
  for (const i of items) {
    if (i.combo_group_id) {
      if (!combos.has(i.combo_group_id)) {
        const line = { id: `combo:${i.combo_group_id}`, name: i.combo_name || 'Combo', quantity: i.combo_quantity || 1, total: 0 };
        combos.set(i.combo_group_id, line);
        lines.push(line);
      }
      combos.get(i.combo_group_id).total += parseFloat(i.total || 0);
    } else {
      lines.push({ id: i.id, name: i.product_name || i.product?.name, quantity: i.quantity, total: parseFloat(i.total || 0) });
    }
  }
  return lines;
}

export default function ManualQuoteApprovalModal({ order, hidePrices = false, onClose, onDone }) {
  const pending = useMemo(() => (order.items || []).filter((i) => i.approval_status === 'pendiente'), [order.items]);
  const lines = useMemo(() => decisionLines(pending), [pending]);
  const [decisions, setDecisions] = useState(() => Object.fromEntries(lines.map((l) => [l.id, { approved: true, reason: '' }])));
  const [form, setForm] = useState({
    approved_by_name: customerName(order.customer),
    approved_by_document: order.customer?.tax_id || '',
    channel: 'presencial',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const setDecision = (id, patch) => setDecisions((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
  const approvedTotal = lines.filter((l) => decisions[l.id]?.approved).reduce((s, l) => s + l.total, 0);

  const submit = async () => {
    if (!form.approved_by_name.trim()) return toast.error('Indica quién aprobó');
    setSaving(true);
    try {
      await workOrdersApi.registerManualApproval(order.id, {
        ...form,
        approvals: lines.map((l) => ({
          item_id: l.id,
          approved: decisions[l.id].approved,
          rejection_reason: decisions[l.id].approved ? undefined : (decisions[l.id].reason || undefined),
        })),
      });
      toast.success('Aprobación registrada');
      onDone?.();
      onClose();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'No se pudo registrar la aprobación');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Registrar aprobación del cliente" size="lg">
      <div className="space-y-4">
        <p className="text-xs text-gray-500">
          Úsalo cuando el cliente aprobó por otro medio (en persona, por teléfono...). Queda registrado quién aprobó, por qué medio y qué usuario lo anotó.
        </p>

        <div className="border border-gray-100 dark:border-white/10 rounded-lg divide-y divide-gray-50 dark:divide-white/5">
          {lines.map((l) => {
            const d = decisions[l.id];
            return (
              <div key={l.id} className="p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm text-gray-800 dark:text-gray-200 truncate">{l.name}</p>
                    <p className="text-xs text-gray-400">
                      Cant. {formatQuantity(l.quantity)}{!hidePrices && ` · ${formatCurrency(l.total)}`}
                    </p>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button type="button" onClick={() => setDecision(l.id, { approved: true })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold border ${d.approved ? 'bg-green-500 text-white border-green-500' : 'bg-white text-gray-400 border-gray-300 hover:border-green-400'}`}>
                      Aprobar
                    </button>
                    <button type="button" onClick={() => setDecision(l.id, { approved: false })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold border ${!d.approved ? 'bg-red-500 text-white border-red-500' : 'bg-white text-gray-400 border-gray-300 hover:border-red-400'}`}>
                      Rechazar
                    </button>
                  </div>
                </div>
                {!d.approved && (
                  <input type="text" value={d.reason} onChange={(e) => setDecision(l.id, { reason: e.target.value })}
                    placeholder="Motivo del rechazo (opcional)" className={`${inputCls} mt-2 !py-1.5`} />
                )}
              </div>
            );
          })}
        </div>
        {!hidePrices && (
          <p className="text-sm text-right text-gray-700 dark:text-gray-300">
            Total aprobado: <strong>{formatCurrency(approvedTotal)}</strong>
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Aprobado por *</label>
            <input type="text" value={form.approved_by_name} onChange={(e) => setForm((f) => ({ ...f, approved_by_name: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Documento</label>
            <input type="text" value={form.approved_by_document} onChange={(e) => setForm((f) => ({ ...f, approved_by_document: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Medio *</label>
            <select value={form.channel} onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value }))} className={inputCls}>
              {CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Nota</label>
            <input type="text" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Ej. Aprobó por llamada a las 3 p. m." className={inputCls} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50">Cancelar</button>
          <button type="button" onClick={submit} disabled={saving}
            className="px-4 py-2 text-sm rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 disabled:opacity-60">
            {saving ? 'Guardando...' : 'Registrar aprobación'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export const MANUAL_APPROVAL_CHANNEL_LABELS = Object.fromEntries(CHANNELS.map((c) => [c.value, c.label]));
