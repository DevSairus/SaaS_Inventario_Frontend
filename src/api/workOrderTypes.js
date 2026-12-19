// frontend/src/api/workOrderTypes.js
// Tipos de orden de trabajo. Ver backend/src/controllers/workshop/workOrderTypes.controller.js.
import api from './axios';

export const workOrderTypesApi = {
  list: (params) => api.get('/workshop/order-types', { params }),
  create: (data) => api.post('/workshop/order-types', data),
  update: (id, data) => api.put(`/workshop/order-types/${id}`, data),
  remove: (id) => api.delete(`/workshop/order-types/${id}`),
};
