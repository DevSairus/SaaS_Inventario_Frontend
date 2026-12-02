// frontend/src/components/ophthalmic/TariffsSettings.jsx
// Consultorio → Configuración → Tarifas: el producto de servicio (IVA excluido)
// que se factura por cada tipo de cita. Se puede elegir uno existente o crear
// los que falten con su precio. Guarda al instante.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Combobox from '../common/Combobox';
import { ophthalmicApi, COP } from '../../api/ophthalmic';

export default function TariffsSettings() {
  const [rows, setRows] = useState(null);
  const [prices, setPrices] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    ophthalmicApi.listTariffs().then((r) => setRows(r.data.data || [])).catch(() => setRows([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  const search = async (q) => (await ophthalmicApi.tariffProducts(q)).data.data || [];

  const assign = async (type, product) => {
    try {
      const r = await ophthalmicApi.setTariff(type, product?.id || null);
      if (r.data.warning) toast(r.data.warning, { icon: '⚠️', duration: 8000 });
      else toast.success(product ? 'Tarifa asignada' : 'Tarifa quitada');
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo guardar la tarifa');
    }
  };

  const createMissing = async () => {
    setBusy(true);
    try {
      const r = await ophthalmicApi.createDefaultTariffs(prices);
      toast.success(r.data.message);
      if (r.data.warning) toast(r.data.warning, { icon: '⚠️', duration: 10000 });
      setPrices({});
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudieron crear');
    } finally {
      setBusy(false);
    }
  };

  const missing = (rows || []).filter((r) => !r.product);

  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-3">
      <div>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">Tarifas de consulta</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Producto de servicio que se factura por cada tipo de cita: trae el precio y la cuenta de ingreso. La consulta es servicio de salud,
          excluido de IVA. Aplica a todas las sedes.
        </p>
      </div>
      {!rows ? <p className="text-sm text-gray-500">Cargando…</p> : (
        <div className="divide-y divide-gray-100 dark:divide-gray-700 rounded-lg border border-gray-200 dark:border-gray-700">
          {rows.map((r) => (
            <div key={r.appointment_type} className="grid sm:grid-cols-[1fr_2fr] gap-2 items-center p-3 text-sm">
              <span className="font-medium text-gray-900 dark:text-gray-100">{r.label}</span>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[14rem]">
                  <Combobox
                    placeholder="Elegir producto de servicio…"
                    items={r.product ? [r.product] : []}
                    value={r.product?.id || null}
                    displayValue={r.product ? `${r.product.name} · ${COP(r.product.price)}` : ''}
                    remoteSearch={search}
                    getSearchText={(p) => `${p.name} ${p.sku}`}
                    renderItem={(p) => <span>{p.name} <span className="text-xs text-gray-500">{p.sku} · {COP(p.price)}{p.iva_status !== 'excluido' ? ' · IVA gravado' : ''}</span></span>}
                    onSelect={(p) => assign(r.appointment_type, p)}
                    onClear={() => assign(r.appointment_type, null)}
                    emptyText="Sin servicios con ese nombre"
                  />
                </div>
                {r.product && r.product.iva_status !== 'excluido' && <span className="text-xs text-amber-700">IVA gravado: revisa el producto</span>}
              </div>
            </div>
          ))}
        </div>
      )}
      {missing.length > 0 && (
        <div className="rounded-lg border border-dashed border-gray-300 dark:border-gray-600 p-3 space-y-2">
          <p className="text-sm text-gray-700 dark:text-gray-300">Crear los productos de consulta que faltan (servicio, IVA excluido). Los que dejes sin precio no se crean.</p>
          <div className="grid sm:grid-cols-2 gap-2">
            {missing.map((r) => (
              <label key={r.appointment_type} className="flex items-center gap-2 text-sm">
                <span className="w-56 text-gray-600 dark:text-gray-300">{r.label}</span>
                <input type="number" min={0} step={100} value={prices[r.appointment_type] || ''} placeholder="Precio"
                  onChange={(e) => setPrices((p) => ({ ...p, [r.appointment_type]: e.target.value }))}
                  className="w-32 px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800" />
              </label>
            ))}
          </div>
          <button type="button" onClick={createMissing} disabled={busy || !Object.values(prices).some((v) => Number(v) > 0)}
            className="px-3 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-50">
            {busy ? 'Creando…' : 'Crear productos de consulta'}
          </button>
        </div>
      )}
    </section>
  );
}
