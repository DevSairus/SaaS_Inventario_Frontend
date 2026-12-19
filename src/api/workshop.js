import axios from './axios';

// ── Vehicles ──────────────────────────────────────────────
export const vehiclesApi = {
  list: (params) => axios.get('/workshop/vehicles', { params }),
  getById: (id) => axios.get(`/workshop/vehicles/${id}`),
  // Búsqueda exacta por placa (sin espacios/guiones) -- modal de OT rápida. data=null si no existe.
  getByPlate: (plate) => axios.get(`/workshop/vehicles/by-plate/${encodeURIComponent(plate)}`),
  // Catálogo global de marcas/líneas por tipo de vehículo: [{ brand, lines }]
  catalog: (vehicleType) => axios.get('/workshop/vehicles/catalog', { params: { vehicle_type: vehicleType } }),
  getHistory: (id) => axios.get(`/workshop/vehicles/${id}/history`),
  create: (data) => axios.post('/workshop/vehicles', data),
  update: (id, data) => axios.put(`/workshop/vehicles/${id}`, data),
  remove: (id) => axios.delete(`/workshop/vehicles/${id}`),
  // Portal del vehículo / mantenimientos (plan-portal-mantenimiento-vehiculo.md)
  getMaintenance: (id) => axios.get(`/workshop/vehicles/${id}/maintenance`),
  // Recordatorios de vencimiento SOAT / técnico-mecánica enviados
  getReminders: (id) => axios.get(`/workshop/vehicles/${id}/reminders`),
  getPortalLink: (id) => axios.post(`/workshop/vehicles/${id}/portal-token`),
  sendPortalWhatsApp: (id) => axios.post(`/workshop/vehicles/${id}/portal-whatsapp`),
  getLabel: (id) => axios.get(`/workshop/vehicles/${id}/label`), // datos + QR del sticker
  // Hoja de vida 360: resumen, línea de tiempo, kilometraje, galería, propietarios, peritajes, RUNT
  get360: (id) => axios.get(`/workshop/vehicles/${id}/360`),
  getOwners: (id) => axios.get(`/workshop/vehicles/${id}/owners`),
  transferOwner: (id, data) => axios.post(`/workshop/vehicles/${id}/owners`, data),
  updateOwner: (id, ownerId, data) => axios.put(`/workshop/vehicles/${id}/owners/${ownerId}`, data),
  saveRuntSnapshot: (id, data) => axios.post(`/workshop/vehicles/${id}/runt-snapshots`, { data }),
};

// ── Peritajes vehiculares (PER-) ──
export const inspectionsApi = {
  meta: () => axios.get('/workshop/inspections/meta'),
  list: (params, opts = {}) => axios.get('/workshop/inspections', { params, ...opts }),
  get: (id) => axios.get(`/workshop/inspections/${id}`),
  create: (data) => axios.post('/workshop/inspections', data),
  update: (id, data) => axios.put(`/workshop/inspections/${id}`, data),
  finalize: (id, data) => axios.post(`/workshop/inspections/${id}/finalize`, data || {}),
  cancel: (id, reason) => axios.post(`/workshop/inspections/${id}/cancel`, { reason }),
  remove: (id) => axios.delete(`/workshop/inspections/${id}`),
  uploadPhotos: (id, files, itemId) => {
    const fd = new FormData();
    for (const f of files) fd.append('photos', f);
    return axios.post(`/workshop/inspections/${id}/photos`, fd, { params: itemId ? { item_id: itemId } : {}, headers: { 'Content-Type': 'multipart/form-data' } });
  },
  pdf: (id) => axios.get(`/workshop/inspections/${id}/pdf`, { responseType: 'blob' }),
  billingDefaults: (id) => axios.get(`/workshop/inspections/${id}/billing`),
  createSale: (id, data) => axios.post(`/workshop/inspections/${id}/sale`, data),
  sendWhatsApp: (id, phone) => axios.post(`/workshop/inspections/${id}/whatsapp`, phone ? { phone } : {}),
  listTemplates: (all) => axios.get('/workshop/inspections/templates', { params: all ? { all: 1 } : {} }),
  createTemplate: (data) => axios.post('/workshop/inspections/templates', data),
  updateTemplate: (id, data) => axios.put(`/workshop/inspections/templates/${id}`, data),
};

