// frontend/src/pages/optical/OpticalIncidentsPage.jsx
// Óptica, Fase 5 — posventa: garantías, quejas, devoluciones, ajustes e
// incidentes adversos (tecnovigilancia). Ver opticalAftersales.service.js.
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LifeBuoy, Plus } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import IncidentCreateModal from '../../components/optical/IncidentCreateModal';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { formatDate } from '../../utils/formatters';
import { opticalApi, INCIDENT_KINDS, INCIDENT_STATUS } from '../../api/optical';

const TABS = [
  { value: 'abiertos', label: 'Abiertos' },
  { value: 'resuelto', label: 'Resueltos' },
  { value: 'cerrado', label: 'Cerrados' },
  { value: '', label: 'Todos' },
];

export default function OpticalIncidentsPage() {
  const can = usePermissions();
  const navigate = useNavigate();
  const [tab, setTab] = useState('abiertos');
  const [kind, setKind] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setRows(null);
    opticalApi.listIncidents({ status: tab || undefined, kind: kind || undefined, search: search.trim() || undefined })
      .then((r) => setRows(r.data.data || [])).catch(() => setRows([]));
  }, [tab, kind, search]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const pendingInvima = (rows || []).filter((r) => r.invima_pending);

  return (
    <Layout>
      <div className="space-y-5 max-w-6xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><LifeBuoy className="w-6 h-6" /> Posventa</h1>
            <p className="text-sm text-gray-500 mt-0.5">Garantías, quejas, devoluciones, ajustes e incidentes adversos, con su gestión y el reporte al INVIMA.</p>
          </div>
          {can('optical.warranty') && (
            <button type="button" onClick={() => setCreating(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700"><Plus className="w-4 h-4" /> Nuevo caso</button>
          )}
        </div>

        {pendingInvima.length > 0 && (
          <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-200">
            {pendingInvima.length} incidente(s) adverso(s) sin reportar al INVIMA
            {pendingInvima.some((r) => r.invima_overdue) && <strong> — hay plazos vencidos</strong>}.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-gray-300 dark:border-gray-600 overflow-hidden text-sm">
            {TABS.map((t) => (
              <button key={t.value} type="button" onClick={() => setTab(t.value)} className={`px-3 py-1.5 ${tab === t.value ? 'bg-orange-600 text-white' : 'bg-white dark:bg-gray-800'}`}>{t.label}</button>
            ))}
          </div>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800">
            <option value="">Todos los tipos</option>
            {INCIDENT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Número o descripción" className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 w-full sm:w-64" />
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Caso</th><th className="px-4 py-2">Tipo</th><th className="px-4 py-2">Paciente / pedido</th><th className="px-4 py-2">Detectado</th><th className="px-4 py-2">Estado</th><th className="px-4 py-2">INVIMA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!rows && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {rows?.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">No hay casos.</td></tr>}
              {rows?.map((x) => (
                <tr key={x.id} onClick={() => navigate(`/optical/incidents/${x.id}`)} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/40">
                  <td className="px-4 py-2"><Link to={`/optical/incidents/${x.id}`} className="font-mono text-orange-700 hover:underline">{x.number}</Link><span className="block text-xs text-gray-500 line-clamp-1 max-w-xs">{x.description}</span></td>
                  <td className="px-4 py-2">{x.kind_label}{x.severity && <span className={`block text-xs ${x.severity === 'serio' ? 'text-red-600' : 'text-gray-500'}`}>{x.severity === 'serio' ? 'Serio' : 'No serio'}</span>}</td>
                  <td className="px-4 py-2">{x.patient_name || '—'}{x.order_number && <span className="block text-xs text-gray-500 font-mono">{x.order_number}</span>}</td>
                  <td className="px-4 py-2">{formatDate(`${x.detected_at}T12:00:00`)}</td>
                  <td className="px-4 py-2"><span className={`text-xs font-medium px-2 py-0.5 rounded ${INCIDENT_STATUS[x.status]?.cls}`}>{x.status_label}</span></td>
                  <td className="px-4 py-2 text-xs">
                    {!x.invima_reportable && <span className="text-gray-400">No aplica</span>}
                    {x.invima_reportable && x.invima_reported_at && <span className="text-green-700">Reportado {formatDate(`${x.invima_reported_at}T12:00:00`)}</span>}
                    {x.invima_pending && <span className={x.invima_overdue ? 'text-red-600 font-medium' : 'text-amber-700'}>Reportar antes del {formatDate(`${x.invima_deadline}T12:00:00`)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {creating && <IncidentCreateModal onClose={() => setCreating(false)} onCreated={(x) => { setCreating(false); navigate(`/optical/incidents/${x.id}`); }} />}
    </Layout>
  );
}
