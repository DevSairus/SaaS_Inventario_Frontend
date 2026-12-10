// frontend/src/api/cashSessions.js
import api from './axios';

export const cashSessionsAPI = {
  getCurrent: (branch_id) => api.get('/cash-sessions/current', { params: { branch_id } }),
  open: (payload) => api.post('/cash-sessions/open', payload),
  getSummary: (id) => api.get(`/cash-sessions/${id}/summary`),
  getPayments: (id) => api.get(`/cash-sessions/${id}/payments`),
  // Informe discriminado y agrupado por medio de pago (json, pdf o xlsx).
  getMethodReport: (id) => api.get(`/cash-sessions/${id}/method-report`),
  downloadMethodReport: (id, format) => api.get(`/cash-sessions/${id}/method-report`, { params: { format }, responseType: 'blob', timeout: 120000 }),
  close: (id, payload) => api.post(`/cash-sessions/${id}/close`, payload),
  // Corregir faltante de una caja cerrada: { type: 'found'|'repaid', amount, method, notes }
  addAdjustment: (id, payload) => api.post(`/cash-sessions/${id}/adjustments`, payload),
  getById: (id) => api.get(`/cash-sessions/${id}`),
  list: (params = {}, config = {}) => api.get('/cash-sessions', { params, ...config }),
};