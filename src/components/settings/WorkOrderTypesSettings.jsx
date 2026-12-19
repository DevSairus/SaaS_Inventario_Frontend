// frontend/src/components/settings/WorkOrderTypesSettings.jsx
// Configuración → Taller: tipos de orden de trabajo (mantenimiento, garantía,
// alistamiento...). Sin tipos activos, la OT funciona como siempre.
// Guarda al instante. Va dentro del <form> de TenantSettingsPage: todos los
// botones son type="button".
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Card from '../common/Card';
import CustomerSearchInput from '../common/CustomerSearchInput';
import { workOrderTypesApi } from '../../api/workOrderTypes';
import { chartOfAccountsAPI } from '../../api/accounting';
import { confirmDialog } from '../../utils/dialogs';

const apiMsg = (e, fallback) => e?.response?.data?.message || fallback;
const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#6b7280'];
const EMPTY = { name: '', color: COLORS[0], generates_invoice: true, show_customer_signature: true, cost_account_id: '', cost_third_party_id: '', service_conditions: '' };

export default function WorkOrderTypesSettings({ canEdit }) {
  const [types, setTypes] = useState([]);
  const [accounts, setAccounts] = useState(null); // null = sin acceso al plan de cuentas
  const [editing, setEditing] = useState(null); // { id?, ...campos }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await workOrderTypesApi.list();
      setTypes(r.data.data || []);
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudieron cargar los tipos de orden'));
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!canEdit) return;
    chartOfAccountsAPI.getAll()
      .then((res) => setAccounts((res.data || []).filter((a) => a.accepts_entries && a.is_active)))
      .catch(() => setAccounts(null));
  }, [canEdit]);

  const save = async () => {
    if (!editing.name.trim()) return toast.error('Escribe el nombre del tipo de orden');
    setBusy(true);
    try {
      const data = { ...editing, name: editing.name.trim() };
      if (editing.id) await workOrderTypesApi.update(editing.id, data);
      else await workOrderTypesApi.create(data);
      toast.success(editing.id ? 'Tipo de orden actualizado' : 'Tipo de orden creado');
      setEditing(null);
      await load();
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo guardar'));
    } finally {
      setBusy(false);
    }
  };

  const run = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); toast.success(okMsg); await load(); }
    catch (e) { toast.error(apiMsg(e, 'No se pudo guardar')); }
    finally { setBusy(false); }
  };

  const costAccounts = (accounts || [])
    .filter((a) => ['gasto', 'costo', 'activo'].includes(a.account_type))
    .sort((a, b) => a.code.localeCompare(b.code));

  return (
    <Card>
      <div className="p-6 space-y-5">
        <div>
          <h2 className="text-xl font-semibold mb-1">Tipos de orden de trabajo</h2>
          <p className="text-sm text-gray-500 max-w-2xl">
            Clasifican los trabajos (mantenimiento, garantía, alistamiento...) y salen en el PDF de la OT. Un tipo que
            <strong> no genera factura</strong> (ej. garantía) se cierra con "Cerrar sin factura": el costo de los repuestos
            se lleva a la cuenta que indiques (gasto de garantías, o cuenta por cobrar a la ensambladora). Si no creas
            tipos, las OT funcionan como siempre. Los cambios aquí se guardan al instante.
          </p>
        </div>

        <div className="divide-y divide-gray-200 rounded-lg border border-gray-200">
          {types.length === 0 && <p className="p-4 text-sm text-gray-500">Aún no hay tipos de orden.</p>}
          {types.map((t) => (
            <div key={t.id} className={`flex flex-wrap items-center gap-3 p-3 ${t.is_active ? '' : 'bg-gray-50 opacity-70'}`}>
              <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: t.color || '#6b7280' }} />
              <div className="flex-1 min-w-[12rem]">
                <p className="font-medium text-gray-900 text-sm">
                  {t.name}{!t.is_active && <span className="ml-2 text-xs text-gray-500">(desactivado)</span>}
                </p>
                <p className="text-xs text-gray-500">
                  {t.generates_invoice ? 'Genera factura' : 'No genera factura'}
                  {' · '}{t.show_customer_signature ? 'Con firma del cliente' : 'Sin firma del cliente'}
                  {!t.generates_invoice && (
                    <> · Costo a {t.cost_account_label || 'cuenta de consumo interno'}{t.cost_third_party_name && ` (${t.cost_third_party_name})`}</>
                  )}
                </p>
              </div>
              {canEdit && (
                <div className="flex items-center gap-3 text-sm">
                  <button type="button" onClick={() => setEditing({
                    id: t.id, name: t.name, color: t.color || COLORS[0], generates_invoice: t.generates_invoice,
                    show_customer_signature: t.show_customer_signature, cost_account_id: t.cost_account_id || '',
                    cost_third_party_id: t.cost_third_party_id || '', cost_third_party_name: t.cost_third_party_name,
                    service_conditions: t.service_conditions || '',
                  })} className="text-blue-600 hover:underline">Editar</button>
                  <button type="button" disabled={busy}
                    onClick={() => run(() => workOrderTypesApi.update(t.id, { is_active: !t.is_active }), t.is_active ? 'Tipo desactivado' : 'Tipo activado')}
                    className="text-gray-600 hover:underline">
                    {t.is_active ? 'Desactivar' : 'Activar'}
                  </button>
                  <button type="button" disabled={busy}
                    onClick={async () => (await confirmDialog(`¿Eliminar el tipo de orden "${t.name}"?`, { title: 'Eliminar tipo de orden', confirmText: 'Eliminar' }))
                      && run(() => workOrderTypesApi.remove(t.id), 'Tipo de orden eliminado')}
                    className="text-red-600 hover:underline">
                    Eliminar
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {canEdit && !editing && (
          <button type="button" onClick={() => setEditing({ ...EMPTY })}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">
            Agregar tipo de orden
          </button>
        )}

        {editing && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <input value={editing.name} maxLength={60} autoFocus
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }}
                placeholder="Nombre (ej. Garantía)"
                className="flex-1 min-w-[12rem] px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white" />
              <div className="flex gap-1.5">
                {COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setEditing({ ...editing, color: c })}
                    className={`w-6 h-6 rounded-full border-2 ${editing.color === c ? 'border-gray-900' : 'border-transparent'}`}
                    style={{ backgroundColor: c }} title="Color" />
                ))}
              </div>
            </div>

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={editing.generates_invoice}
                onChange={(e) => setEditing({ ...editing, generates_invoice: e.target.checked })} />
              <span>
                <span className="font-medium text-gray-800">Genera factura o remisión al cliente</span>
                <span className="block text-xs text-gray-500">Desmárcalo para garantías u otros trabajos que no se le cobran al cliente.</span>
              </span>
            </label>

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" checked={editing.show_customer_signature}
                onChange={(e) => setEditing({ ...editing, show_customer_signature: e.target.checked })} />
              <span>
                <span className="font-medium text-gray-800">El PDF de la OT lleva firma del cliente</span>
                <span className="block text-xs text-gray-500">Espacio de firma del cliente en la orden de ingreso y en la OT.</span>
              </span>
            </label>

            {!editing.generates_invoice && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Cuenta del costo de los repuestos</label>
                  {accounts ? (
                    <select value={editing.cost_account_id} onChange={(e) => setEditing({ ...editing, cost_account_id: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white">
                      <option value="">Cuenta de consumo interno (por defecto)</option>
                      {costAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
                    </select>
                  ) : (
                    <p className="text-xs text-gray-500">Sin acceso al plan de cuentas: se usa la cuenta de consumo interno.</p>
                  )}
                  <p className="text-[11px] text-gray-400 mt-1">Ej. gasto de garantías (5195...) o cuenta por cobrar a la ensambladora (1380...).</p>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Tercero (opcional, ej. la ensambladora)</label>
                  <CustomerSearchInput
                    value={editing.cost_third_party_id}
                    onChange={(id) => setEditing({ ...editing, cost_third_party_id: id || '' })}
                    placeholder={editing.cost_third_party_name || 'Buscar tercero...'}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs text-gray-500 mb-1">Condiciones del servicio propias (opcional)</label>
              <textarea rows={4} value={editing.service_conditions || ''}
                onChange={(e) => setEditing({ ...editing, service_conditions: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                placeholder="Vacío = las condiciones de la empresa (Orden de servicio impresa). Acepta las mismas variables, ej. {{placa}}." />
            </div>

            <div className="flex gap-2 pt-1">
              <button type="button" disabled={busy} onClick={save}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
                {busy ? 'Guardando...' : 'Guardar'}
              </button>
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-gray-300 text-sm text-gray-600">
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
