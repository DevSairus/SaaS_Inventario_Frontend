import api from './axios';

export const movementsAPI = {
  // Obtener todos los movimientos
  getAll: async (params = {}) => {
    const response = await api.get('/inventory/movements', { params });
    return response.data;
  },

  // Obtener movimientos de una venta específica
  getBySaleId: async (saleId) => {
    const response = await api.get('/inventory/movements', {
      params: { reference_type: 'sale', reference_id: saleId }
    });
    return response.data;
  },

  // Obtener kardex de un producto
  getKardex: async (productId, params = {}) => {
    const response = await api.get(`/inventory/movements/kardex/${productId}`, { params });
    return response.data;
  },

  // Recalcular el kardex en orden de fecha ({ product_id? , from?, dry_run })
  recalculateKardex: async (payload) => {
    const response = await api.post('/inventory/movements/kardex/recalculate', payload, { timeout: 600000 });
    return response.data;
  },

  // Kardex general (todas las referencias) y detalle de movimientos
  // (backend: services/inventory/inventoryReport.service.js).
  getInventorySummary: async (params = {}) => {
    const response = await api.get('/inventory/movements/report/summary', { params, timeout: 120000 });
    return response.data;
  },
  getInventoryMovements: async (params = {}) => {
    const response = await api.get('/inventory/movements/report/movements', { params, timeout: 120000 });
    return response.data;
  },
  // Descarga el Excel ('summary' | 'movements') con los mismos filtros.
  exportInventoryReport: async (kind, params = {}) => {
    const res = await api.get(`/inventory/movements/report/${kind}/export`, { params, responseType: 'blob', timeout: 600000 });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kind === 'summary' ? 'Kardex_general' : 'Movimientos_inventario'}_${params.from || ''}_${params.to || ''}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // Regularización de saldos sin movimiento de soporte
  // (backend: services/inventory/stockRegularization.service.js).
  getStockRegularization: async (params = {}) => {
    const response = await api.get('/inventory/movements/regularization', { params, timeout: 120000 });
    return response.data;
  },
  applyStockRegularization: async () => {
    const response = await api.post('/inventory/movements/regularization', {}, { timeout: 600000 });
    return response.data;
  },
  undoStockRegularization: async (batchId) => {
    const response = await api.delete(`/inventory/movements/regularization/${batchId}`);
    return response.data;
  },

  // Obtener estadísticas
  getStats: async () => {
    const response = await api.get('/inventory/movements/stats');
    return response.data;
  }
};