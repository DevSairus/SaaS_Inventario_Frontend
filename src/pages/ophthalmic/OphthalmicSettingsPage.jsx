// frontend/src/pages/ophthalmic/OphthalmicSettingsPage.jsx
// Consultorio oftálmico — configuración de la sede: prestador (tipo, REPS,
// servicios habilitados), profesional responsable y banderas de facturación en
// salud / RIPS y óptica. El administrador elige la sede; los demás roles
// configuran la sede activa (el backend aplica la misma regla).
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Save, Settings } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import useAuthStore from '../../store/authStore';
import useBranchStore from '../../store/branchStore';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { ophthalmicApi, PROVIDER_TYPES, PROFESSIONS, HABILITATED_SERVICES } from '../../api/ophthalmic';
import ProfessionalsSettings from '../../components/ophthalmic/ProfessionalsSettings';
import TariffsSettings from '../../components/ophthalmic/TariffsSettings';
import ClinicalTemplatesSettings from '../../components/ophthalmic/ClinicalTemplatesSettings';
import RdaSettings from '../../components/ophthalmic/RdaSettings';
import OnlineBookingSettings from '../../components/ophthalmic/OnlineBookingSettings';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 disabled:bg-gray-100 dark:disabled:bg-gray-900';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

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

function Check({ checked, onChange, disabled, title, hint }) {
  return (
    <label className={`flex gap-3 items-start ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <input type="checkbox" className="mt-1" checked={Boolean(checked)} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{title}</span>
        {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      </span>
    </label>
  );
}

export default function OphthalmicSettingsPage() {
  const user = useAuthStore((s) => s.user);
  const { branches, activeBranchId } = useBranchStore();
  const can = usePermissions();
  const canEdit = can('ophthalmic.settings');
  const isAdmin = ['admin', 'super_admin'].includes(user?.role);
  const [params, setParams] = useSearchParams();
  const branchId = (isAdmin && params.get('branch_id')) || activeBranchId;

  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!branchId) return;
    setForm(null);
    try {
      const r = await ophthalmicApi.getSettings(isAdmin ? branchId : undefined);
      setForm(r.data.data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo cargar la configuración');
    }
  }, [branchId, isAdmin]);

  useEffect(() => { load(); }, [load]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const setText = (k) => (e) => set(k)(e.target.value);
  const toggleService = (value, on) => setForm((f) => ({
    ...f,
    habilitated_services: on ? [...new Set([...(f.habilitated_services || []), value])] : (f.habilitated_services || []).filter((s) => s !== value),
  }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await ophthalmicApi.saveSettings({ ...form, branch_id: isAdmin ? branchId : undefined });
      setForm(r.data.data);
      toast.success('Configuración guardada');
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  const ro = !canEdit;

  return (
    <Layout>
      <form onSubmit={save} className="space-y-5 max-w-4xl">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <Link to="/ophthalmic" className="text-sm text-gray-500 hover:underline inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Consultorio</Link>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mt-1"><Settings className="w-6 h-6" /> Configuración del consultorio</h1>
            <p className="text-sm text-gray-500 mt-0.5">Una configuración por sede. Estos datos salen en la fórmula y en la factura en salud.</p>
          </div>
          {isAdmin && branches.length > 1 && (
            <select
              value={branchId || ''}
              onChange={(e) => setParams({ branch_id: e.target.value })}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800"
            >
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}
        </div>

        {!form ? (
          <p className="text-sm text-gray-500">Cargando…</p>
        ) : (
          <>
            {form.missing?.length > 0 && (
              <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-200">
                {form.configured ? 'Faltan datos: ' : 'Esta sede aún no está configurada. Faltan: '}{form.missing.join(', ')}.
              </div>
            )}

            <Section title="Prestador de servicios de salud" hint="Como aparece inscrito en el REPS (Resolución 3100 de 2019).">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Tipo de prestador</label>
                  <select value={form.provider_type} onChange={setText('provider_type')} disabled={ro} className={input}>
                    {PROVIDER_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={label}>Nombre del prestador</label>
                  <input value={form.provider_name || ''} onChange={setText('provider_name')} disabled={ro} maxLength={200} className={input} placeholder="Razón social o nombre del profesional" />
                </div>
                <div>
                  <label className={label}>Código de habilitación (REPS)</label>
                  <input value={form.reps_code || ''} onChange={setText('reps_code')} disabled={ro} maxLength={20} inputMode="numeric" className={`${input} font-mono`} placeholder="10 a 12 dígitos" />
                  <p className="text-xs text-gray-500 mt-1">Va en la factura electrónica en salud.</p>
                </div>
                <div>
                  <label className={label}>Habilitación vigente hasta</label>
                  <input type="date" value={form.habilitation_valid_until || ''} onChange={setText('habilitation_valid_until')} disabled={ro} className={input} />
                  <p className="text-xs text-gray-500 mt-1">Opcional. Servirá para avisar antes del vencimiento.</p>
                </div>
              </div>
              <div>
                <span className={label}>Servicios habilitados en la sede</span>
                <div className="grid sm:grid-cols-2 gap-2">
                  {HABILITATED_SERVICES.map((s) => (
                    <Check key={s.value} title={s.label} disabled={ro}
                      checked={(form.habilitated_services || []).includes(s.value)}
                      onChange={(on) => toggleService(s.value, on)} />
                  ))}
                </div>
              </div>
            </Section>

            <Section title="Profesional responsable" hint="Optómetra u oftalmólogo responsable de la sede y de la dispensación (Decreto 1030 de 2007).">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Nombre completo</label>
                  <input value={form.responsible_name || ''} onChange={setText('responsible_name')} disabled={ro} maxLength={150} className={input} />
                </div>
                <div>
                  <label className={label}>Documento</label>
                  <input value={form.responsible_document || ''} onChange={setText('responsible_document')} disabled={ro} maxLength={30} className={input} />
                </div>
                <div>
                  <label className={label}>Profesión</label>
                  <select value={form.responsible_profession || ''} onChange={(e) => set('responsible_profession')(e.target.value || null)} disabled={ro} className={input}>
                    <option value="">Seleccionar…</option>
                    {PROFESSIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={label}>Registro profesional</label>
                  <input value={form.responsible_registration || ''} onChange={setText('responsible_registration')} disabled={ro} maxLength={50} className={input} placeholder="Tarjeta profesional / RETHUS" />
                </div>
              </div>
            </Section>

            <Section title="Agenda y admisión">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Duración por defecto de la cita (minutos)</label>
                  <input type="number" min={5} max={240} value={form.appointment_minutes ?? 20} onChange={setText('appointment_minutes')} disabled={ro} className={input} />
                </div>
              </div>
              <Check
                title="Recordatorio automático por WhatsApp el día anterior"
                hint="Sale a las 9:20 a. m. a las citas del día siguiente. Necesita WhatsApp conectado y una plantilla aprobada asignada a «Recordatorio de cita» (grupo Consultorio)."
                checked={form.auto_reminders} disabled={ro} onChange={set('auto_reminders')}
              />
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Recordar el control con cuántos días de anticipación al vencimiento de la fórmula</label>
                  <input type="number" min={1} max={120} value={form.rx_reminder_days ?? 30} onChange={setText('rx_reminder_days')} disabled={ro} className={input} />
                </div>
              </div>
              <Check
                title="Recordatorio de control automático por WhatsApp"
                hint="Sale a las 9:25 a. m., una vez por fórmula, a los pacientes sin cita futura cuya fórmula vence en ese plazo. Necesita WhatsApp conectado y una plantilla asignada a «Recordatorio de control». La lista está en Consultorio → Controles por vencer."
                checked={form.rx_reminders_auto} disabled={ro} onChange={set('rx_reminders_auto')}
              />
              <div>
                <label className={label}>Texto del consentimiento informado</label>
                <textarea value={form.informed_consent_text || ''} onChange={setText('informed_consent_text')} disabled={ro} rows={6} maxLength={10000} className={input}
                  placeholder="Ej.: Autorizo al profesional a realizarme el examen visual y las pruebas diagnósticas necesarias. Se me explicaron su propósito, beneficios y riesgos…" />
                <p className="text-xs text-gray-500 mt-1">Se imprime en la admisión para la firma. Cada admisión guarda la huella (hash) del texto vigente. El texto lo debe validar el asesor del consultorio.</p>
              </div>
            </Section>

            <Section title="Facturación y óptica">
              <Check
                title="Factura electrónica en salud y RIPS"
                hint="Obligatorio para este consultorio: activa el código REPS, contratos y RIPS en la factura."
                checked={form.health_billing_enabled} disabled={ro}
                onChange={(on) => setForm((f) => ({ ...f, health_billing_enabled: on, rips_for_private_patients: on ? f.rips_for_private_patients : false }))}
              />
              <div className="pl-7">
                <Check
                  title="También para pacientes particulares"
                  hint="Decisión del consultorio: RIPS también para particulares (pago directo)."
                  checked={form.rips_for_private_patients} disabled={ro || !form.health_billing_enabled}
                  onChange={set('rips_for_private_patients')}
                />
              </div>
              <Check
                title="La sede dispensa gafas y lentes"
                hint="Óptica con consultorio: entrega bajo supervisión del profesional responsable."
                checked={form.dispenses_optical} disabled={ro} onChange={set('dispenses_optical')}
              />
              <Check
                title="Bisela y monta lentes en la sede"
                hint="Taller óptico propio. Puede exigir certificación adicional ante la secretaría de salud (por confirmar)."
                checked={form.fits_lenses_on_site} disabled={ro} onChange={set('fits_lenses_on_site')}
              />
              <div>
                <label className={label}>Notas</label>
                <textarea value={form.notes || ''} onChange={setText('notes')} disabled={ro} rows={3} maxLength={2000} className={input} />
              </div>
            </Section>

            {canEdit && (
              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2.5 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60">
                  <Save className="w-4 h-4" /> {saving ? 'Guardando…' : 'Guardar'}
                </button>
              </div>
            )}
          </>
        )}
      </form>
      {/* Fuera del <form>: el modal del perfil tiene su propio formulario. */}
      {canEdit && <div className="max-w-4xl mt-5 space-y-5"><OnlineBookingSettings key={`ob-${branchId}`} branchId={branchId} sendBranch={isAdmin} /><RdaSettings branchId={branchId} sendBranch={isAdmin} /><TariffsSettings /><ClinicalTemplatesSettings /><ProfessionalsSettings /></div>}
    </Layout>
  );
}
