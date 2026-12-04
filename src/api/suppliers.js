import api from './axios';

export const suppliersAPI = {
  // Leer el RUT (PDF o foto) y devolver los campos del proveedor ya llenos (no guarda).
  readRut: async (file) => {
    const fd = new FormData();
    fd.append('archivo', file);
    const response = await api.post('/inventory/suppliers/read-rut', fd, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 });
    return response.data;
  },

  // Obtener todos los proveedores
  getAll: async (params = {}) => {
    const response = await api.get('/inventory/suppliers', { params });
    return response.data;
  },

  // Buscador de proveedores (Combobox remoteSearch): consulta el servidor en
  // vez de descargar todo el catálogo. `params` agrega filtros (is_active…).
  search: async (q, params = {}) => {
    const response = await api.get('/inventory/suppliers', { params: { search: q, limit: 30, sort_by: 'name', sort_order: 'ASC', ...params } });
    return response.data?.data || [];
  },

  // Obtener un proveedor por ID
  getById: async (id) => {
    const response = await api.get(`/inventory/suppliers/${id}`);
    return response.data;
  },

  // Crear proveedor
  create: async (supplierData) => {
    const response = await api.post('/inventory/suppliers', supplierData);
    return response.data;
  },

  // Actualizar proveedor
  update: async (id, supplierData) => {
    const response = await api.put(`/inventory/suppliers/${id}`, supplierData);
    return response.data;
  },

  // Desactivar proveedor
  deactivate: async (id) => {
    const response = await api.patch(`/inventory/suppliers/${id}/deactivate`);
    return response.data;
  },

  // Activar proveedor
  activate: async (id) => {
    const response = await api.patch(`/inventory/suppliers/${id}/activate`);
    return response.data;
  },

  // Eliminar proveedor
  delete: async (id) => {
    const response = await api.delete(`/inventory/suppliers/${id}`);
    return response.data;
  },

  // Obtener estadísticas
  getStats: async () => {
    const response = await api.get('/inventory/suppliers/stats');
    return response.data;
  }
};