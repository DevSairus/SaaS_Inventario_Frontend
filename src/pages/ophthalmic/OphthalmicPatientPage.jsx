// frontend/src/pages/ophthalmic/OphthalmicPatientPage.jsx
// Consultorio oftálmico — ficha del paciente (Fase 1): crear y editar con los
// datos del objeto "usuarios" del RIPS, acompañante, habeas data (flujo de
// consentimientos existente, sobre el cliente ligado) y citas del paciente.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowLeft, CalendarPlus, Save, UserRound } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import DivipolaCitySelect from '../../components/common/DivipolaCitySelect';
import HabeasDataPanel from '../../components/consents/HabeasDataPanel';
import { COUNTRIES } from '../../constants/countries';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { ophthalmicApi, APPOINTMENT_STATUS, appointmentTypeLabel, ENCOUNTER_STATUS, openPrescriptionPdf } from '../../api/ophthalmic';
import Modal from '../../components/common/Modal';
import { formatDateTime } from '../../utils/formatters';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 disabled:bg-gray-100 dark:disabled:bg-gray-900';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

const EMPTY = {
  document_type: 'CC', document_number: '', first_name: '', second_name: '', first_last_name: '', second_last_name: '',
  birth_date: '', sex: '', user_type: '12', residence_country: 'CO', residence_city_code: '', residence_department_code: '',
  residence_zone: '02', origin_country: 'CO', disability: false, ethnicity: '99', disability_type: '08', phone: '', mobile: '', email: '', address: '', occupation: '',
  insurer_name: '', guardian_name: '', guardian_document: '', guardian_relationship: '', guardian_phone: '', notes: '', is_active: true,
};

function Field({ title, children, className = '' }) {
  return <div className={className}><label className={label}>{title}</label>{children}</div>;
}

