// frontend/src/pages/superadmin/SuperAdminImpulsaConfig.jsx
//
// Integración con Impulsa CRM (Auteco) por empresa: FTP de donde se leen las
// OT, establecimiento de la API de inventario, bodegas, usuario operador,
// factura automática y webhook de Negocios/Actas. Solo superadmin: el código
// de establecimiento es lo único que separa a un concesionario de otro en la
// API de Impulsa. Backend: routes/superadmin/impulsa.routes.js.
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link2, Plus, Save, Plug, Server, RefreshCw, KeyRound, Copy, Trash2, Loader2 } from 'lucide-react';
import Loading from '@components/common/Loading';
import { superadminImpulsaAPI } from '../../api/impulsa';
import { confirmDialog } from '../../utils/dialogs';
import { localeDateTime } from '../../utils/formatters';

const inputCls = 'w-full border border-gray-200 dark:border-white/10 rounded-lg px-3 py-2 text-sm bg-white dark:bg-graphite-2 text-gray-900 dark:text-white';
const fmtDateTime = (d) => (d ? localeDateTime(d, { dateStyle: 'short', timeStyle: 'short' }) : '—');
const errMsg = (e, fallback) => e?.response?.data?.error || e?.response?.data?.message || fallback;

const EMPTY = {
  activar_modulo: true, enabled: false, establishment_code: '', company_nit: '',
  ftp_enabled: false, ftp_host: '', ftp_port: 21, ftp_protocol: 'ftp', ftp_user: '', ftp_password: '', ftp_dir: '/',
  operator_user_id: '', default_warehouse_id: '', warehouse_rows: [], vehicle_type: 'motocicleta', auto_invoice: false,
  sync_refs: false, sync_stock: false, sync_prices: false, sync_cost: false, impulsa_default_bodega: '',
};

