// frontend/src/pages/optical/OpticalOrderPage.jsx
// Óptica — pedido de gafas: cotización, aprobación con abono, orden de compra
// al laboratorio, recepción, control de calidad contra la fórmula y entrega
// con acta y factura. Ver backend/src/services/ophthalmic/opticalOrders.service.js.
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCircle2, Copy, FileText, Glasses, LifeBuoy, MessageCircle, PackageCheck, Save, Send, ShieldCheck, XCircle } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import IncidentCreateModal from '../../components/optical/IncidentCreateModal';
import Combobox from '../../components/common/Combobox';
import CustomerSearchInput from '../../components/common/CustomerSearchInput';
import { usePermissions } from '../../store/tenantPermissionsStore';
import useAuthStore from '../../store/authStore';
import { confirmDialog, promptDialog } from '../../utils/dialogs';
import { formatDate, formatDateTime } from '../../utils/formatters';
import { bankAccountsAPI } from '../../api/accounting';
import { ophthalmicApi, COP } from '../../api/ophthalmic';
import {
  opticalApi, openDeliveryPdf, ORDER_STATUS, CERT_STATUS, orderKindLabel, LENS_TYPES, LENS_MATERIALS, TREATMENTS,
} from '../../api/optical';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 disabled:bg-gray-100 dark:disabled:bg-gray-900';
const small = 'w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const primary = 'inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60';
const secondary = 'inline-flex items-center gap-2 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60';
const METHODS = ['Efectivo', 'Tarjeta', 'Transferencia'];
const apiMsg = (e, f) => e?.response?.data?.message || f;
const fmtD = (n) => (n === null || n === undefined || n === '' ? '—' : `${Number(n) > 0 ? '+' : ''}${Number(n).toFixed(2)}`);
const STEPS = ['cotizado', 'aprobado', 'pedido_lab', 'recibido', 'calidad_ok', 'entregado'];

