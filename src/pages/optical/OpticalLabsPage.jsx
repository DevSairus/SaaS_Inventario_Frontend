// frontend/src/pages/optical/OpticalLabsPage.jsx
// Óptica — laboratorios proveedores (certificado de capacidad de producción
// del INVIMA y su vencimiento) y configuración de la óptica (abono mínimo).
// Sin certificado vigente no se le hace pedido a un laboratorio.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FlaskConical } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import Combobox from '../../components/common/Combobox';
import AttachmentsPanel from '../../components/attachments/AttachmentsPanel';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { formatDate } from '../../utils/formatters';
import { opticalApi, CERT_STATUS } from '../../api/optical';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

function LabModal({ lab, onClose, onSaved }) {
  const [f, setF] = useState({
    certificate_number: lab.certificate_number || '', certificate_issued_at: lab.certificate_issued_at || '', certificate_expires_at: lab.certificate_expires_at || '',
    typical_days: lab.typical_days ?? '', notes: lab.notes || '', is_lab: true,
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await opticalApi.saveLab(lab.supplier_id, f);
      toast.success('Laboratorio guardado');
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} title={`Laboratorio — ${lab.name}`}>
      <form onSubmit={save} className="space-y-4 p-1">
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="sm:col-span-3"><span className={label}>N.º del certificado de capacidad de producción (INVIMA)</span><input value={f.certificate_number} onChange={set('certificate_number')} maxLength={60} className={input} /></div>
          <div><span className={label}>Expedición</span><input type="date" value={f.certificate_issued_at} onChange={set('certificate_issued_at')} className={input} /></div>
          <div><span className={label}>Vencimiento</span><input type="date" value={f.certificate_expires_at} onChange={set('certificate_expires_at')} className={input} /></div>
          <div><span className={label}>Días típicos de entrega</span><input type="number" min={0} max={120} value={f.typical_days} onChange={set('typical_days')} className={input} /></div>
        </div>
        <div><span className={label}>Notas</span><textarea rows={2} value={f.notes} onChange={set('notes')} maxLength={2000} className={input} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_lab} onChange={set('is_lab')} /> Es laboratorio óptico (aparece en los pedidos)</label>
        <AttachmentsPanel entityType="supplier" entityId={lab.supplier_id} title="Certificado y documentos" kinds={['contract', 'other']} compact emptyHint="Adjunta el certificado del INVIMA" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving} className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60">{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function OpticalLabsPage() {
  const can = usePermissions();
  const canEdit = can('optical.lab_purchases');
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const [settings, setSettings] = useState(null);
  const [pct, setPct] = useState('');
  const [warranty, setWarranty] = useState('');
  const [notifyReady, setNotifyReady] = useState(true);

  const load = useCallback(() => {
    opticalApi.listLabs().then((r) => setRows(r.data.data || [])).catch(() => setRows([]));
  }, []);
  useEffect(() => {
    load();
    opticalApi.getSettings().then((r) => {
      setSettings(r.data.data);
      setPct(String(r.data.data.min_deposit_percent));
      setWarranty(String(r.data.data.warranty_months ?? 6));
      setNotifyReady(r.data.data.notify_ready_whatsapp !== false);
    }).catch(() => {});
  }, [load]);

  const searchSuppliers = async (q) => (await opticalApi.listLabs({ all: 'true', search: q })).data.data || [];
  const saveSettings = async () => {
    try {
      const r = await opticalApi.saveSettings({ min_deposit_percent: Number(pct), warranty_months: Number(warranty), notify_ready_whatsapp: notifyReady });
      setSettings(r.data.data);
      toast.success('Configuración guardada');
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo guardar');
    }
  };

  return (
    <Layout>
      <div className="space-y-5 max-w-5xl">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><FlaskConical className="w-6 h-6" /> Laboratorios ópticos</h1>
          <p className="text-sm text-gray-500 mt-0.5">Solo se le hacen pedidos a un laboratorio con certificado de capacidad de producción vigente (Decreto 1030 de 2007).</p>
        </div>
        {canEdit && (
          <div className="max-w-md">
            <span className={label}>Marcar un proveedor como laboratorio</span>
            <Combobox
              placeholder="Buscar proveedor por nombre o NIT"
              items={[]}
              value={null}
              displayValue=""
              remoteSearch={searchSuppliers}
              getSearchText={(s) => `${s.name} ${s.tax_id || ''}`}
              renderItem={(s) => <span>{s.name} <span className="text-xs text-gray-500">{s.tax_id}{s.is_lab ? ' · ya es laboratorio' : ''}</span></span>}
              onSelect={(s) => s && setEditing(s)}
              onClear={() => {}}
              emptyText="Créalo primero en Inventario → Proveedores"
            />
          </div>
        )}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase"><th className="px-4 py-2">Laboratorio</th><th className="px-4 py-2">Certificado</th><th className="px-4 py-2">Vence</th><th className="px-4 py-2">Entrega típica</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!rows && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {rows?.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">Aún no hay laboratorios.</td></tr>}
              {rows?.map((l) => (
                <tr key={l.supplier_id}>
                  <td className="px-4 py-2 font-medium">{l.name}<span className="block text-xs text-gray-500">{l.tax_id}</span></td>
                  <td className="px-4 py-2">{l.certificate_number || '—'}<span className={`block text-xs ${CERT_STATUS[l.certificate_status]?.cls}`}>{CERT_STATUS[l.certificate_status]?.label}</span></td>
                  <td className="px-4 py-2">{l.certificate_expires_at ? formatDate(`${l.certificate_expires_at}T12:00:00`) : '—'}</td>
                  <td className="px-4 py-2">{l.typical_days != null ? `${l.typical_days} días` : '—'}</td>
                  <td className="px-4 py-2 text-right">{canEdit && <button type="button" onClick={() => setEditing(l)} className="text-orange-700 hover:underline">Editar</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {settings && can('ophthalmic.settings') && (
          <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
            <h2 className="font-semibold">Configuración de la óptica</h2>
            <div className="flex flex-wrap items-end gap-3">
              <div><span className={label}>Abono mínimo para aprobar un pedido (%)</span><input type="number" min={0} max={100} value={pct} onChange={(e) => setPct(e.target.value)} className="w-32 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800" /></div>
              <div><span className={label}>Garantía (meses desde la entrega)</span><input type="number" min={0} max={60} value={warranty} onChange={(e) => setWarranty(e.target.value)} className="w-32 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800" /></div>
              <button type="button" onClick={saveSettings} className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm">Guardar</button>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={notifyReady} onChange={(e) => setNotifyReady(e.target.checked)} className="mt-1" />
              <span>Avisar por WhatsApp «tus gafas están listas» al aprobar el control de calidad
                <span className="block text-xs text-gray-500">Con el enlace de seguimiento. Necesita WhatsApp conectado y una plantilla asignada a «Tus gafas están listas» (grupo Óptica). Si no sale, se avisa a mano desde el pedido.</span>
              </span>
            </label>
            <p className="text-xs text-gray-500">Producto con que se compran y venden los lentes formulados: <span className="font-mono">{settings.lens_product?.sku}</span> ({settings.lens_product?.iva_status === 'excluido' ? 'excluido de IVA' : 'gravado'}). Su cuenta de ingreso y costo se ajustan en Inventario.</p>
          </section>
        )}
      </div>
      {editing && <LabModal lab={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </Layout>
  );
}
