// frontend/src/pages/ophthalmic/OphthalmicRemindersPage.jsx
// Consultorio, Fase 5 — controles por vencer: fórmulas que vencen pronto (o
// vencieron sin control) de pacientes sin cita futura. Recordar por WhatsApp
// o crear una tarea de seguimiento en el CRM. Ver rxReminders.service.js.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BellRing, ListTodo, MessageCircle } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import { usePermissions } from '../../store/tenantPermissionsStore';
import useTenantStore from '../../store/tenantStore';
import { formatDate, formatDateTime } from '../../utils/formatters';
import { ophthalmicApi } from '../../api/ophthalmic';

const CHANNEL = { whatsapp: 'WhatsApp', wa_link: 'WhatsApp (enlace)', crm_task: 'Tarea en CRM' };

export default function OphthalmicRemindersPage() {
  const can = usePermissions();
  const canSend = can('ophthalmic.appointments.write');
  const hasCrm = (useTenantStore((s) => s.enabledModules) || []).includes('crm');
  const [win, setWin] = useState('por_vencer');
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(() => {
    setData(null);
    ophthalmicApi.listRxReminders({ window: win }).then((r) => setData(r.data.data)).catch(() => setData({ rows: [] }));
  }, [win]);
  useEffect(() => { load(); }, [load]);

  const send = async (row, channel) => {
    setBusy(`${row.prescription_id}:${channel}`);
    try {
      const r = await ophthalmicApi.sendRxReminder(row.prescription_id, channel);
      if (r.data.waLink) window.open(r.data.waLink, '_blank', 'noopener');
      else toast.success(channel === 'crm_task' ? 'Tarea creada en el CRM' : 'Recordatorio enviado');
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo enviar');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Layout>
      <div className="space-y-5 max-w-6xl">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><BellRing className="w-6 h-6" /> Controles por vencer</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Fórmulas que vencen en los próximos {data?.days ?? '…'} días o que vencieron sin control. No aparecen los pacientes con cita futura ni las fórmulas reemplazadas por una más reciente.
            {' '}Los días y el envío automático se configuran en <Link to="/ophthalmic/settings" className="text-orange-700 hover:underline">Configuración</Link>.
          </p>
        </div>
        <div className="flex rounded-lg border border-gray-300 dark:border-gray-600 overflow-hidden text-sm w-fit">
          {[['por_vencer', 'Por vencer'], ['vencidas', 'Vencidas (90 días)']].map(([v, l]) => (
            <button key={v} type="button" onClick={() => setWin(v)} className={`px-3 py-1.5 ${win === v ? 'bg-orange-600 text-white' : 'bg-white dark:bg-gray-800'}`}>{l}</button>
          ))}
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Paciente</th><th className="px-4 py-2">Fórmula</th><th className="px-4 py-2">Vence</th><th className="px-4 py-2">Último recordatorio</th><th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!data && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {data?.rows.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">{win === 'vencidas' ? 'No hay fórmulas vencidas sin control.' : 'No hay fórmulas por vencer.'}</td></tr>}
              {data?.rows.map((r) => (
                <tr key={r.prescription_id}>
                  <td className="px-4 py-2"><Link to={`/ophthalmic/patients/${r.patient_id}`} className="font-medium hover:underline">{r.patient_name}</Link><span className="block text-xs text-gray-500">{r.patient_document}{r.mobile ? ` · ${r.mobile}` : ' · sin celular'}</span></td>
                  <td className="px-4 py-2"><span className="font-mono">{r.number}</span><span className="block text-xs text-gray-500">{r.kind === 'gafas' ? 'Gafas' : 'Lentes de contacto'}</span></td>
                  <td className={`px-4 py-2 ${win === 'vencidas' ? 'text-red-600' : ''}`}>{formatDate(`${r.valid_until}T12:00:00`)}</td>
                  <td className="px-4 py-2 text-xs">
                    {r.last_reminder
                      ? <span className={r.last_reminder.status === 'error' ? 'text-amber-700' : 'text-gray-600 dark:text-gray-300'}>
                          {CHANNEL[r.last_reminder.channel]}{r.last_reminder.automatic ? ' automático' : ''} · {formatDateTime(r.last_reminder.at)}
                          {r.last_reminder.status === 'error' && <span className="block">No salió: {r.last_reminder.error}</span>}
                        </span>
                      : <span className="text-gray-400">Ninguno</span>}
                  </td>
                  <td className="px-4 py-2">
                    {canSend && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" disabled={Boolean(busy)} onClick={() => send(r, 'whatsapp')} className="inline-flex items-center gap-1 text-green-700 hover:underline disabled:opacity-50"><MessageCircle className="w-4 h-4" /> WhatsApp</button>
                        {hasCrm && <button type="button" disabled={Boolean(busy)} onClick={() => send(r, 'crm_task')} className="inline-flex items-center gap-1 text-orange-700 hover:underline disabled:opacity-50"><ListTodo className="w-4 h-4" /> Tarea CRM</button>}
                        <Link to={`/ophthalmic/agenda?patient_id=${r.patient_id}`} className="text-gray-600 dark:text-gray-300 hover:underline">Agendar</Link>
                      </div>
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
