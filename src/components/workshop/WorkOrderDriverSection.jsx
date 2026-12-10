// Conductor de la OT, cuando no es el propietario del vehículo: quien lo trae
// y paga. Si se marca, el documento que se genera al cerrar la OT (remisión o
// factura) sale a nombre del conductor. Se puede cambiar hasta que la OT tenga
// documento generado (PATCH /work-orders/:id/driver).
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { UserCheck } from 'lucide-react';
import axios from '../../api/axios';
import { workOrdersApi } from '../../api/workshop';
import Combobox, { HighlightMatch } from '../common/Combobox';
import CustomerFormModal from '../customers/CustomerFormModal';
import CustomerQuickViewModal from '../customers/CustomerQuickViewModal';
import { confirmDialog } from '../../utils/dialogs';

export const customerLabel = (c) => (c ? (c.business_name || `${c.first_name || ''} ${c.last_name || ''}`.trim()) : '');

export default function WorkOrderDriverSection({ order, onChanged }) {
  const driver = order?.driver_customer_id ? order.driver : null;
  const locked = Boolean(order?.sale_id) || order?.status === 'cancelado';
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState(null);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState(false);

  const save = async (customer) => {
    if (!customer) return;
    if (customer.id === order.customer_id) {
      toast.error('Ese cliente ya es el propietario: no hace falta marcarlo como conductor');
      return;
    }
    setSaving(true);
    try {
      await workOrdersApi.setDriver(order.id, customer.id);
      toast.success(`El documento de esta OT saldrá a nombre de ${customerLabel(customer)}`);
      setEditing(false);
      setPicked(null);
      onChanged?.();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo guardar el conductor');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirmDialog('El documento de esta OT volverá a salir a nombre del propietario.', {
      title: 'Quitar conductor',
      confirmText: 'Quitar',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await workOrdersApi.setDriver(order.id, null);
      toast.success('La OT se facturará al propietario');
      onChanged?.();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo quitar el conductor');
    } finally {
      setSaving(false);
    }
  };

  if (locked && !driver) return null;

  return (
    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-white/10">
      {driver ? (
        <div className="text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <UserCheck size={13} /> Conductor · se factura a su nombre
            </span>
            {!locked && !editing && (
              <span className="flex gap-3">
                <button type="button" onClick={() => setEditing(true)} className="text-xs text-blue-600 font-medium hover:underline">Cambiar</button>
                <button type="button" onClick={remove} disabled={saving} className="text-xs text-red-600 font-medium hover:underline">Quitar</button>
              </span>
            )}
          </div>
          {!editing && (
            <div className="mt-1">
              <button type="button" onClick={() => setViewing(true)}
                className="font-medium text-gray-900 dark:text-gray-100 text-left hover:text-blue-600 hover:underline">
                {customerLabel(driver)}
              </button>
              {driver.tax_id && <p className="text-gray-500 text-xs">Doc: {driver.tax_id}</p>}
              {(driver.mobile || driver.phone) && <p className="text-gray-500 text-xs">{driver.mobile || driver.phone}</p>}
            </div>
          )}
        </div>
      ) : !editing && (
        <label className="flex items-start gap-2 text-xs text-gray-600 dark:text-gray-400 cursor-pointer">
          <input type="checkbox" className="mt-0.5" checked={false} onChange={() => setEditing(true)} />
          <span>
            El conductor es distinto al propietario
            <span className="block text-gray-400">El documento saldrá a nombre de quien conduce y paga.</span>
          </span>
        </label>
      )}

      {editing && (
        <div className="space-y-2 mt-2">
          <p className="text-xs font-medium text-gray-700 dark:text-gray-300">¿Quién conduce el vehículo?</p>
          <Combobox
            placeholder="Buscar conductor por nombre, documento o teléfono..."
            items={[]}
            value={picked?.id || ''}
            displayValue={customerLabel(picked)}
            onSelect={(c) => setPicked(c)}
            onClear={() => setPicked(null)}
            remoteSearch={(q) => axios.get('/customers', { params: { search: q, limit: 30 } }).then((r) => r.data.data || [])}
            getSearchText={(c) => `${c.business_name || ''} ${c.first_name || ''} ${c.last_name || ''} ${c.phone || ''} ${c.tax_id || ''}`}
            renderItem={(c, q) => (
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-200"><HighlightMatch text={customerLabel(c)} query={q} /></p>
                <p className="text-xs text-gray-400">{[c.tax_id, c.phone].filter(Boolean).join(' · ')}</p>
              </div>
            )}
          />
          <button type="button" onClick={() => setCreating(true)} className="text-xs text-blue-600 font-medium hover:underline">
            + Crear cliente nuevo como conductor
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={() => { setEditing(false); setPicked(null); }}
              className="flex-1 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50">
              Cancelar
            </button>
            <button type="button" onClick={() => save(picked)} disabled={saving || !picked}
              className="flex-1 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 font-medium">
              {saving ? '...' : 'Guardar conductor'}
            </button>
          </div>
        </div>
      )}

      <CustomerFormModal
        isOpen={creating}
        onClose={() => setCreating(false)}
        onSaved={(c) => { setCreating(false); if (c?.id) save(c); }}
      />
      <CustomerQuickViewModal
        isOpen={viewing && !!driver}
        customerId={driver?.id}
        onClose={() => setViewing(false)}
        onUpdated={() => onChanged?.()}
      />
    </div>
  );
}
