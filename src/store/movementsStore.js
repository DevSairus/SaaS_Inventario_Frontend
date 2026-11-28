import { create } from 'zustand';
import toast from 'react-hot-toast';
import { movementsAPI } from '../api/movements';
import { getPreferredPageSize } from '../utils/pageSize';

export const useMovementsStore = create((set, get) => ({
  movements: [],
  kardex: null,
  stats: null,
  isLoading: false,
  error: null,
  pagination: {
    total: 0,
    page: 1,
    limit: getPreferredPageSize(),
    pages: 0
  },
  filters: {
    search: '',
    product_id: '',
    direction: '',
    movement_reason: '',
    branch_id: '',
    start_date: '',
    end_date: '',
    sort_by: 'movement_date',
    sort_order: 'DESC'
  },

  // Obtener movimientos
  fetchMovements: async () => {
    set({ isLoading: true, error: null });
    try {
      const { filters, pagination } = get();
      const response = await movementsAPI.getAll({
        ...filters,
        page: pagination.page,
        limit: pagination.limit
      });

      set({
        movements: response.data,
        pagination: response.pagination,
        isLoading: false
      });
    } catch (error) {
      set({
        error: error.response?.data?.message || 'Error al obtener movimientos',
        isLoading: false
      });
    }
  },

  // Obtener kardex de un producto
  fetchKardex: async (productId, params = {}) => {
    set({ isLoading: true, error: null });
    try {
      const response = await movementsAPI.getKardex(productId, params);
      // Backend returns { success, data: { movements, summary, pagination } }
      // We store only the inner 'data' so component accesses kardex.movements directly
      set({
        kardex: response.data,
        isLoading: false
      });
    } catch (error) {
      set({
        error: error.response?.data?.message || 'Error al obtener kardex',
        isLoading: false
      });
    }
  },

  // Obtener estadísticas
  fetchStats: async () => {
    try {
      const response = await movementsAPI.getStats();
      set({ stats: response.data });
    } catch (error) {
    }
  },

  // Actualizar filtros
  setFilters: (filters) => {
    set({ filters: { ...get().filters, ...filters } });
  },

  // Cambiar página
  setPage: (page) => {
    set({ pagination: { ...get().pagination, page } });
  },

  // Filas por página (vuelve a la página 1)
  setPageSize: (limit) => {
    set({ pagination: { ...get().pagination, limit, page: 1 } });
  },

  // Limpiar errores
  clearError: () => {
    set({ error: null });
  },

  // Limpiar kardex
  clearKardex: () => {
    set({ kardex: null });
  }
}));