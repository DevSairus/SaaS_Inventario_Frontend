import { useEffect, useState } from 'react';
import { Mail, MapPin, Pencil, Phone, Smartphone, Car, Wrench, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import { DEFAULT_COUNTRY_CODE } from '../common/PhoneCountryCodeSelect';
import CustomerFormModal from './CustomerFormModal';
import useTenantStore from '../../store/tenantStore';
import axios from '../../api/axios';
import { vehiclesApi, workOrdersApi } from '../../api/workshop';
import { formatCurrency, formatDate } from '../../utils/formatters';

// Consulta del cliente desde la OT o una venta: datos, vehículos, últimas
// OT y ventas. "Editar" abre el formulario completo de Clientes
// (CustomerFormModal: documento, ciudad DIVIPOLA, datos tributarios...).
const customerName = (c) => c?.business_name || [c?.first_name, c?.last_name].filter(Boolean).join(' ') || 'Cliente';

const OT_STATUS = {
  recibido: 'Recibida', en_proceso: 'En proceso', en_espera: 'En espera',
  listo: 'Lista', por_retirar: 'Por retirar', entregado: 'Entregada', cancelado: 'Cancelada',
};

function Row({ icon: Icon, children }) {
  if (!children) return null;
  return (
    <div className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
      <Icon size={14} className="mt-0.5 shrink-0 text-gray-400" />
      <span className="break-all">{children}</span>
    </div>
  );
}

export default function CustomerQuickViewModal({ isOpen, customerId, onClose, onUpdated, currentOrderId }) {
  const [customer, setCustomer] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const workshopEnabled = (useTenantStore((s) => s.enabledModules) || []).includes('workshop');

  useEffect(() => {
    if (!isOpen || !customerId) return;
    let alive = true;
    setLoading(true);
    setEditing(false);
    Promise.allSettled([
      axios.get(`/customers/${customerId}`),
      workshopEnabled ? vehiclesApi.list({ customer_id: customerId, limit: 20 }) : Promise.resolve(null),
      workshopEnabled ? workOrdersApi.list({ customer_id: customerId, limit: 6 }) : Promise.resolve(null),
    ]).then(([c, v, o]) => {
      if (!alive) return;
      if (c.status === 'fulfilled') setCustomer(c.value.data.data);
      else toast.error('No se pudo cargar el cliente');
      setVehicles(v.status === 'fulfilled' ? (v.value?.data?.data || []) : []);
      setOrders(o.status === 'fulfilled' ? (o.value?.data?.data || []) : []);
    }).finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [isOpen, customerId]);

  const handleSaved = (saved) => {
    const updated = { ...customer, ...saved };
    setCustomer(updated);
    onUpdated?.(updated);
  };

  const sales = customer?.sales || [];
  const otherOrders = orders.filter((o) => o.id !== currentOrderId).slice(0, 5);
  // Lo que la factura electrónica exige del cliente (customerDianReadiness.js).
  const dianMissing = customer && [
    !customer.document_type && 'tipo de documento',
    !customer.city_code && 'ciudad (DIVIPOLA)',
  ].filter(Boolean);

  return (
    <>
    <Modal isOpen={isOpen && !editing} onClose={onClose} title={customer ? customerName(customer) : 'Cliente'} size="md">
      {loading && !customer ? (
        <p className="text-sm text-gray-500">Cargando…</p>
      ) : !customer ? (
        <p className="text-sm text-gray-500">Cliente no disponible.</p>
      ) : (
        <div className="space-y-5">
          {/* Identificación */}
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
            {customer.tax_id && <span>Documento: <b className="text-gray-800 dark:text-gray-200">{customer.tax_id}</b></span>}
            {customer.customer_type && <span>{customer.customer_type === 'company' ? 'Persona jurídica' : 'Persona natural'}</span>}
            {Number(customer.payment_terms) > 0 && <span>Crédito: {customer.payment_terms} días</span>}
          </div>

          {/* Datos */}
          <section className="rounded-lg border border-gray-200 dark:border-white/10 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Datos del cliente</h4>
              <button type="button" onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                <Pencil size={12} /> Editar
              </button>
            </div>
            <div className="space-y-1.5">
              <Row icon={Smartphone}>{customer.mobile ? `+${customer.mobile_country_code || DEFAULT_COUNTRY_CODE} ${customer.mobile}` : null}</Row>
              <Row icon={Phone}>{customer.phone}</Row>
              <Row icon={Mail}>{customer.email}</Row>
              <Row icon={MapPin}>{[customer.address, customer.city, customer.state].filter(Boolean).join(', ') || null}</Row>
              {!customer.mobile && !customer.phone && !customer.email && (
                <p className="text-xs text-amber-700">Sin datos de contacto — usa Editar para agregarlos.</p>
              )}
              {dianMissing.length > 0 && (
                <p className="text-xs text-amber-700">Para factura electrónica falta: {dianMissing.join(' y ')}. Usa Editar para completarlo.</p>
              )}
            </div>
            <p className="mt-3 text-[11px] text-gray-400">Los cambios aplican a los documentos que se emitan desde ahora; las facturas ya enviadas a la DIAN no cambian.</p>
          </section>

          {/* Vehículos */}
          {workshopEnabled && (
          <section>
            <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-gray-200">
              <Car size={14} /> Vehículos ({vehicles.length})
            </h4>
            {vehicles.length ? (
              <div className="flex flex-wrap gap-2">
                {vehicles.map((v) => (
                  <span key={v.id} className="rounded-md border border-gray-200 dark:border-white/10 px-2 py-1 text-xs text-gray-700 dark:text-gray-300">
                    <b>{v.plate}</b>{[v.brand, v.model, v.year].filter(Boolean).length ? ` · ${[v.brand, v.model, v.year].filter(Boolean).join(' ')}` : ''}
                  </span>
                ))}
              </div>
            ) : <p className="text-xs text-gray-500">Sin vehículos registrados.</p>}
          </section>
          )}

          {/* Historial */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {workshopEnabled && (
            <section>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-gray-200">
                <Wrench size={14} /> Otras OT
              </h4>
              {otherOrders.length ? (
                <ul className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
                  {otherOrders.map((o) => (
                    <li key={o.id} className="flex justify-between gap-2">
                      <span><b className="text-gray-800 dark:text-gray-200">{o.order_number}</b> {o.vehicle?.plate || ''}</span>
                      <span>{OT_STATUS[o.status] || o.status} · {formatDate(o.created_at)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-gray-500">Sin otras órdenes.</p>}
            </section>
            )}
            <section>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-gray-200">
                <Receipt size={14} /> Últimas ventas
              </h4>
              {sales.length ? (
                <ul className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
                  {sales.slice(0, 5).map((s) => (
                    <li key={s.id} className="flex justify-between gap-2">
                      <span><b className="text-gray-800 dark:text-gray-200">{s.sale_number || '—'}</b> · {formatDate(s.sale_date)}</span>
                      <span>{formatCurrency(s.total_amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-gray-500">Sin ventas.</p>}
            </section>
          </div>
        </div>
      )}
    </Modal>
    <CustomerFormModal
      isOpen={editing}
      onClose={() => setEditing(false)}
      customer={customer}
      onSaved={handleSaved}
    />
    </>
  );
}
