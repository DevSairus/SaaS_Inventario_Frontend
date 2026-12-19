import { useEffect, useState } from 'react';
import Layout from '../../components/layout/Layout';
import { useNavigate } from 'react-router-dom';
import useWorkshopStore from '../../store/workshopStore';
import useAuthStore from '../../store/authStore';
import useBranchStore from '../../store/branchStore';
import { workOrdersApi } from '../../api/workshop';
import { Wrench, Plus, Search, Car, User, Clock, ChevronRight, Share2, Zap, Building2 } from 'lucide-react';
import QuickWorkOrderModal from '../../components/workshop/QuickWorkOrderModal';
import PendingBillingModal from '../../components/sales/PendingBillingModal';
import useTenantStore from '../../store/tenantStore';
import {
  InboxArrowDownIcon,
  WrenchScrewdriverIcon,
  PauseCircleIcon,
  CheckCircleIcon,
  TruckIcon,
  XCircleIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import Pagination from '../../components/common/Pagination';
import useUrlPageSync from '../../hooks/useUrlPageSync';
import { daysSinceText } from '../../utils/daysSince';
import { getPreferredPageSize } from '../../utils/pageSize';
import useWhatsAppPitbox from '../../hooks/useWhatsAppPitbox';
import { localeDate } from '../../utils/formatters';
import { workOrderTypesApi } from '../../api/workOrderTypes';

const STATUS_CONFIG = {
  recibido:   {
    label: 'Recibido',   Icon: InboxArrowDownIcon,
    badge:  'bg-blue-100 text-blue-700 ring-1 ring-blue-200',
    card:   'bg-blue-50/60 border-blue-200 border-l-blue-500',
    icon:   'bg-blue-100 text-blue-600',
    hover:  'hover:bg-blue-50 hover:border-blue-300 hover:shadow-blue-100',
    number: 'text-blue-900',
  },
  en_proceso: {
    label: 'En Proceso', Icon: WrenchScrewdriverIcon,
    badge:  'bg-yellow-100 text-yellow-800 ring-1 ring-yellow-300',
    card:   'bg-yellow-50/70 border-yellow-200 border-l-yellow-500',
    icon:   'bg-yellow-100 text-yellow-700',
    hover:  'hover:bg-yellow-50 hover:border-yellow-300 hover:shadow-yellow-100',
    number: 'text-yellow-900',
  },
  en_espera: {
    label: 'En Espera',  Icon: PauseCircleIcon,
    badge:  'bg-orange-100 text-orange-800 ring-1 ring-orange-300',
    card:   'bg-orange-50/60 border-orange-200 border-l-orange-500',
    icon:   'bg-orange-100 text-orange-600',
    hover:  'hover:bg-orange-50 hover:border-orange-300 hover:shadow-orange-100',
    number: 'text-orange-900',
  },
  listo: {
    label: 'Listo',      Icon: CheckCircleIcon,
    badge:  'bg-green-100 text-green-800 ring-1 ring-green-300',
    card:   'bg-green-50/60 border-green-200 border-l-green-500',
    icon:   'bg-green-100 text-green-600',
    hover:  'hover:bg-green-50 hover:border-green-300 hover:shadow-green-100',
    number: 'text-green-900',
  },
  por_retirar: {
    label: 'Por retirar', Icon: ClockIcon,
    badge:  'bg-violet-100 text-violet-800 ring-1 ring-violet-300',
    card:   'bg-violet-50/60 border-violet-200 border-l-violet-500',
    icon:   'bg-violet-100 text-violet-600',
    hover:  'hover:bg-violet-50 hover:border-violet-300 hover:shadow-violet-100',
    number: 'text-violet-900',
  },
  entregado: {
    label: 'Entregado',  Icon: TruckIcon,
    badge:  'bg-gray-100 text-gray-500 ring-1 ring-gray-200',
    card:   'bg-gray-50/40 border-gray-200 border-l-gray-400',
    icon:   'bg-gray-100 text-gray-500',
    hover:  'hover:bg-gray-50 hover:border-gray-300 hover:shadow-gray-100',
    number: 'text-gray-700',
  },
  cancelado: {
    label: 'Cancelado',  Icon: XCircleIcon,
    badge:  'bg-red-100 text-red-600 ring-1 ring-red-200',
    card:   'bg-red-50/30 border-red-200 border-l-red-400',
    icon:   'bg-red-100 text-red-500',
    hover:  'hover:bg-red-50 hover:border-red-300 hover:shadow-red-100',
    number: 'text-red-800',
  },
};

const COP = (n) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n || 0);

