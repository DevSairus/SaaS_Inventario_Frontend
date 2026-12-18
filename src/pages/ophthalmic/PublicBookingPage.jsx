// frontend/src/pages/ophthalmic/PublicBookingPage.jsx
// Página pública para agendar citas del consultorio: /citas/:slug. Se comparte
// en redes sociales, WhatsApp o la página web. Siempre en tema claro (no
// depende del tema del usuario). Pasos: sede → tipo de cita y profesional →
// día y hora → datos del paciente y autorización de datos.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarDays, Check, MapPin, Phone, UserRound } from 'lucide-react';
import DayCarousel from '../../components/workshop/booking/DayCarousel';
import DivipolaCitySelect from '../../components/common/DivipolaCitySelect';
import { buildDayCarousel, formatSlotTime } from '../../utils/publicBooking';
import { onlineBookingApi } from '../../api/ophthalmic';
import { localeDate } from '../../utils/formatters';

const input = 'w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500';
const label = 'block text-sm font-medium text-slate-700 mb-1';
const DOCS = [
  { code: 'CC', label: 'Cédula de ciudadanía' }, { code: 'TI', label: 'Tarjeta de identidad' }, { code: 'RC', label: 'Registro civil' },
  { code: 'CE', label: 'Cédula de extranjería' }, { code: 'PA', label: 'Pasaporte' }, { code: 'PT', label: 'Permiso por protección temporal' },
];
const EMPTY = {
  document_type: 'CC', document_number: '', first_name: '', second_name: '', first_last_name: '', second_last_name: '', birth_date: '', sex: '',
  mobile: '', email: '', residence_department_code: '', residence_city_code: '', payer_type: 'particular', payer_name: '', reason: '', accept_data_policy: false, website: '',
};
const msg = (e, f) => e?.response?.data?.message || f;

