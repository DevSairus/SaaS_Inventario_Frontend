// frontend/src/pages/optical/OpticalCatalogPage.jsx
// Óptica — catálogo: productos del inventario con ficha óptica (monturas,
// lentes de stock y de contacto, soluciones, accesorios). Las existencias,
// costos y compras se manejan en Inventario como siempre.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Search, Shapes } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { opticalApi, PRODUCT_KINDS, kindLabel } from '../../api/optical';
import { COP } from '../../api/ophthalmic';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const DEFAULT_IVA = { montura: 'gravado', lente_stock: 'excluido', lente_contacto: 'excluido', solucion: 'gravado', accesorio: 'gravado' };

function NewProductModal({ onClose, onSaved, canCost }) {
  const [f, setF] = useState({ kind: 'montura', brand: '', reference: '', color: '', size: '', bridge: '', temple: '', material: '', name: '', price: '', cost: '', iva_status: 'gravado', barcode: '' });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value, ...(k === 'kind' ? { iva_status: DEFAULT_IVA[e.target.value] } : {}) }));
  const isFrame = f.kind === 'montura';
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await opticalApi.createProduct({ ...f, price: Number(f.price) || 0, cost: f.cost === '' ? undefined : Number(f.cost) });
      toast.success('Producto creado. Las existencias entran con una compra o un ajuste de inventario.');
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo crear');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} title="Nuevo producto óptico">
      <form onSubmit={save} className="space-y-4 p-1">
        <div className="grid sm:grid-cols-3 gap-3">
          <div><span className={label}>Tipo</span><select value={f.kind} onChange={set('kind')} className={input}>{PRODUCT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></div>
          <div><span className={label}>Marca</span><input value={f.brand} onChange={set('brand')} maxLength={80} className={input} /></div>
          <div><span className={label}>Referencia</span><input value={f.reference} onChange={set('reference')} maxLength={80} className={input} /></div>
          <div><span className={label}>Color</span><input value={f.color} onChange={set('color')} maxLength={60} className={input} /></div>
          {isFrame && (
            <>
              <div><span className={label}>Calibre</span><input value={f.size} onChange={set('size')} maxLength={20} className={input} placeholder="52" /></div>
              <div><span className={label}>Puente</span><input value={f.bridge} onChange={set('bridge')} maxLength={20} className={input} placeholder="18" /></div>
              <div><span className={label}>Varilla</span><input value={f.temple} onChange={set('temple')} maxLength={20} className={input} placeholder="140" /></div>
            </>
          )}
          <div><span className={label}>Material</span><input value={f.material} onChange={set('material')} maxLength={60} className={input} placeholder={isFrame ? 'Acetato, metal, TR90…' : ''} /></div>
          <div><span className={label}>Código de barras</span><input value={f.barcode} onChange={set('barcode')} maxLength={100} className={input} /></div>
        </div>
        <div><span className={label}>Nombre</span><input value={f.name} onChange={set('name')} maxLength={200} className={input} placeholder="Se arma con tipo, marca, referencia, color y medidas si lo dejas vacío" /></div>
        <div className="grid sm:grid-cols-3 gap-3">
          <div><span className={label}>Precio de venta (sin IVA) *</span><input type="number" min={0} step={100} required value={f.price} onChange={set('price')} className={input} /></div>
          {canCost && <div><span className={label}>Costo inicial</span><input type="number" min={0} step={100} value={f.cost} onChange={set('cost')} className={input} /></div>}
          <div>
            <span className={label}>IVA</span>
            <select value={f.iva_status} onChange={set('iva_status')} className={input}><option value="gravado">Gravado 19 %</option><option value="excluido">Excluido</option></select>
            <p className="text-xs text-gray-500 mt-1">Lentes excluidos (ET art. 424); monturas gravadas (Concepto DIAN 627/2024). Confírmalo con el contador.</p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving} className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60">{saving ? 'Creando…' : 'Crear producto'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function OpticalCatalogPage() {
  const can = usePermissions();
  const [kind, setKind] = useState('');
  const [input2, setInput2] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState(null);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => { const t = setTimeout(() => setSearch(input2.trim()), 300); return () => clearTimeout(t); }, [input2]);
  const load = useCallback(() => {
    opticalApi.listCatalog({ kind: kind || undefined, search: search || undefined })
      .then((r) => setRows(r.data.data || []))
      .catch((e) => { setRows([]); toast.error(e.response?.data?.message || 'No se pudo cargar el catálogo'); });
  }, [kind, search]);
  useEffect(() => { load(); }, [load]);

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><Shapes className="w-6 h-6" /> Catálogo óptico</h1>
            <p className="text-sm text-gray-500 mt-0.5">Productos del inventario con ficha óptica. Existencias, costos y compras se manejan en Inventario.</p>
          </div>
          {can('optical.catalog') && (
            <button type="button" onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 px-4 py-2.5 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700"><Plus className="w-4 h-4" /> Nuevo producto</button>
          )}
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800">
            <option value="">Todos los tipos</option>
            {PRODUCT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
          <div className="relative sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
            <input value={input2} onChange={(e) => setInput2(e.target.value)} placeholder="Nombre, referencia, marca, color o código" className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800" />
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Producto</th><th className="px-4 py-2">Tipo</th><th className="px-4 py-2">Marca / referencia</th><th className="px-4 py-2">Medidas</th>
                <th className="px-4 py-2 text-right">Precio</th><th className="px-4 py-2">IVA</th><th className="px-4 py-2 text-right">Existencias</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {!rows && <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {rows?.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-500">Sin productos ópticos. Crea monturas, lentes de contacto o accesorios con "Nuevo producto".</td></tr>}
              {rows?.map((p) => (
                <tr key={p.product_id}>
                  <td className="px-4 py-2 font-medium text-gray-900 dark:text-gray-100">{p.name}<span className="block text-xs text-gray-500 font-mono">{p.sku}</span></td>
                  <td className="px-4 py-2">{kindLabel(p.kind)}</td>
                  <td className="px-4 py-2">{[p.brand, p.reference].filter(Boolean).join(' · ') || '—'}{p.color && <span className="block text-xs text-gray-500">{p.color}</span>}</td>
                  <td className="px-4 py-2">{p.size ? `${p.size}□${p.bridge || '—'} ${p.temple || ''}` : '—'}</td>
                  <td className="px-4 py-2 text-right">{COP(p.price)}</td>
                  <td className="px-4 py-2">{p.iva_status === 'excluido' ? 'Excluido' : 'Gravado'}</td>
                  <td className={`px-4 py-2 text-right ${p.stock <= 0 ? 'text-red-600' : ''}`}>{p.track_inventory ? p.stock : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {showNew && <NewProductModal canCost={can('inventory.costs.edit')} onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); load(); }} />}
    </Layout>
  );
}
