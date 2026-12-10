// Pendientes por facturar: clientes con OT listas sin documento o remisiones
// del mes sin facturar. Al elegir un cliente se marcan los documentos que van
// juntos y se emite una sola factura electrónica.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from '../../components/layout/Layout';
import PendingBillingPanel from '../../components/sales/PendingBillingPanel';
import salesApi from '../../api/sales';
import { formatCurrency } from '../../utils/formatters';

export default function PendingBillingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const customerId = searchParams.get('customer') || '';
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await salesApi.pendingBillingCustomers();
      setCustomers(data.data || []);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudieron cargar los pendientes');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => `${c.customer_name || ''} ${c.tax_id || ''}`.toLowerCase().includes(q));
  }, [customers, search]);

  const selectCustomer = (id) => setSearchParams(id ? { customer: id } : {});

  return (
    <Layout>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Pendientes por facturar</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            OT listas sin documento y remisiones de este mes sin facturar, por cliente. Selecciona varias para emitir una sola factura (siempre del mismo cliente).
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(260px,340px)_1fr] gap-4 items-start">
          <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-graphite">
            <div className="p-3 border-b border-gray-100 dark:border-white/10">
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar cliente o NIT"
                className="w-full rounded-lg border border-gray-300 dark:border-white/10 dark:bg-white/5 px-3 py-2 text-sm" />
            </div>
            {loading ? (
              <div className="p-6 text-center text-sm text-gray-400">Cargando...</div>
            ) : filtered.length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-500">No hay clientes con documentos pendientes por facturar.</div>
            ) : (
              <ul className="max-h-[70vh] overflow-y-auto divide-y divide-gray-100 dark:divide-white/10">
                {filtered.map((c) => (
                  <li key={c.customer_id}>
                    <button type="button" onClick={() => selectCustomer(c.customer_id)}
                      className={`w-full text-left px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-white/5 ${c.customer_id === customerId ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{c.customer_name}</span>
                        <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{formatCurrency(c.total_amount)}</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        {[c.tax_id, c.work_orders && `${c.work_orders} OT`, c.remisiones && `${c.remisiones} remisi${c.remisiones !== 1 ? 'ones' : 'ón'}`].filter(Boolean).join(' · ')}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-graphite p-4">
            {customerId ? (
              <PendingBillingPanel
                key={customerId}
                customerId={customerId}
                onBilled={(result) => navigate(`/sales/${result.sale_id}`)}
              />
            ) : (
              <div className="py-10 text-center text-sm text-gray-500">Elige un cliente para ver sus documentos pendientes.</div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
