// frontend/src/components/optical/IncidentCreateModal.jsx
// Abre un caso de posventa de la óptica (Fase 5): garantía, queja,
// devolución, ajuste o incidente adverso. Desde el pedido llega con el pedido
// fijo; desde la lista de casos se busca el pedido o el paciente.
import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import Combobox from '../common/Combobox';
import { opticalApi, INCIDENT_KINDS } from '../../api/optical';
import { ophthalmicApi, patientFullName } from '../../api/ophthalmic';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const today = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);

export default function IncidentCreateModal({ order = null, onClose, onCreated }) {
  const [f, setF] = useState({
    kind: order?.status === 'entregado' ? 'garantia' : 'queja',
    description: '', occurred_at: today(), detected_at: today(), severity: '', device_description: '',
  });
  const [pickedOrder, setPickedOrder] = useState(order);
  const [patient, setPatient] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const adverse = f.kind === 'incidente_adverso';

  const searchOrders = async (q) => (await opticalApi.listOrders({ search: q })).data.data || [];
  const searchPatients = async (q) => (await ophthalmicApi.listPatients({ search: q, limit: 15 })).data.data || [];

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await opticalApi.createIncident({
        ...f,
        severity: adverse ? f.severity : undefined,
        order_id: pickedOrder?.id || undefined,
        patient_id: !pickedOrder && patient ? patient.id : undefined,
      });
      toast.success(r.data.message);
      onCreated(r.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo abrir el caso', { duration: 7000 });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={order ? `Caso de posventa — ${order.number}` : 'Nuevo caso de posventa'}>
      <form onSubmit={save} className="space-y-4 p-1">
        <div>
          <span className={label}>Tipo de caso</span>
          <select value={f.kind} onChange={set('kind')} className={input}>
            {INCIDENT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </div>
        {!order && (
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <span className={label}>Pedido de gafas</span>
              <Combobox
                placeholder="Número o paciente"
                items={[]}
                value={pickedOrder}
                displayValue={pickedOrder ? `${pickedOrder.number} · ${pickedOrder.patient_name || ''}` : ''}
                remoteSearch={searchOrders}
                getSearchText={(o) => `${o.number} ${o.patient_name || ''}`}
                renderItem={(o) => <span><span className="font-mono">{o.number}</span> {o.patient_name} <span className="text-xs text-gray-500">{o.status_label}</span></span>}
                onSelect={(o) => { setPickedOrder(o); setPatient(null); }}
                onClear={() => setPickedOrder(null)}
                emptyText="Sin pedidos"
              />
            </div>
            {!pickedOrder && (
              <div>
                <span className={label}>o paciente</span>
                <Combobox
                  placeholder="Documento o nombre"
                  items={[]}
                  value={patient}
                  displayValue={patient ? patientFullName(patient) : ''}
                  remoteSearch={searchPatients}
                  getSearchText={(p) => `${p.document_number} ${patientFullName(p)}`}
                  renderItem={(p) => <span>{patientFullName(p)} <span className="text-xs text-gray-500">{p.document_type} {p.document_number}</span></span>}
                  onSelect={setPatient}
                  onClear={() => setPatient(null)}
                  emptyText="Sin pacientes"
                />
              </div>
            )}
          </div>
        )}
        <div>
          <span className={label}>Descripción *</span>
          <textarea rows={3} value={f.description} onChange={set('description')} maxLength={5000} className={input}
            placeholder={adverse ? 'Qué le pasó al paciente, con qué dispositivo (lente, solución), cuándo empezó y qué se hizo' : 'Qué reporta el paciente'} />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><span className={label}>Fecha en que ocurrió</span><input type="date" max={today()} value={f.occurred_at} onChange={set('occurred_at')} className={input} /></div>
          <div><span className={label}>Fecha en que se detectó</span><input type="date" max={today()} value={f.detected_at} onChange={set('detected_at')} className={input} /></div>
        </div>
        {adverse && (
          <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 space-y-3">
            <p className="text-xs text-red-800 dark:text-red-200">Incidente adverso con un dispositivo médico: se reporta al INVIMA (tecnovigilancia). Serio: dentro de 72 horas. No serio: en el reporte trimestral. El plazo se calcula desde la fecha de detección.</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <span className={label}>Severidad *</span>
                <select value={f.severity} onChange={set('severity')} className={input}>
                  <option value="">Elegir…</option>
                  <option value="serio">Serio (muerte, daño permanente u hospitalización, o pudo causarlo)</option>
                  <option value="no_serio">No serio</option>
                </select>
              </div>
              <div><span className={label}>Dispositivo (marca, lote)</span><input value={f.device_description} onChange={set('device_description')} maxLength={255} className={input} /></div>
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving} className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60">{saving ? 'Guardando…' : 'Abrir caso'}</button>
        </div>
      </form>
    </Modal>
  );
}
