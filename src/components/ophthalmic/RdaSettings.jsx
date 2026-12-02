// frontend/src/components/ophthalmic/RdaSettings.jsx
// Consultorio → Configuración → RDA (interoperabilidad de la historia clínica
// con el Ministerio, Res. 1888 de 2025). Una configuración por sede: las
// credenciales que entrega el Ministerio al prestador (portal IHCE), el número
// de la sede en el REPS y el envío automático al firmar la atención.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PlugZap, Save } from 'lucide-react';
import { ophthalmicApi } from '../../api/ophthalmic';
import { formatDateTime } from '../../utils/formatters';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 disabled:bg-gray-100 dark:disabled:bg-gray-900';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

const ENVIRONMENTS = [
  { value: 'simulacion', label: 'Simulación (no se conecta al Ministerio)' },
  { value: 'pruebas', label: 'Pruebas (sandbox del Ministerio)' },
  { value: 'produccion', label: 'Producción' },
];

export default function RdaSettings({ branchId, sendBranch }) {
  const [form, setForm] = useState(null);
  const [cats, setCats] = useState(null);
  const [secret, setSecret] = useState('');
  const [subKey, setSubKey] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!branchId) return;
    setForm(null);
    try {
      const [c, k] = await Promise.all([ophthalmicApi.getRdaConfig(sendBranch ? branchId : undefined), ophthalmicApi.rdaCatalogs()]);
      setForm(c.data.data);
      setCats(k.data.data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo cargar la configuración del RDA');
    }
  }, [branchId, sendBranch]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async () => {
    setBusy(true);
    try {
      const body = {
        branch_id: sendBranch ? branchId : undefined,
        enabled: form.enabled, environment: form.environment, auto_send: form.auto_send,
        base_url: form.base_url || '', token_url: form.token_url || '', client_id: form.client_id || '', scope: form.scope || '',
        location_code: form.location_code || '', care_modality: form.care_modality, care_environment: form.care_environment,
        ...(secret ? { client_secret: secret } : {}),
        ...(subKey ? { subscription_key: subKey } : {}),
      };
      const r = await ophthalmicApi.saveRdaConfig(body);
      setForm(r.data.data);
      setSecret('');
      setSubKey('');
      toast.success(r.data.message);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo guardar');
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const r = await ophthalmicApi.testRdaConfig(sendBranch ? branchId : undefined);
      if (r.data.success) toast.success(r.data.message); else toast.error(r.data.message, { duration: 10000 });
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo probar la conexión');
    } finally {
      setBusy(false);
    }
  };

  const real = form && form.environment !== 'simulacion';

  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">RDA — Resumen Digital de Atención (Ministerio de Salud)</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Resolución 1888 de 2025: cada atención firmada se reporta al mecanismo de interoperabilidad (IHCE). Las credenciales las pide el
            administrador del prestador en el portal del Ministerio. Configuración de esta sede.
          </p>
        </div>
        <Link to="/ophthalmic/rda" className="text-sm text-orange-700 hover:underline">Bandeja de RDA</Link>
      </div>
      {!form ? <p className="text-sm text-gray-500">Cargando…</p> : (
        <>
          {form.enabled && form.missing?.length > 0 && (
            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-200">
              Falta: {form.missing.join(', ')}.
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="flex gap-2 items-start text-sm">
              <input type="checkbox" className="mt-1" checked={Boolean(form.enabled)} onChange={set('enabled')} />
              <span><span className="font-medium">Reportar RDA en esta sede</span><span className="block text-xs text-gray-500">Se genera al firmar cada atención.</span></span>
            </label>
            <label className="flex gap-2 items-start text-sm">
              <input type="checkbox" className="mt-1" checked={Boolean(form.auto_send)} onChange={set('auto_send')} disabled={!form.enabled} />
              <span><span className="font-medium">Enviar automáticamente al firmar</span><span className="block text-xs text-gray-500">Si no, se envía desde la atención o la bandeja.</span></span>
            </label>
            <div>
              <label className={label}>Ambiente</label>
              <select value={form.environment} onChange={set('environment')} className={input}>
                {ENVIRONMENTS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
              </select>
            </div>
            <div>
              <label className={label}>Número de la sede en el REPS</label>
              <input value={form.location_code || ''} onChange={set('location_code')} maxLength={4} inputMode="numeric" placeholder="01" className={`${input} font-mono`} />
              <p className="text-xs text-gray-500 mt-1">La sede se reporta como «código de habilitación-número», p. ej. 050010123401-01.</p>
            </div>
            <div>
              <label className={label}>Modalidad de atención</label>
              <select value={form.care_modality} onChange={set('care_modality')} className={input}>
                {(cats?.tech_modalities || []).map((m) => <option key={m.code} value={m.code}>{m.code} · {m.label}</option>)}
              </select>
            </div>
            <div>
              <label className={label}>Entorno de atención</label>
              <select value={form.care_environment} onChange={set('care_environment')} className={input}>
                {(cats?.care_environments || []).map((m) => <option key={m.code} value={m.code}>{m.code} · {m.label}</option>)}
              </select>
            </div>
          </div>

          <div className={`grid sm:grid-cols-2 gap-4 ${real ? '' : 'opacity-60'}`}>
            <div className="sm:col-span-2">
              <label className={label}>URL base del API (la entrega el Ministerio con las credenciales)</label>
              <input value={form.base_url || ''} onChange={set('base_url')} disabled={!real} placeholder="https://…" className={`${input} font-mono`} />
            </div>
            <div className="sm:col-span-2">
              <label className={label}>URL del token (Microsoft Entra)</label>
              <input value={form.token_url || ''} onChange={set('token_url')} disabled={!real} placeholder="https://login.microsoftonline.com/<tenant>/oauth2/v2.0/token" className={`${input} font-mono`} />
            </div>
            <div>
              <label className={label}>Client ID</label>
              <input value={form.client_id || ''} onChange={set('client_id')} disabled={!real} className={`${input} font-mono`} />
            </div>
            <div>
              <label className={label}>Client secret</label>
              <input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} disabled={!real} autoComplete="new-password"
                placeholder={form.has_client_secret ? 'Guardado — escribe para reemplazarlo' : ''} className={input} />
            </div>
            <div>
              <label className={label}>Scope</label>
              <input value={form.scope || ''} onChange={set('scope')} disabled={!real} placeholder="api://…/.default" className={`${input} font-mono`} />
            </div>
            <div>
              <label className={label}>Llave de suscripción (Ocp-Apim-Subscription-Key)</label>
              <input type="password" value={subKey} onChange={(e) => setSubKey(e.target.value)} disabled={!real} autoComplete="new-password"
                placeholder={form.has_subscription_key ? 'Guardada — escribe para reemplazarla' : ''} className={input} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-gray-500">
              {form.last_test_at
                ? <>Última prueba {formatDateTime(form.last_test_at)}: <span className={form.last_test_ok ? 'text-green-700' : 'text-red-600'}>{form.last_test_message}</span></>
                : 'Sin probar.'}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={test} disabled={busy || !form.id} className="inline-flex items-center gap-2 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm whitespace-nowrap hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60">
                <PlugZap className="w-4 h-4" /> Probar conexión
              </button>
              <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium whitespace-nowrap hover:bg-orange-700 disabled:opacity-60">
                <Save className="w-4 h-4" /> Guardar RDA
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