function Step({ n, title, done, children }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
      <h2 className="font-semibold text-slate-900 flex items-center gap-2">
        <span className={`w-7 h-7 rounded-full grid place-items-center text-sm ${done ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{done ? <Check className="w-4 h-4" /> : n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function PublicBookingPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);
  const [branchId, setBranchId] = useState(null);
  const [type, setType] = useState(null);
  const [professionalId, setProfessionalId] = useState('');
  const [date, setDate] = useState(null);
  const [slots, setSlots] = useState(null);
  const [time, setTime] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState(null);
  // Al entrar (o cambiar de tipo) se salta solo al primer día con cupos.
  const [autoPick, setAutoPick] = useState(true);

  useEffect(() => {
    document.title = 'Agenda tu cita';
    onlineBookingApi.publicInfo(slug)
      .then((r) => {
        const d = r.data.data;
        setInfo(d);
        document.title = `Agenda tu cita — ${d.company_name}`;
        if (d.branches.length === 1) setBranchId(d.branches[0].id);
      })
      .catch((e) => setError(msg(e, 'No encontramos este consultorio')));
  }, [slug]);

  const branch = info?.branches.find((b) => b.id === branchId) || null;
  const pros = useMemo(() => {
    if (!branch || !type) return [];
    const prof = branch.types.find((t) => t.code === type)?.profession;
    return branch.professionals.filter((p) => !prof || p.profession === prof);
  }, [branch, type]);
  const days = useMemo(() => {
    if (!info || !branch) return [];
    const [y, m, d] = info.today.split('-').map(Number);
    return buildDayCarousel(new Date(y, m - 1, d), Math.min(branch.max_days + 1, 60))
      .filter((day) => Boolean(branch.hours[new Date(`${day.dateKey}T12:00:00`).getDay()]));
  }, [info, branch]);

  useEffect(() => { setType(branch?.types.length === 1 ? branch.types[0].code : null); setProfessionalId(''); setDate(null); }, [branchId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setTime(null); setSlots(null); }, [type, professionalId, date]);
  useEffect(() => { if (days.length && !date && type) { setAutoPick(true); setDate(days[0].dateKey); } }, [days, type]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!branchId || !type || !date) return;
    let alive = true;
    onlineBookingApi.availability(slug, branchId, { date, type, professional_id: professionalId || undefined })
      .then((r) => {
        if (!alive) return;
        const list = r.data.data.slots;
        const i = days.findIndex((d) => d.dateKey === date);
        if (autoPick && !list.length && i >= 0 && i < days.length - 1) { setDate(days[i + 1].dateKey); return; }
        setAutoPick(false);
        setSlots(list);
      })
      .catch(() => { if (alive) setSlots([]); });
    return () => { alive = false; };
  }, [slug, branchId, type, professionalId, date]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.accept_data_policy) { setFormError('Debes autorizar el tratamiento de tus datos para agendar.'); return; }
    setSending(true);
    try {
      const { residence_department_code: _d, ...data } = form;
      const r = await onlineBookingApi.book(slug, branchId, { ...data, appointment_type: type, professional_id: professionalId || undefined, date, time });
      navigate(`/citas/estado/${r.data.data.token}`, { replace: true });
    } catch (err) {
      setFormError(msg(err, 'No pudimos agendar la cita. Intenta de nuevo.'));
      if (err?.response?.status === 409) {
        setTime(null);
        onlineBookingApi.availability(slug, branchId, { date, type, professional_id: professionalId || undefined }).then((r) => setSlots(r.data.data.slots)).catch(() => {});
      }
    } finally {
      setSending(false);
    }
  };

  if (error) {
    return <div className="min-h-screen bg-slate-50 grid place-items-center p-6"><p className="text-slate-600">{error}</p></div>;
  }
  if (!info) return <div className="min-h-screen bg-slate-50 grid place-items-center"><p className="text-slate-500">Cargando…</p></div>;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-2xl mx-auto px-4 py-5 flex items-center gap-3">
          {info.logo_url && <img src={info.logo_url} alt="" className="h-12 w-12 object-contain rounded-lg" />}
          <div>
            <h1 className="text-lg font-bold">{info.company_name}</h1>
            <p className="text-sm text-slate-500">Agenda tu cita en línea</p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {info.branches.length === 0 && <p className="text-slate-600 text-center py-10">Por ahora no hay agenda en línea disponible. Comunícate directamente con el consultorio.</p>}

        {info.branches.length > 1 && (
          <Step n={1} title="Elige la sede" done={Boolean(branch)}>
            <div className="grid sm:grid-cols-2 gap-2">
              {info.branches.map((b) => (
                <button key={b.id} type="button" onClick={() => setBranchId(b.id)}
                  className={`text-left rounded-xl border p-3 ${b.id === branchId ? 'border-sky-600 bg-sky-50' : 'border-slate-200 hover:border-sky-300'}`}>
                  <span className="font-medium block">{b.name}</span>
                  {(b.address || b.city) && <span className="text-xs text-slate-500 flex items-center gap-1 mt-1"><MapPin className="w-3 h-3" />{[b.address, b.city].filter(Boolean).join(', ')}</span>}
                </button>
              ))}
            </div>
          </Step>
        )}

        {branch && (
          <>
            {(branch.message || branch.address || branch.phone) && (
              <div className="rounded-2xl bg-sky-50 border border-sky-100 p-4 text-sm text-sky-900 space-y-1">
                {branch.message && <p className="whitespace-pre-wrap">{branch.message}</p>}
                {(branch.address || branch.city) && <p className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {[branch.address, branch.city].filter(Boolean).join(', ')}</p>}
                {branch.phone && <p className="flex items-center gap-1"><Phone className="w-4 h-4" /> {branch.phone}</p>}
              </div>
            )}

            <Step n={info.branches.length > 1 ? 2 : 1} title="¿Qué cita necesitas?" done={Boolean(type)}>
              <div className="grid sm:grid-cols-2 gap-2">
                {branch.types.map((t) => (
                  <button key={t.code} type="button" onClick={() => { setType(t.code); setProfessionalId(''); setAutoPick(true); }}
                    className={`text-left rounded-xl border p-3 text-sm ${t.code === type ? 'border-sky-600 bg-sky-50 font-medium' : 'border-slate-200 hover:border-sky-300'}`}>
                    {t.label}
                    {t.minutes && <span className="block text-xs text-slate-500 font-normal">{t.minutes} minutos</span>}
                  </button>
                ))}
              </div>
              {type && pros.length > 1 && (
                <div>
                  <span className={label}>Profesional</span>
                  <select value={professionalId} onChange={(e) => setProfessionalId(e.target.value)} className={input}>
                    <option value="">Cualquiera disponible</option>
                    {pros.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.profession_label}{p.specialty ? ` (${p.specialty})` : ''}</option>)}
                  </select>
                </div>
              )}
              {type && pros.length === 1 && <p className="text-sm text-slate-600 flex items-center gap-1"><UserRound className="w-4 h-4" /> Te atiende {pros[0].name} ({pros[0].profession_label})</p>}
              {type && pros.length === 0 && <p className="text-sm text-amber-700">No hay profesionales disponibles en línea para este tipo de cita.</p>}
            </Step>

            {type && pros.length > 0 && (
              <Step n={info.branches.length > 1 ? 3 : 2} title="Elige día y hora" done={Boolean(time)}>
                {days.length === 0 ? <p className="text-sm text-slate-600">No hay días disponibles.</p> : (
                  <DayCarousel days={days} value={date} onChange={(d) => { setAutoPick(false); setDate(d); }} />
                )}
                {date && slots === null && <p className="text-sm text-slate-500">Buscando horarios…</p>}
                {date && slots?.length === 0 && <p className="text-sm text-slate-600">No quedan horarios este día. Prueba otro.</p>}
                {slots?.length > 0 && (
                  // Columnas en style: index.css fuerza grid-cols-* a una columna en celular.
                  <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(6.5rem, 1fr))' }}>
                    {slots.map((s) => (
                      <button key={s.time} type="button" onClick={() => setTime(s.time)}
                        className={`rounded-xl border py-2 text-sm ${s.time === time ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white hover:border-sky-300'}`}>
                        {formatSlotTime(s.time)}
                      </button>
                    ))}
                  </div>
                )}
              </Step>
            )}

            {time && (
              <Step n={info.branches.length > 1 ? 4 : 3} title="Tus datos" done={false}>
                <form onSubmit={submit} className="space-y-3">
                  <p className="text-sm text-slate-600 flex items-center gap-1"><CalendarDays className="w-4 h-4" /> {localeDate(`${date}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long' })} a las {formatSlotTime(time)}</p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div><span className={label}>Tipo de documento</span><select value={form.document_type} onChange={set('document_type')} className={input}>{DOCS.map((d) => <option key={d.code} value={d.code}>{d.label}</option>)}</select></div>
                    <div><span className={label}>Número de documento *</span><input value={form.document_number} onChange={set('document_number')} required maxLength={20} inputMode="numeric" className={input} /></div>
                    <div><span className={label}>Primer nombre *</span><input value={form.first_name} onChange={set('first_name')} required maxLength={60} className={input} /></div>
                    <div><span className={label}>Segundo nombre</span><input value={form.second_name} onChange={set('second_name')} maxLength={60} className={input} /></div>
                    <div><span className={label}>Primer apellido *</span><input value={form.first_last_name} onChange={set('first_last_name')} required maxLength={60} className={input} /></div>
                    <div><span className={label}>Segundo apellido</span><input value={form.second_last_name} onChange={set('second_last_name')} maxLength={60} className={input} /></div>
                    <div><span className={label}>Fecha de nacimiento *</span><input type="date" value={form.birth_date} onChange={set('birth_date')} required className={input} /></div>
                    <div><span className={label}>Sexo *</span><select value={form.sex} onChange={set('sex')} required className={input}><option value="">Seleccionar…</option><option value="H">Hombre</option><option value="M">Mujer</option><option value="I">Indeterminado / intersexual</option></select></div>
                    <div><span className={label}>Celular (WhatsApp) *</span><input value={form.mobile} onChange={set('mobile')} required maxLength={30} inputMode="tel" className={input} /></div>
                    <div><span className={label}>Correo</span><input type="email" value={form.email} onChange={set('email')} maxLength={150} className={input} /></div>
                    <div className="sm:col-span-2">
                      <span className={label}>Municipio donde vives *</span>
                      <DivipolaCitySelect
                        departmentCode={form.residence_department_code}
                        cityCode={form.residence_city_code}
                        required
                        fetchCatalog={onlineBookingApi.divipola}
                        onChange={({ departmentCode, cityCode }) => setForm((f) => ({ ...f, residence_department_code: departmentCode || '', residence_city_code: cityCode || '' }))}
                      />
                    </div>
                    <div>
                      <span className={label}>¿Cómo pagas la consulta?</span>
                      <select value={form.payer_type} onChange={set('payer_type')} className={input}>
                        <option value="particular">Particular</option><option value="eps">EPS</option><option value="plan_complementario">Plan complementario / prepagada</option><option value="poliza">Póliza</option>
                      </select>
                    </div>
                    {form.payer_type !== 'particular' && <div><span className={label}>¿Cuál?</span><input value={form.payer_name} onChange={set('payer_name')} maxLength={150} className={input} /></div>}
                    <div className="sm:col-span-2"><span className={label}>Motivo (opcional)</span><textarea value={form.reason} onChange={set('reason')} rows={2} maxLength={500} className={input} placeholder="Ej.: veo borroso de lejos" /></div>
                  </div>
                  {/* Campo trampa para robots: oculto para las personas. */}
                  <input type="text" name="website" value={form.website} onChange={set('website')} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
                  <label className="flex gap-2 items-start text-sm text-slate-700">
                    <input type="checkbox" className="mt-1" checked={form.accept_data_policy} onChange={set('accept_data_policy')} />
                    <span>Autorizo a {info.company_name} a tratar mis datos personales y de salud para agendar y prestar la atención, conforme a la Ley 1581 de 2012 y su política de tratamiento de datos.</span>
                  </label>
                  {formError && <p className="text-sm text-red-600">{formError}</p>}
                  <button type="submit" disabled={sending} className="w-full py-3 rounded-xl bg-sky-600 text-white font-semibold hover:bg-sky-700 disabled:opacity-60">
                    {sending ? 'Agendando…' : 'Agendar cita'}
                  </button>
                </form>
              </Step>
            )}
          </>
        )}
        <p className="text-center text-xs text-slate-400 pt-4">Agenda en línea con Pitbox</p>
      </main>
    </div>
  );
}
