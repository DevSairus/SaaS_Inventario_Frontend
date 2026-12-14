// frontend/src/api/impulsa.js — integración con Impulsa CRM (Auteco).
// Empresa: bandeja de OT recibidas y homologación (backend: routes/impulsa/impulsa.routes.js).
// Superadmin: configuración por empresa (backend: routes/superadmin/impulsa.routes.js).
import api from './axios';

export const impulsaAPI = {
  summary: () => api.get('/impulsa/summary'),
  listDocuments: (params, opts = {}) => api.get('/impulsa/documents', { params, signal: opts.signal }),
  getDocument: (id) => api.get(`/impulsa/documents/${id}`),
  reprocess: (id) => api.post(`/impulsa/documents/${id}/reprocess`),
  discard: (id, reason) => api.post(`/impulsa/documents/${id}/discard`, { reason }),
  listReferenceMap: (params, opts = {}) => api.get('/impulsa/reference-map', { params, signal: opts.signal }),
  mapReference: (data) => api.post('/impulsa/reference-map', data),
  createProductFromCode: (data) => api.post('/impulsa/reference-map/create-product', data),
  deleteReferenceMap: (id) => api.delete(`/impulsa/reference-map/${id}`),
  listOutbox: (params, opts = {}) => api.get('/impulsa/outbox', { params, signal: opts.signal }),
  retryOutbox: (id) => api.post(id ? `/impulsa/outbox/${id}/retry` : '/impulsa/outbox/retry'),
};

export const superadminImpulsaAPI = {
  list: () => api.get('/superadmin/impulsa-config'),
  tenants: () => api.get('/superadmin/impulsa-config/tenants-disponibles'),
  get: (tenantId) => api.get(`/superadmin/impulsa-config/${tenantId}`),
  save: (tenantId, data) => api.put(`/superadmin/impulsa-config/${tenantId}`, data),
  webhookToken: (tenantId) => api.post(`/superadmin/impulsa-config/${tenantId}/webhook-token`),
  testFtp: (tenantId) => api.post(`/superadmin/impulsa-config/${tenantId}/probar-ftp`),
  testApi: (tenantId) => api.post(`/superadmin/impulsa-config/${tenantId}/probar-api`),
  pollNow: (tenantId) => api.post(`/superadmin/impulsa-config/${tenantId}/leer-ahora`),
  sendCatalog: (tenantId) => api.post(`/superadmin/impulsa-config/${tenantId}/enviar-catalogo`),
  outbox: (tenantId) => api.get(`/superadmin/impulsa-config/${tenantId}/outbox`),
};

export const DOC_STATUS = {
  pending: { label: 'Pendiente', cls: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300' },
  needs_review: { label: 'Por revisar', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  processed: { label: 'Procesado', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  superseded: { label: 'Reemplazado', cls: 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-gray-400' },
  error: { label: 'Error', cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
  discarded: { label: 'Descartado', cls: 'bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-gray-500' },
};

export const OUTBOX_STATUS = {
  pending: { label: 'En cola', cls: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300' },
  sent: { label: 'Enviado', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  error: { label: 'Reintentando', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  dead: { label: 'Falló', cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
};

export const OUTBOX_KIND_LABEL = { reference: 'Referencia', stock: 'Existencias', price: 'Precio', cost: 'Costo' };

export const ITEM_TYPE_LABEL = { repuesto: 'Repuesto', servicio: 'Servicio', mano_obra: 'Mano de obra' };
