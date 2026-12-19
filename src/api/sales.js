// frontend/src/api/sales.js
import api from './axios';

const salesApi = {
  // Cotizaciones de Ventas + Taller en un solo listado paginado
  getQuotes: (params = {}, config = {}) => api.get('/sales/quotes', { params, ...config }),

  // Obtener todas las ventas con filtros
  getAll: (filters = {}) => {
    const params = new URLSearchParams();
    
    if (filters.status) params.append('status', filters.status);
    if (filters.quote_status) params.append('quote_status', filters.quote_status);
    if (filters.customer_id) params.append('customer_id', filters.customer_id);
    if (filters.from_date) params.append('from_date', filters.from_date);
    if (filters.to_date) params.append('to_date', filters.to_date);
    if (filters.document_type) params.append('document_type', filters.document_type);
    if (filters.doc_group) params.append('doc_group', filters.doc_group);
    if (filters.dian_status) params.append('dian_status', filters.dian_status);
    if (filters.search) params.append('search', filters.search);
    if (filters.customer_name) params.append('customer_name', filters.customer_name);
    if (filters.vehicle_plate) params.append('vehicle_plate', filters.vehicle_plate);
    if (filters.branch_id) params.append('branch_id', filters.branch_id);
    if (filters.quote_view) params.append('quote_view', 'true');
    if (filters.payment_view) params.append('payment_view', filters.payment_view);
    if (filters.aging) params.append('aging', filters.aging);
    if (filters.limit) params.append('limit', filters.limit);
    if (filters.offset) params.append('offset', filters.offset);
    
    return api.get(`/sales?${params.toString()}`);
  },

  // Obtener una venta por ID
  getById: (id) => api.get(`/sales/${id}`),

  // Crear nueva venta
  create: (data) => api.post('/sales', data),

  // Actualizar venta
  update: (id, data) => api.put(`/sales/${id}`, data),

  // Vendedor (comisión por facturación)
  getSellers: () => api.get('/sales/sellers'),
  setSeller: (id, sellerId) => api.patch(`/sales/${id}/seller`, { seller_id: sellerId || null }),

  // Informe detallado de ventas y comisión de vendedores
  getDetailedReport: (params = {}, config = {}) => api.get('/sales/reports/detailed', { params, ...config }),
  getSellerCommissions: (params = {}, config = {}) => api.get('/sales/reports/seller-commissions', { params, ...config }),

  // Confirmar venta (actualiza inventario)
  confirm: (id, paymentData) => api.post(`/sales/${id}/confirm`, paymentData),

  // Cancelar venta
  cancel: (id) => api.post(`/sales/${id}/cancel`),

  // Registrar pago
  // Recordatorio de pago por WhatsApp → interacción del cliente
  registerPaymentReminder: (id, data) => api.post(`/sales/${id}/payment-reminders`, data),

  registerPayment: (id, paymentData) => 
    api.post(`/sales/${id}/payments`, paymentData),

  // Registrar retenciones que practicó el cliente (abono sin caja)
  registerRetentions: (id, data) =>
    api.post(`/sales/${id}/retentions`, data),

  // Facturación de remisiones confirmadas (si el tenant lo habilitó)
  convertToInvoice: (id) => api.post(`/sales/${id}/convert-to-invoice`),
  consolidateInvoice: (saleIds, notes) => api.post('/sales/consolidate-invoice', { sale_ids: saleIds, notes }),
  // Pendientes por facturar (OT listas + remisiones del mes) y facturación de
  // varios documentos del mismo cliente en una sola factura.
  pendingBilling: (customerId) => api.get('/sales/pending-billing', { params: { customer_id: customerId } }),
  pendingBillingCustomers: () => api.get('/sales/pending-billing/customers'),
  billPending: ({ workOrderIds = [], saleIds = [], notes, creditDays, vehiclePickedUp } = {}) => api.post('/sales/bill-pending', {
    work_order_ids: workOrderIds, sale_ids: saleIds, notes: notes || undefined, credit_days: creditDays ?? undefined,
    vehicle_picked_up: vehiclePickedUp === true,
  }, { timeout: 120000 }),
  revertInvoicing: (id) => api.post(`/sales/${id}/revert-invoicing`),
  annulConsolidated: (id, reason) => api.post(`/sales/${id}/annul-consolidated`, { reason }),

  // Eliminar venta (solo si está en borrador)
  delete: (id) => api.delete(`/sales/${id}`),

  // Generar PDF
  generatePDF: (id) => api.get(`/sales/${id}/pdf`, { responseType: 'blob' }),
  // Enviar por WhatsApp
  sendWhatsApp: (id) => api.post(`/sales/${id}/send-whatsapp`),
  // Generar/reutilizar enlace público para copiar directamente (sin WhatsApp)
  generateShareLink: (id) => api.post(`/sales/${id}/share-link`),
  // Aprobación/rechazo de una cotización registrada por el asesor.
  setQuoteStatus: (id, data) => api.post(`/sales/${id}/quote-status`, data),

  generatePaymentReceipt: (id, paymentIndex) => api.get(`/sales/${id}/payment-receipt`, { params: { payment_index: paymentIndex }, responseType: 'blob' }),

  // Obtener estadísticas
  getStats: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.from_date) params.append('from_date', filters.from_date);
    if (filters.to_date) params.append('to_date', filters.to_date);
    if (filters.doc_group) params.append('doc_group', filters.doc_group);

    return api.get(`/sales/stats?${params.toString()}`);
  },

  // Convertir cotización en Orden de Trabajo (solo tenants con módulo Taller)
  convertToWorkOrder: (id, data) => api.post(`/sales/${id}/convert-to-work-order`, data),
};

// Mapa de intervención sobre una cotización — mismo patrón que
// diagnosisMarksApi en api/workshop.js, pero apuntando a /sales/:id/...
export const saleDiagnosisMarksApi = {
  list: (saleId) => api.get(`/sales/${saleId}/diagnosis-marks`),
  create: (saleId, data) => api.post(`/sales/${saleId}/diagnosis-marks`, data),
  update: (saleId, markId, data) => api.put(`/sales/${saleId}/diagnosis-marks/${markId}`, data),
  remove: (saleId, markId) => api.delete(`/sales/${saleId}/diagnosis-marks/${markId}`),
  generateItems: (saleId, markIds) => api.post(`/sales/${saleId}/diagnosis-marks/generate-items`, { mark_ids: markIds }),
};

export default salesApi;
// Facturación recurrente (contratos): emisión automática a la DIAN con el
// precio y el plazo del contrato.
export const recurringInvoicesApi = {
  list: async (params = {}) => (await api.get('/sales/recurring', { params })).data,
  preview: async (month) => (await api.get('/sales/recurring/preview', { params: { month } })).data,
  get: async (id) => (await api.get(`/sales/recurring/${id}`)).data,
  create: async (payload) => (await api.post('/sales/recurring', payload)).data,
  update: async (id, payload) => (await api.put(`/sales/recurring/${id}`, payload)).data,
  setStatus: async (id, status) => (await api.post(`/sales/recurring/${id}/status`, { status })).data,
  runNow: async (id) => (await api.post(`/sales/recurring/${id}/run`, {}, { timeout: 120000 })).data,
};
