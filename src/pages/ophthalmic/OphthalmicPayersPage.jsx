// frontend/src/pages/ophthalmic/OphthalmicPayersPage.jsx
// Consultorio, Fase 6 — pagadores y contratos (CUCON, modalidad de pago,
// cobertura) y conexión con el MUV de MinSalud (API Docker FEV-RIPS).
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ScrollText, PlugZap } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import CustomerSearchInput from '../../components/common/CustomerSearchInput';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { formatDate, formatDateTime } from '../../utils/formatters';
import { ophthalmicApi } from '../../api/ophthalmic';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const primary = 'px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60';
const secondary = 'px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60';
const d = (v) => (v ? formatDate(`${v}T12:00:00`) : '—');

function ContractModal({ contract, catalogs, onClose, onSaved }) {
  const [f, setF] = useState({
    customer_id: contract?.customer_id || '', name: contract?.name || '', cucon: contract?.cucon || '', contract_number: contract?.contract_number || '',
    payment_modality: contract?.payment_modality || '04', coverage: contract?.coverage || '16', policy_number: contract?.policy_number || '',
    valid_from: contract?.valid_from || '', valid_to: contract?.valid_to || '', credit_days: contract?.credit_days ?? 30,
    is_active: contract?.is_active ?? true, notes: contract?.notes || '', eapb_code: contract?.eapb_code || '',
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await ophthalmicApi.saveContract(contract?.id, f);
      toast.success('Contrato guardado');
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo guardar', { duration: 7000 });
    } finally {
      setSaving(false);
    }
  };
  const policyCoverage = ['04', '10', '11', '12'].includes(f.coverage);
  return (
    <Modal isOpen onClose={onClose} title={contract ? `Contrato — ${contract.name}` : 'Nuevo contrato'}>
      <form onSubmit={save} className="space-y-4 p-1">
        {!contract && (
          <div><span className={label}>Pagador (cliente) *</span><CustomerSearchInput value={f.customer_id} onChange={set('customer_id')} placeholder="EPS, plan o aseguradora" /></div>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2"><span className={label}>Nombre *</span><input value={f.name} onChange={set('name')} maxLength={150} className={input} placeholder="Ej.: EPS Sura — optometría 2027" /></div>
          <div className="sm:col-span-2">
            <span className={label}>CUCON (código único de contrato de SIIFA)</span>
            <input value={f.cucon} onChange={set('cucon')} maxLength={64} className={`${input} font-mono text-xs`} placeholder="64 caracteres hexadecimales" />
            <p className="text-xs text-gray-500 mt-1">Va en NUMERO_CONTRATO de la factura en salud. Sin CUCON el MUV deja una notificación (DND129).</p>
          </div>
          <div>
            <span className={label}>Código de la EAPB</span>
            <input value={f.eapb_code} onChange={(e) => setF((x) => ({ ...x, eapb_code: e.target.value.toUpperCase() }))} maxLength={10} className={`${input} font-mono`} placeholder="Ej. EPS037" />
            <p className="text-xs text-gray-500 mt-1">Código de habilitación de la EPS ante la Supersalud. Va en el RDA (sección de pagadores).</p>
          </div>
          <div><span className={label}>N.º interno del contrato</span><input value={f.contract_number} onChange={set('contract_number')} maxLength={60} className={input} /></div>
          <div><span className={label}>Plazo de pago (días)</span><input type="number" min={0} max={365} value={f.credit_days} onChange={set('credit_days')} className={input} /></div>
          <div className="sm:col-span-2">
            <span className={label}>Modalidad de pago *</span>
            <select value={f.payment_modality} onChange={set('payment_modality')} className={input}>{catalogs.payment_modalities.map((x) => <option key={x.code} value={x.code}>{x.code} · {x.label}</option>)}</select>
          </div>
          <div className="sm:col-span-2">
            <span className={label}>Cobertura o plan de beneficios *</span>
            <select value={f.coverage} onChange={set('coverage')} className={input}>{catalogs.coverages.filter((x) => x.code !== '15').map((x) => <option key={x.code} value={x.code}>{x.code} · {x.label}</option>)}</select>
          </div>
          {policyCoverage && <div className="sm:col-span-2"><span className={label}>N.º de póliza</span><input value={f.policy_number} onChange={set('policy_number')} maxLength={60} className={input} /></div>}
          <div><span className={label}>Vigente desde</span><input type="date" value={f.valid_from || ''} onChange={set('valid_from')} className={input} /></div>
          <div><span className={label}>Vigente hasta</span><input type="date" value={f.valid_to || ''} onChange={set('valid_to')} className={input} /></div>
        </div>
        <div><span className={label}>Notas</span><textarea rows={2} value={f.notes} onChange={set('notes')} className={input} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={set('is_active')} /> Activo</label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving || (!contract && !f.customer_id)} className={primary}>{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}

function MuvConfig() {
  const [cfg, setCfg] = useState(null);
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    ophthalmicApi.getRipsConfig().then((r) => {
      setCfg(r.data.data);
      setF({ muv_base_url: r.data.data.muv_base_url || '', sispro_document_type: r.data.data.sispro_document_type || 'CC', sispro_document_number: r.data.data.sispro_document_number || '', sispro_password: '', auto_send: r.data.data.auto_send });
    }).catch(() => {});
  }, []);
  if (!cfg) return null;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const save = async () => {
    setBusy(true);
    try {
      const r = await ophthalmicApi.saveRipsConfig({ ...f, sispro_password: f.sispro_password || undefined });
      setCfg(r.data.data);
      setF((x) => ({ ...x, sispro_password: '' }));
      toast.success('Configuración guardada');
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo guardar');
    } finally {
      setBusy(false);
    }
  };
  const test = async () => {
    setBusy(true);
    try {
      const r = await ophthalmicApi.testRipsConfig();
      (r.data.data.ok ? toast.success : toast.error)(r.data.data.message, { duration: 8000 });
      const c = await ophthalmicApi.getRipsConfig();
      setCfg(c.data.data);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
      <h2 className="font-semibold flex items-center gap-2"><PlugZap className="w-4 h-4" /> Conexión con el MUV (validación del RIPS)</h2>
      {cfg.simulated && (
        <p className="text-sm p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-200">
          La empresa factura en <strong>simulación DIAN</strong>: el MUV también se simula y los CUV son de demostración, sin validez.
        </p>
      )}
      <p className="text-xs text-gray-500">El MUV corre en el contenedor Docker FEV-RIPS de MinSalud que instala el facturador (por defecto https://localhost:9443). Debe ser alcanzable desde el servidor de Pitbox. El usuario es el del facturador registrado en SISPRO.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2"><span className={label}>URL del contenedor FEV-RIPS</span><input value={f.muv_base_url} onChange={set('muv_base_url')} className={input} placeholder="https://servidor:9443" /></div>
        <div>
          <span className={label}>Tipo de documento (SISPRO)</span>
          <select value={f.sispro_document_type} onChange={set('sispro_document_type')} className={input}>{['CC', 'CE', 'PA', 'PE', 'PT', 'NI'].map((x) => <option key={x}>{x}</option>)}</select>
        </div>
        <div><span className={label}>Número de documento</span><input value={f.sispro_document_number} onChange={set('sispro_document_number')} className={input} /></div>
        <div className="sm:col-span-2"><span className={label}>Clave de SISPRO {cfg.has_password && <span className="text-xs text-green-700">(guardada; escribe solo para cambiarla)</span>}</span><input type="password" autoComplete="new-password" value={f.sispro_password} onChange={set('sispro_password')} className={input} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.auto_send} onChange={set('auto_send')} /> Enviar el RIPS al MUV automáticamente cuando la DIAN acepta la factura</label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} disabled={busy} className={primary}>Guardar</button>
        <button type="button" onClick={test} disabled={busy || cfg.simulated} className={secondary}>Probar conexión</button>
        {cfg.last_test_at && <span className={`text-xs ${cfg.last_test_ok ? 'text-green-700' : 'text-red-600'}`}>Última prueba {formatDateTime(cfg.last_test_at)}: {cfg.last_test_message}</span>}
      </div>
    </section>
  );
}

export default function OphthalmicPayersPage() {
  const can = usePermissions();
  const canEdit = can('ophthalmic.rips');
  const [rows, setRows] = useState(null);
  const [catalogs, setCatalogs] = useState(null);
  const [editing, setEditing] = useState(null);
  const load = useCallback(() => {
    ophthalmicApi.listContracts().then((r) => setRows(r.data.data || [])).catch(() => setRows([]));
  }, []);
  useEffect(() => {
    load();
    ophthalmicApi.ripsCatalogs().then((r) => setCatalogs(r.data.data)).catch(() => {});
  }, [load]);

  return (
    <Layout>
      <div className="space-y-5 max-w-6xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><ScrollText className="w-6 h-6" /> Pagadores y contratos</h1>
            <p className="text-sm text-gray-500 mt-0.5">Contratos con EPS, planes y aseguradoras: van en la factura electrónica en salud (Res. 948 de 2026). Los pagadores son clientes de Ventas.</p>
          </div>
          {canEdit && catalogs && <button type="button" onClick={() => setEditing({})} className={primary}>Nuevo contrato</button>}
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase"><th className="px-4 py-2">Contrato</th><th className="px-4 py-2">Pagador</th><th className="px-4 py-2">Cobertura / modalidad</th><th className="px-4 py-2">CUCON</th><th className="px-4 py-2">Vigencia</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!rows && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {rows?.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Aún no hay contratos. Los pacientes particulares no necesitan contrato.</td></tr>}
              {rows?.map((k) => (
                <tr key={k.id}>
                  <td className="px-4 py-2 font-medium">{k.name}{!k.in_force && <span className="block text-xs text-red-600">No vigente</span>}</td>
                  <td className="px-4 py-2">{k.payer?.name}<span className="block text-xs text-gray-500">{k.payer?.tax_id}</span></td>
                  <td className="px-4 py-2">{k.coverage_label}<span className="block text-xs text-gray-500">{k.payment_modality_label}</span></td>
                  <td className="px-4 py-2 font-mono text-xs">{k.cucon ? `${k.cucon.slice(0, 12)}…` : <span className="text-amber-700 font-sans">Sin CUCON</span>}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{d(k.valid_from)} – {d(k.valid_to)}</td>
                  <td className="px-4 py-2 text-right">{canEdit && catalogs && <button type="button" onClick={() => setEditing(k)} className="text-orange-700 hover:underline">Editar</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {canEdit && <MuvConfig />}
      </div>
      {editing && catalogs && <ContractModal contract={editing.id ? editing : null} catalogs={catalogs} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </Layout>
  );
}