function Card({ title, icon: Icon, actions, children }) {
  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">{Icon && <Icon className="w-4 h-4" />} {title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

function RxTable({ data }) {
  if (!data) return null;
  return (
    <table className="text-sm w-full">
      <thead><tr className="text-xs text-gray-500 uppercase text-left"><th /><th>Esfera</th><th>Cilindro</th><th>Eje</th><th>Adición</th><th>Prisma</th><th>Altura</th></tr></thead>
      <tbody>
        {['od', 'oi'].map((e) => (
          <tr key={e}>
            <td className="font-semibold pr-2">{e.toUpperCase()}</td>
            <td>{fmtD(data[e]?.esfera)}</td><td>{fmtD(data[e]?.cilindro)}</td><td>{data[e]?.eje != null ? `${data[e].eje}°` : '—'}</td>
            <td>{fmtD(data[e]?.adicion)}</td><td>{data[e]?.prisma ? `${data[e].prisma} Δ ${data[e].base_prisma}` : '—'}</td><td>{data[e]?.altura ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ── Pagos (abono / saldo) ────────────────────────────────────────────────────
function PaymentFields({ value, onChange, banks }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid sm:grid-cols-3 gap-3">
      <div><span className={label}>Valor</span><input type="number" min={0} step={100} value={value.amount} onChange={set('amount')} className={input} /></div>
      <div>
        <span className={label}>Medio de pago</span>
        <select value={value.method} onChange={set('method')} className={input}>{METHODS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
      </div>
      {value.method !== 'Efectivo' && banks.length > 0 && (
        <div>
          <span className={label}>Cuenta bancaria</span>
          <select value={value.bank_account_id || ''} onChange={set('bank_account_id')} className={input}>
            <option value="">Sin especificar</option>
            {banks.map((b) => <option key={b.id} value={b.id}>{b.name || b.bank_name} {b.account_number ? `· ${b.account_number}` : ''}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}

export default function OpticalOrderPage() {
  const { id } = useParams();
  const can = usePermissions();
  const me = useAuthStore((s) => s.user);
  const [o, setO] = useState(null);
  const [q, setQ] = useState(null); // cotización editable
  const [labs, setLabs] = useState([]);
  const [banks, setBanks] = useState([]);
  const [settings, setSettings] = useState(null);
  const [professionals, setProfessionals] = useState([]);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null); // 'approve' | 'deposit' | 'deliver'
  const [pay, setPay] = useState({ amount: '', method: 'Efectivo', bank_account_id: '' });
  const [qc, setQc] = useState({ od: {}, oi: {}, dp: '', notes: '' });
  const [delivery, setDelivery] = useState(null);
  const [incidents, setIncidents] = useState([]);

  const load = useCallback(async () => {
    try {
      const r = await opticalApi.getOrder(id);
      const d = r.data.data;
      setO(d);
      setQ({
        customer_id: d.customer_id || '',
        frame_source: d.frame_source || 'stock',
        frame_product_id: d.frame_product_id || null,
        frame: d.frame || null,
        frame_description: d.frame_description || '',
        frame_price: d.frame_price,
        lens_spec: { tipo_lente: '', material: '', indice: '', diseno: '', tratamientos: [], color: '', notas: '', ...(d.lens_spec || {}) },
        measurements: { dp: '', dnp_od: '', dnp_oi: '', altura_od: '', altura_oi: '', ...(d.measurements || {}) },
        lab_supplier_id: d.lab_supplier_id || '',
        lens_cost: d.lens_cost,
        lens_price: d.lens_price,
        extra_items: d.extra_items || [],
        promised_date: d.promised_date || '',
        notes: d.notes || '',
      });
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo cargar el pedido'));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  const loadIncidents = useCallback(() => {
    opticalApi.listIncidents({ order_id: id }).then((r) => setIncidents(r.data.data || [])).catch(() => setIncidents([]));
  }, [id]);
  useEffect(() => { loadIncidents(); }, [loadIncidents]);
  useEffect(() => {
    opticalApi.listLabs().then((r) => setLabs(r.data.data || [])).catch(() => {});
    opticalApi.getSettings().then((r) => setSettings(r.data.data)).catch(() => {});
    bankAccountsAPI.getAll({ is_active: true }).then((r) => setBanks(r.data || [])).catch(() => {});
    ophthalmicApi.professionals().then((r) => setProfessionals(r.data.data || [])).catch(() => {});
  }, []);

  if (!o || !q) return <Layout><p className="text-sm text-gray-500">Cargando…</p></Layout>;

  const editable = o.status === 'cotizado' && can('optical.orders.write');
  const lenses = o.kind !== 'solo_montura';
  const setQField = (k) => (e) => setQ((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const setSpec = (k) => (e) => setQ((x) => ({ ...x, lens_spec: { ...x.lens_spec, [k]: e.target.value } }));
  const setMeas = (k) => (e) => setQ((x) => ({ ...x, measurements: { ...x.measurements, [k]: e.target.value } }));
  const toggleTreatment = (t) => setQ((x) => {
    const list = x.lens_spec.tratamientos || [];
    return { ...x, lens_spec: { ...x.lens_spec, tratamientos: list.includes(t) ? list.filter((y) => y !== t) : [...list, t] } };
  });
  const searchFrames = async (s) => (await opticalApi.listCatalog({ kind: 'montura', search: s, in_stock: 'true' })).data.data || [];
  const searchCatalog = async (s) => (await opticalApi.listCatalog({ search: s })).data.data || [];

  const run = async (fn, ok) => {
    setBusy(true);
    try {
      const r = await fn();
      toast.success(r?.data?.message || ok);
      setModal(null);
      await load();
      return r;
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo completar'), { duration: 8000 });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const saveQuote = () => run(() => opticalApi.updateOrder(id, {
    ...q,
    frame: undefined,
    extra_items: q.extra_items.map((i) => ({ product_id: i.product_id, quantity: i.quantity, unit_price: i.unit_price })),
  }), 'Cotización guardada');

  const openApprove = () => {
    const min = Math.ceil(Number(o.total) * (settings?.min_deposit_percent ?? 50) / 100);
    setPay({ amount: String(min), method: 'Efectivo', bank_account_id: '' });
    setModal('approve');
  };
  const openDeliver = () => {
    setPay({ amount: String(o.balance), method: 'Efectivo', bank_account_id: '' });
    setDelivery({
      receiver_name: o.patient?.full_name || '',
      receiver_document: o.patient?.document || '',
      receiver_relationship: 'Titular',
      supervisor_id: me?.id || '',
      instructions: lenses
        ? 'Uso según la fórmula. Limpiar los lentes con agua y paño de microfibra; no usar alcohol ni papel. Guardar en el estuche. Adaptación: hasta 2 semanas (progresivos). Consultar si hay mareo, visión borrosa o molestias persistentes. Control según indicación del profesional.'
        : 'Ajuste de la montura realizado. Guardar en el estuche y limpiar con paño de microfibra.',
    });
    setModal('deliver');
  };
  const markReceived = async () => {
    const ref = await promptDialog('Número de remisión o factura del laboratorio (opcional)', { title: 'Llegó del laboratorio' });
    if (ref === null) return;
    run(() => opticalApi.markReceived(id, ref), 'Recibido');
  };
  const cancel = async () => {
    const reason = await promptDialog('Motivo de la cancelación', { title: `Cancelar ${o.number}`, required: true });
    if (!reason?.trim()) return;
    if (Number(o.deposit_total) > 0 && !(await confirmDialog(`Los abonos (${COP(o.deposit_total)}) quedan como anticipo del cliente: se devuelven o se usan en Cartera → Anticipos. ¿Cancelar?`))) return;
    run(() => opticalApi.cancelOrder(id, reason.trim()), 'Pedido cancelado');
  };
  const submitQc = (forceReject) => run(() => opticalApi.inspect(id, {
    measured: { od: qc.od, oi: qc.oi, dp: qc.dp },
    notes: qc.notes,
    ...(forceReject ? { result: 'rechazado' } : {}),
  }), 'Control registrado');

  // Fase 5: seguimiento por enlace, aviso "gafas listas" y acta en PDF.
  const copyTracking = async () => {
    try {
      await navigator.clipboard.writeText(o.tracking_url);
      toast.success('Enlace copiado');
    } catch {
      toast(o.tracking_url, { duration: 10000 });
    }
  };
  const notifyReady = async () => {
    setBusy(true);
    try {
      const r = await opticalApi.notifyReady(id);
      if (r.data.waLink) window.open(r.data.waLink, '_blank', 'noopener');
      else toast.success('Aviso enviado por WhatsApp');
      await load();
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo avisar'));
    } finally {
      setBusy(false);
    }
  };
  const actaPdf = () => openDeliveryPdf(id).catch((e) => toast.error(apiMsg(e, 'No se pudo abrir el acta')));

  const stepIdx = STEPS.indexOf(o.status);
  const lab = labs.find((l) => l.supplier_id === (q.lab_supplier_id || o.lab_supplier_id));

  return (
    <Layout>
      <div className="space-y-5 max-w-5xl">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <Link to="/optical/orders" className="text-sm text-gray-500 hover:underline inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Pedidos</Link>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mt-1">
              <Glasses className="w-6 h-6" /> <span className="font-mono">{o.number}</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded ${ORDER_STATUS[o.status]?.cls}`}>{ORDER_STATUS[o.status]?.label}</span>
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              <Link to={`/ophthalmic/patients/${o.patient?.id}`} className="hover:underline">{o.patient?.full_name}</Link> · <span className="font-mono">{o.patient?.document}</span> · {orderKindLabel(o.kind)}
              {o.prescription && <> · fórmula <span className="font-mono">{o.prescription.number}</span>{o.prescription.expired && <span className="text-red-600"> (vencida)</span>}</>}
            </p>
            {o.status === 'cancelado' && <p className="text-sm text-red-600 mt-1">Cancelado: {o.cancelled_reason}</p>}
          </div>
          <div className="text-right text-sm">
            <p>Subtotal {COP(o.subtotal)} · IVA {COP(o.tax_amount)}</p>
            <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">Total {COP(o.total)}</p>
            {o.status === 'entregado'
              ? <p className="text-gray-500">Abonado {COP(o.deposit_total)} · saldo cobrado en la factura{o.sale ? ` ${o.sale.sale_number}` : ''}</p>
              : <p className="text-gray-500">Abonado {COP(o.deposit_total)} · Saldo {COP(o.balance)}</p>}
          </div>
        </div>

        {o.status !== 'cancelado' && (
          <ol className="flex flex-wrap gap-1 text-xs">
            {STEPS.filter((s) => lenses || !['pedido_lab', 'recibido', 'calidad_ok'].includes(s)).map((s) => {
              const done = STEPS.indexOf(s) < stepIdx || o.status === 'entregado';
              const current = s === o.status && o.status !== 'entregado';
              return <li key={s} className={`px-2 py-1 rounded ${current ? 'bg-orange-600 text-white' : done ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200' : 'bg-gray-100 text-gray-500 dark:bg-gray-700'}`}>{ORDER_STATUS[s].label}</li>;
            })}
          </ol>
        )}

        {o.prescription && <Card title={`Fórmula ${o.prescription.number}`}><RxTable data={o.prescription.data} /><p className="text-xs text-gray-500">DP {o.prescription.data?.dp ?? '—'} mm · {o.prescription.data?.tipo_lente} · vigente hasta {formatDate(`${o.prescription.valid_until}T12:00:00`)}</p></Card>}

        <Card title="Cotización" actions={editable && <button type="button" onClick={saveQuote} disabled={busy} className={secondary}><Save className="w-4 h-4" /> Guardar</button>}>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <span className={label}>Se factura a</span>
              {editable
                ? <CustomerSearchInput customers={o.customer ? [{ id: o.customer.id, full_name: o.customer.name, tax_id: o.customer.tax_id }] : []} value={q.customer_id} onChange={setQField('customer_id')} />
                : <p className="text-sm">{o.customer?.name || '—'}</p>}
            </div>
            <div>
              <span className={label}>Fecha prometida</span>
              <input type="date" value={q.promised_date || ''} onChange={setQField('promised_date')} disabled={!editable} className={input} />
            </div>
          </div>

          {o.kind !== 'solo_lentes' && (
            <div className="border-t border-gray-100 dark:border-gray-700 pt-3 space-y-3">
              <h3 className="text-sm font-semibold">Montura</h3>
              {o.kind === 'gafa_completa' && (
                <div className="flex gap-4 text-sm">
                  {[['stock', 'Del inventario'], ['paciente', 'Trae su montura']].map(([v, l]) => (
                    <label key={v} className="flex items-center gap-1"><input type="radio" checked={q.frame_source === v} onChange={() => setQ((x) => ({ ...x, frame_source: v }))} disabled={!editable} /> {l}</label>
                  ))}
                </div>
              )}
              {q.frame_source === 'stock' ? (
                <div className="grid sm:grid-cols-[2fr_1fr] gap-3">
                  <div>
                    <span className={label}>Montura</span>
                    {editable ? (
                      <Combobox
                        placeholder="Buscar montura con existencias"
                        items={q.frame ? [{ product_id: q.frame.id, name: q.frame.name, sku: q.frame.sku, stock: q.frame.stock }] : []}
                        value={q.frame_product_id}
                        displayValue={q.frame ? `${q.frame.name} (${q.frame.stock ?? '?'} en stock)` : ''}
                        getSearchText={(p) => `${p.name} ${p.sku} ${p.brand || ''} ${p.reference || ''}`}
                        remoteSearch={searchFrames}
                        renderItem={(p) => <span>{p.name} <span className="text-xs text-gray-500">{p.sku} · {p.stock} en stock · {COP(p.price)} + IVA</span></span>}
                        onSelect={(p) => setQ((x) => ({ ...x, frame_product_id: p.product_id, frame: { id: p.product_id, name: p.name, sku: p.sku, stock: p.stock }, frame_price: p.price }))}
                        onClear={() => setQ((x) => ({ ...x, frame_product_id: null, frame: null }))}
                        emptyText="Sin monturas con existencias"
                      />
                    ) : <p className="text-sm">{o.frame ? `${o.frame.name} · ${o.frame.sku}` : '—'}</p>}
                  </div>
                  <div><span className={label}>Precio (sin IVA)</span><input type="number" min={0} step={100} value={q.frame_price} onChange={setQField('frame_price')} disabled={!editable} className={input} /></div>
                </div>
              ) : (
                <div><span className={label}>Descripción de la montura del paciente</span><input value={q.frame_description} onChange={setQField('frame_description')} disabled={!editable} maxLength={200} className={input} placeholder="Marca, color, estado (rayones, tornillos…)" /></div>
              )}
            </div>
          )}

          {lenses && (
            <div className="border-t border-gray-100 dark:border-gray-700 pt-3 space-y-3">
              <h3 className="text-sm font-semibold">Lentes</h3>
              <div className="grid sm:grid-cols-4 gap-3">
                <div><span className={label}>Tipo</span><select value={q.lens_spec.tipo_lente || ''} onChange={setSpec('tipo_lente')} disabled={!editable} className={input}><option value="">—</option>{LENS_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
                <div><span className={label}>Material *</span><select value={q.lens_spec.material || ''} onChange={setSpec('material')} disabled={!editable} className={input}><option value="">—</option>{LENS_MATERIALS.map((t) => <option key={t}>{t}</option>)}</select></div>
                <div><span className={label}>Índice</span><input value={q.lens_spec.indice || ''} onChange={setSpec('indice')} disabled={!editable} maxLength={10} className={input} placeholder="1.50, 1.59, 1.67…" /></div>
                <div><span className={label}>Color</span><input value={q.lens_spec.color || ''} onChange={setSpec('color')} disabled={!editable} maxLength={60} className={input} /></div>
                <div className="sm:col-span-2"><span className={label}>Diseño / marca</span><input value={q.lens_spec.diseno || ''} onChange={setSpec('diseno')} disabled={!editable} maxLength={100} className={input} placeholder="Ej. progresivo digital de corredor corto" /></div>
                <div className="sm:col-span-2">
                  <span className={label}>Tratamientos</span>
                  <div className="flex flex-wrap gap-2 text-sm">
                    {TREATMENTS.map((t) => (
                      <label key={t} className="flex items-center gap-1"><input type="checkbox" checked={(q.lens_spec.tratamientos || []).includes(t)} onChange={() => toggleTreatment(t)} disabled={!editable} /> {t}</label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[['dp', 'DP total'], ['dnp_od', 'DNP OD'], ['dnp_oi', 'DNP OI'], ['altura_od', 'Altura OD'], ['altura_oi', 'Altura OI']].map(([k, l]) => (
                  <div key={k}><span className={label}>{l} (mm)</span><input type="number" step="0.5" value={q.measurements[k] ?? ''} onChange={setMeas(k)} disabled={!editable} className={input} /></div>
                ))}
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <span className={label}>Laboratorio *</span>
                  <select value={q.lab_supplier_id} onChange={setQField('lab_supplier_id')} disabled={!editable} className={input}>
                    <option value="">Seleccionar…</option>
                    {labs.map((l) => <option key={l.supplier_id} value={l.supplier_id}>{l.name}</option>)}
                  </select>
                  {lab && <p className={`text-xs mt-1 ${CERT_STATUS[lab.certificate_status]?.cls}`}>{CERT_STATUS[lab.certificate_status]?.label}{lab.certificate_expires_at ? ` hasta ${formatDate(`${lab.certificate_expires_at}T12:00:00`)}` : ''}</p>}
                  {!labs.length && <p className="text-xs text-amber-700 mt-1">Registra los laboratorios en <Link to="/optical/labs" className="underline">Óptica → Laboratorios</Link>.</p>}
                </div>
                <div><span className={label}>Costo del laboratorio</span><input type="number" min={0} step={100} value={q.lens_cost} onChange={setQField('lens_cost')} disabled={!editable} className={input} /></div>
                <div><span className={label}>Precio al paciente *</span><input type="number" min={0} step={100} value={q.lens_price} onChange={setQField('lens_price')} disabled={!editable} className={input} /><p className="text-xs text-gray-500 mt-1">Excluido de IVA</p></div>
              </div>
              <div><span className={label}>Notas para el laboratorio</span><textarea rows={2} value={q.lens_spec.notas || ''} onChange={setSpec('notas')} disabled={!editable} maxLength={1000} className={input} /></div>
            </div>
          )}

          <div className="border-t border-gray-100 dark:border-gray-700 pt-3 space-y-2">
            <h3 className="text-sm font-semibold">Adicionales (estuche, líquido, montaje…)</h3>
            {q.extra_items.map((it, i) => (
              <div key={`${it.product_id}-${i}`} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="flex-1 min-w-[12rem]">{it.name}</span>
                <input type="number" min={1} value={it.quantity} disabled={!editable} onChange={(e) => setQ((x) => ({ ...x, extra_items: x.extra_items.map((y, j) => (j === i ? { ...y, quantity: Number(e.target.value) } : y)) }))} className="w-16 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800" />
                <input type="number" min={0} step={100} value={it.unit_price} disabled={!editable} onChange={(e) => setQ((x) => ({ ...x, extra_items: x.extra_items.map((y, j) => (j === i ? { ...y, unit_price: Number(e.target.value) } : y)) }))} className="w-28 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800" />
                {editable && <button type="button" onClick={() => setQ((x) => ({ ...x, extra_items: x.extra_items.filter((_, j) => j !== i) }))} className="text-red-600 text-xs hover:underline">Quitar</button>}
              </div>
            ))}
            {editable && (
              <div className="max-w-md">
                <Combobox
                  placeholder="Agregar producto del catálogo óptico"
                  items={[]}
                  value={null}
                  displayValue=""
                  remoteSearch={searchCatalog}
                  getSearchText={(p) => `${p.name} ${p.sku}`}
                  renderItem={(p) => <span>{p.name} <span className="text-xs text-gray-500">{p.kind_label} · {COP(p.price)}{p.iva_status === 'gravado' ? ' + IVA' : ''}</span></span>}
                  onSelect={(p) => p && setQ((x) => ({ ...x, extra_items: [...x.extra_items, { product_id: p.product_id, name: p.name, quantity: 1, unit_price: p.price }] }))}
                  onClear={() => {}}
                />
              </div>
            )}
          </div>
          {editable && <div><span className={label}>Notas</span><textarea rows={2} value={q.notes} onChange={setQField('notes')} maxLength={2000} className={input} /></div>}
          {editable && <p className="text-xs text-gray-500">Guarda la cotización para recalcular el total con IVA antes de aprobar.</p>}
        </Card>

        {/* Acciones del estado */}
        {o.status !== 'cancelado' && o.status !== 'entregado' && (
          <div className="flex flex-wrap gap-2">
            {o.status === 'cotizado' && can('optical.orders.write') && <button type="button" onClick={openApprove} disabled={busy} className={primary}><CheckCircle2 className="w-4 h-4" /> Aprobar con abono</button>}
            {o.status === 'aprobado' && lenses && can('optical.lab_purchases') && (
              <button type="button" disabled={busy} className={primary} onClick={async () => {
                if (await confirmDialog(`Se crea la orden de compra a ${o.lab?.name || 'el laboratorio'} por ${COP(o.lens_cost)} con la fórmula y la especificación. ¿Enviar?`)) run(() => opticalApi.orderToLab(id), 'Orden de compra creada');
              }}><Send className="w-4 h-4" /> Pedir al laboratorio</button>
            )}
            {o.status === 'pedido_lab' && can('optical.lab_purchases') && <button type="button" onClick={markReceived} disabled={busy} className={primary}><PackageCheck className="w-4 h-4" /> Llegó del laboratorio</button>}
            {((o.status === 'calidad_ok') || (o.status === 'aprobado' && !lenses)) && can('optical.delivery') && <button type="button" onClick={openDeliver} disabled={busy} className={primary}><Glasses className="w-4 h-4" /> Entregar y facturar</button>}
            {!['cotizado'].includes(o.status) && can('optical.orders.write') && Number(o.balance) > 0 && (
              <button type="button" onClick={() => { setPay({ amount: String(o.balance), method: 'Efectivo', bank_account_id: '' }); setModal('deposit'); }} className={secondary}>Registrar abono</button>
            )}
            {can('optical.orders.write') && <button type="button" onClick={cancel} disabled={busy} className={`${secondary} text-red-600`}>Cancelar pedido</button>}
          </div>
        )}

        {!['cotizado', 'cancelado'].includes(o.status) && (
          <div className="flex flex-wrap items-center gap-2 text-sm bg-gray-50 dark:bg-gray-900/40 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2">
            <span className="text-gray-600 dark:text-gray-300">Seguimiento para el paciente (solo estado y fechas):</span>
            <button type="button" onClick={copyTracking} className="inline-flex items-center gap-1 text-orange-700 hover:underline"><Copy className="w-4 h-4" /> Copiar enlace</button>
            {o.status === 'calidad_ok' && can('optical.orders.write') && (
              <button type="button" onClick={notifyReady} disabled={busy} className="inline-flex items-center gap-1 text-green-700 hover:underline disabled:opacity-60"><MessageCircle className="w-4 h-4" /> Avisar «gafas listas»</button>
            )}
            {o.ready_notified_at && <span className="text-xs text-green-700">Avisado el {formatDateTime(o.ready_notified_at)}</span>}
            {!o.ready_notified_at && o.ready_notify_error && o.status === 'calidad_ok' && <span className="text-xs text-amber-700">Aviso automático no salió: {o.ready_notify_error}</span>}
          </div>
        )}

        {o.purchase && (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Orden de compra al laboratorio: <Link to={`/purchases/${o.purchase.id}`} className="font-mono text-orange-700 hover:underline">{o.purchase.purchase_number}</Link>
            {' '}(recepción y factura del laboratorio en Compras){o.lab_reference && <> · documento del laboratorio {o.lab_reference}</>}
            {o.reprocess_count > 0 && <span className="text-amber-700"> · {o.reprocess_count} reproceso(s)</span>}
          </p>
        )}

        {o.status === 'recibido' && can('optical.qc') && o.prescription && (
          <Card title="Control de calidad (lensómetro)" icon={ShieldCheck}>
            <p className="text-xs text-gray-500">Mide cada lente con el cilindro en la misma forma que la fórmula. Tolerancias: {o.tolerances_version}.</p>
            <table className="text-sm w-full">
              <thead><tr className="text-xs text-gray-500 uppercase text-left"><th /><th>Esfera</th><th>Cilindro</th><th>Eje</th><th>Adición</th><th>Prisma</th></tr></thead>
              <tbody>
                {['od', 'oi'].map((e) => (
                  <tr key={e}>
                    <td className="font-semibold pr-2">{e.toUpperCase()}</td>
                    {['esfera', 'cilindro', 'eje', 'adicion', 'prisma'].map((k) => (
                      <td key={k} className="pr-2 py-1">
                        <input aria-label={`${k} ${e}`} type="number" step={k === 'eje' ? 1 : 0.25} value={qc[e][k] ?? ''} onChange={(ev) => setQc((x) => ({ ...x, [e]: { ...x[e], [k]: ev.target.value } }))} className={small} placeholder={k === 'eje' ? (o.prescription.data[e]?.eje ?? '') : fmtD(o.prescription.data[e]?.[k])} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="grid sm:grid-cols-[10rem_1fr] gap-3">
              <div><span className={label}>DP medida (mm)</span><input aria-label="DP medida" type="number" step="0.5" value={qc.dp} onChange={(e) => setQc((x) => ({ ...x, dp: e.target.value }))} className={input} /></div>
              <div><span className={label}>Observaciones (centrado, rayones, montaje…)</span><input value={qc.notes} onChange={(e) => setQc((x) => ({ ...x, notes: e.target.value }))} className={input} /></div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => submitQc(false)} disabled={busy} className={primary}><ShieldCheck className="w-4 h-4" /> Registrar control</button>
              <button type="button" onClick={() => submitQc(true)} disabled={busy || !qc.notes} title="Rechazar por otra causa (escribe el motivo)" className={`${secondary} text-red-600`}><XCircle className="w-4 h-4" /> Rechazar</button>
            </div>
          </Card>
        )}

        {o.inspections.length > 0 && (
          <Card title="Controles de calidad">
            {o.inspections.map((i) => (
              <div key={i.id} className="text-sm border-t first:border-0 border-gray-100 dark:border-gray-700 pt-2">
                <p><span className={i.result === 'aprobado' ? 'text-green-700 font-medium' : 'text-red-600 font-medium'}>{i.result === 'aprobado' ? 'Aprobado' : 'Rechazado'}</span> · {formatDateTime(i.created_at)}{i.notes && ` · ${i.notes}`}</p>
                <p className="text-xs text-gray-500">
                  {i.deviations.filter((d) => !d.ok).map((d) => `${d.eye.toUpperCase()} ${d.param}: ${d.measured} vs ${d.prescribed} (desvío ${d.deviation}, tolerancia ${d.tolerance})`).join(' · ') || 'Todo dentro de tolerancias'}
                </p>
              </div>
            ))}
          </Card>
        )}

        {o.delivery && (
          <Card title="Acta de entrega" icon={PackageCheck} actions={<button type="button" onClick={actaPdf} className={secondary}><FileText className="w-4 h-4" /> Acta en PDF</button>}>
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <div><dt className="text-gray-500">Entregado</dt><dd>{formatDateTime(o.delivery.delivered_at)}</dd></div>
              <div><dt className="text-gray-500">Recibió</dt><dd>{o.delivery.receiver_name}{o.delivery.receiver_document ? ` · ${o.delivery.receiver_document}` : ''}{o.delivery.receiver_relationship ? ` (${o.delivery.receiver_relationship})` : ''}</dd></div>
              <div><dt className="text-gray-500">Supervisó la dispensación</dt><dd>{o.delivery.supervisor_snapshot?.name} · {o.delivery.supervisor_snapshot?.profession_label}, reg. {o.delivery.supervisor_snapshot?.registration_number}</dd></div>
              <div><dt className="text-gray-500">Factura</dt><dd>{o.sale ? <Link to={`/sales/${o.sale.id}`} className="font-mono text-orange-700 hover:underline">{o.sale.sale_number}</Link> : '—'}</dd></div>
              <div className="sm:col-span-2"><dt className="text-gray-500">Instrucciones entregadas</dt><dd className="whitespace-pre-wrap">{o.delivery.instructions}</dd></div>
            </dl>
            {o.delivery.confrontation?.prescribed && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div><h4 className="text-xs font-semibold text-gray-500 uppercase mb-1">Prescrito</h4><RxTable data={o.delivery.confrontation.prescribed} /></div>
                {o.delivery.confrontation.dispensed && <div><h4 className="text-xs font-semibold text-gray-500 uppercase mb-1">Dispensado (medido)</h4><RxTable data={o.delivery.confrontation.dispensed} /></div>}
              </div>
            )}
          </Card>
        )}

        {(o.status === 'entregado' || incidents.length > 0) && (
          <Card title="Posventa" icon={LifeBuoy} actions={can('optical.warranty') && <button type="button" onClick={() => setModal('incident')} className={secondary}>Abrir caso</button>}>
            {incidents.length === 0 && <p className="text-sm text-gray-500">Sin garantías, quejas ni incidentes.{o.status === 'entregado' && ' La garantía cuenta desde la entrega.'}</p>}
            {incidents.map((x) => (
              <Link key={x.id} to={`/optical/incidents/${x.id}`} className="flex flex-wrap items-center gap-2 text-sm border-t first:border-0 border-gray-100 dark:border-gray-700 pt-2 hover:underline">
                <span className="font-mono">{x.number}</span> {x.kind_label} · <span className="text-gray-500">{x.status_label}</span>
                {x.invima_overdue && <span className="text-xs text-red-600">Reporte INVIMA vencido</span>}
              </Link>
            ))}
          </Card>
        )}
      </div>

      {modal === 'incident' && (
        <IncidentCreateModal order={o} onClose={() => setModal(null)} onCreated={() => { setModal(null); loadIncidents(); }} />
      )}

      {(modal === 'approve' || modal === 'deposit') && (
        <Modal isOpen onClose={() => setModal(null)} title={modal === 'approve' ? `Aprobar ${o.number}` : `Abono a ${o.number}`}>
          <div className="space-y-4 p-1">
            {modal === 'approve' && <p className="text-sm text-gray-600 dark:text-gray-300">Total {COP(o.total)}. Abono mínimo: {settings?.min_deposit_percent ?? 50} %. Queda como anticipo del cliente ligado al pedido y se aplica a la factura al entregar.</p>}
            <PaymentFields value={pay} onChange={setPay} banks={banks} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
              <button type="button" disabled={busy} className={primary} onClick={() => {
                const deposit = { amount: Number(pay.amount) || 0, method: pay.method, bank_account_id: pay.bank_account_id || undefined };
                run(() => (modal === 'approve' ? opticalApi.approveOrder(id, { deposit }) : opticalApi.addDeposit(id, deposit)), 'Listo');
              }}>{modal === 'approve' ? 'Aprobar' : 'Registrar abono'}</button>
            </div>
          </div>
        </Modal>
      )}

      {modal === 'deliver' && delivery && (
        <Modal isOpen onClose={() => setModal(null)} title={`Entregar ${o.number}`} size="lg">
          <div className="space-y-4 p-1">
            <div className="grid sm:grid-cols-3 gap-3">
              <div><span className={label}>Recibe *</span><input value={delivery.receiver_name} onChange={(e) => setDelivery((d) => ({ ...d, receiver_name: e.target.value }))} className={input} /></div>
              <div><span className={label}>Documento</span><input value={delivery.receiver_document} onChange={(e) => setDelivery((d) => ({ ...d, receiver_document: e.target.value }))} className={input} /></div>
              <div><span className={label}>Relación</span><input value={delivery.receiver_relationship} onChange={(e) => setDelivery((d) => ({ ...d, receiver_relationship: e.target.value }))} className={input} /></div>
            </div>
            <div>
              <span className={label}>Profesional que supervisa la dispensación *</span>
              <select value={delivery.supervisor_id} onChange={(e) => setDelivery((d) => ({ ...d, supervisor_id: e.target.value }))} className={input}>
                {professionals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <p className="text-xs text-gray-500 mt-1">Debe tener perfil profesional activo (optómetra u oftalmólogo).</p>
            </div>
            <div><span className={label}>Instrucciones de uso y cuidado entregadas *</span><textarea rows={4} value={delivery.instructions} onChange={(e) => setDelivery((d) => ({ ...d, instructions: e.target.value }))} className={input} /></div>
            <div className="rounded-lg bg-gray-50 dark:bg-gray-900/40 p-3 text-sm">
              Factura por {COP(o.total)} (montura con IVA, lentes excluidos). Abonos aplicados: {COP(o.deposit_total)}. <strong>Saldo a cobrar ahora: {COP(o.balance)}</strong>
            </div>
            {Number(o.balance) > 0 && <PaymentFields value={pay} onChange={setPay} banks={banks} />}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
              <button type="button" disabled={busy} className={primary} onClick={() => run(() => opticalApi.deliver(id, {
                ...delivery, paid_amount: Number(pay.amount) || 0, payment_method: pay.method, bank_account_id: pay.bank_account_id || undefined,
              }), 'Entregado')}><Glasses className="w-4 h-4" /> {busy ? 'Facturando…' : 'Entregar y facturar'}</button>
            </div>
          </div>
        </Modal>
      )}
    </Layout>
  );
}
