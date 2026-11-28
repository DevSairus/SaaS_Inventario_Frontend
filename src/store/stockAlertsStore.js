import { create } from 'zustand';
import toast from 'react-hot-toast';
import * as stockAlertsApi from '../api/stockAlerts';
import { getPreferredPageSize } from '../utils/pageSize';

const useStockAlertsStore = create((set, get) => ({
  // Estado
  alerts: [],
  currentAlert: null,
  stats: {
    total_active: 0,
    critical: 0,
    low_stock: 0,
    overstock: 0,
    resolved_this_month: 0,
    by_severity: {
      info: 0,
      warning: 0,
      critical: 0
    }
  },
  pagination: {
    total: 0,
    page: 1,
    limit: getPreferredPageSize(),
    pages: 0
  },
  filters: {
    search: '',
    alert_type: '',
    severity: '',
    status: 'active',
    category_id: '',
    sort_by: 'created_at', // ✅ Corregido de 'alert_date' a 'created_at'
    sort_order: 'DESC'
  },
  loading: false,
  error: null,

  // Acciones
  // Un filtro nuevo vuelve a la página 1 (la página vive en `pagination`,
  // nunca en `filters`).
  setFilters: async (newFilters) => {
    const { page, ...rest } = newFilters || {};
    set({ filters: { ...get().filters, ...rest }, pagination: { ...get().pagination, page: 1 } });
    // Automáticamente recargar alertas cuando cambien los filtros
    await get().fetchAlerts();
  },
  
  setPage: async (page) => {
    set({ pagination: { ...get().pagination, page } });
    // Automáticamente recargar alertas cuando cambie la página
    await get().fetchAlerts();
  },

  setPageSize: async (limit) => {
    set({ pagination: { ...get().pagination, limit, page: 1 } });
    await get().fetchAlerts();
  },

  resetFilters: () => set({
    filters: {
      search: '',
      alert_type: '',
      severity: '',
      status: 'active',
      category_id: '',
      sort_by: 'created_at', // ✅ Corregido
      sort_order: 'DESC'
    }
  }),

  // Obtener alertas con filtros
  fetchAlerts: async () => {
    set({ loading: true, error: null });
    try {
      const { filters, pagination } = get();
      const params = {
        ...filters,
        page: pagination.page,
        limit: pagination.limit
      };
      
      const response = await stockAlertsApi.getStockAlerts(params);
      const res = response.data || response;
      set({
        alerts: res.data || res,
        pagination: res.pagination || response.pagination,
        loading: false
      });
    } catch (error) {
      const msg = error.response?.data?.message || 'No se pudieron cargar las alertas de stock.';
      toast.error(msg);
      set({ error: msg, loading: false });
    }
  },

  // Obtener alerta por ID
  fetchAlertById: async (id) => {
    set({ loading: true, error: null });
    try {
      const response = await stockAlertsApi.getStockAlertById(id);
      set({ currentAlert: response.data, loading: false });
      return response.data;
    } catch (error) {
      set({ 
        error: error.response?.data?.message || 'Error al cargar alerta',
        loading: false 
      });
      throw error;
    }
  },

  // Obtener estadísticas
  fetchStats: async () => {
    try {
      const response = await stockAlertsApi.getStockAlertsStats();
      set({ stats: response.data.data || response.data });
    } catch (error) {

    }
  },

  // Verificar alertas manualmente
  checkAlerts: async () => {
    set({ loading: true, error: null });
    try {
      const response = await stockAlertsApi.checkStockAlerts();
      // Recargar alertas y estadísticas
      await get().fetchAlerts();
      await get().fetchStats();
      
      set({ loading: false });
      return response.data;
    } catch (error) {
      const errMsg = error.response?.data?.message || 'No se pudieron verificar las alertas de stock.';
      toast.error(errMsg);
      set({ error: errMsg, loading: false });
      throw error;
    }
  },

  // Resolver alerta
  resolveAlert: async (id, notes = '') => {
    set({ loading: true, error: null });
    try {
      await stockAlertsApi.resolveStockAlert(id, { resolution_notes: notes });
      
      // Recargar alertas y estadísticas
      await get().fetchAlerts();
      await get().fetchStats();
      
      set({ loading: false });
    } catch (error) {
      set({ 
        error: error.response?.data?.message || 'Error al resolver alerta',
        loading: false 
      });
      throw error;
    }
  },

  // Ignorar alerta
  ignoreAlert: async (id, notes = '') => {
    set({ loading: true, error: null });
    try {
      await stockAlertsApi.ignoreStockAlert(id, { resolution_notes: notes });
      
      // Recargar alertas y estadísticas
      await get().fetchAlerts();
      await get().fetchStats();
      
      set({ loading: false });
    } catch (error) {
      set({ 
        error: error.response?.data?.message || 'Error al ignorar alerta',
        loading: false 
      });
      throw error;
    }
  },

  // Reactivar alerta
  reactivateAlert: async (id) => {
    set({ loading: true, error: null });
    try {
      await stockAlertsApi.reactivateStockAlert(id);
      
      // Recargar alertas y estadísticas
      await get().fetchAlerts();
      await get().fetchStats();
      
      set({ loading: false });
    } catch (error) {
      set({ 
        error: error.response?.data?.message || 'Error al reactivar alerta',
        loading: false 
      });
      throw error;
    }
  },

  // Eliminar alerta
  deleteAlert: async (id) => {
    set({ loading: true, error: null });
    try {
      await stockAlertsApi.deleteStockAlert(id);
      
      // Recargar alertas y estadísticas
      await get().fetchAlerts();
      await get().fetchStats();
      
      set({ loading: false });
    } catch (error) {
      set({ 
        error: error.response?.data?.message || 'Error al eliminar alerta',
        loading: false 
      });
      throw error;
    }
  }
}));

export default useStockAlertsStore;