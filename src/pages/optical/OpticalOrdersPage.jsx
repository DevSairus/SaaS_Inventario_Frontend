// frontend/src/pages/optical/OpticalOrdersPage.jsx
// Óptica — pedidos de gafas por estado. Un pedido nace de una fórmula
// (botón "Pedido de gafas" en la atención o en la ficha del paciente) o aquí,
// buscando al paciente.
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Glasses, Plus, Search } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import Combobox from '../../components/common/Combobox';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { formatDate } from '../../utils/formatters';
import { opticalApi, ORDER_STATUS, ORDER_KINDS, orderKindLabel } from '../../api/optical';
import { ophthalmicApi, COP, patientFullName } from '../../api/ophthalmic';
import { confirmDialog } from '../../utils/dialogs';

const TABS = [
  ['', 'En curso', 'cotizado,aprobado,pedido_lab,recibido,calidad_ok'],
  ['calidad_ok', 'Listos para entregar', 'calidad_ok'],
  ['pedido_lab', 'En laboratorio', 'pedido_lab'],
  ['entregado', 'Entregados', 'entregado'],
  ['cancelado', 'Cancelados', 'cancelado'],
];

/** Crea un pedido: paciente → fórmula vigente (o solo montura). */
export function NewOrderModal({ onClose, initialPatient = null }) {
  const navigate = useNavigate();
  const [patient, setPatient] = useState(initialPatient);
  const [rxs, setRxs] = useState(null);
  const [kind, setKind] = useState('gafa_completa');
  const [rxId, setRxId] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!patient) { setRxs(null); return; }
    ophthalmicApi.clinicalHistory(patient.id)
      .then((r) => {
        const list = (r.data.data.prescriptions || []).filter((p) => p.kind === 'gafas' && !p.annulled);
        setRxs(list);
        setRxId(list.find((p) => p.is_valid)?.id || list[0]?.id || '');
      })
      .catch(() => setRxs([]));
  }, [patient]);

  const search = async (q) => (await ophthalmicApi.listPatients({ search: q, limit: 20 })).data.data || [];

  const create = async (allowExpired = false) => {
    setBusy(true);
    try {
      const body = kind === 'solo_montura' ? { patient_id: patient.id, kind } : { prescription_id: rxId, kind, allow_expired: allowExpired };
      const r = await opticalApi.createOrder(body);
      toast.success(r.data.message);
      navigate(`/optical/orders/${r.data.data.id}`);
    } catch (e) {
      const msg = e.response?.data?.message || 'No se pudo crear el pedido';
      if (e.response?.status === 409 && /venció/.test(msg) && await confirmDialog(`${msg}`, { title: 'Fórmula vencida', confirmText: 'Pedir igual' })) return create(true);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Nuevo pedido de gafas">
      <div className="space-y-4 p-1">
        <div>
          <span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Paciente</span>
          <Combobox
            placeholder="Buscar por documento o nombre"
            items={patient ? [patient] : []}
            value={patient?.id || null}
            displayValue={patient ? `${patient.document_type} ${patient.document_number} — ${patient.full_name || patientFullName(patient)}` : ''}
            getSearchText={(p) => `${p.document_number} ${p.full_name || patientFullName(p)}`}
            remoteSearch={search}
            renderItem={(p) => <span><span className="font-mono text-xs text-gray-500">{p.document_type} {p.document_number}</span> {p.full_name || patientFullName(p)}</span>}
            onSelect={setPatient}
            onClear={() => setPatient(null)}
          />
        </div>
        <div>
          <span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tipo de pedido</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800">
            {ORDER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </div>
        {patient && kind !== 'solo_montura' && (
          <div>
            <span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Fórmula</span>
            {!rxs ? <p className="text-sm text-gray-500">Cargando…</p> : rxs.length === 0 ? (
              <p className="text-sm text-amber-700">El paciente no tiene fórmulas de gafas. Se emiten desde la atención.</p>
            ) : (
              <select value={rxId} onChange={(e) => setRxId(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800">
                {rxs.map((p) => <option key={p.id} value={p.id}>{p.number} · {formatDate(p.issued_at)} · {p.is_valid ? 'vigente' : 'VENCIDA'}</option>)}
              </select>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="button" onClick={() => create(false)} disabled={busy || !patient || (kind !== 'solo_montura' && !rxId)}
            className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60">
            {busy ? 'Creando…' : 'Crear pedido'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default function OpticalOrdersPage() {
  const navigate = useNavigate();
  const can = usePermissions();
  const [tab, setTab] = useState(0);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState(null);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => { const t = setTimeout(() => setSearch(input.trim()), 300); return () => clearTimeout(t); }, [input]);
  const load = useCallback(() => {
    setRows(null);
    opticalApi.listOrders({ status: TABS[tab][2], search: search || undefined })
      .then((r) => setRows(r.data.data || []))
      .catch((e) => { setRows([]); toast.error(e.response?.data?.message || 'No se pudieron cargar los pedidos'); });
  }, [tab, search]);
  useEffect(() => { load(); }, [load]);

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><Glasses className="w-6 h-6" /> Pedidos de gafas</h1>
            <p className="text-sm text-gray-500 mt-0.5">Desde la fórmula hasta la entrega: cotización, abono, laboratorio, control de calidad y factura.</p>
          </div>
          {can('optical.orders.write') && (
            <button type="button" onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 px-4 py-2.5 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700">
              <Plus className="w-4 h-4" /> Nuevo pedido
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1 border-b border-gray-200 dark:border-gray-700">
            {TABS.map(([, label], i) => (
              <button key={label} type="button" onClick={() => setTab(i)} className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px ${tab === i ? 'border-orange-600 text-orange-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>{label}</button>
            ))}
          </div>
          <div className="relative sm:w-72 ml-auto">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Documento o apellido del paciente" className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800" />
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Pedido</th><th className="px-4 py-2">Paciente</th><th className="px-4 py-2">Tipo</th><th className="px-4 py-2">Laboratorio</th>
                <th className="px-4 py-2">Prometido</th><th className="px-4 py-2 text-right">Total</th><th className="px-4 py-2 text-right">Saldo</th><th className="px-4 py-2">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!rows && <tr><td colSpan={8} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {rows?.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-gray-500">Sin pedidos.</td></tr>}
              {rows?.map((o) => (
                <tr key={o.id} onClick={() => navigate(`/optical/orders/${o.id}`)} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/40">
                  <td className="px-4 py-2 font-mono font-medium">{o.number}</td>
                  <td className="px-4 py-2"><Link to={`/ophthalmic/patients/${o.patient_id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{o.patient_name}</Link><span className="block text-xs text-gray-500 font-mono">{o.patient_document}</span></td>
                  <td className="px-4 py-2">{orderKindLabel(o.kind)}</td>
                  <td className="px-4 py-2">{o.lab_name || '—'}</td>
                  <td className={`px-4 py-2 whitespace-nowrap ${o.overdue ? 'text-red-600 font-medium' : ''}`}>{o.promised_date ? formatDate(`${o.promised_date}T12:00:00`) : '—'}{o.overdue ? ' · atrasado' : ''}</td>
                  <td className="px-4 py-2 text-right">{COP(o.total)}</td>
                  <td className="px-4 py-2 text-right">{['entregado', 'cancelado'].includes(o.status) ? '—' : COP(Number(o.total) - Number(o.deposit_total))}</td>
                  <td className="px-4 py-2">
                    <span className={`text-[11px] px-1.5 py-0.5 rounded whitespace-nowrap ${ORDER_STATUS[o.status]?.cls}`}>{ORDER_STATUS[o.status]?.label}</span>
                    {o.reprocess_count > 0 && <span className="block text-[11px] text-amber-700 mt-0.5">{o.reprocess_count} reproceso(s)</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {showNew && <NewOrderModal onClose={() => setShowNew(false)} />}
    </Layout>
  );
}