function Field({ label, hint, children, className = '' }) {
  return (
    <div className={className}>
      <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">{label}</label>
      {children}
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}

function Check({ checked, onChange, label, hint, disabled }) {
  return (
    <label className={`flex items-start gap-2 text-sm ${disabled ? 'opacity-60' : ''}`}>
      <input type="checkbox" className="mt-1" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="text-gray-800 dark:text-gray-200">{label}</span>
        {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      </span>
    </label>
  );
}

function Section({ title, children }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white border-b border-gray-100 dark:border-white/10 pb-1">{title}</h3>
      {children}
    </div>
  );
}

function instructions(cfg) {
  return [
    'Configuración en Impulsa (Maestros → CRM → Administrador de Eventos):',
    '',
    '1. Mis conexiones → Nueva conexión (FTP):',
    `   Servidor: ${cfg.ftp_host || '<servidor>'}   Puerto: ${cfg.ftp_port || 21}`,
    `   Usuario: ${cfg.ftp_user || '<usuario>'}   Contraseña: la entregada por Pitbox`,
    `   Directorio: ${cfg.ftp_dir || '/'}`,
    '2. Nuevo evento:',
    '   Cuándo: Orden de trabajo · cambio de estado.',
    '   Condición recomendada: codigoestado = el estado en que la OT queda lista para cobrar',
    '   (por ejemplo COMPLETADA o ENTREGADA AL CLIENTE).',
    '   Qué hacer: Enviar por FTP → la conexión creada en el paso 1.',
  ].join('\n');
}

function Editor({ tenantId, onSaved, apiConfigured }) {
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ users: [], warehouses: [], vehicle_types: [], tenant: null });
  const [form, setForm] = useState(EMPTY);
  const [current, setCurrent] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState('');
  const [webhook, setWebhook] = useState(null);
  const [outbox, setOutbox] = useState(null);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await superadminImpulsaAPI.get(tenantId);
      setMeta({ users: data.users, warehouses: data.warehouses, vehicle_types: data.vehicle_types, tenant: data.tenant });
      const c = data.data;
      setCurrent(c);
      superadminImpulsaAPI.outbox(tenantId).then(({ data: o }) => setOutbox(o)).catch(() => setOutbox(null));
      setForm(c ? {
        ...EMPTY,
        ...Object.fromEntries(Object.keys(EMPTY).filter((k) => c[k] !== undefined && c[k] !== null).map((k) => [k, c[k]])),
        activar_modulo: !!data.tenant?.modulo_activo,
        ftp_password: '',
        operator_user_id: c.operator_user_id || '',
        default_warehouse_id: c.default_warehouse_id || '',
        warehouse_rows: Object.entries(c.warehouse_map || {}).map(([code, id]) => ({ code, id })),
      } : { ...EMPTY, activar_modulo: true });
    } catch (e) {
      toast.error(errMsg(e, 'No se pudo cargar la configuración'));
    } finally {
      setLoading(false);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setWebhook(null); load(); }, [tenantId]);

  const save = async () => {
    if (form.enabled && form.ftp_enabled && (!form.ftp_host || !form.ftp_user)) {
      toast.error('Para leer el FTP faltan el servidor y el usuario');
      return;
    }
    setSaving(true);
    try {
      const { warehouse_rows: rows, ...rest } = form;
      const payload = {
        ...rest,
        ftp_password: form.ftp_password || undefined,
        warehouse_map: Object.fromEntries(rows.filter((r) => r.code.trim() && r.id).map((r) => [r.code.trim(), r.id])),
      };
      await superadminImpulsaAPI.save(tenantId, payload);
      toast.success('Configuración guardada');
      await load();
      onSaved();
    } catch (e) {
      toast.error(errMsg(e, 'No se pudo guardar'));
    } finally {
      setSaving(false);
    }
  };

  const run = async (kind) => {
    setBusy(kind);
    try {
      if (kind === 'ftp') {
        const { data } = await superadminImpulsaAPI.testFtp(tenantId);
        if (data.ok) toast.success(`FTP OK: ${data.pending_files} archivo(s) de OT esperando en ${data.dir}`);
        else toast.error(data.error);
      } else if (kind === 'api') {
        const { data } = await superadminImpulsaAPI.testApi(tenantId);
        if (data.ok) toast.success(`API OK: ${data.summary.grupos ?? '?'} grupos, ${data.summary.tarifas_iva ?? '?'} tarifas de IVA`);
        else toast.error(data.error);
      } else if (kind === 'catalog') {
        const ok = await confirmDialog('Se encolan todas las referencias y existencias de la empresa para enviarlas a Impulsa. Úsalo al arrancar la integración o para reconciliar. Guarda antes los cambios de esta pantalla.', { title: 'Enviar catálogo completo', confirmText: 'Enviar' });
        if (!ok) return;
        const { data } = await superadminImpulsaAPI.sendCatalog(tenantId);
        toast.success(`${data.queued} envío(s) en cola de ${data.products} producto(s)`);
        await load();
      } else if (kind === 'poll') {
        const { data } = await superadminImpulsaAPI.pollNow(tenantId);
        if (data.success) {
          const p = Object.entries(data.processed || {}).map(([k, v]) => `${v} ${k}`).join(', ') || 'nada pendiente';
          toast.success(`Leídos ${data.downloaded} nuevo(s), ${data.duplicates} repetido(s), ${data.invalid} inválido(s). Procesados: ${p}`);
          await load();
        } else toast.error(data.error);
      }
    } catch (e) {
      toast.error(errMsg(e, 'La prueba falló'));
    } finally {
      setBusy('');
    }
  };

  const genToken = async () => {
    if (current?.webhook_token_set) {
      const ok = await confirmDialog('Se generará un token nuevo y el actual dejará de funcionar. Habrá que actualizarlo en Impulsa.', { title: 'Rotar token del webhook', confirmText: 'Rotar' });
      if (!ok) return;
    }
    try {
      const { data } = await superadminImpulsaAPI.webhookToken(tenantId);
      const base = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
      setWebhook({ url: `${base}/webhooks/impulsa/${data.webhook_key}`, token: data.token });
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'No se pudo generar el token'));
    }
  };

  const copy = (text) => { navigator.clipboard?.writeText(text); toast.success('Copiado'); };

  if (loading) return <div className="p-6"><Loading /></div>;

  return (
    <div className="space-y-6">
      {current && (current.last_ftp_poll_at || current.last_error) && (
        <div className={`rounded-lg p-3 text-sm ${current.last_error ? 'bg-red-50 text-red-800 dark:bg-red-900/20 dark:text-red-300' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300'}`}>
          {current.last_error
            ? `Último error (${fmtDateTime(current.last_error_at)}): ${current.last_error}`
            : `Última lectura correcta del FTP: ${fmtDateTime(current.last_ftp_ok_at)}`}
        </div>
      )}

      <Section title="General">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Check checked={form.activar_modulo} onChange={(v) => set({ activar_modulo: v })} label="Módulo Impulsa activo en la empresa" hint="Muestra la bandeja Taller → Impulsa (Auteco). Requiere el módulo Taller." />
          <Check checked={form.enabled} onChange={(v) => set({ enabled: v })} label="Integración activa" hint="Apagada, no se lee el FTP ni se envía nada a Impulsa." />
          <Field label="Código de establecimiento en Impulsa" hint="X-Cod-Establecimiento (ej. DM03). Es lo que separa a este concesionario en la API de Impulsa.">
            <input value={form.establishment_code} onChange={(e) => set({ establishment_code: e.target.value })} className={inputCls} />
          </Field>
          <Field label="NIT de la compañía en Impulsa" hint="X-Nit-Compania">
            <input value={form.company_nit} onChange={(e) => set({ company_nit: e.target.value })} className={inputCls} />
          </Field>
        </div>
      </Section>

      <Section title="OT desde Impulsa (FTP)">
        <Check checked={form.ftp_enabled} onChange={(v) => set({ ftp_enabled: v })} label="Leer las OT del FTP cada 2 minutos" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <Field label="Servidor" className="md:col-span-2"><input value={form.ftp_host} onChange={(e) => set({ ftp_host: e.target.value })} className={inputCls} placeholder="ftp.ejemplo.com" /></Field>
          <Field label="Puerto"><input type="number" value={form.ftp_port || ''} onChange={(e) => set({ ftp_port: e.target.value })} className={inputCls} /></Field>
          <Field label="Protocolo">
            <select value={form.ftp_protocol} onChange={(e) => set({ ftp_protocol: e.target.value })} className={inputCls}>
              <option value="ftp">FTP</option>
              <option value="ftps">FTPS (cifrado)</option>
            </select>
          </Field>
          <Field label="Usuario"><input value={form.ftp_user} onChange={(e) => set({ ftp_user: e.target.value })} className={inputCls} autoComplete="off" /></Field>
          <Field label="Contraseña" hint={current?.ftp_password_set ? 'Guardada. Escribe solo para cambiarla.' : undefined}>
            <input type="password" value={form.ftp_password} onChange={(e) => set({ ftp_password: e.target.value })} className={inputCls} autoComplete="new-password" placeholder={current?.ftp_password_set ? '••••••••' : ''} />
          </Field>
          <Field label="Carpeta" className="md:col-span-2" hint="Una cuenta por empresa, encerrada en su carpeta: Impulsa muestra la contraseña en su pantalla."><input value={form.ftp_dir} onChange={(e) => set({ ftp_dir: e.target.value })} className={inputCls} /></Field>
        </div>
      </Section>

      <Section title="Cómo se arma la OT en Pitbox">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Usuario operador" hint="A su nombre quedan la OT, los movimientos de inventario y la factura. Vacío = el primer administrador.">
            <select value={form.operator_user_id} onChange={(e) => set({ operator_user_id: e.target.value })} className={inputCls}>
              <option value="">Primer administrador</option>
              {meta.users.map((u) => <option key={u.id} value={u.id}>{`${u.first_name || ''} ${u.last_name || ''}`.trim()} · {u.role}</option>)}
            </select>
          </Field>
          <Field label="Bodega por defecto" hint="De aquí salen los repuestos si la bodega de Impulsa no está homologada.">
            <select value={form.default_warehouse_id} onChange={(e) => set({ default_warehouse_id: e.target.value })} className={inputCls}>
              <option value="">Sin bodega</option>
              {meta.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}{w.is_default ? ' (principal)' : ''}</option>)}
            </select>
          </Field>
          <Field label="Tipo de vehículo para placas nuevas">
            <select value={form.vehicle_type} onChange={(e) => set({ vehicle_type: e.target.value })} className={inputCls}>
              {meta.vehicle_types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">Bodegas de Impulsa → bodegas de Pitbox</p>
          <div className="space-y-2">
            {form.warehouse_rows.map((r, i) => (
              <div key={i} className="flex gap-2">
                <input value={r.code} onChange={(e) => set({ warehouse_rows: form.warehouse_rows.map((x, j) => (j === i ? { ...x, code: e.target.value } : x)) })} placeholder="Código Impulsa (ej. 01)" className={`${inputCls} max-w-[180px]`} />
                <select value={r.id} onChange={(e) => set({ warehouse_rows: form.warehouse_rows.map((x, j) => (j === i ? { ...x, id: e.target.value } : x)) })} className={inputCls}>
                  <option value="">Elige la bodega</option>
                  {meta.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
                <button type="button" onClick={() => set({ warehouse_rows: form.warehouse_rows.filter((_, j) => j !== i) })} className="text-gray-400 hover:text-red-600 px-2"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            <button type="button" onClick={() => set({ warehouse_rows: [...form.warehouse_rows, { code: '', id: '' }] })} className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1"><Plus className="w-4 h-4" /> Agregar bodega</button>
          </div>
        </div>
        <Check checked={form.auto_invoice} onChange={(v) => set({ auto_invoice: v })} label="Emitir la factura electrónica automáticamente"
          hint="Solo cuando la OT llega sin novedades. El archivo no trae el estado: el evento de Impulsa debe filtrar por el estado de cobro, o se facturará en el primer cambio de estado." />
      </Section>

      <Section title="Referencias y existencias hacia Impulsa (fase 2)">
        {!apiConfigured && <p className="text-xs text-amber-700 dark:text-amber-300">La credencial de la API de inventario no está configurada en la plataforma (IMPULSA_INV_API_URL / IMPULSA_INV_API_TOKEN): se solicita a Auteco.</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Check checked={form.sync_refs} onChange={(v) => set({ sync_refs: v })} label="Enviar referencias" />
          <Check checked={form.sync_stock} onChange={(v) => set({ sync_stock: v })} label="Enviar existencias" />
          <Check checked={form.sync_prices} onChange={(v) => set({ sync_prices: v })} label="Enviar precio de venta" hint="Impulsa todavía no lo recibe (solicitud A3 a Auteco)." />
          <Check checked={form.sync_cost} onChange={(v) => set({ sync_cost: v })} label="Enviar costo" hint="Impulsa todavía no lo recibe (solicitud A4 a Auteco)." />
          <Field label="Bodega en Impulsa para las existencias" hint="Código de bodega de Impulsa (ej. 01).">
            <input value={form.impulsa_default_bodega} onChange={(e) => set({ impulsa_default_bodega: e.target.value })} className={inputCls} />
          </Field>
        </div>
        <p className="text-xs text-gray-500">
          {apiConfigured
            ? 'Cada cambio de producto o de inventario se envía solo, en menos de un minuto, con reintentos. Las existencias se reconcilian cada noche.'
            : 'El envío a Impulsa se activa cuando Auteco entregue la credencial de Pitbox. Mientras tanto los cambios quedan en cola.'}
        </p>
        {current && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {outbox && (
              <span className="text-gray-600 dark:text-gray-300">
                En cola: {outbox.counts?.pending || 0} · Reintentando: {outbox.counts?.error || 0} · Fallidos: {outbox.counts?.dead || 0} · Enviados: {outbox.counts?.sent || 0}
                {outbox.last_sent_at ? ` · Último: ${fmtDateTime(outbox.last_sent_at)}` : ''}
              </span>
            )}
            <button type="button" disabled={!!busy || (!current.sync_refs && !current.sync_stock)} onClick={() => run('catalog')}
              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 disabled:opacity-50"
              title={!current.sync_refs && !current.sync_stock ? 'Activa y guarda el envío de referencias o existencias' : undefined}>
              {busy === 'catalog' ? 'Encolando…' : 'Enviar catálogo completo'}
            </button>
          </div>
        )}
      </Section>

      <div className="flex flex-wrap gap-2 justify-end border-t border-gray-100 dark:border-white/10 pt-4">
        <button type="button" onClick={() => run('ftp')} disabled={!current || !!busy} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 text-sm inline-flex items-center gap-1 disabled:opacity-50">
          {busy === 'ftp' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Server className="w-4 h-4" />} Probar FTP
        </button>
        <button type="button" onClick={() => run('api')} disabled={!current || !!busy} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 text-sm inline-flex items-center gap-1 disabled:opacity-50">
          {busy === 'api' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plug className="w-4 h-4" />} Probar API
        </button>
        <button type="button" onClick={() => run('poll')} disabled={!current || !!busy} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 text-sm inline-flex items-center gap-1 disabled:opacity-50">
          {busy === 'poll' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Leer FTP ahora
        </button>
        <button type="button" onClick={save} disabled={saving} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700 inline-flex items-center gap-1 disabled:opacity-50">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar
        </button>
      </div>

      <Section title="Instrucciones para configurar el evento en Impulsa">
        <pre className="text-xs whitespace-pre-wrap bg-gray-50 dark:bg-white/5 rounded-lg p-3 text-gray-700 dark:text-gray-300">{instructions(form)}</pre>
        <button type="button" onClick={() => copy(instructions(form))} className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1"><Copy className="w-4 h-4" /> Copiar instrucciones</button>
      </Section>

      <Section title="Webhook de Negocios y Actas (fase 3)">
        <p className="text-xs text-gray-500">URL y token para el evento "Enviar a mi CRM" de Impulsa. El token se muestra una sola vez.</p>
        {webhook ? (
          <div className="space-y-2 text-sm">
            <div className="flex gap-2 items-center"><span className="text-gray-500 w-14">URL</span><code className="flex-1 break-all">{webhook.url}</code><button type="button" onClick={() => copy(webhook.url)}><Copy className="w-4 h-4" /></button></div>
            <div className="flex gap-2 items-center"><span className="text-gray-500 w-14">Token</span><code className="flex-1 break-all">{webhook.token}</code><button type="button" onClick={() => copy(webhook.token)}><Copy className="w-4 h-4" /></button></div>
          </div>
        ) : (
          <button type="button" onClick={genToken} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 text-sm inline-flex items-center gap-1">
            <KeyRound className="w-4 h-4" /> {current?.webhook_token_set ? 'Rotar token' : 'Generar URL y token'}
          </button>
        )}
      </Section>
    </div>
  );
}

export default function SuperAdminImpulsaConfig() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [apiConfigured, setApiConfigured] = useState(false);
  const [tenants, setTenants] = useState([]);
  const [selected, setSelected] = useState(null);
  const [adding, setAdding] = useState('');

  const load = async () => {
    try {
      const { data } = await superadminImpulsaAPI.list();
      setRows(data.data || []);
      setApiConfigured(!!data.api_configured);
    } catch (e) {
      toast.error(errMsg(e, 'Error al cargar las configuraciones de Impulsa'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    superadminImpulsaAPI.tenants().then(({ data }) => setTenants(data.tenants || [])).catch(() => toast.error('Error al cargar las empresas'));
  }, []);

  const configured = new Set(rows.map((r) => r.tenant_id));
  const available = tenants.filter((t) => !configured.has(t.id));

  if (loading) return <Loading />;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg"><Link2 className="w-6 h-6 text-blue-600 dark:text-blue-400" /></div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Integración Impulsa (Auteco)</h1>
          <p className="text-sm text-gray-500">Concesionarios que registran la OT en Impulsa y facturan en Pitbox.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-graphite border border-gray-100 dark:border-white/10 rounded-xl p-4 space-y-3 h-fit">
          <div className="flex gap-2">
            <select value={adding} onChange={(e) => setAdding(e.target.value)} className={inputCls}>
              <option value="">Agregar empresa…</option>
              {available.map((t) => <option key={t.id} value={t.id}>{t.company_name || t.business_name}</option>)}
            </select>
            <button type="button" disabled={!adding} onClick={() => { setSelected(adding); setAdding(''); }} className="px-3 rounded-lg bg-blue-600 text-white disabled:opacity-50"><Plus className="w-4 h-4" /></button>
          </div>
          <ul className="divide-y divide-gray-100 dark:divide-white/10">
            {rows.map((r) => (
              <li key={r.tenant_id}>
                <button type="button" onClick={() => setSelected(r.tenant_id)} className={`w-full text-left py-2 px-2 rounded-lg ${selected === r.tenant_id ? 'bg-blue-50 dark:bg-blue-900/20' : 'hover:bg-gray-50 dark:hover:bg-white/5'}`}>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{r.tenant?.company_name || r.tenant?.business_name}</p>
                  <p className="text-xs text-gray-500">
                    {r.enabled ? 'Activa' : 'Apagada'} · {r.establishment_code || 'sin establecimiento'}
                    {r.last_error ? ' · con error' : r.last_ftp_ok_at ? ` · leyó ${fmtDateTime(r.last_ftp_ok_at)}` : ''}
                  </p>
                </button>
              </li>
            ))}
            {rows.length === 0 && <li className="py-4 text-sm text-gray-500 text-center">Ninguna empresa configurada.</li>}
          </ul>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-graphite border border-gray-100 dark:border-white/10 rounded-xl p-4">
          {selected
            ? <Editor tenantId={selected} onSaved={load} apiConfigured={apiConfigured} />
            : <p className="text-sm text-gray-500 p-6 text-center">Elige una empresa o agrega una nueva.</p>}
        </div>
      </div>
    </div>
  );
}