function Section({ title, hint, children }) {
  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4">
      <div>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
        {hint && <p className="text-sm text-gray-500 mt-0.5">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** Historia clínica del paciente (cada apertura queda en la auditoría de accesos). */
function ClinicalHistoryPanel({ patientId, canAudit }) {
  const [data, setData] = useState(null);
  const [log, setLog] = useState(null);
  useEffect(() => {
    ophthalmicApi.clinicalHistory(patientId).then((r) => setData(r.data.data)).catch(() => setData({ encounters: [], prescriptions: [] }));
  }, [patientId]);
  const openLog = () => ophthalmicApi.accessLog(patientId).then((r) => setLog(r.data.data)).catch((e) => toast.error(e.response?.data?.message || 'No se pudo cargar'));
  const pdf = (id) => openPrescriptionPdf(id).catch((e) => toast.error(e.response?.data?.message || 'No se pudo abrir el PDF'));

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">Historia clínica</h3>
        {canAudit && <button type="button" onClick={openLog} className="text-xs text-gray-500 hover:underline">Accesos</button>}
      </div>
      {!data ? <p className="text-sm text-gray-500">Cargando…</p> : data.encounters.length === 0 ? <p className="text-sm text-gray-500">Sin atenciones.</p> : (
        <ul className="space-y-2 text-sm">
          {data.encounters.map((e) => (
            <li key={e.id}>
              <Link to={`/ophthalmic/encounters/${e.id}`} className="flex justify-between gap-2 hover:underline">
                <span>
                  <span className="block">{formatDateTime(e.started_at)}</span>
                  <span className="text-xs text-gray-500">{e.template_name}{e.main_diagnosis ? ` · ${e.main_diagnosis.code}` : ''}{e.current_version > 1 ? ` · v${e.current_version}` : ''}</span>
                </span>
                <span className={`text-[11px] h-fit px-1.5 py-0.5 rounded ${ENCOUNTER_STATUS[e.status]?.cls}`}>{ENCOUNTER_STATUS[e.status]?.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data?.prescriptions?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-gray-500 uppercase mb-1">Fórmulas</h4>
          <ul className="space-y-1 text-sm">
            {data.prescriptions.map((p) => (
              <li key={p.id} className="flex justify-between gap-2">
                <button type="button" onClick={() => pdf(p.id)} className={`font-mono hover:underline ${p.annulled ? 'line-through text-gray-400' : 'text-orange-700'}`}>{p.number}</button>
                <span className="text-xs text-gray-500">{p.kind === 'gafas' ? 'Gafas' : 'L. contacto'} · {p.annulled ? 'anulada' : p.is_valid ? 'vigente' : 'vencida'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {log && (
        <Modal isOpen onClose={() => setLog(null)} title="Accesos a la historia clínica">
          {log.length === 0 ? <p className="text-sm text-gray-500 p-1">Sin accesos registrados.</p> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-gray-500 uppercase"><th className="py-1">Fecha</th><th>Usuario</th><th>Qué abrió</th><th>IP</th></tr></thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {log.map((r, i) => (
                  <tr key={i}>
                    <td className="py-1 whitespace-nowrap">{formatDateTime(r.at)}</td>
                    <td>{r.user}</td>
                    <td>{{ history: 'Listado de la historia', encounter: 'Atención', prescription_pdf: 'PDF de fórmula' }[r.resource] || r.resource}</td>
                    <td className="text-xs text-gray-500">{r.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Modal>
      )}
    </div>
  );
}

const ageOf = (birth) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth || '')) return null;
  const [y, m, d] = birth.split('-').map(Number);
  const t = new Date();
  return t.getFullYear() - y - ((t.getMonth() + 1 < m || (t.getMonth() + 1 === m && t.getDate() < d)) ? 1 : 0);
};

export default function OphthalmicPatientPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const can = usePermissions();
  const canEdit = can('ophthalmic.patients.write');
  const ro = !canEdit;

  const [catalogs, setCatalogs] = useState(null);
  const [form, setForm] = useState(isNew ? EMPTY : null);
  const [patient, setPatient] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    ophthalmicApi.patientCatalogs().then((r) => setCatalogs(r.data.data)).catch(() => toast.error('No se pudieron cargar los catálogos'));
  }, []);

  useEffect(() => {
    if (isNew) { setForm(EMPTY); setPatient(null); return; }
    ophthalmicApi.getPatient(id)
      .then((r) => {
        const p = r.data.data;
        setPatient(p);
        const f = { ...EMPTY };
        for (const k of Object.keys(EMPTY)) if (p[k] !== undefined && p[k] !== null) f[k] = p[k];
        f.residence_department_code = p.residence_department_code || '';
        setForm(f);
      })
      .catch((e) => { toast.error(e.response?.data?.message || 'No se pudo cargar el paciente'); navigate('/ophthalmic/patients'); });
  }, [id, isNew, navigate]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const age = useMemo(() => ageOf(form?.birth_date), [form?.birth_date]);
  const isMinor = age !== null && age < 18;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { residence_department_code: _dept, ...payload } = form;
      if (isNew) {
        const r = await ophthalmicApi.createPatient(payload);
        toast.success(r.data.customer_created ? 'Paciente creado (y su cliente para facturar)' : 'Paciente creado');
        navigate(`/ophthalmic/patients/${r.data.data.id}`, { replace: true });
      } else {
        const r = await ophthalmicApi.updatePatient(id, payload);
        setPatient((p) => ({ ...p, ...r.data.data }));
        toast.success('Paciente actualizado');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  if (!form || !catalogs) return <Layout><p className="text-sm text-gray-500">Cargando…</p></Layout>;

  const opts = (list) => list.map((x) => <option key={x.code} value={x.code}>{x.label}</option>);

  return (
    <Layout>
      <div className="flex flex-col lg:flex-row gap-5">
        <form onSubmit={save} className="space-y-5 flex-1 min-w-0 max-w-4xl">
          <div>
            <Link to="/ophthalmic/patients" className="text-sm text-gray-500 hover:underline inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Pacientes</Link>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mt-1">
              <UserRound className="w-6 h-6" /> {isNew ? 'Nuevo paciente' : patient?.full_name}
            </h1>
            {!isNew && <p className="text-sm text-gray-500 mt-0.5 font-mono">{patient?.document_type} {patient?.document_number}{patient?.age != null ? ` · ${patient.age} años` : ''}</p>}
          </div>

          {!isNew && patient?.warnings?.length > 0 && (
            <div className="flex gap-2 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <ul className="space-y-0.5">{patient.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            </div>
          )}

          <Section title="Identificación" hint="Como aparece en el documento. Va al RIPS.">
            <div className="grid sm:grid-cols-3 gap-4">
              <Field title="Tipo de documento *">
                <select value={form.document_type} onChange={set('document_type')} disabled={ro} className={input}>{opts(catalogs.document_types)}</select>
              </Field>
              <Field title="Número *">
                <input value={form.document_number} onChange={set('document_number')} disabled={ro} maxLength={20} required className={`${input} font-mono`} />
              </Field>
              <Field title="Fecha de nacimiento *">
                <input type="date" value={form.birth_date} onChange={set('birth_date')} disabled={ro} required className={input} />
                {age !== null && <p className="text-xs text-gray-500 mt-1">{age} años</p>}
              </Field>
              <Field title="Primer nombre *"><input value={form.first_name} onChange={set('first_name')} disabled={ro} required maxLength={60} className={input} /></Field>
              <Field title="Segundo nombre"><input value={form.second_name} onChange={set('second_name')} disabled={ro} maxLength={60} className={input} /></Field>
              <Field title="Sexo *">
                <select value={form.sex} onChange={set('sex')} disabled={ro} required className={input}>
                  <option value="">Seleccionar…</option>{opts(catalogs.sexes)}
                </select>
              </Field>
              <Field title="Primer apellido *"><input value={form.first_last_name} onChange={set('first_last_name')} disabled={ro} required maxLength={60} className={input} /></Field>
              <Field title="Segundo apellido"><input value={form.second_last_name} onChange={set('second_last_name')} disabled={ro} maxLength={60} className={input} /></Field>
              <Field title="País de origen">
                <select value={form.origin_country} onChange={set('origin_country')} disabled={ro} className={input}>
                  {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              </Field>
            </div>
          </Section>

          <Section title="Afiliación y residencia" hint="El tipo de usuario es el habitual; en la admisión se confirma para cada atención.">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field title="Tipo de usuario">
                <select value={form.user_type} onChange={set('user_type')} disabled={ro} className={input}>{opts(catalogs.user_types)}</select>
              </Field>
              <Field title="EPS o aseguradora">
                <input value={form.insurer_name} onChange={set('insurer_name')} disabled={ro} maxLength={150} className={input} placeholder="Opcional" />
              </Field>
              <Field title="País de residencia">
                <select value={form.residence_country} onChange={set('residence_country')} disabled={ro} className={input}>
                  {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              </Field>
              <Field title="Zona de residencia">
                <select value={form.residence_zone || ''} onChange={set('residence_zone')} disabled={ro} className={input}>
                  <option value="">Sin dato</option>{opts(catalogs.zones)}
                </select>
              </Field>
              {form.residence_country === 'CO' && (
                <div className="sm:col-span-2">
                  <span className={label}>Departamento y municipio de residencia *</span>
                  <DivipolaCitySelect
                    departmentCode={form.residence_department_code}
                    cityCode={form.residence_city_code}
                    disabled={ro}
                    required
                    onChange={({ departmentCode, cityCode }) => setForm((f) => ({ ...f, residence_department_code: departmentCode || '', residence_city_code: cityCode || '' }))}
                  />
                </div>
              )}
              <Field title="Pertenencia étnica">
                <select value={form.ethnicity || '99'} onChange={set('ethnicity')} disabled={ro} className={input}>{opts(catalogs.ethnic_groups || [])}</select>
              </Field>
              <Field title="Discapacidad">
                <select value={form.disability_type || ''} onChange={set('disability_type')} disabled={ro} className={input}>
                  {!form.disability_type && <option value="">{form.disability ? 'Tiene discapacidad: indica el tipo' : 'Sin dato'}</option>}
                  {opts(catalogs.disability_types || [])}
                </select>
              </Field>
            </div>
          </Section>

          <Section title="Contacto">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field title="Celular (WhatsApp)"><input value={form.mobile} onChange={set('mobile')} disabled={ro} maxLength={30} inputMode="tel" className={input} /></Field>
              <Field title="Otro teléfono"><input value={form.phone} onChange={set('phone')} disabled={ro} maxLength={30} inputMode="tel" className={input} /></Field>
              <Field title="Correo"><input type="email" value={form.email} onChange={set('email')} disabled={ro} maxLength={150} className={input} /></Field>
              <Field title="Ocupación"><input value={form.occupation} onChange={set('occupation')} disabled={ro} maxLength={100} className={input} /></Field>
              <Field title="Dirección" className="sm:col-span-2"><input value={form.address} onChange={set('address')} disabled={ro} maxLength={250} className={input} /></Field>
            </div>
          </Section>

          <Section title="Acompañante o responsable" hint={isMinor ? 'Paciente menor de edad: registra quién responde por él.' : 'Opcional para adultos.'}>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field title="Nombre"><input value={form.guardian_name} onChange={set('guardian_name')} disabled={ro} maxLength={150} className={input} /></Field>
              <Field title="Documento"><input value={form.guardian_document} onChange={set('guardian_document')} disabled={ro} maxLength={30} className={input} /></Field>
              <Field title="Parentesco"><input value={form.guardian_relationship} onChange={set('guardian_relationship')} disabled={ro} maxLength={50} className={input} /></Field>
              <Field title="Teléfono"><input value={form.guardian_phone} onChange={set('guardian_phone')} disabled={ro} maxLength={30} className={input} /></Field>
            </div>
          </Section>

          <Section title="Notas">
            <textarea value={form.notes || ''} onChange={set('notes')} disabled={ro} rows={3} maxLength={2000} className={input} />
            {!isNew && (
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={form.is_active} onChange={set('is_active')} disabled={ro} /> Paciente activo
              </label>
            )}
          </Section>

          {canEdit && (
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2.5 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60">
                <Save className="w-4 h-4" /> {saving ? 'Guardando…' : isNew ? 'Crear paciente' : 'Guardar cambios'}
              </button>
            </div>
          )}
        </form>

        {!isNew && patient && (
          <aside className="lg:w-80 space-y-4 shrink-0">
            {can('ophthalmic.appointments.write') && (
              <Link to={`/ophthalmic/agenda?patient_id=${patient.id}`} className="w-full inline-flex justify-center items-center gap-2 px-4 py-2.5 border border-orange-600 text-orange-700 rounded-lg text-sm font-medium hover:bg-orange-50 dark:hover:bg-orange-900/20">
                <CalendarPlus className="w-4 h-4" /> Agendar cita
              </Link>
            )}
            {can('ophthalmic.clinical.read') && <ClinicalHistoryPanel patientId={patient.id} canAudit={can('ophthalmic.settings')} />}
            {patient.customer_id ? (
              <HabeasDataPanel customerId={patient.customer_id} />
            ) : (
              <p className="text-sm text-gray-500 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
                Sin cliente ligado: la autorización de datos se pide cuando el paciente tenga un documento con equivalente DIAN.
              </p>
            )}
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
              <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100 mb-2">Citas</h3>
              {patient.appointments?.length ? (
                <ul className="space-y-2 text-sm">
                  {patient.appointments.map((a) => (
                    <li key={a.id} className="flex justify-between gap-2">
                      <span>
                        <span className="block">{formatDateTime(a.scheduled_at)}</span>
                        <span className="text-xs text-gray-500">{appointmentTypeLabel(a.appointment_type)}{a.professional ? ` · ${a.professional.first_name} ${a.professional.last_name || ''}` : ''}</span>
                      </span>
                      <span className={`text-[11px] h-fit px-1.5 py-0.5 rounded ${APPOINTMENT_STATUS[a.status]?.cls || ''}`}>{APPOINTMENT_STATUS[a.status]?.label || a.status}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-gray-500">Sin citas.</p>}
            </div>
          </aside>
        )}
      </div>
    </Layout>
  );
}
