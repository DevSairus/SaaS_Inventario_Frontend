// frontend/src/pages/ophthalmic/OphthalmicHomePage.jsx
// Consultorio oftálmico — inicio. Fase 0: estado de la configuración de cada
// sede (prestador, REPS, profesional responsable). Las fases siguientes
// (pacientes, agenda, atención, fórmula, cobro) cuelgan de aquí.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, Settings, CheckCircle2, AlertTriangle, BellRing, Wrench, LifeBuoy } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import { usePermissions } from '../../store/tenantPermissionsStore';
import useTenantStore from '../../store/tenantStore';
import { ophthalmicApi, providerTypeLabel } from '../../api/ophthalmic';
import { opticalApi } from '../../api/optical';
import { getTools } from '../../api/tools';
import { formatDate } from '../../utils/formatters';

export default function OphthalmicHomePage() {
  const can = usePermissions();
  const canConfigure = can('ophthalmic.settings');
  const [rows, setRows] = useState(null);
  const hasOptical = (useTenantStore((s) => s.enabledModules) || []).includes('ophthalmic_optical');
  // Fase 5: pendientes de seguimiento y posventa.
  const [due, setDue] = useState(null);
  const [equipment, setEquipment] = useState(null);
  const [incidents, setIncidents] = useState(null);
  useEffect(() => {
    ophthalmicApi.listRxReminders({ window: 'por_vencer' }).then((r) => setDue(r.data.data)).catch(() => {});
    getTools({ state: 'due' }).then((r) => setEquipment(r.data?.summary || r.summary || null)).catch(() => {});
  }, []);
  useEffect(() => {
    if (hasOptical) opticalApi.listIncidents({ status: 'abiertos' }).then((r) => setIncidents(r.data.data || [])).catch(() => {});
  }, [hasOptical]);

  useEffect(() => {
    ophthalmicApi.listBranches()
      .then((r) => setRows(r.data.data || []))
      .catch((e) => { setRows([]); toast.error(e.response?.data?.message || 'No se pudo cargar el estado del consultorio'); });
  }, []);

  const pending = (rows || []).filter((r) => r.missing.length);

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><Eye className="w-6 h-6" /> Consultorio oftálmico</h1>
            <p className="text-sm text-gray-500 mt-0.5">Datos del prestador de cada sede. Salen en la fórmula y en la factura en salud.</p>
          </div>
          {canConfigure && (
            <Link to="/ophthalmic/settings" className="inline-flex items-center gap-2 px-4 py-2.5 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700">
              <Settings className="w-4 h-4" /> Configurar sede
            </Link>
          )}
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <Link to="/ophthalmic/reminders" className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 hover:border-orange-400">
            <p className="text-sm text-gray-500 flex items-center gap-2"><BellRing className="w-4 h-4" /> Controles por vencer</p>
            <p className="text-2xl font-semibold mt-1">{due ? due.rows.filter((r) => !r.last_reminder).length : '…'}</p>
            <p className="text-xs text-gray-500">sin recordar, próximos {due?.days ?? 30} días</p>
          </Link>
          <Link to="/tools?f=due" className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 hover:border-orange-400">
            <p className="text-sm text-gray-500 flex items-center gap-2"><Wrench className="w-4 h-4" /> Equipos</p>
            <p className={`text-2xl font-semibold mt-1 ${equipment?.due ? 'text-amber-700' : ''}`}>{equipment ? equipment.due : '…'}</p>
            <p className="text-xs text-gray-500">con calibración o mantenimiento vencido o próximo</p>
          </Link>
          {hasOptical && (
            <Link to="/optical/incidents" className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 hover:border-orange-400">
              <p className="text-sm text-gray-500 flex items-center gap-2"><LifeBuoy className="w-4 h-4" /> Posventa abierta</p>
              <p className={`text-2xl font-semibold mt-1 ${incidents?.some((x) => x.invima_overdue) ? 'text-red-600' : ''}`}>{incidents ? incidents.length : '…'}</p>
              <p className="text-xs text-gray-500">{incidents?.filter((x) => x.invima_pending).length ? `${incidents.filter((x) => x.invima_pending).length} por reportar al INVIMA` : 'garantías, quejas e incidentes'}</p>
            </Link>
          )}
        </div>

        {rows && pending.length > 0 && (
          <div className="flex gap-2 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              {pending.length === 1 ? 'Una sede tiene' : `${pending.length} sedes tienen`} datos del prestador incompletos.
              Sin ellos no se podrán emitir fórmulas ni facturas en salud.
            </span>
          </div>
        )}

        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Sede</th><th className="px-4 py-2">Prestador</th><th className="px-4 py-2">REPS</th>
                <th className="px-4 py-2">Profesional responsable</th><th className="px-4 py-2">Habilitación vigente hasta</th><th className="px-4 py-2">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!rows && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {rows && rows.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">No hay sedes activas.</td></tr>}
              {rows?.map((r) => (
                <tr key={r.branch_id}>
                  <td className="px-4 py-2 font-medium text-gray-900 dark:text-gray-100">
                    {canConfigure
                      ? <Link to={`/ophthalmic/settings?branch_id=${r.branch_id}`} className="hover:underline">{r.branch_name}</Link>
                      : r.branch_name}
                  </td>
                  <td className="px-4 py-2">{r.configured ? providerTypeLabel(r.provider_type) : '—'}</td>
                  <td className="px-4 py-2 font-mono">{r.reps_code || '—'}</td>
                  <td className="px-4 py-2">{r.responsible_name || '—'}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{r.habilitation_valid_until ? formatDate(r.habilitation_valid_until) : '—'}</td>
                  <td className="px-4 py-2">
                    {r.missing.length === 0 ? (
                      <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400"><CheckCircle2 className="w-4 h-4" /> Completa</span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-300" title={r.missing.join(', ')}>
                        {r.configured ? `Faltan ${r.missing.length} datos` : 'Sin configurar'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
