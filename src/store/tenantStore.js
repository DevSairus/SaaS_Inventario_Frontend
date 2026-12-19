// frontend/src/store/tenantStore.js
import { create } from 'zustand';
import axios from '../api/axios';

// Lo que la OT necesita de la orden de servicio impresa. Sin configurar, la
// lista de documentos es la base del backend (serviceOrderPrint.service.js).
const DEFAULT_RECEIVED_DOCUMENTS = ['Matrícula', 'SOAT', 'Manual de garantía', 'Casco'];
const serviceOrderPrintFlags = (sop) => ({
  enabled: !!sop?.enabled,
  pickup_enabled: !!sop?.enabled && sop?.pickup_enabled !== false,
  received_documents: Array.isArray(sop?.received_documents) ? sop.received_documents : DEFAULT_RECEIVED_DOCUMENTS,
});

const useTenantStore = create((set, get) => ({
  features: null,  // null = todavía no cargado
  enabledModules: null, // null = todavía no cargado; array de module keys una vez cargado
  tenantSlug: null, // usado para armar links públicos, ej. /agendar/:slug
  taxConfig: null, // null = todavía no cargado; incluye aiu (defaults de factura AIU)
  // Cómo se calcula el precio desde el margen: 'on_sale' (sobre la venta) o
  // 'markup' (recargo sobre el costo). business_config.margin_method.
  marginMethod: 'on_sale',
  // Tipos de vehículo que atiende la empresa (business_config.vehicle_types);
  // null o [] = todos. Ver constants/vehicleTypes.js.
  vehicleTypes: null,
  // Orden de servicio impresa (business_config.service_order_print): qué
  // botones de impresión muestra la OT.
  serviceOrderPrint: serviceOrderPrintFlags(null),
  // Botón "Facturar ya" en la OT (business_config.workshop_quick_invoice).
  quickInvoice: false,
  loading: false,

  fetchFeatures: async () => {
    // Si ya está cargando, no lanzar otra petición
    if (get().loading) return;
    // Si ya cargó, no volver a hacer fetch (a menos que se llame refresh)
    if (get().features !== null) return;

    set({ loading: true });
    try {
      const res = await axios.get('/tenant/config');
      if (res.data.success) {
        const rawFeatures = res.data.data.features || {};
        // Aplicar defaults: hide_remision_tax (Ventas) y hide_workorder_tax
        // (Taller) son independientes, cada una true si nunca se configuró.
        const features = {
          hide_remision_tax: true,
          hide_workorder_tax: true,
          vehicle_field_enabled: true,
          technician_field_enabled: false, // default: deshabilitado (igual que placa)
          ...rawFeatures,
        };
        set({
          features,
          enabledModules: res.data.data.effective_modules || [],
          tenantSlug: res.data.data.slug || null,
          taxConfig: res.data.data.tax_config || {},
          marginMethod: res.data.data.business_config?.margin_method === 'markup' ? 'markup' : 'on_sale',
          vehicleTypes: res.data.data.business_config?.vehicle_types || null,
          serviceOrderPrint: serviceOrderPrintFlags(res.data.data.business_config?.service_order_print),
          quickInvoice: res.data.data.business_config?.workshop_quick_invoice === true,
          loading: false,
        });
      }
    } catch (error) {
      if (import.meta.env.DEV) {
        console.warn('[tenantStore] fetchFeatures fallo, usando defaults:', error);
      }
      // En caso de error, usar defaults para no romper la UI.
      // enabledModules queda null (no [] ) para no ocultarle todo el menú a un
      // usuario válido por un simple error de red — TenantRoute/Sidebar tratan
      // null como "todavía no se sabe, no bloquear todavía".
      set({ features: { hide_remision_tax: true, hide_workorder_tax: true }, loading: false });
    }
  },

  // Llamar desde TenantSettingsPage después de guardar para reflejar cambios inmediatamente
  setFeatures: (rawFeatures) => {
    const features = {
      hide_remision_tax: true,
      hide_workorder_tax: true,
      vehicle_field_enabled: true,
      technician_field_enabled: false,
      ...rawFeatures,
    };
    set({ features });
  },

  // Llamar desde TenantSettingsPage después de guardar tax_config, para que
  // ProductFormModal vea de inmediato tarifas ICA actualizadas (Fase D)
  setTaxConfig: (taxConfig) => set({ taxConfig: taxConfig || {} }),

  // Llamar desde ProfitMarginsModal después de cambiar el método de cálculo.
  setMarginMethod: (method) => set({ marginMethod: method === 'markup' ? 'markup' : 'on_sale' }),

  // Llamar desde TenantSettingsPage después de guardar los tipos de vehículo.
  setVehicleTypes: (types) => set({ vehicleTypes: Array.isArray(types) && types.length ? types : null }),

  // Llamar desde TenantSettingsPage después de guardar la orden de servicio impresa.
  setServiceOrderPrint: (sop) => set({ serviceOrderPrint: serviceOrderPrintFlags(sop) }),
  setQuickInvoice: (on) => set({ quickInvoice: !!on }),

  // Llamar al cerrar sesión para no arrastrar los módulos del tenant anterior
  // a la siguiente sesión (por ejemplo si otro usuario inicia sesión en el mismo navegador).
  reset: () => set({ features: null, enabledModules: null, tenantSlug: null, taxConfig: null, marginMethod: 'on_sale', vehicleTypes: null, serviceOrderPrint: serviceOrderPrintFlags(null), quickInvoice: false, loading: false }),
}));

export default useTenantStore;