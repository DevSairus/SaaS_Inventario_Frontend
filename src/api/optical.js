// frontend/src/api/optical.js
// Óptica del consultorio. Ver backend/src/routes/ophthalmic/optical.routes.js.
import api from './axios';

export const opticalApi = {
  getSettings: () => api.get('/optical/settings'),
  saveSettings: (data) => api.put('/optical/settings', data),

  listLabs: (params) => api.get('/optical/labs', { params }),
  saveLab: (supplierId, data) => api.put(`/optical/labs/${supplierId}`, data),

  listCatalog: (params) => api.get('/optical/catalog', { params }),
  createProduct: (data) => api.post('/optical/catalog', data),
  saveProfile: (productId, data) => api.put(`/optical/catalog/${productId}/profile`, data),

  listOrders: (params) => api.get('/optical/orders', { params }),
  getOrder: (id) => api.get(`/optical/orders/${id}`),
  createOrder: (data) => api.post('/optical/orders', data),
  updateOrder: (id, data) => api.put(`/optical/orders/${id}`, data),
  approveOrder: (id, data) => api.post(`/optical/orders/${id}/approve`, data),
  addDeposit: (id, data) => api.post(`/optical/orders/${id}/deposits`, data),
  orderToLab: (id) => api.post(`/optical/orders/${id}/lab-order`, {}),
  markReceived: (id, labReference) => api.post(`/optical/orders/${id}/received`, { lab_reference: labReference }),
  inspect: (id, data) => api.post(`/optical/orders/${id}/qc`, data),
  deliver: (id, data) => api.post(`/optical/orders/${id}/deliver`, data),
  cancelOrder: (id, reason) => api.post(`/optical/orders/${id}/cancel`, { reason }),
  // Fase 5: seguimiento y posventa
  notifyReady: (id) => api.post(`/optical/orders/${id}/notify-ready`, {}),
  deliveryPdf: (id) => api.get(`/optical/orders/${id}/delivery-pdf`, { responseType: 'blob' }),
  listIncidents: (params) => api.get('/optical/incidents', { params }),
  getIncident: (id) => api.get(`/optical/incidents/${id}`),
  createIncident: (data) => api.post('/optical/incidents', data),
  updateIncident: (id, data) => api.put(`/optical/incidents/${id}`, data),
  addIncidentAction: (id, text) => api.post(`/optical/incidents/${id}/actions`, { text }),
  resolveIncident: (id, data) => api.post(`/optical/incidents/${id}/resolve`, data),
  closeIncident: (id) => api.post(`/optical/incidents/${id}/close`, {}),
};

/** Abre el acta de entrega en PDF en otra pestaña (abierta en el clic para que no la bloqueen). */
export async function openDeliveryPdf(id) {
  const win = window.open('', '_blank');
  try {
    const r = await opticalApi.deliveryPdf(id);
    const url = URL.createObjectURL(new Blob([r.data], { type: 'application/pdf' }));
    if (win) win.location.href = url; else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    win?.close();
    throw e;
  }
}

export const INCIDENT_KINDS = [
  { value: 'garantia', label: 'Garantía' },
  { value: 'queja', label: 'Queja o reclamo' },
  { value: 'devolucion', label: 'Devolución' },
  { value: 'ajuste', label: 'Ajuste o reparación' },
  { value: 'incidente_adverso', label: 'Incidente adverso (tecnovigilancia)' },
];
export const incidentKindLabel = (v) => INCIDENT_KINDS.find((k) => k.value === v)?.label || v;
export const INCIDENT_STATUS = {
  abierto: { label: 'Abierto', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
  en_gestion: { label: 'En gestión', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200' },
  resuelto: { label: 'Resuelto', cls: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200' },
  cerrado: { label: 'Cerrado', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200' },
};
export const RESOLUTION_KINDS = [
  { value: 'reproceso_lab', label: 'Reproceso del laboratorio' },
  { value: 'cambio', label: 'Cambio del producto' },
  { value: 'ajuste', label: 'Ajuste o reparación' },
  { value: 'reembolso', label: 'Devolución del dinero' },
  { value: 'sin_lugar', label: 'No procede' },
  { value: 'otro', label: 'Otra' },
];

export const PRODUCT_KINDS = [
  { value: 'montura', label: 'Montura' },
  { value: 'lente_stock', label: 'Lente de stock' },
  { value: 'lente_contacto', label: 'Lente de contacto' },
  { value: 'solucion', label: 'Solución' },
  { value: 'accesorio', label: 'Accesorio' },
];
export const kindLabel = (v) => PRODUCT_KINDS.find((k) => k.value === v)?.label || v;

export const ORDER_KINDS = [
  { value: 'gafa_completa', label: 'Gafa completa' },
  { value: 'solo_lentes', label: 'Solo lentes (montura del paciente)' },
  { value: 'solo_montura', label: 'Solo montura' },
];
export const orderKindLabel = (v) => ORDER_KINDS.find((k) => k.value === v)?.label || v;

export const ORDER_STATUS = {
  cotizado: { label: 'Cotizado', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200' },
  aprobado: { label: 'Aprobado', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200' },
  pedido_lab: { label: 'En laboratorio', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200' },
  recibido: { label: 'Recibido', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
  calidad_ok: { label: 'Listo para entregar', cls: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200' },
  entregado: { label: 'Entregado', cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200' },
  cancelado: { label: 'Cancelado', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' },
};

export const CERT_STATUS = {
  vigente: { label: 'Certificado vigente', cls: 'text-green-700 dark:text-green-400' },
  por_vencer: { label: 'Certificado por vencer', cls: 'text-amber-700 dark:text-amber-300' },
  vencido: { label: 'Certificado vencido', cls: 'text-red-600' },
  sin_certificado: { label: 'Sin certificado', cls: 'text-red-600' },
};

export const LENS_TYPES = ['Monofocal', 'Bifocal', 'Progresivo', 'Ocupacional'];
export const LENS_MATERIALS = ['CR-39', 'Policarbonato', 'Trivex', 'Alto índice', 'Vidrio mineral'];
export const TREATMENTS = ['Antirreflejo', 'Filtro luz azul', 'Fotocromático', 'Polarizado', 'Endurecido', 'Tinte'];
