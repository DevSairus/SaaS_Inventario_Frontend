// frontend/src/pages/ophthalmic/PublicBookingStatusPage.jsx
// /citas/estado/:token — el paciente ve su cita agendada en línea y puede
// cancelarla. Sin datos clínicos. Siempre en tema claro.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarCheck2, MapPin, Phone, UserRound } from 'lucide-react';
import { onlineBookingApi } from '../../api/ophthalmic';

const STATUS = {
  programada: { label: 'Agendada', cls: 'bg-sky-100 text-sky-800' },
  confirmada: { label: 'Confirmada', cls: 'bg-green-100 text-green-800' },
  en_sala: { label: 'En el consultorio', cls: 'bg-green-100 text-green-800' },
  atendida: { label: 'Atendida', cls: 'bg-slate-100 text-slate-700' },
  no_asistio: { label: 'No asistió', cls: 'bg-amber-100 text-amber-800' },
  cancelada: { label: 'Cancelada', cls: 'bg-red-100 text-red-700' },
};

const titleCase = (s) => String(s || '').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const sentence = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export default function PublicBookingStatusPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Tu cita';
    onlineBookingApi.status(token).then((r) => setData(r.data.data)).catch((e) => setError(e?.response?.data?.message || 'No encontramos la cita'));
  }, [token]);

  const cancel = async () => {
    setBusy(true);
    try {
      const r = await onlineBookingApi.cancel(token);
      setData(r.data.data);
      setConfirming(false);
    } catch (e) {
      setError(e?.response?.data?.message || 'No se pudo cancelar');
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) return <div className="min-h-screen bg-slate-50 grid place-items-center p-6"><p className="text-slate-600">{error}</p></div>;
  if (!data) return <div className="min-h-screen bg-slate-50 grid place-items-center"><p className="text-slate-500">Cargando…</p></div>;
  const st = STATUS[data.status] || { label: data.status, cls: 'bg-slate-100 text-slate-700' };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-lg mx-auto px-4 py-5 flex items-center gap-3">
          {data.logo_url && <img src={data.logo_url} alt="" className="h-12 w-12 object-contain rounded-lg" />}
          <h1 className="text-lg font-bold">{data.company_name}</h1>
        </div>
      </header>
      <main className="max-w-lg mx-auto px-4 py-6 space-y-4">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold flex items-center gap-2"><CalendarCheck2 className="w-5 h-5 text-sky-600" /> {data.patient_first_name ? `${titleCase(data.patient_first_name)}, tu cita` : 'Tu cita'}</h2>
            <span className={`text-xs font-medium px-2 py-0.5 rounded ${st.cls}`}>{st.label}</span>
          </div>
          <p className="text-xl font-semibold">{sentence(data.when)}</p>
          <p className="text-sm text-slate-600">{data.type_label}</p>
          {data.professional && <p className="text-sm text-slate-600 flex items-center gap-1"><UserRound className="w-4 h-4" /> {data.professional}</p>}
          {data.branch && (
            <div className="text-sm text-slate-600 space-y-1">
              <p className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {[data.branch.name, data.branch.address, data.branch.city].filter(Boolean).join(' · ')}</p>
              {data.branch.phone && <p className="flex items-center gap-1"><Phone className="w-4 h-4" /> {data.branch.phone}</p>}
            </div>
          )}
          {['programada', 'confirmada'].includes(data.status) && <p className="text-xs text-slate-500">Guarda este enlace: desde aquí puedes ver o cancelar tu cita. Llega unos minutos antes y trae tu documento y tus gafas actuales.</p>}
        </section>

        {data.can_cancel && !confirming && (
          <button type="button" onClick={() => setConfirming(true)} className="w-full py-2.5 rounded-xl border border-red-200 text-red-700 bg-white hover:bg-red-50 text-sm">No puedo asistir: cancelar la cita</button>
        )}
        {confirming && (
          <div className="bg-white rounded-2xl border border-red-200 p-4 space-y-3">
            <p className="text-sm">¿Seguro que quieres cancelar la cita? El horario quedará libre para otro paciente.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="flex-1 py-2 rounded-xl border border-slate-300 text-sm">Volver</button>
              <button type="button" onClick={cancel} disabled={busy} className="flex-1 py-2 rounded-xl bg-red-600 text-white text-sm disabled:opacity-60">{busy ? 'Cancelando…' : 'Sí, cancelar'}</button>
            </div>
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {data.slug && ['cancelada', 'atendida', 'no_asistio'].includes(data.status) && (
          <Link to={`/citas/${data.slug}`} className="block text-center py-2.5 rounded-xl bg-sky-600 text-white text-sm font-medium">Agendar otra cita</Link>
        )}
      </main>
    </div>
  );
}