export default function WorkOrdersPage() {
  const navigate = useNavigate();
  const { workOrders, workOrdersTotal, workOrdersLoading, fetchWorkOrders } = useWorkshopStore();
  const { user } = useAuthStore();
  const { sendFromBackend } = useWhatsAppPitbox();
  const hidePrices = user?.role === 'technician';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('activas'); // activas = en trabajo o listas; por_retirar tiene su propio filtro
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(getPreferredPageSize);
  const [sendingId, setSendingId] = useState(null);
  const [showQuick, setShowQuick] = useState(false);
  // Sede: con más de una sede se muestra en cada OT. El filtro es solo para
  // admin -- los demás roles ya ven únicamente su sede (branchFilter.js).
  const { branches } = useBranchStore();
  const multiBranch = branches.length > 1;
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const [branchId, setBranchId] = useState('');
  // Tipo de orden: filtro solo si la empresa tiene tipos.
  const [orderTypes, setOrderTypes] = useState([]);
  const [orderTypeId, setOrderTypeId] = useState('');
  useEffect(() => {
    workOrderTypesApi.list().then((r) => setOrderTypes(r.data.data || [])).catch(() => setOrderTypes([]));
  }, []);
  // Facturar varias OT del mismo cliente en una sola factura (si la empresa
  // factura remisiones y no las oculta; ver pendingBilling.service.js).
  const features = useTenantStore(s => s.features);
  const canGroupBill = !hidePrices && features?.allow_remision_to_invoice === true && features?.hide_remisiones_for_non_admin !== true;
  const [selected, setSelected] = useState([]); // [{ id, customer_id, customerName }]
  const [groupBilling, setGroupBilling] = useState(false);
  // A quién se factura: el conductor si la OT tiene uno distinto al propietario.
  const billToId = (o) => o.driver_customer_id || o.customer_id || null;
  const isBillable = (o) => ['listo', 'por_retirar', 'entregado'].includes(o.status) && !o.sale_id && !!billToId(o)
    && !(o.order_type && !o.order_type.generates_invoice); // garantías y otros tipos sin factura
  const toggleSelected = (e, order, customerName) => {
    e.stopPropagation();
    setSelected(prev => prev.some(x => x.id === order.id)
      ? prev.filter(x => x.id !== order.id)
      : [...prev, { id: order.id, customer_id: billToId(order), customerName }]);
  };

  const handleSendWhatsApp = async (e, orderId) => {
    e.stopPropagation();
    setSendingId(orderId);
    await sendFromBackend(async () => (await workOrdersApi.sendWhatsApp(orderId)).data, { sentText: 'Orden enviada por WhatsApp Pitbox.' });
    setSendingId(null);
  };

  const activeStatuses = ['recibido','en_proceso','en_espera','listo'];
  useEffect(() => {
    const statusParam = status === 'activas' ? activeStatuses.join(',') : status;
    fetchWorkOrders({ search, status: statusParam, page, limit: pageSize, ...(branchId ? { branch_id: branchId } : {}), ...(orderTypeId ? { order_type_id: orderTypeId } : {}) });
  }, [search, status, page, pageSize, branchId, orderTypeId]);
  useUrlPageSync(page, setPage);

  const statuses = Object.entries(STATUS_CONFIG);

  return (
    <Layout>
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-xl">
            <Wrench size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Órdenes de Trabajo</h1>
            <p className="text-sm text-gray-500">{workOrdersTotal} órdenes en total</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* OT rápida: placa + cliente + km, el resto se completa después */}
          <button
            onClick={() => setShowQuick(true)}
            className="flex items-center gap-2 bg-white border border-blue-200 text-blue-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-50 transition dark:bg-graphite dark:border-blue-800/40 dark:text-blue-300 dark:hover:bg-blue-900/30"
          >
            <Zap size={16} /> OT rápida
          </button>
          <button
            onClick={() => navigate('/workshop/work-orders/new')}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-700 transition"
          >
            <Plus size={16} /> Nueva OT
          </button>
        </div>
      </div>
      <QuickWorkOrderModal isOpen={showQuick} onClose={() => setShowQuick(false)} />

      {/* Filtros rápidos por estado */}
      <div className="flex gap-2 flex-wrap mb-4">
        <button
          onClick={() => { setStatus('activas'); setPage(1); }}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${status === 'activas' ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
        >
          <WrenchScrewdriverIcon className="w-3.5 h-3.5 inline mr-1" />Activas
        </button>
        <button
          onClick={() => { setStatus(''); setPage(1); }}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${status === '' ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
        >
          Todas
        </button>
        {statuses.map(([key, cfg]) => (
          <button
            key={key}
            onClick={() => { setStatus(key); setPage(1); }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
              status === key ? 'bg-gray-800 text-white' : `${cfg.badge} hover:opacity-80`
            }`}
          >
            {cfg.Icon && <cfg.Icon className="w-3 h-3 inline mr-1" />}{cfg.label}
          </button>
        ))}
      </div>

      {/* Búsqueda + sede */}
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por placa, cliente, documento o número de OT..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        {isAdmin && multiBranch && (
          <select
            value={branchId}
            onChange={e => { setBranchId(e.target.value); setPage(1); }}
            aria-label="Filtrar por sede"
            className="sm:w-56 px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-graphite"
          >
            <option value="">Todas las sedes</option>
            {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
        {orderTypes.length > 0 && (
          <select
            value={orderTypeId}
            onChange={e => { setOrderTypeId(e.target.value); setPage(1); }}
            aria-label="Filtrar por tipo de orden"
            className="sm:w-48 px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-graphite"
          >
            <option value="">Todos los tipos</option>
            {orderTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            <option value="none">Sin tipo</option>
          </select>
        )}
      </div>

      {/* Lista */}
      {workOrdersTotal > 0 && (
        <Pagination
          variant="top"
          className="mb-2"
          currentPage={page}
          totalPages={Math.ceil((workOrdersTotal || 0) / pageSize)}
          totalItems={workOrdersTotal || 0}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
        />
      )}
      {workOrdersLoading ? (
        <div className="text-center py-16 text-gray-400">Cargando...</div>
      ) : workOrders.length === 0 ? (
        <div className="text-center py-16">
          <Wrench size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500">No hay órdenes de trabajo</p>
          <button onClick={() => navigate('/workshop/work-orders/new')} className="mt-3 text-blue-600 text-sm font-medium hover:underline">
            Crear la primera OT
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {workOrders.map(order => {
            const sc = STATUS_CONFIG[order.status] || STATUS_CONFIG.recibido;
            const customer = order.customer;
            const customerName = customer ? (customer.business_name || `${customer.first_name} ${customer.last_name}`) : '—';
            const driver = order.driver_customer_id ? order.driver : null;
            const driverName = driver ? (driver.business_name || `${driver.first_name} ${driver.last_name || ''}`.trim()) : null;
            return (
              <div
                key={order.id}
                onClick={() => navigate(`/workshop/work-orders/${order.id}`)}
                className={`border border-l-4 rounded-xl p-4 shadow-sm transition cursor-pointer ${sc.card} ${sc.hover}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {canGroupBill && isBillable(order) && (
                      <input
                        type="checkbox"
                        title={selected.length && selected[0].customer_id !== billToId(order) ? 'Solo OT del mismo cliente' : 'Seleccionar para facturar junto con otras'}
                        checked={selected.some(x => x.id === order.id)}
                        disabled={selected.length > 0 && selected[0].customer_id !== billToId(order)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => toggleSelected(e, order, driverName || customerName)}
                        className="h-4 w-4 rounded border-gray-300 flex-shrink-0 disabled:opacity-30"
                      />
                    )}
                    <div className={`p-2 rounded-lg flex-shrink-0 ${sc.icon}`}>
                      <Car size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-bold text-sm ${sc.number}`}>{order.order_number}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${sc.badge} inline-flex items-center gap-1`}>{sc.Icon && <sc.Icon className="w-3 h-3" />}{sc.label}</span>
                        {order.order_type && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium text-white" style={{ backgroundColor: order.order_type.color || '#6b7280' }}>
                            {order.order_type.name}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-500 flex-wrap">
                        <span className="font-mono font-bold text-gray-700">{order.vehicle?.plate || '—'}</span>
                        <span>{order.vehicle?.brand} {order.vehicle?.model}</span>
                        <span className="flex items-center gap-1"><User size={11} />{customerName}</span>
                        {driverName && <span className="flex items-center gap-1 text-emerald-700" title="Conductor: el documento sale a su nombre">Conductor: {driverName}</span>}
                        {order.technician && <span className="flex items-center gap-1">Técnico: {order.technician.first_name}</span>}
                        {multiBranch && order.warehouse?.branch?.name && (
                          <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-300"><Building2 size={11} />{order.warehouse.branch.name}</span>
                        )}
                      </div>
                      {order.problem_description && (
                        <p className="text-xs text-gray-400 mt-0.5 truncate max-w-sm">{order.problem_description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-right">
                      {!hidePrices && (
                        <div className="font-semibold text-gray-900 text-sm">{COP(order.total_amount)}</div>
                      )}
                      {!hidePrices && parseFloat(order.pending_items_total) > 0 && (
                        <div className="text-[11px] text-amber-600 font-medium">
                          + {COP(order.pending_items_total)} por aprobar
                        </div>
                      )}
                      <div className="text-xs text-gray-400 flex items-center gap-1 justify-end">
                        <Clock size={10} />
                        {localeDate(order.received_at)}
                      </div>
                      {order.status === 'por_retirar' && (
                        <div className="text-[11px] font-medium text-violet-700 dark:text-violet-300">Por retirar {daysSinceText(order.closed_at || order.status_changed_at)}</div>
                      )}
                    </div>
                    <button
                      onClick={(e) => handleSendWhatsApp(e, order.id)}
                      disabled={sendingId === order.id}
                      title="Enviar por WhatsApp"
                      className="p-2 rounded-lg text-green-600 hover:bg-green-50 disabled:opacity-40 flex-shrink-0"
                    >
                      <Share2 size={16} />
                    </button>
                    <ChevronRight size={16} className="text-gray-300" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected.length > 0 && (
        <div className="sticky bottom-4 z-30 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white dark:bg-graphite dark:border-blue-800/40 shadow-lg px-4 py-3">
          <div className="text-sm text-gray-700 dark:text-gray-200">
            {selected.length} OT de <span className="font-semibold">{selected[0].customerName}</span>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setSelected([])} className="px-3 py-2 rounded-lg text-sm border border-gray-300 hover:bg-gray-50 dark:border-white/10 dark:hover:bg-white/5">Quitar selección</button>
            <button onClick={() => setGroupBilling(true)} className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700">
              Facturar en una sola factura
            </button>
          </div>
        </div>
      )}
      <PendingBillingModal
        open={groupBilling}
        customerId={selected[0]?.customer_id}
        preselect={{ workOrderIds: selected.map(x => x.id) }}
        onClose={() => setGroupBilling(false)}
        onBilled={(result) => { setGroupBilling(false); setSelected([]); navigate(`/sales/${result.sale_id}`); }}
      />

      {/* Paginación */}
      <Pagination
        className="mt-6"
        currentPage={page}
        totalPages={Math.ceil((workOrdersTotal || 0) / pageSize)}
        totalItems={workOrdersTotal || 0}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
      />
    </div>
    </Layout>
  );
}