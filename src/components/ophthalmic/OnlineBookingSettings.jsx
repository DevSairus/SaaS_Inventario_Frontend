// frontend/src/components/ophthalmic/OnlineBookingSettings.jsx
// Consultorio → Configuración → Agendamiento en línea (por sede): el enlace
// público /citas/:slug para redes sociales, su código QR, el horario, los
// tipos de cita y los profesionales que se ofrecen.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Download, ExternalLink, Save, Share2 } from 'lucide-react';
import { ophthalmicApi, onlineBookingApi } from '../../api/ophthalmic';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const btn = 'inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm whitespace-nowrap hover:bg-gray-50 dark:hover:bg-gray-700';
const DAYS = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo']];
const TYPES = [
  ['consulta_optometria', 'Consulta de optometría'], ['consulta_oftalmologia', 'Consulta de oftalmología'], ['control', 'Control'],
  ['adaptacion_lentes_contacto', 'Adaptación de lentes de contacto'], ['ayuda_diagnostica', 'Examen diagnóstico'],
];

export default function OnlineBookingSettings({ branchId, sendBranch }) {
  const [form, setForm] = useState(null);
  const [pros, setPros] = useState([]);
  const [blocked, setBlocked] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!branchId) return;
    try {
      const [c, p] = await Promise.all([onlineBookingApi.getConfig(sendBranch ? branchId : undefined), ophthalmicApi.listProfessionalProfiles()]);
      setForm(c.data.data);
      setPros((p.data.data || []).filter((x) => x.has_profile && x.is_active));
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo cargar el agendamiento en línea');
    }
  }, [branchId, sendBranch]);
  useEffect(() => { load(); }, [load]);

  if (!form) return null;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setDay = (d, patch) => set('online_hours', { ...form.online_hours, [d]: patch === null ? undefined : { ...(form.online_hours[d] || { open: '08:00', close: '18:00' }), ...patch } });
  const toggleIn = (k, v, on) => set(k, on ? [...new Set([...(form[k] || []), v])] : (form[k] || []).filter((x) => x !== v));

  const save = async () => {
    setBusy(true);
    try {
      const hours = Object.fromEntries(Object.entries(form.online_hours || {}).filter(([, h]) => h));
      const r = await onlineBookingApi.saveConfig({
        branch_id: sendBranch ? branchId : undefined,
        online_booking_enabled: form.online_booking_enabled,
        online_hours: hours,
        online_types: form.online_types,
        online_professional_ids: form.online_professional_ids,
        online_min_notice_hours: Number(form.online_min_notice_hours),
        online_max_days: Number(form.online_max_days),
        online_blocked_dates: form.online_blocked_dates,
        online_message: form.online_message,
        appointment_minutes_by_type: form.appointment_minutes_by_type,
        online_slot_step_minutes: form.online_slot_step_minutes === '' ? null : form.online_slot_step_minutes,
        online_buffer_minutes: Number(form.online_buffer_minutes || 0),
      });
      setForm(r.data.data);
      toast.success(r.data.message);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo guardar');
    } finally {
      setBusy(false);
    }
  };

  const copy = () => navigator.clipboard.writeText(form.url).then(() => toast.success('Enlace copiado')).catch(() => toast.error('No se pudo copiar'));
  const downloadQr = async () => {
    try {
      const r = await onlineBookingApi.qr();
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `agendar-cita-${form.slug}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      toast.error('No se pudo generar el código QR');
    }
  };
  const waShare = form.url ? `https://wa.me/?text=${encodeURIComponent(`Agenda tu cita con nosotros aquí: ${form.url}`)}` : null;

  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4">
      <div>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">Agendamiento en línea</h2>
        <p className="text-sm text-gray-500 mt-0.5">Un enlace para publicar en redes sociales, WhatsApp o la página web: el paciente elige día y hora y la cita entra a la agenda. Configuración de esta sede.</p>
      </div>

      {!form.configured && <p className="text-sm text-amber-700">Guarda primero la configuración del consultorio de esta sede.</p>}

      <label className="flex gap-2 items-start text-sm">
        <input type="checkbox" className="mt-1" checked={form.online_booking_enabled} onChange={(e) => set('online_booking_enabled', e.target.checked)} />
        <span><span className="font-medium">Recibir citas en línea en esta sede</span><span className="block text-xs text-gray-500">Las citas llegan como «programada» y te avisa en el sistema; al paciente le llega un WhatsApp (con plantilla «Cita agendada en línea»).</span></span>
      </label>

      {form.url && (
        <div className="rounded-lg border border-orange-200 dark:border-orange-900 bg-orange-50 dark:bg-orange-950/20 p-3 space-y-2">
          <span className={label}>Enlace para compartir</span>
          <div className="flex flex-wrap gap-2 items-center">
            <code className="text-sm bg-white dark:bg-gray-900 px-2 py-1.5 rounded border border-gray-200 dark:border-gray-700 break-all flex-1 min-w-[14rem]">{form.url}</code>
            <button type="button" onClick={copy} className={btn}><Copy className="w-4 h-4" /> Copiar</button>
            <a href={form.url} target="_blank" rel="noreferrer" className={btn}><ExternalLink className="w-4 h-4" /> Abrir</a>
            {waShare && <a href={waShare} target="_blank" rel="noreferrer" className={btn}><Share2 className="w-4 h-4" /> WhatsApp</a>}
            <button type="button" onClick={downloadQr} className={btn}><Download className="w-4 h-4" /> Código QR</button>
          </div>
          <p className="text-xs text-gray-500">Es el mismo enlace para todas las sedes: si hay varias con citas en línea, el paciente elige la sede.</p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        <div>
          <span className={label}>Horario de atención en línea</span>
          <div className="space-y-1.5">
            {DAYS.map(([d, name]) => {
              const h = form.online_hours?.[d];
              return (
                <div key={d} className="flex items-center gap-2 text-sm">
                  <label className="flex items-center gap-2 w-28"><input type="checkbox" checked={Boolean(h)} onChange={(e) => setDay(d, e.target.checked ? {} : null)} /> {name}</label>
                  {h ? (
                    <>
                      <input type="time" value={h.open} onChange={(e) => setDay(d, { open: e.target.value })} className={`${input} w-28`} />
                      <span className="text-gray-400">a</span>
                      <input type="time" value={h.close} onChange={(e) => setDay(d, { close: e.target.value })} className={`${input} w-28`} />
                    </>
                  ) : <span className="text-gray-400">Cerrado</span>}
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <div>
              <span className={label}>Horarios cada</span>
              <select value={form.online_slot_step_minutes ?? ''} onChange={(e) => set('online_slot_step_minutes', e.target.value === '' ? null : Number(e.target.value))} className={input}>
                <option value="">Según la duración</option>
                {[10, 15, 20, 30, 40, 45, 60].map((m) => <option key={m} value={m}>{m} minutos</option>)}
              </select>
            </div>
            <div>
              <span className={label}>Descanso entre citas (min)</span>
              <input type="number" min={0} max={60} value={form.online_buffer_minutes ?? 0} onChange={(e) => set('online_buffer_minutes', e.target.value)} className={input} />
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-1">El descanso queda libre después de cada cita (alistar el consultorio) y se respeta alrededor de las citas ya agendadas.</p>
        </div>
        <div className="space-y-4">
          <div>
            <span className={label}>Tipos de cita y su duración</span>
            {TYPES.map(([code, name]) => (
              <div key={code} className="flex items-center gap-2 text-sm py-0.5">
                <label className="flex items-center gap-2 flex-1"><input type="checkbox" checked={(form.online_types || []).includes(code)} onChange={(e) => toggleIn('online_types', code, e.target.checked)} /> {name}</label>
                <input type="number" min={5} max={240} value={form.appointment_minutes_by_type?.[code] ?? ''} placeholder={String(form.appointment_minutes)}
                  onChange={(e) => set('appointment_minutes_by_type', { ...(form.appointment_minutes_by_type || {}), [code]: e.target.value === '' ? undefined : Number(e.target.value) })}
                  className="w-20 shrink-0 px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800" aria-label={`Duración de ${name}`} />
                <span className="text-xs text-gray-500 w-8">min</span>
              </div>
            ))}
            <p className="text-xs text-gray-500 mt-1">Marcado = se puede pedir en línea. La duración también se usa en la agenda interna; vacía = la general de la sede ({form.appointment_minutes} min).</p>
          </div>
          <div>
            <span className={label}>Profesionales que atienden en línea</span>
            {pros.length === 0 && <p className="text-xs text-amber-700">No hay profesionales con perfil activo (Configuración → Profesionales).</p>}
            {pros.map((p) => (
              <label key={p.user_id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={(form.online_professional_ids || []).includes(p.user_id)} onChange={(e) => toggleIn('online_professional_ids', p.user_id, e.target.checked)} />
                {p.name} <span className="text-xs text-gray-500">{p.profession_label}</span>
              </label>
            ))}
            <p className="text-xs text-gray-500 mt-1">Sin marcar ninguno, se ofrecen todos los que tienen perfil activo.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><span className={label}>Anticipación mínima (horas)</span><input type="number" min={0} max={168} value={form.online_min_notice_hours} onChange={(e) => set('online_min_notice_hours', e.target.value)} className={input} /></div>
          <div><span className={label}>Agendar hasta (días)</span><input type="number" min={1} max={180} value={form.online_max_days} onChange={(e) => set('online_max_days', e.target.value)} className={input} /></div>
        </div>
        <div>
          <span className={label}>Días sin citas en línea (festivos, vacaciones)</span>
          <div className="flex gap-2">
            <input type="date" value={blocked} onChange={(e) => setBlocked(e.target.value)} className={input} />
            <button type="button" onClick={() => { if (blocked) { toggleIn('online_blocked_dates', blocked, true); setBlocked(''); } }} className={btn}>Agregar</button>
          </div>
          <div className="flex flex-wrap gap-1 mt-2">
            {(form.online_blocked_dates || []).map((d) => (
              <button key={d} type="button" onClick={() => toggleIn('online_blocked_dates', d, false)} className="text-xs px-2 py-1 rounded bg-gray-100 dark:bg-gray-700 hover:line-through" title="Quitar">{d} ✕</button>
            ))}
          </div>
        </div>
        <div className="md:col-span-2">
          <span className={label}>Mensaje para el paciente (opcional)</span>
          <textarea value={form.online_message || ''} onChange={(e) => set('online_message', e.target.value)} rows={2} maxLength={1000} className={input} placeholder="Ej.: Trae tus gafas actuales y tu documento. Parqueadero en el sótano." />
        </div>
      </div>

      <div className="flex justify-end">
        <button type="button" onClick={save} disabled={busy || !form.configured} className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium whitespace-nowrap hover:bg-orange-700 disabled:opacity-60">
          <Save className="w-4 h-4" /> Guardar agendamiento en línea
        </button>
      </div>
    </section>
  );
}
