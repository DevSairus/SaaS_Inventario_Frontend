// frontend/src/pages/workshop/ImpulsaInboxPage.jsx
//
// OT que llegan de Impulsa (Auteco) por FTP. Cada archivo es la foto completa
// de la OT; Pitbox arma la OT espejo sola. Aquí se ve lo que quedó "Por
// revisar" (referencias sin homologar, sin stock, OT ya facturada que cambió…),
// se homologan códigos de Impulsa con productos de Pitbox y se reprocesa.
// También llegan por webhook los Negocios (venta de una moto) y las Actas de
// entrega, que arman una venta en borrador (negocioImport.service.js).
// La pestaña "Envíos a Impulsa" muestra las referencias y existencias que
// Pitbox le manda a Impulsa (cola con reintentos; outbox.service.js).
// Backend: controllers/impulsa/impulsaInbox.controller.js.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Inbox, RefreshCw, Search, Link2, Trash2, AlertTriangle, AlertCircle, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import NumericInput from '../../components/inputs/NumericInput';
import usePaginatedList from '../../hooks/usePaginatedList';
import { impulsaAPI, DOC_STATUS, ITEM_TYPE_LABEL, OUTBOX_STATUS, OUTBOX_KIND_LABEL } from '../../api/impulsa';
import { productsAPI } from '../../api/products';
import { formatCurrency } from '../../utils/formatters';
import { confirmDialog, promptDialog } from '../../utils/dialogs';
import useAuthStore from '../../store/authStore';

const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const errMsg = (e, fallback) => e?.response?.data?.message || e?.response?.data?.error || fallback;

const FILTERS = [
  { value: 'needs_review,error', label: 'Por revisar' },
  { value: 'processed', label: 'Procesados' },
  { value: '', label: 'Todos' },
];

function StatusBadge({ status }) {
  const s = DOC_STATUS[status] || DOC_STATUS.pending;
  return <span className={`px-2 py-0.5 rounded-full text-xs whitespace-nowrap ${s.cls}`}>{s.label}</span>;
}

