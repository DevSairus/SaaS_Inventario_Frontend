import { create } from 'zustand';
import { vehiclesApi, workOrdersApi } from '../api/workshop';
import { vehiclesApiOffline, workOrdersApiOffline } from '../api/workshopOffline';
import toast from 'react-hot-toast';

const useWorkshopStore = create((set, get) => ({
  // Vehicles
  vehicles: [], vehiclesTotal: 0, vehiclesLoading: false, vehiclesError: null,
  // Work Orders
  workOrders: [], workOrdersTotal: 0, workOrdersLoading: false, workOrdersError: null,
  currentOrder: null, orderLoading: false, orderError: null,

  // ── Vehicles ──
  fetchVehicles: async (params = {}) => {
    set({ vehiclesLoading: true, vehiclesError: null });
    try {
      const res = await vehiclesApi.list(params);
      set({ vehicles: res.data.data, vehiclesTotal: res.data.total, vehiclesLoading: false });
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudieron cargar los vehículos. Verifica tu conexión.';
      set({ vehiclesLoading: false, vehiclesError: msg });
      toast.error(msg);
    }
  },

  createVehicle: async (data) => {
    try {
      const res = await vehiclesApiOffline.create(data);
      toast.success(res.data.data._pendingSync ? 'Vehículo guardado sin conexión — se sincronizará automáticamente' : 'Vehículo registrado');
      return res.data.data;
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo registrar el vehículo.';
      toast.error(msg);
      throw err;
    }
  },

  updateVehicle: async (id, data) => {
    try {
      const res = await vehiclesApiOffline.update(id, data);
      toast.success(res.data.data._pendingSync ? 'Cambios guardados sin conexión — se sincronizarán automáticamente' : 'Vehículo actualizado');
      return res.data.data;
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo actualizar el vehículo.';
      toast.error(msg);
      throw err;
    }
  },

  // ── Work Orders ──
  fetchWorkOrders: async (params = {}) => {
    set({ workOrdersLoading: true, workOrdersError: null });
    try {
      const res = await workOrdersApi.list(params);
      set({ workOrders: res.data.data, workOrdersTotal: res.data.total, workOrdersLoading: false });
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudieron cargar las órdenes de trabajo.';
      set({ workOrdersLoading: false, workOrdersError: msg });
      toast.error(msg);
    }
  },

  fetchOrder: async (id) => {
    set({ orderLoading: true, orderError: null });
    try {
      const res = await workOrdersApi.getById(id);
      set({ currentOrder: res.data.data, orderLoading: false });
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo cargar la orden de trabajo.';
      set({ orderLoading: false, orderError: msg });
      toast.error(msg);
    }
  },

  // Parcha campos específicos de currentOrder sin hacer refetch
  patchCurrentOrder: (fields) => {
    set(state => ({
      currentOrder: state.currentOrder ? { ...state.currentOrder, ...fields } : state.currentOrder
    }));
  },

  createOrder: async (data) => {
    try {
      const res = await workOrdersApiOffline.create(data);
      if (res.data.data._pendingSync) {
        toast.success('OT guardada sin conexión — se sincronizará automáticamente');
      } else {
        toast.success(`OT ${res.data.data.order_number} creada exitosamente`);
      }
      // Aviso de recepción al cliente (backend consent.service.js#notifyVehicleReception):
      // viaja aparte de la OT para que el formulario ofrezca el wa.me si no salió solo.
      return { ...res.data.data, reception_notice: res.data.reception_notice || null };
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo crear la orden de trabajo.';
      toast.error(msg);
      throw err;
    }
  },

  updateOrder: async (id, data) => {
    try {
      const res = await workOrdersApiOffline.update(id, data, get().currentOrder?.updated_at);
      if (res.data.data._pendingSync) {
        set((state) => ({ currentOrder: state.currentOrder ? { ...state.currentOrder, ...data, _pendingSync: true } : state.currentOrder }));
        toast.success('Cambios guardados sin conexión — se sincronizarán automáticamente');
      } else {
        set({ currentOrder: res.data.data });
        toast.success('OT actualizada correctamente');
      }
      return res.data.data;
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo actualizar la orden de trabajo.';
      toast.error(msg);
      throw err;
    }
  },

  changeStatus: async (id, status, extra = {}) => {
    const labels = { en_proceso: 'En Proceso', en_espera: 'En Espera', listo: 'Listo', por_retirar: 'Por retirar', entregado: 'Entregado', cancelado: 'Cancelado' };
    try {
      const res = await workOrdersApiOffline.changeStatus(id, { status, ...extra }, get().currentOrder?.updated_at);
      if (res.data.data._pendingSync) {
        set((state) => ({ currentOrder: state.currentOrder ? { ...state.currentOrder, status, ...extra, _pendingSync: true } : state.currentOrder }));
        toast.success(`Cambio a "${labels[status] || status}" guardado sin conexión`);
      } else {
        await get().fetchOrder(id);
        toast.success(`Estado cambiado a: ${labels[status] || status}`);
      }
      return res.data.data;
    } catch (err) {
      const msg = err?.response?.data?.message || `No se pudo cambiar el estado a "${labels[status] || status}".`;
      toast.error(msg);
      throw err;
    }
  },

  revertStatus: async (id, target_status, reason) => {
    try {
      const res = await workOrdersApi.revertStatus(id, { target_status, reason });
      await get().fetchOrder(id);
      toast.success(res.data.message || 'OT revertida');
      return res.data;
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo reversar el estado de la OT.';
      toast.error(msg);
      throw err;
    }
  },

  addItem: async (id, data) => {
    // Sin toast propio en el catch: el único caller (WorkOrderDetailPage)
    // ya distingue mensajes de stock/bodega y muestra alternativas de
    // equivalencia -- un toast genérico acá duplicaba el aviso de error.
    const res = await workOrdersApiOffline.addItem(id, data);
    const pendingSync = res?.data?.data?._pendingSync;
    if (pendingSync) {
      toast.success('Ítem guardado sin conexión — se agregará al sincronizar');
    } else {
      toast.success('Ítem agregado a la OT');
      await get().fetchOrder(id);
    }
    // Advertencia no bloqueante: la cantidad agregada supera el disponible
    // real (otros documentos en trámite ya comprometen unidades) -- el
    // ítem ya quedó agregado, esto es solo informativo.
    const warnings = res?.data?.warnings || res?.data?.data?.warnings;
    if (Array.isArray(warnings)) {
      warnings.forEach((w) => toast(w.message || w, { icon: '⚠️', duration: 6000 }));
    }
    return res?.data?.data;
  },

  updateItem: async (orderId, itemId, data) => {
    try {
      const res = await workOrdersApiOffline.updateItem(orderId, itemId, data);
      if (res?.data?.data?._pendingSync) {
        // Sin red: reflejar el cambio localmente (optimista) -- un
        // fetchOrder acá pegaría al servidor, fallaría en silencio y
        // dejaría la UI mostrando los valores viejos hasta reconectar.
        set(state => ({
          currentOrder: state.currentOrder ? {
            ...state.currentOrder,
            items: (state.currentOrder.items || []).map(i => i.id === itemId ? { ...i, ...data } : i),
            _pendingSync: true,
          } : state.currentOrder
        }));
        toast.success('Cambios guardados sin conexión — se sincronizarán automáticamente');
      } else {
        toast.success('Ítem actualizado');
        await get().fetchOrder(orderId);
      }
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo editar el ítem.';
      toast.error(msg);
      throw err;
    }
  },

  removeItem: async (orderId, itemId) => {
    try {
      // Optimistic update: quitar el ítem del estado local de inmediato
      set(state => ({
        currentOrder: state.currentOrder ? {
          ...state.currentOrder,
          items: (state.currentOrder.items || []).filter(i => i.id !== itemId)
        } : state.currentOrder
      }));

      const res = await workOrdersApiOffline.removeItem(orderId, itemId);
      const pendingSync = res?.data?.data?._pendingSync;

      if (pendingSync) {
        toast.success('Eliminación guardada sin conexión — se aplicará al sincronizar');
      } else {
        toast.success('Ítem eliminado');
        // Refetch para sincronizar totales y datos del servidor
        await get().fetchOrder(orderId);
      }
    } catch (err) {
      // Revertir: volver a cargar la orden desde el servidor
      await get().fetchOrder(orderId);
      const msg = err?.response?.data?.message || 'No se pudo eliminar el ítem.';
      toast.error(msg);
    }
  },

  generateSale: async (id, data = {}) => {
    try {
      const res = await workOrdersApi.generateSale(id, data);
      // La factura se envía a la DIAN en segundo plano (ver
      // workOrders.controller.js#generateSale): el resultado se ve en la venta.
      toast.success(data.document_type === 'factura'
        ? `Factura ${res.data.data.sale_number} generada — enviando a la DIAN`
        : `Remisión ${res.data.data.sale_number} generada`);
      await get().fetchOrder(id);
      return res.data.data;
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo generar el documento.';
      toast.error(msg);
      throw err;
    }
  },

  uploadPhotos: async (id, phase, files) => {
    try {
      const fd = new FormData();
      files.forEach(f => fd.append('photos', f));
      await workOrdersApi.uploadPhotos(id, phase, fd);
      toast.success(`${files.length > 1 ? `${files.length} fotos subidas` : 'Foto subida'} correctamente`);
      await get().fetchOrder(id);
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudieron subir las fotos.';
      toast.error(msg);
      throw err;
    }
  },

  deletePhoto: async (id, phase, index) => {
    try {
      await workOrdersApi.deletePhoto(id, phase, index);
      toast.success('Foto eliminada');
      await get().fetchOrder(id);
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo eliminar la foto.';
      toast.error(msg);
      throw err;
    }
  },

  // Cotización con aprobación del cliente
  sendQuoteRequest: async (id) => {
    try {
      const res = await workOrdersApi.sendQuoteRequest(id);
      toast.success('Cotización enviada');
      await get().fetchOrder(id);
      return res.data.data;
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo enviar la cotización.';
      toast.error(msg);
      throw err;
    }
  },

  resendQuoteRequest: async (id, quoteRequestId) => {
    try {
      const res = await workOrdersApi.resendQuoteRequest(id, quoteRequestId);
      toast.success('Cotización reenviada');
      await get().fetchOrder(id);
      return res.data.data;
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudo reenviar la cotización.';
      toast.error(msg);
      throw err;
    }
  },

  applyApprovedItems: async (id, quoteRequestId) => {
    try {
      const res = await workOrdersApi.applyApprovedItems(id, quoteRequestId);
      toast.success(res.data.message || 'Ítems aplicados');
      await get().fetchOrder(id);
      return res.data.data;
    } catch (err) {
      const msg = err?.response?.data?.message || 'No se pudieron aplicar los ítems aprobados.';
      toast.error(msg);
      throw err;
    }
  },
}));

export default useWorkshopStore;