// ── Tipos de mantenimiento (intervalos por tipo de vehículo) ──
export const maintenanceTypesApi = {
  list: (params) => axios.get('/workshop/maintenance-types', { params }),
  create: (data) => axios.post('/workshop/maintenance-types', data),
  update: (id, data) => axios.put(`/workshop/maintenance-types/${id}`, data),
  remove: (id) => axios.delete(`/workshop/maintenance-types/${id}`),
};

// ── Portal público del vehículo (sin sesión) ──
export const publicVehiclePortalApi = {
  get: (token) => axios.get(`/public/vehicles/${token}`),
};

// ── Work Orders ───────────────────────────────────────────
export const workOrdersApi = {
  list: (params) => axios.get('/workshop/work-orders', { params }),
  getById: (id) => axios.get(`/workshop/work-orders/${id}`),
  create: (data) => axios.post('/workshop/work-orders', data),
  // OT rápida: placa + cliente (existente o nuevo) + km en una sola transacción.
  // Sin cola offline a propósito: si no hay red se muestra el error.
  quickCreate: (data) => axios.post('/workshop/work-orders/quick', data),
  update: (id, data) => axios.put(`/workshop/work-orders/${id}`, data),
  changeStatus: (id, data) => axios.patch(`/workshop/work-orders/${id}/status`, data),
  // Conductor distinto al propietario: la OT se factura a su nombre (null = al propietario).
  setDriver: (id, driverCustomerId) => axios.patch(`/workshop/work-orders/${id}/driver`, { driver_customer_id: driverCustomerId || null }),
  // Reversar OT bloqueada (solo admin) -- requiere conexión, no pasa por el
  // wrapper offline: anular un documento/factura no debe quedar en cola.
  revertStatus: (id, data) => axios.post(`/workshop/work-orders/${id}/revert-status`, data),
  addItem: (id, data) => axios.post(`/workshop/work-orders/${id}/items`, data),
  updateItem: (id, itemId, data) => axios.patch(`/workshop/work-orders/${id}/items/${itemId}`, data),
  removeItem: (id, itemId) => axios.delete(`/workshop/work-orders/${id}/items/${itemId}`),
  // Combos (requieren conexión: agregan todas las líneas en una transacción)
  addCombo: (id, data) => axios.post(`/workshop/work-orders/${id}/combos`, data),
  updateCombo: (id, groupId, data) => axios.patch(`/workshop/work-orders/${id}/combos/${groupId}`, data),
  removeCombo: (id, groupId) => axios.delete(`/workshop/work-orders/${id}/combos/${groupId}`),
  generateSale: (id, data = {}) => axios.post(`/workshop/work-orders/${id}/generate-sale`, data),
  // Abonos cobrados antes de facturar (requieren conexión: mueven caja)
  getPayments: (id) => axios.get(`/workshop/work-orders/${id}/payments`),
  registerPayment: (id, data) => axios.post(`/workshop/work-orders/${id}/payments`, data),
  uploadPhotos: (id, phase, formData) =>
    axios.post(`/workshop/work-orders/${id}/photos/${phase}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deletePhoto: (id, phase, index) => axios.delete(`/workshop/work-orders/${id}/photos/${phase}/${index}`),
  // PDFs
  getPDF: (id, type, params = {}) =>
    axios.get(`/workshop/work-orders/${id}/pdf`, { params: { type, ...params }, responseType: 'blob' }),
  // Checklist ingreso
  updateChecklist: (id, data) => axios.patch(`/workshop/work-orders/${id}/checklist`, data),
  // Compartir link público
  generateShareToken: (id) => axios.post(`/workshop/work-orders/${id}/share-token`),
  // Enviar enlace OT por WhatsApp (wa.me)
  sendWhatsApp: (id) => axios.post(`/workshop/work-orders/${id}/send-whatsapp`),
  // Cotización con aprobación del cliente
  sendQuoteRequest: (id) => axios.post(`/workshop/work-orders/${id}/quote-requests`),
  resendQuoteRequest: (id, quoteRequestId) => axios.post(`/workshop/work-orders/${id}/quote-requests/${quoteRequestId}/resend`),
  applyApprovedItems: (id, quoteRequestId) => axios.post(`/workshop/work-orders/${id}/quote-requests/${quoteRequestId}/apply`),
  registerManualApproval: (id, data) => axios.post(`/workshop/work-orders/${id}/quote-requests/manual-approval`, data),
  closeWithoutInvoice: (id, data = {}) => axios.post(`/workshop/work-orders/${id}/close-without-invoice`, data),
  // Notificaciones de cotizaciones respondidas por el cliente
  getPendingQuoteNotifications: () => axios.get('/workshop/work-orders/quote-notifications/pending'),
  markQuoteNotificationSeen: (quoteRequestId) => axios.post(`/workshop/work-orders/quote-notifications/${quoteRequestId}/seen`),
  markAllQuoteNotificationsSeen: () => axios.post('/workshop/work-orders/quote-notifications/seen-all'),
  // Listado transversal de cotizaciones de OT (todas las rondas, todas las OTs) — usado en QuotesPage.jsx
  getWorkshopQuotes: (params) => axios.get('/workshop/work-orders/quote-requests', { params }),
};

// ── Commission Settlements ────────────────────────────────
export const commissionApi = {
  getTechnicians: () => axios.get('/workshop/commission-settlements/technicians'),
  getTechniciansFiltered: (role) => axios.get(`/workshop/commission-settlements/technicians${role ? `?role=${role}` : ''}`),
  preview: (params) => axios.get('/workshop/commission-settlements/preview', { params }),
  create: (data) => axios.post('/workshop/commission-settlements', data),
  list: (params) => axios.get('/workshop/commission-settlements', { params }),
  getById: (id) => axios.get(`/workshop/commission-settlements/${id}`),
  retryPayroll: (id) => axios.post(`/workshop/commission-settlements/${id}/retry-payroll`),
  getProductsReport: (params) => axios.get('/workshop/commission-settlements/products-report', { params }),
  // Liquidaciones de productos
  productPreview: (params) => axios.get('/workshop/commission-settlements/products-preview', { params }),
  createProductSettlement: (data) => axios.post('/workshop/commission-settlements/products', data),
  listProductSettlements: (params) => axios.get('/workshop/commission-settlements/products', { params }),
  getProductSettlementById: (id) => axios.get(`/workshop/commission-settlements/products/${id}`),
};

// ── Comisiones por categoría de trabajo (Frenos, Suspensión, Otros...) ────
export const commissionCategoriesApi = {
  list: (includeInactive = false) => axios.get('/workshop/commission-categories', { params: { include_inactive: includeInactive } }),
  create: (data) => axios.post('/workshop/commission-categories', data),
  update: (id, data) => axios.put(`/workshop/commission-categories/${id}`, data),
  remove: (id) => axios.delete(`/workshop/commission-categories/${id}`),
  setTechnicianRates: (id, rates) => axios.put(`/workshop/commission-categories/${id}/technician-rates`, { rates }),
  getDiagramSystems: () => axios.get('/workshop/commission-categories/diagram-systems'),
  getDiagramMappings: () => axios.get('/workshop/commission-categories/diagram-mappings'),
  setDiagramMappings: (mappings) => axios.put('/workshop/commission-categories/diagram-mappings', { mappings }),
};

// ── Diagramas interactivos de intervención ────────────────
export const diagramTemplatesApi = {
  list: (params) => axios.get('/workshop/diagram-templates', { params }),
  getById: (id) => axios.get(`/workshop/diagram-templates/${id}`),
  updatePoints: (id, points) => axios.patch(`/workshop/diagram-templates/${id}/points`, { points }),
  // settings: [{ diagram_template_id, is_enabled?, extra_vehicle_types? }]
  updateSettings: (settings) => axios.put('/workshop/diagram-templates/settings', { settings }),
};

export const diagnosisMarksApi = {
  list: (workOrderId) => axios.get(`/workshop/work-orders/${workOrderId}/diagnosis-marks`),
  create: (workOrderId, data) => axios.post(`/workshop/work-orders/${workOrderId}/diagnosis-marks`, data),
  update: (workOrderId, markId, data) => axios.put(`/workshop/work-orders/${workOrderId}/diagnosis-marks/${markId}`, data),
  remove: (workOrderId, markId) => axios.delete(`/workshop/work-orders/${workOrderId}/diagnosis-marks/${markId}`),
  generateItems: (workOrderId, markIds) => axios.post(`/workshop/work-orders/${workOrderId}/diagnosis-marks/generate-items`, { mark_ids: markIds }),
};