function Reasons({ reasons }) {
  if (!reasons?.length) return null;
  return (
    <ul className="space-y-1">
      {reasons.map((r, i) => (
        <li key={i} className={`flex gap-2 text-sm ${r.severity === 'blocking' ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300'}`}>
          {r.severity === 'blocking' ? <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
          <span>{r.message}</span>
        </li>
      ))}
    </ul>
  );
}

const inputCls = 'w-full border border-gray-200 dark:border-white/10 rounded-lg px-3 py-2 text-sm dark:bg-graphite-2';

/** Homologar un código: con un producto existente o creando uno nuevo con ese código como SKU. */
const THIRD_PARTY_KINDS = ['transit', 'acta'];
const SOURCE_LABEL = { ftp_ot: 'OT', http_negocio: 'Negocio', http_acta: 'Acta de entrega' };

function MapReferenceForm({ line, onDone, onCancel }) {
  const thirdParty = THIRD_PARTY_KINDS.includes(line.kind);
  const [mode, setMode] = useState('existing');
  const [search, setSearch] = useState(line.code);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [productId, setProductId] = useState('');
  const [itemType, setItemType] = useState('');
  const [form, setForm] = useState({ name: line.description || line.code, item_type: 'repuesto', price: line.unitPrice || 0, tax_percentage: 19 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (mode !== 'existing') return undefined;
    const term = search.trim();
    if (term.length < 2) { setResults([]); return undefined; }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await productsAPI.getAll({ search: term, limit: 10, is_active: 'true' });
        setResults(res?.data || res?.products || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [search, mode]);

  const save = async () => {
    setSaving(true);
    try {
      if (mode === 'existing') {
        if (!productId) { toast.error('Elige un producto'); return; }
        await impulsaAPI.mapReference({ impulsa_code: line.code, product_id: productId, item_type: itemType || undefined });
      } else {
        if (!form.name.trim()) { toast.error('El nombre es obligatorio'); return; }
        await impulsaAPI.createProductFromCode(thirdParty
          ? { impulsa_code: line.code, name: form.name, price: Number(form.price) || 0, third_party: true }
          : { impulsa_code: line.code, ...form, price: Number(form.price) || 0, tax_percentage: Number(form.tax_percentage) });
      }
      toast.success(`${line.code} homologado`);
      onDone();
    } catch (e) {
      toast.error(errMsg(e, 'No se pudo homologar'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-2 p-3 rounded-lg border border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-900/10 space-y-3">
      <div className="flex gap-2 text-sm">
        <button type="button" onClick={() => setMode('existing')} className={`px-3 py-1 rounded-full ${mode === 'existing' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-graphite border border-gray-200 dark:border-white/10'}`}>Producto existente</button>
        <button type="button" onClick={() => setMode('create')} className={`px-3 py-1 rounded-full ${mode === 'create' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-graphite border border-gray-200 dark:border-white/10'}`}>Crear con el código {line.code}</button>
      </div>

      {mode === 'existing' ? (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre, SKU o código" className={`${inputCls} pl-9`} />
          </div>
          <div className="max-h-48 overflow-y-auto divide-y divide-gray-100 dark:divide-white/10 rounded-lg border border-gray-100 dark:border-white/10 bg-white dark:bg-graphite">
            {searching && <p className="p-2 text-xs text-gray-500">Buscando…</p>}
            {!searching && results.length === 0 && <p className="p-2 text-xs text-gray-500">Sin resultados</p>}
            {results.map((p) => (
              <label key={p.id} className="flex items-center gap-2 p-2 text-sm cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5">
                <input type="radio" name={`map-${line.code}`} checked={productId === p.id} onChange={() => setProductId(p.id)} />
                <span className="font-mono text-xs text-gray-500">{p.sku}</span>
                <span className="flex-1">{p.name}</span>
                <span className="text-xs text-gray-500">{p.product_type === 'service' ? (p.is_labor ? 'Mano de obra' : 'Servicio') : `Stock ${Number(p.current_stock || 0)}`}</span>
              </label>
            ))}
          </div>
          <div>
            <label className="block text-xs text-gray-600 dark:text-gray-300 mb-1">Tipo de línea en la OT</label>
            <select value={itemType} onChange={(e) => setItemType(e.target.value)} className={inputCls}>
              <option value="">Según el producto</option>
              <option value="servicio">Servicio</option>
              <option value="mano_obra">Mano de obra</option>
            </select>
          </div>
        </div>
      ) : thirdParty ? (
        <div className="space-y-2">
          <div>
            <label className="block text-xs text-gray-600 dark:text-gray-300 mb-1">Nombre</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </div>
          <p className="text-xs text-gray-600 dark:text-gray-300">Es un cobro para terceros: se crea como servicio excluido de IVA y su ingreso va a la cuenta 2815 (ingresos recibidos para terceros), no a ventas.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs text-gray-600 dark:text-gray-300 mb-1">Nombre</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs text-gray-600 dark:text-gray-300 mb-1">Tipo</label>
            <select value={form.item_type} onChange={(e) => setForm({ ...form, item_type: e.target.value })} className={inputCls}>
              <option value="repuesto">Repuesto (maneja inventario)</option>
              <option value="servicio">Servicio</option>
              <option value="mano_obra">Mano de obra</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-600 dark:text-gray-300 mb-1">IVA %</label>
            <NumericInput value={form.tax_percentage} onChange={(e) => setForm({ ...form, tax_percentage: e.target.value })} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-gray-600 dark:text-gray-300 mb-1">Precio de venta (IVA incluido)</label>
            <NumericInput value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={inputCls} />
            {form.item_type === 'repuesto' && (
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">El repuesto nace sin existencias: cárgalas con una compra o un ajuste antes de reprocesar, o la OT quedará por revisar por falta de stock.</p>
            )}
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-white/10">Cancelar</button>
        <button type="button" onClick={save} disabled={saving} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-1">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
        </button>
      </div>
    </div>
  );
}

function DocumentModal({ docId, onClose, onChanged, canManage }) {
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mapping, setMapping] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await impulsaAPI.getDocument(docId);
      setDoc(data.data);
    } catch (e) {
      toast.error(errMsg(e, 'No se pudo cargar el documento'));
      onClose();
    } finally {
      setLoading(false);
    }
  }, [docId, onClose]);

  useEffect(() => { load(); }, [load]);

  const reprocess = async () => {
    setBusy(true);
    try {
      const { data } = await impulsaAPI.reprocess(docId);
      if (data.data.status === 'processed') toast.success(doc?.source === 'ftp_ot' ? 'Procesado: la OT quedó actualizada' : 'Procesado: la venta en borrador quedó actualizada');
      else toast(data.message || 'Sigue con pendientes', { icon: '⚠️' });
      onChanged();
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'No se pudo reprocesar'));
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    const reason = await promptDialog('¿Por qué se descarta? (opcional)', { title: 'Descartar este archivo de Impulsa', confirmText: 'Descartar', tone: 'danger' });
    if (reason === null || reason === undefined || reason === false) return;
    setBusy(true);
    try {
      await impulsaAPI.discard(docId, reason);
      toast.success('Descartado');
      onChanged();
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'No se pudo descartar'));
    } finally {
      setBusy(false);
    }
  };

  const p = doc?.preview;
  const actionable = doc && ['needs_review', 'error', 'pending'].includes(doc.status);
  const isOt = doc?.source === 'ftp_ot';
  const title = !doc ? 'Documento de Impulsa'
    : doc.source === 'http_acta' ? `Acta de entrega del negocio #${p?.external_id || doc.external_id || '—'}`
      : `${SOURCE_LABEL[doc.source] || 'Documento'} de Impulsa #${doc.external_id || '—'}`;

  return (
    <Modal isOpen onClose={onClose} title={title} size="xl">
      {loading || !doc ? (
        <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>
      ) : (
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={doc.status} />
            <span className="text-gray-500">{doc.file_name}</span>
            <span className="text-gray-500">Llegó {fmtDateTime(doc.created_at)}</span>
            {doc.work_order_id && (
              <Link to={`/workshop/work-orders/${doc.work_order_id}`} className="text-blue-600 hover:underline">Ver {doc.work_order_number || 'OT'} en Pitbox</Link>
            )}
            {!isOt && doc.sale_id && (
              <Link to={`/sales/${doc.sale_id}`} className="text-blue-600 hover:underline">
                Ver la venta {doc.sale_status === 'draft' ? 'en borrador' : (doc.sale_number || '')} en Pitbox
              </Link>
            )}
            {p?.status_name && <span className="text-gray-500">Estado en Impulsa: {p.status_name}</span>}
          </div>

          {doc.last_error && <p className="text-red-700 dark:text-red-300">{doc.last_error}</p>}
          <Reasons reasons={doc.review_reasons} />

          {p && !p.error && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-gray-100 dark:border-white/10 p-3">
                  <p className="text-xs uppercase text-gray-500 mb-1">Cliente</p>
                  <p className="font-medium">{p.customer.name}</p>
                  <p className="text-gray-500">Doc. {[p.customer.document_type, p.customer.tax_id].filter(Boolean).join(' · ')}</p>
                  {p.customer.email && <p className="text-gray-500">{p.customer.email}</p>}
                  {p.payment && (
                    <p className="text-gray-500 mt-1">
                      Pago: {p.payment.cash ? 'Contado' : (p.payment.sourceName || 'Crédito')}
                      {!p.payment.cash && p.payment.downPayment > 0 ? ` · cuota inicial ${formatCurrency(p.payment.downPayment)}` : ''}
                    </p>
                  )}
                </div>
                <div className="rounded-lg border border-gray-100 dark:border-white/10 p-3">
                  <p className="text-xs uppercase text-gray-500 mb-1">Vehículo</p>
                  <p className="font-medium">{p.vehicle.plate || (isOt ? '' : 'Sin placa todavía')}</p>
                  <p className="text-gray-500">{[p.vehicle.brand, p.vehicle.model, p.vehicle.year, p.vehicle.color].filter(Boolean).join(' · ')}</p>
                  {(p.vehicle.engineNumber || p.vehicle.vin) && (
                    <p className="text-gray-500">{[p.vehicle.engineNumber && `Motor ${p.vehicle.engineNumber}`, p.vehicle.vin && `Serie ${p.vehicle.vin}`].filter(Boolean).join(' · ')}</p>
                  )}
                  {p.mileage && <p className="text-gray-500">{Number(p.mileage).toLocaleString('es-CO')} km</p>}
                  {p.acta_url && <a href={p.acta_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Ver el acta de entrega</a>}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-gray-500 border-b border-gray-100 dark:border-white/10">
                    <tr>
                      <th className="text-left py-2 pr-2">Código</th>
                      <th className="text-left py-2 pr-2">Descripción</th>
                      <th className="text-right py-2 pr-2">Cant.</th>
                      <th className="text-right py-2 pr-2">Total (IVA incl.)</th>
                      <th className="text-left py-2">En Pitbox</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-white/5">
                    {p.lines.map((l) => (
                      <tr key={`${l.item}-${l.code}`} className="align-top">
                        <td className="py-2 pr-2 font-mono text-xs">{l.code}</td>
                        <td className="py-2 pr-2">
                          {l.description}
                          {l.kind_label && <span className="block text-xs text-gray-500">{l.kind_label}{l.discount > 0 ? ` · descuento ${formatCurrency(l.discount)}` : ''}</span>}
                        </td>
                        <td className="py-2 pr-2 text-right">{Number(l.quantity).toLocaleString('es-CO')}</td>
                        <td className="py-2 pr-2 text-right">{formatCurrency(l.lineTotal)}</td>
                        <td className="py-2">
                          {l.mapping?.product ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="w-4 h-4" /> {l.mapping.product.name}
                              <span className="text-xs text-gray-500">({ITEM_TYPE_LABEL[l.mapping.item_type]})</span>
                            </span>
                          ) : l.lineTotal === 0 ? (
                            <span className="text-gray-500 text-xs">Línea en $0 (no se cobra)</span>
                          ) : canManage && actionable ? (
                            mapping === l.code ? (
                              <MapReferenceForm line={l} onCancel={() => setMapping(null)} onDone={() => { setMapping(null); load(); }} />
                            ) : (
                              <button type="button" onClick={() => setMapping(l.code)} className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                                <Link2 className="w-4 h-4" /> Homologar
                              </button>
                            )
                          ) : (
                            <span className="text-amber-700 dark:text-amber-300 text-xs">Sin homologar</span>
                          )}
                          {l.mapping?.product && canManage && actionable && mapping !== l.code && (
                            <button type="button" onClick={() => setMapping(l.code)} className="ml-2 text-xs text-gray-500 hover:underline">Cambiar</button>
                          )}
                          {l.mapping?.product && mapping === l.code && (
                            <MapReferenceForm line={l} onCancel={() => setMapping(null)} onDone={() => { setMapping(null); load(); }} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-gray-100 dark:border-white/10 font-medium">
                      <td colSpan={3} className="py-2 text-right pr-2">Total de las líneas</td>
                      <td className="py-2 text-right pr-2">{formatCurrency(p.total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
          {p?.error && <p className="text-red-700 dark:text-red-300">{p.error}</p>}
          {!isOt && (
            <p className="text-xs text-gray-500">
              El negocio y su acta de entrega arman una venta en borrador: revísala en Ventas y emítela como factura. Mientras siga en borrador, cada cambio que llegue de Impulsa la actualiza.
            </p>
          )}

          {doc.versions?.length > 1 && (
            <details className="text-xs text-gray-500">
              <summary className="cursor-pointer">Versiones de {isOt ? 'esta OT' : 'este documento'} ({doc.versions.length})</summary>
              <ul className="mt-2 space-y-1">
                {doc.versions.map((v) => (
                  <li key={v.id} className="flex gap-2">
                    <StatusBadge status={v.status} /> {v.file_name && <span>{v.file_name}</span>} <span>{fmtDateTime(v.remote_mtime || v.created_at)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {canManage && actionable && (
            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-white/10">
              <button type="button" onClick={discard} disabled={busy} className="px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/40 dark:text-red-300 dark:hover:bg-red-900/20 inline-flex items-center gap-1">
                <XCircle className="w-4 h-4" /> Descartar
              </button>
              <button type="button" onClick={reprocess} disabled={busy} className="px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-1">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Reprocesar
              </button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function ReferenceMapTab({ canManage }) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => { const t = setTimeout(() => setTerm(search.trim()), 300); return () => clearTimeout(t); }, [search]);
  const list = usePaginatedList(
    (params, opts) => impulsaAPI.listReferenceMap(params, opts),
    { filters: { search: term || undefined }, urlPrefix: 'map_', onError: (e) => toast.error(errMsg(e, 'Error cargando las homologaciones')) },
  );

  const remove = async (m) => {
    const ok = await confirmDialog(`¿Quitar la homologación de ${m.impulsa_code}? Las OT siguientes con ese código quedarán por revisar.`, { title: 'Quitar homologación', tone: 'danger', confirmText: 'Quitar' });
    if (!ok) return;
    try {
      await impulsaAPI.deleteReferenceMap(m.id);
      toast.success('Homologación quitada');
      list.reload();
    } catch (e) {
      toast.error(errMsg(e, 'No se pudo quitar'));
    }
  };

  const SOURCE = { auto_sku: 'Automática (mismo SKU)', manual: 'Manual', created: 'Producto creado' };
  return (
    <div className="bg-white dark:bg-graphite border border-gray-100 dark:border-white/10 rounded-xl">
      <div className="p-3 border-b border-gray-100 dark:border-white/10">
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar código de Impulsa" className={`${inputCls} pl-9`} />
        </div>
      </div>
      <Pagination {...list.paginationProps} variant="top" className="px-4 py-2 border-b border-gray-100 dark:border-white/10" />
      <table className="w-full text-sm">
        <thead className="text-xs text-gray-500 border-b border-gray-100 dark:border-white/10">
          <tr>
            <th className="text-left p-3">Código Impulsa</th>
            <th className="text-left p-3">Producto en Pitbox</th>
            <th className="text-left p-3">Tipo</th>
            <th className="text-left p-3">Origen</th>
            <th />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50 dark:divide-white/5">
          {list.rows.map((m) => (
            <tr key={m.id}>
              <td className="p-3 font-mono text-xs">{m.impulsa_code}</td>
              <td className="p-3">{m.product ? <><span className="font-mono text-xs text-gray-500 mr-2">{m.product.sku}</span>{m.product.name}</> : <span className="text-red-600">Producto eliminado</span>}</td>
              <td className="p-3">{ITEM_TYPE_LABEL[m.item_type]}</td>
              <td className="p-3 text-gray-500">{SOURCE[m.source] || m.source}</td>
              <td className="p-3 text-right">
                {canManage && (
                  <button type="button" onClick={() => remove(m)} className="text-gray-400 hover:text-red-600" title="Quitar"><Trash2 className="w-4 h-4" /></button>
                )}
              </td>
            </tr>
          ))}
          {!list.loading && list.rows.length === 0 && (
            <tr><td colSpan={5} className="p-6 text-center text-gray-500">Aún no hay códigos homologados. Se crean solos cuando el código de Impulsa coincide con un SKU, o desde un documento por revisar.</td></tr>
          )}
        </tbody>
      </table>
      <Pagination {...list.paginationProps} />
    </div>
  );
}

const OUTBOX_FILTERS = [
  { value: 'error,dead', label: 'Con problemas' },
  { value: 'pending', label: 'En cola' },
  { value: 'sent', label: 'Enviados' },
  { value: '', label: 'Todos' },
];

function OutboxTab({ canManage }) {
  const [status, setStatus] = useState(OUTBOX_FILTERS[0].value);
  const [busy, setBusy] = useState(false);
  const list = usePaginatedList(
    (params, opts) => impulsaAPI.listOutbox(params, opts),
    { filters: { status: status || undefined }, urlPrefix: 'out_', onError: (e) => toast.error(errMsg(e, 'Error cargando los envíos')) },
  );
  const meta = list.meta || {};
  const counts = meta.counts || {};
  const failed = (counts.error || 0) + (counts.dead || 0);

  const retry = async (id) => {
    setBusy(true);
    try {
      const { data } = await impulsaAPI.retryOutbox(id);
      toast.success(data.message || 'Listo');
      list.reload();
    } catch (e) {
      toast.error(errMsg(e, 'No se pudo reintentar'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-gray-100 dark:border-white/10 bg-white dark:bg-graphite p-3 text-sm text-gray-600 dark:text-gray-300">
        Cada vez que se crea o cambia un producto, o se mueve su inventario, Pitbox le envía a Impulsa la referencia y la existencia actual. Si Impulsa no responde, se reintenta solo.
        {meta.api_configured === false && <span className="block mt-1 text-amber-700 dark:text-amber-300">El envío aún no está habilitado en el servidor: los cambios quedan en cola y salen cuando se habilite.</span>}
        <span className="block mt-1 text-gray-500">
          En cola: {counts.pending || 0} · Con problemas: {failed} · Último envío: {fmtDateTime(meta.last_sent_at)}
        </span>
      </div>
      <div className="bg-white dark:bg-graphite border border-gray-100 dark:border-white/10 rounded-xl">
        <div className="p-3 flex flex-wrap gap-3 items-center justify-between border-b border-gray-100 dark:border-white/10">
          <div className="flex gap-1">
            {OUTBOX_FILTERS.map((f) => (
              <button key={f.label} type="button" onClick={() => setStatus(f.value)} className={`px-3 py-1 rounded-full text-sm ${status === f.value ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300'}`}>{f.label}</button>
            ))}
          </div>
          {canManage && failed > 0 && (
            <button type="button" disabled={busy} onClick={() => retry()} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-sm disabled:opacity-50">
              <RefreshCw className="w-4 h-4" /> Reintentar todos ({failed})
            </button>
          )}
        </div>
        <Pagination {...list.paginationProps} variant="top" className="px-4 py-2 border-b border-gray-100 dark:border-white/10" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-gray-500 border-b border-gray-100 dark:border-white/10">
              <tr>
                <th className="text-left p-3">Actualizado</th>
                <th className="text-left p-3">Producto</th>
                <th className="text-left p-3">Qué</th>
                <th className="text-left p-3">Estado</th>
                <th className="text-right p-3">Intentos</th>
                <th className="text-left p-3">Detalle</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-white/5">
              {list.rows.map((r) => {
                const st = OUTBOX_STATUS[r.status] || OUTBOX_STATUS.pending;
                return (
                  <tr key={r.id}>
                    <td className="p-3 whitespace-nowrap">{fmtDateTime(r.sent_at || r.updated_at)}</td>
                    <td className="p-3">{r.product ? <><span className="font-mono text-xs text-gray-500 mr-2">{r.product.sku}</span>{r.product.name}</> : <span className="text-gray-400">Producto eliminado</span>}</td>
                    <td className="p-3">{OUTBOX_KIND_LABEL[r.kind] || r.kind}</td>
                    <td className="p-3"><span className={`px-2 py-0.5 rounded-full text-xs ${st.cls}`}>{st.label}</span></td>
                    <td className="p-3 text-right">{r.attempts}</td>
                    <td className="p-3 text-xs text-gray-500 max-w-md truncate" title={r.last_error || ''}>
                      {r.last_error || (r.status === 'pending' && r.next_attempt_at && new Date(r.next_attempt_at) > new Date() ? `Próximo intento ${fmtDateTime(r.next_attempt_at)}` : '')}
                    </td>
                    <td className="p-3 text-right">
                      {canManage && ['error', 'dead'].includes(r.status) && (
                        <button type="button" disabled={busy} onClick={() => retry(r.id)} className="text-blue-600 hover:underline text-xs disabled:opacity-50">Reintentar</button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!list.loading && list.rows.length === 0 && (
                <tr><td colSpan={7} className="p-6 text-center text-gray-500">{status === OUTBOX_FILTERS[0].value ? 'Sin envíos con problemas.' : 'Sin envíos.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination {...list.paginationProps} />
      </div>
    </div>
  );
}

export default function ImpulsaInboxPage() {
  const role = useAuthStore((s) => s.user?.role);
  const canManage = ['admin', 'manager', 'super_admin'].includes(role);
  const [tab, setTab] = useState('documents');
  const [status, setStatus] = useState(FILTERS[0].value);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [summary, setSummary] = useState(null);
  const [openId, setOpenId] = useState(null);

  useEffect(() => { const t = setTimeout(() => setTerm(search.trim()), 300); return () => clearTimeout(t); }, [search]);

  const loadSummary = useCallback(async () => {
    try {
      const { data } = await impulsaAPI.summary();
      setSummary(data);
    } catch { /* no bloquea la pantalla */ }
  }, []);
  useEffect(() => { loadSummary(); }, [loadSummary]);

  const list = usePaginatedList(
    (params, opts) => impulsaAPI.listDocuments(params, opts),
    { filters: { status: status || undefined, search: term || undefined }, onError: (e) => toast.error(errMsg(e, 'Error cargando los documentos')) },
  );

  const refresh = () => { list.reload(); loadSummary(); };
  const reviewCount = (summary?.counts?.needs_review || 0) + (summary?.counts?.error || 0);
  const conn = summary?.connection;

  return (
    <Layout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg"><Inbox className="w-6 h-6 text-blue-600 dark:text-blue-400" /></div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Impulsa (Auteco)</h1>
              <p className="text-sm text-gray-500">OT, negocios y actas de entrega de Impulsa que llegan a Pitbox para facturar.</p>
            </div>
          </div>
          <button type="button" onClick={refresh} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 text-sm hover:bg-gray-50 dark:hover:bg-white/5">
            <RefreshCw className="w-4 h-4" /> Actualizar
          </button>
        </div>

        {conn && (
          <div className={`rounded-xl border p-3 text-sm ${conn.last_error ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/40 dark:bg-red-900/10 dark:text-red-300' : 'border-gray-100 bg-white text-gray-600 dark:border-white/10 dark:bg-graphite dark:text-gray-300'}`}>
            {!conn.enabled || !conn.ftp_enabled
              ? 'La recepción de OT desde Impulsa está apagada. La activa el equipo de Pitbox.'
              : conn.last_error
                ? `Última lectura con error (${fmtDateTime(conn.last_error_at)}): ${conn.last_error}`
                : `Última lectura del FTP: ${fmtDateTime(conn.last_ftp_ok_at)}.${conn.auto_invoice ? ' La factura electrónica sale automáticamente cuando la OT llega sin novedades.' : ' La factura se emite desde la OT en Pitbox.'}`}
          </div>
        )}
        {!conn && summary && (
          <div className="rounded-xl border border-gray-100 dark:border-white/10 bg-white dark:bg-graphite p-3 text-sm text-gray-600 dark:text-gray-300">La integración con Impulsa todavía no está configurada para esta empresa.</div>
        )}

        <div className="flex gap-2 border-b border-gray-100 dark:border-white/10">
          {[['documents', `Documentos${reviewCount ? ` (${reviewCount} por revisar)` : ''}`], ['map', 'Homologación de referencias'], ['outbox', 'Envíos a Impulsa']].map(([k, label]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`px-3 py-2 text-sm -mb-px border-b-2 ${tab === k ? 'border-blue-600 text-blue-700 dark:text-blue-300' : 'border-transparent text-gray-500'}`}>{label}</button>
          ))}
        </div>

        {tab === 'outbox' && <OutboxTab canManage={canManage} />}
        {tab === 'map' && <ReferenceMapTab canManage={canManage} />}
        {tab === 'documents' && (
          <div className="bg-white dark:bg-graphite border border-gray-100 dark:border-white/10 rounded-xl">
            <div className="p-3 flex flex-wrap gap-3 items-center border-b border-gray-100 dark:border-white/10">
              <div className="flex gap-1">
                {FILTERS.map((f) => (
                  <button key={f.label} type="button" onClick={() => setStatus(f.value)} className={`px-3 py-1 rounded-full text-sm ${status === f.value ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300'}`}>{f.label}</button>
                ))}
              </div>
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="N.º de Impulsa, placa o documento" className={`${inputCls} pl-9`} />
              </div>
            </div>
            <Pagination {...list.paginationProps} variant="top" className="px-4 py-2 border-b border-gray-100 dark:border-white/10" />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-gray-500 border-b border-gray-100 dark:border-white/10">
                  <tr>
                    <th className="text-left p-3">Llegó</th>
                    <th className="text-left p-3">Impulsa</th>
                    <th className="text-left p-3">Placa</th>
                    <th className="text-left p-3">Cliente</th>
                    <th className="text-right p-3">Total</th>
                    <th className="text-left p-3">Estado</th>
                    <th className="text-left p-3">En Pitbox</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-white/5">
                  {list.rows.map((d) => (
                    <tr key={d.id} onClick={() => setOpenId(d.id)} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5">
                      <td className="p-3 whitespace-nowrap">{fmtDateTime(d.created_at)}</td>
                      <td className="p-3"><span className="text-xs text-gray-500 mr-1">{SOURCE_LABEL[d.source]}</span><span className="font-mono">#{d.external_id || '—'}</span></td>
                      <td className="p-3">{d.plate || '—'}</td>
                      <td className="p-3">{d.customer_name || '—'}</td>
                      <td className="p-3 text-right">{d.total != null ? formatCurrency(d.total) : '—'}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={d.status} />
                          {d.review_reasons.some((r) => r.severity === 'blocking') && <span className="text-xs text-red-600">{d.review_reasons.filter((r) => r.severity === 'blocking').length} pendiente(s)</span>}
                        </div>
                      </td>
                      <td className="p-3">
                        {d.work_order_id ? (
                          <Link to={`/workshop/work-orders/${d.work_order_id}`} onClick={(e) => e.stopPropagation()} className="text-blue-600 hover:underline">{d.work_order_number || 'Ver'}</Link>
                        ) : d.sale_id ? (
                          <Link to={`/sales/${d.sale_id}`} onClick={(e) => e.stopPropagation()} className="text-blue-600 hover:underline">{d.sale_status === 'draft' ? 'Venta en borrador' : (d.sale_number || 'Venta')}</Link>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                  {!list.loading && list.rows.length === 0 && (
                    <tr><td colSpan={7} className="p-6 text-center text-gray-500">{status === FILTERS[0].value ? 'Nada por revisar.' : 'Sin documentos.'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination {...list.paginationProps} />
          </div>
        )}
      </div>

      {openId && <DocumentModal docId={openId} onClose={() => setOpenId(null)} onChanged={refresh} canManage={canManage} />}
    </Layout>
  );
}
