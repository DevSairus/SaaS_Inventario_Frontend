// frontend/src/pages/ophthalmic/OphthalmicRdaPage.jsx
// Consultorio → RDA: bandeja de los Resúmenes Digitales de Atención reportados
// (o por reportar) al Ministerio, con reintento de envío.
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Share2 } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Pagination from '../../components/common/Pagination';
import usePaginatedList from '../../hooks/usePaginatedList';
import { formatDateTime } from '../../utils/formatters';
import { ophthalmicApi, RDA_STATUS } from '../../api/ophthalmic';
import { downloadRdaJson } from '../../components/ophthalmic/EncounterRdaCard';

const TABS = [
  { value: 'pendientes', label: 'Por resolver' },
  { value: 'aceptado', label: 'Aceptados' },
  { value: '', label: 'Todos' },
];

export default function OphthalmicRdaPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('pendientes');
  const [busy, setBusy] = useState(null);
  const filters = useMemo(() => ({ status: tab || undefined }), [tab]);
  const list = usePaginatedList((params, opts) => ophthalmicApi.listRda(params, opts), { filters });

  const send = async (e, d) => {
    e.stopPropagation();
    setBusy(d.id);
    try {
      const r = await ophthalmicApi.sendRda(d.id);
      if (r.data.success === false) toast.error(r.data.message, { duration: 9000 }); else toast.success(r.data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo enviar', { duration: 9000 });
    } finally {
      setBusy(null);
      list.reload();
    }
  };

  return (
    <Layout>
      <div className="space-y-5 max-w-6xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><Share2 className="w-6 h-6" /> RDA — Resumen Digital de Atención</h1>
            <p className="text-sm text-gray-500 mt-0.5">Cada atención firmada se reporta al Ministerio de Salud (Resolución 1888 de 2025). Aquí ves los pendientes, los rechazados y los aceptados.</p>
          </div>
          <Link to="/ophthalmic/settings" className="text-sm text-orange-700 hover:underline">Configuración del RDA</Link>
        </div>
        <div className="flex rounded-lg border border-gray-300 dark:border-gray-600 overflow-hidden text-sm w-fit">
          {TABS.map((t) => <button key={t.value} type="button" onClick={() => setTab(t.value)} className={`px-3 py-1.5 ${tab === t.value ? 'bg-orange-600 text-white' : 'bg-white dark:bg-gray-800'}`}>{t.label}</button>)}
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <Pagination {...list.paginationProps} variant="top" className="px-4 py-2 border-b border-gray-100 dark:border-white/10" />
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase"><th className="px-4 py-2">Generado</th><th className="px-4 py-2">Paciente</th><th className="px-4 py-2">Estado</th><th className="px-4 py-2">Detalle</th><th className="px-4 py-2" /></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {list.loading && !list.rows.length && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {!list.loading && !list.rows.length && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">No hay RDA en esta vista.</td></tr>}
              {list.rows.map((d) => (
                <tr key={d.id} onClick={() => navigate(`/ophthalmic/encounters/${d.encounter_id}`)} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/40 align-top">
                  <td className="px-4 py-2 whitespace-nowrap">{formatDateTime(d.created_at)}<span className="block text-xs text-gray-500">{d.kind === 'paciente' ? 'Antecedentes del paciente' : `Consulta · versión ${d.record_version}`}</span></td>
                  <td className="px-4 py-2">{d.patient}<span className="block text-xs text-gray-500 font-mono">{d.patient_document}</span></td>
                  <td className="px-4 py-2">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded ${RDA_STATUS[d.status]?.cls}`}>{RDA_STATUS[d.status]?.label}</span>
                    {d.simulated && <span className="block text-xs text-amber-700">Simulación</span>}
                  </td>
                  <td className="px-4 py-2 text-xs max-w-md">
                    {d.errors > 0 && <span className="block text-red-600">{d.errors} error(es) de validación</span>}
                    {d.warnings > 0 && <span className="block text-amber-700">{d.warnings} aviso(s)</span>}
                    {d.last_error && <span className="block text-red-600 line-clamp-2">{d.last_error}</span>}
                    {d.sent_at && <span className="block text-gray-500">Enviado {formatDateTime(d.sent_at)} · {d.attempts} intento(s)</span>}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap text-right">
                    {['generado', 'error'].includes(d.status) && (
                      <button type="button" disabled={busy === d.id} onClick={(e) => send(e, d)} className="text-orange-700 hover:underline mr-3">{d.status === 'error' ? 'Reintentar' : 'Enviar'}</button>
                    )}
                    <button type="button" onClick={(e) => { e.stopPropagation(); downloadRdaJson(d.id).catch(() => toast.error('No se pudo descargar')); }} className="text-gray-600 dark:text-gray-300 hover:underline">JSON</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination {...list.paginationProps} />
        </div>
      </div>
    </Layout>
  );
}
