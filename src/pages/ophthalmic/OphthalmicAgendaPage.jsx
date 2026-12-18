// frontend/src/pages/ophthalmic/OphthalmicAgendaPage.jsx
// Consultorio oftálmico — agenda del día por sede (Fase 1): agendar, confirmar,
// admitir (tipo de usuario, pagador y consentimiento informado), reagendar,
// cancelar, no asistió y WhatsApp. ?patient_id= abre "Nueva cita" con ese paciente.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarDays, ChevronLeft, ChevronRight, MessageCircle, Plus } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import Combobox from '../../components/common/Combobox';
import useAuthStore from '../../store/authStore';
import useBranchStore from '../../store/branchStore';
import { usePermissions } from '../../store/tenantPermissionsStore';
import useWhatsAppPitbox from '../../hooks/useWhatsAppPitbox';
import { promptDialog, confirmDialog } from '../../utils/dialogs';
import ChargeModal from '../../components/ophthalmic/ChargeModal';
import {
  ophthalmicApi, APPOINTMENT_TYPES, APPOINTMENT_STATUS, appointmentTypeLabel, patientFullName,
} from '../../api/ophthalmic';
import { localeDate } from '../../utils/formatters';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const btn = 'px-2 py-1 text-xs rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50';
const primary = 'px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60';

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const shiftDay = (date, days) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const timeOf = (iso) => new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false });
const dayTitle = (date) => localeDate(`${date}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const apiMsg = (e, fallback) => e?.response?.data?.message || fallback;

// ── Nueva cita ───────────────────────────────────────────────────────────────

function NewAppointmentModal({ open, onClose, onSaved, date, professionals, catalogs, initialPatient, branchId }) {
  const [form, setForm] = useState(null);
  const [patient, setPatient] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPatient(initialPatient || null);
    setForm({
      professional_id: professionals[0]?.id || '', date, time: '08:00', duration_minutes: '', appointment_type: 'consulta_optometria',
      payer_type: 'particular', payer_name: initialPatient?.insurer_name || '', reason: '',
    });
  }, [open, date, professionals, initialPatient]);

  if (!open || !form) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const searchPatients = async (q) => {
    const r = await ophthalmicApi.listPatients({ search: q, limit: 20 });
    return r.data.data || [];
  };

  const save = async (e) => {
    e.preventDefault();
    if (!patient) return toast.error('Elige el paciente');
    setSaving(true);
    try {
      await ophthalmicApi.createAppointment({ ...form, patient_id: patient.id, duration_minutes: form.duration_minutes || undefined, branch_id: branchId });
      toast.success('Cita agendada');
      onSaved(form.date);
    } catch (err) {
      toast.error(apiMsg(err, 'No se pudo agendar'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={open} onClose={onClose} title="Nueva cita">
      <form onSubmit={save} className="space-y-4 p-1">
        <div>
          <span className={label}>Paciente *</span>
          <Combobox
            placeholder="Buscar por documento o nombre"
            items={patient ? [patient] : []}
            value={patient?.id || null}
            displayValue={patient ? `${patient.document_type} ${patient.document_number} — ${patient.full_name || patientFullName(patient)}` : ''}
            getSearchText={(p) => `${p.document_number} ${p.full_name || patientFullName(p)}`}
            remoteSearch={searchPatients}
            renderItem={(p) => <span><span className="font-mono text-xs text-gray-500">{p.document_type} {p.document_number}</span> {p.full_name || patientFullName(p)}</span>}
            onSelect={(p) => { setPatient(p); if (p?.insurer_name) setForm((f) => ({ ...f, payer_name: f.payer_name || p.insurer_name })); }}
            onClear={() => setPatient(null)}
            emptyText="Sin resultados. Crea el paciente en Pacientes."
          />
          <Link to="/ophthalmic/patients/new" className="text-xs text-orange-700 hover:underline">Crear paciente nuevo</Link>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <span className={label}>Profesional *</span>
            <select value={form.professional_id} onChange={set('professional_id')} required className={input}>
              <option value="">Seleccionar…</option>
              {professionals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>Tipo de cita</span>
            <select value={form.appointment_type} onChange={set('appointment_type')} className={input}>
              {APPOINTMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>Fecha *</span>
            <input type="date" value={form.date} onChange={set('date')} required className={input} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className={label}>Hora *</span>
              <input type="time" value={form.time} onChange={set('time')} required className={input} />
            </div>
            <div>
              <span className={label}>Minutos</span>
              <input type="number" min={5} max={480} value={form.duration_minutes} onChange={set('duration_minutes')} placeholder="Según el tipo" className={input} />
            </div>
          </div>
          <div>
            <span className={label}>Pagador</span>
            <select value={form.payer_type} onChange={set('payer_type')} className={input}>
              {catalogs.payer_types.map((p) => <option key={p.code} value={p.code}>{p.label}</option>)}
            </select>
          </div>
          {form.payer_type !== 'particular' && (
            <div>
              <span className={label}>Nombre del pagador</span>
              <input value={form.payer_name} onChange={set('payer_name')} maxLength={150} className={input} />
            </div>
          )}
        </div>
        <div>
          <span className={label}>Motivo</span>
          <textarea value={form.reason} onChange={set('reason')} rows={2} maxLength={2000} className={input} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving} className={primary}>{saving ? 'Agendando…' : 'Agendar'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Admisión ─────────────────────────────────────────────────────────────────

function AdmitModal({ appointment, onClose, onSaved, catalogs, consentText }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!appointment) return;
    setForm({
      user_type: appointment.patient?.user_type || '12',
      payer_type: appointment.payer_type || 'particular',
      payer_name: appointment.payer_name || '',
      informed_consent: false,
      consent_method: 'firma_fisica',
    });
  }, [appointment]);

  if (!appointment || !form) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await ophthalmicApi.admitAppointment(appointment.id, form);
      const habeas = r.data.data?.habeas_data_status;
      toast.success('Paciente admitido: queda en sala');
      if (habeas !== 'accepted' && appointment.patient?.customer_id) {
        toast('El paciente no ha autorizado el tratamiento de datos. Pídela desde su ficha.', { icon: '⚠️', duration: 7000 });
      }
      onSaved();
    } catch (err) {
      toast.error(apiMsg(err, 'No se pudo admitir'));
    } finally {
      setSaving(false);
    }
  };

  const openConsent = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.title = 'Consentimiento informado';
    const pre = w.document.createElement('pre');
    pre.style.cssText = 'white-space:pre-wrap;font:14px/1.5 sans-serif;max-width:720px;margin:32px auto';
    pre.textContent = `${consentText}\n\nPaciente: ${appointment.patient_name}\nDocumento: ${appointment.patient?.document_type} ${appointment.patient?.document_number}\n\nFirma: ______________________________`;
    w.document.body.appendChild(pre);
    w.print();
  };

  return (
    <Modal isOpen onClose={onClose} title={`Admitir — ${appointment.patient_name}`}>
      <form onSubmit={save} className="space-y-4 p-1">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <span className={label}>Tipo de usuario en esta atención (RIPS)</span>
            <select value={form.user_type} onChange={set('user_type')} className={input}>
              {catalogs.user_types.map((u) => <option key={u.code} value={u.code}>{u.label}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>Pagador</span>
            <select value={form.payer_type} onChange={set('payer_type')} className={input}>
              {catalogs.payer_types.map((p) => <option key={p.code} value={p.code}>{p.label}</option>)}
            </select>
          </div>
          {form.payer_type !== 'particular' && (
            <div>
              <span className={label}>Nombre del pagador *</span>
              <input value={form.payer_name} onChange={set('payer_name')} required maxLength={150} className={input} />
            </div>
          )}
        </div>
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 space-y-2">
          <p className="text-sm font-medium text-gray-800 dark:text-gray-200">Consentimiento informado</p>
          {consentText ? (
            <button type="button" onClick={openConsent} className="text-sm text-orange-700 hover:underline">Imprimir el texto de la sede para firmar</button>
          ) : (
            <p className="text-xs text-gray-500">La sede no tiene texto de consentimiento configurado (Consultorio → Configuración).</p>
          )}
          <select value={form.consent_method} onChange={set('consent_method')} className={input}>
            <option value="firma_fisica">Firmado en papel por el paciente o su responsable</option>
            <option value="registro_profesional">Otorgado verbalmente, registrado por el profesional</option>
          </select>
          <label className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={form.informed_consent} onChange={set('informed_consent')} className="mt-1" />
            Dejo constancia de que el paciente (o su responsable) otorgó el consentimiento informado para esta atención.
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving || !form.informed_consent} className={primary}>{saving ? 'Admitiendo…' : 'Admitir'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Reagendar ────────────────────────────────────────────────────────────────

function RescheduleModal({ appointment, onClose, onSaved, professionals }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!appointment) return;
    setForm({ date: appointment.local_date, time: timeOf(appointment.scheduled_at), professional_id: appointment.professional_id });
  }, [appointment]);
  if (!appointment || !form) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await ophthalmicApi.rescheduleAppointment(appointment.id, form);
      toast.success('Cita reagendada');
      onSaved(form.date, appointment.id);
    } catch (err) {
      toast.error(apiMsg(err, 'No se pudo reagendar'));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} title={`Reagendar — ${appointment.patient_name}`} size="sm">
      <form onSubmit={save} className="space-y-4 p-1">
        <div className="grid grid-cols-2 gap-3">
          <div><span className={label}>Fecha</span><input type="date" value={form.date} onChange={set('date')} required className={input} /></div>
          <div><span className={label}>Hora</span><input type="time" value={form.time} onChange={set('time')} required className={input} /></div>
        </div>
        <div>
          <span className={label}>Profesional</span>
          <select value={form.professional_id} onChange={set('professional_id')} className={input}>
            {professionals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving} className={primary}>{saving ? 'Guardando…' : 'Reagendar'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Página ───────────────────────────────────────────────────────────────────

export default function OphthalmicAgendaPage() {
  const user = useAuthStore((s) => s.user);
  const { branches, activeBranchId } = useBranchStore();
  const isAdmin = ['admin', 'super_admin'].includes(user?.role);
  const can = usePermissions();
  const canSchedule = can('ophthalmic.appointments.write');
  const canAttend = can('ophthalmic.clinical.write');
  const canBill = can('ophthalmic.billing');
  const { sendFromBackend } = useWhatsAppPitbox();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [date, setDate] = useState(params.get('date') || todayStr());
  const [branchId, setBranchId] = useState(null);
  const [professionalId, setProfessionalId] = useState('');
  const [rows, setRows] = useState(null);
  const [professionals, setProfessionals] = useState([]);
  const [catalogs, setCatalogs] = useState(null);
  const [consentText, setConsentText] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [initialPatient, setInitialPatient] = useState(null);
  const [admitting, setAdmitting] = useState(null);
  const [moving, setMoving] = useState(null);
  const [charging, setCharging] = useState(null);
  const [busy, setBusy] = useState(null);

  const effectiveBranch = (isAdmin && branchId) || activeBranchId;

  useEffect(() => {
    ophthalmicApi.professionals().then((r) => setProfessionals(r.data.data || [])).catch(() => {});
    ophthalmicApi.patientCatalogs().then((r) => setCatalogs(r.data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!effectiveBranch) return;
    ophthalmicApi.getSettings(isAdmin ? effectiveBranch : undefined).then((r) => setConsentText(r.data.data?.informed_consent_text || null)).catch(() => {});
  }, [effectiveBranch, isAdmin]);

  // ?patient_id= → abre "Nueva cita" con el paciente elegido.
  useEffect(() => {
    const pid = params.get('patient_id');
    if (!pid || !canSchedule) return;
    ophthalmicApi.getPatient(pid).then((r) => { setInitialPatient(r.data.data); setShowNew(true); }).catch(() => {});
    params.delete('patient_id');
    setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canSchedule]);

  const load = useCallback(async () => {
    if (!effectiveBranch) return;
    try {
      const r = await ophthalmicApi.listAppointments({ date, professional_id: professionalId || undefined, branch_id: isAdmin ? effectiveBranch : undefined });
      setRows(r.data.data || []);
    } catch (e) {
      setRows([]);
      toast.error(apiMsg(e, 'No se pudo cargar la agenda'));
    }
  }, [date, professionalId, effectiveBranch, isAdmin]);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const c = {};
    for (const a of rows || []) c[a.status] = (c[a.status] || 0) + 1;
    return c;
  }, [rows]);

  const run = async (a, fn, ok) => {
    setBusy(a.id);
    try {
      await fn();
      if (ok) toast.success(ok);
      await load();
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo actualizar la cita'));
    } finally {
      setBusy(null);
    }
  };

  // Abre (o retoma) la atención de la cita; al firmarla, la cita queda atendida.
  const attend = async (a) => {
    setBusy(a.id);
    try {
      const r = await ophthalmicApi.openEncounter(a.id);
      navigate(`/ophthalmic/encounters/${r.data.data.id}`);
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo abrir la atención'));
      setBusy(null);
    }
  };

  const cancel = async (a) => {
    const reason = await promptDialog('Motivo de la cancelación', { title: `Cancelar cita de ${a.patient_name}`, required: true, placeholder: 'Ej.: el paciente pidió cambiar de día' });
    if (!reason?.trim()) return;
    await run(a, () => ophthalmicApi.cancelAppointment(a.id, reason.trim()), 'Cita cancelada');
    if (await confirmDialog('¿Avisar al paciente por WhatsApp?')) whatsapp(a, 'cancelacion');
  };

  const whatsapp = (a, type) => sendFromBackend(
    () => ophthalmicApi.sendAppointmentWhatsApp(a.id, type).then((r) => r.data),
    { sentText: 'Mensaje enviado por WhatsApp' },
  ).then(() => (type === 'recordatorio' ? load() : null));

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><CalendarDays className="w-6 h-6" /> Agenda</h1>
            <p className="text-sm text-gray-500 mt-0.5 first-letter:uppercase">{dayTitle(date)}</p>
          </div>
          {canSchedule && (
            <button type="button" onClick={() => { setInitialPatient(null); setShowNew(true); }} disabled={!catalogs} className={`inline-flex items-center gap-2 ${primary}`}>
              <Plus className="w-4 h-4" /> Nueva cita
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setDate(shiftDay(date, -1))} className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg" aria-label="Día anterior"><ChevronLeft className="w-4 h-4" /></button>
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800" />
          <button type="button" onClick={() => setDate(shiftDay(date, 1))} className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg" aria-label="Día siguiente"><ChevronRight className="w-4 h-4" /></button>
          <button type="button" onClick={() => setDate(todayStr())} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg">Hoy</button>
          <select value={professionalId} onChange={(e) => setProfessionalId(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800">
            <option value="">Todos los profesionales</option>
            {professionals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {isAdmin && branches.length > 1 && (
            <select value={effectiveBranch || ''} onChange={(e) => setBranchId(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}
          <div className="flex flex-wrap gap-1 text-xs ml-auto">
            {Object.entries(counts).map(([s, n]) => <span key={s} className={`px-2 py-0.5 rounded ${APPOINTMENT_STATUS[s]?.cls}`}>{APPOINTMENT_STATUS[s]?.label}: {n}</span>)}
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Hora</th><th className="px-4 py-2">Paciente</th><th className="px-4 py-2">Profesional</th>
                <th className="px-4 py-2">Tipo</th><th className="px-4 py-2">Pagador</th><th className="px-4 py-2">Estado</th><th className="px-4 py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!rows && <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {rows && rows.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-500">No hay citas este día.</td></tr>}
              {rows?.map((a) => {
                const open = ['programada', 'confirmada'].includes(a.status);
                const dis = busy === a.id;
                return (
                  <tr key={a.id} className={a.status === 'cancelada' ? 'opacity-60' : ''}>
                    <td className="px-4 py-2 whitespace-nowrap font-mono">{timeOf(a.scheduled_at)}<span className="block text-[11px] text-gray-500">{a.duration_minutes} min</span></td>
                    <td className="px-4 py-2">
                      <Link to={`/ophthalmic/patients/${a.patient_id}`} className="font-medium text-gray-900 dark:text-gray-100 hover:underline">{a.patient_name}</Link>
                      <span className="block text-xs text-gray-500 font-mono">{a.patient?.document_type} {a.patient?.document_number}</span>
                      {a.source === 'online' && <span className="inline-block text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200">En línea</span>}
                      {a.reason && <span className="block text-xs text-gray-500">{a.reason}</span>}
                    </td>
                    <td className="px-4 py-2">{a.professional_name}</td>
                    <td className="px-4 py-2">{appointmentTypeLabel(a.appointment_type)}</td>
                    <td className="px-4 py-2">{a.payer_type === 'particular' ? 'Particular' : a.payer_name || a.payer_type}</td>
                    <td className="px-4 py-2">
                      <span className={`text-[11px] px-1.5 py-0.5 rounded whitespace-nowrap ${APPOINTMENT_STATUS[a.status]?.cls}`}>{APPOINTMENT_STATUS[a.status]?.label}</span>
                      {a.reminder_sent_at && <span className="block text-[11px] text-gray-500 mt-0.5">Recordatorio enviado</span>}
                      {a.reminder_error && !a.reminder_sent_at && <span className="block text-[11px] text-red-600 mt-0.5" title={a.reminder_error}>Recordatorio falló</span>}
                      {a.charge?.status === 'facturado' && <Link to={`/sales/${a.charge.sale_id}`} className="block text-[11px] text-green-700 hover:underline mt-0.5">Cobrada</Link>}
                      {a.charge?.status === 'fallido' && <span className="block text-[11px] text-red-600 mt-0.5" title={a.charge.message}>Cobro falló</span>}
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex flex-wrap justify-end gap-1">
                        {canSchedule && a.status === 'programada' && <button type="button" disabled={dis} className={btn} onClick={() => run(a, () => ophthalmicApi.confirmAppointment(a.id), 'Cita confirmada')}>Confirmar</button>}
                        {canSchedule && open && <button type="button" disabled={dis} className={`${btn} border-orange-400 text-orange-700`} onClick={() => setAdmitting(a)}>Admitir</button>}
                        {canAttend && a.status === 'en_sala' && (
                          <button type="button" disabled={dis} className={`${btn} border-orange-500 bg-orange-600 text-white hover:bg-orange-700`} onClick={() => attend(a)}>Atender</button>
                        )}
                        {canBill && ['en_sala', 'atendida'].includes(a.status) && a.charge?.status !== 'facturado' && (
                          <button type="button" disabled={dis} className={`${btn} border-green-600 text-green-700`} onClick={() => setCharging(a)}>Cobrar</button>
                        )}
                        {canSchedule && open && <button type="button" disabled={dis} className={btn} onClick={() => setMoving(a)}>Reagendar</button>}
                        {canSchedule && open && <button type="button" disabled={dis} className={btn} onClick={() => run(a, () => ophthalmicApi.noShowAppointment(a.id), 'Marcada como no asistida')}>No asistió</button>}
                        {canSchedule && ['programada', 'confirmada', 'en_sala'].includes(a.status) && <button type="button" disabled={dis} className={`${btn} text-red-600`} onClick={() => cancel(a)}>Cancelar</button>}
                        {canSchedule && open && (
                          <button type="button" disabled={dis} className={`${btn} inline-flex items-center gap-1`} title="Enviar por WhatsApp"
                            onClick={() => whatsapp(a, a.status === 'programada' && !a.reminder_sent_at ? 'recordatorio' : 'confirmacion')}>
                            <MessageCircle className="w-3.5 h-3.5" /> {a.status === 'programada' && !a.reminder_sent_at ? 'Recordar' : 'Confirmación'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {catalogs && (
        <NewAppointmentModal
          open={showNew}
          onClose={() => setShowNew(false)}
          onSaved={(d) => { setShowNew(false); if (d !== date) setDate(d); else load(); }}
          date={date}
          professionals={professionals}
          catalogs={catalogs}
          initialPatient={initialPatient}
          branchId={isAdmin ? effectiveBranch : undefined}
        />
      )}
      {catalogs && admitting && (
        <AdmitModal appointment={admitting} catalogs={catalogs} consentText={consentText} onClose={() => setAdmitting(null)} onSaved={() => { setAdmitting(null); load(); }} />
      )}
      {charging && (
        <ChargeModal appointment={charging} onClose={() => setCharging(null)} onDone={() => { setCharging(null); load(); }} />
      )}
      {moving && (
        <RescheduleModal
          appointment={moving}
          professionals={professionals}
          onClose={() => setMoving(null)}
          onSaved={async (d) => {
            const a = moving;
            setMoving(null);
            if (d !== date) setDate(d); else load();
            if (await confirmDialog('¿Avisar al paciente por WhatsApp del cambio?')) whatsapp(a, 'reagendamiento');
          }}
        />
      )}
    </Layout>
  );
}
