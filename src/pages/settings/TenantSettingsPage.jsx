// frontend/src/pages/settings/TenantSettingsPage.jsx
import { confirmDialog } from '../../utils/dialogs';
import { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import axios from '../../api/axios';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Loading from '../../components/common/Loading';
import Layout from '../../components/layout/Layout';
import toast from 'react-hot-toast';
import useTenantStore from '../../store/tenantStore';
import useAuthStore from '../../store/authStore';
import TaxConfigSection from '../../components/settings/TaxConfigSection';
import ConsentSettingsTab from '../../components/settings/ConsentSettingsTab';
import VehicleReminderSettings from '../../components/settings/VehicleReminderSettings';
import ServiceOrderPrintSettings from '../../components/settings/ServiceOrderPrintSettings';
import VehicleTypesSettings from '../../components/settings/VehicleTypesSettings';
import WorkshopBaysSettings from '../../components/settings/WorkshopBaysSettings';
import WorkOrderTypesSettings from '../../components/settings/WorkOrderTypesSettings';
import WhatsAppSettingsTab from '../../components/settings/WhatsAppSettingsTab';
import { invalidateRetentionCatalog } from '../../hooks/useRetentionCatalog';
import { Building2, Receipt, ShoppingCart, Wrench, Landmark, MessageCircle, Printer, Package, FileText, ShieldCheck } from 'lucide-react';

// Mismo texto que usa el PDF de cotización cuando el tenant no configuró el
// suyo (backend/src/services/sales/quotePdfService.js#DEFAULT_TERMS).
const DEFAULT_QUOTE_TERMS = 'Precios sujetos a disponibilidad de inventario al momento de la aprobación. Esta cotización no constituye una factura de venta.';
const DEFAULT_QUOTE_VALIDITY_DAYS = 15;

const TenantSettingsPage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const isAdmin = user?.role === 'admin';
  // PUT /tenant/config y el logo exigen estos roles (tenant.routes.js); los
  // demás ven la configuración en solo lectura.
  const canEdit = ['admin', 'manager', 'super_admin'].includes(user?.role);
  // /dian/config exige estos roles (App.jsx y backend dian.routes.js).
  const canConfigureDian = ['admin', 'manager', 'accountant'].includes(user?.role);
  const { setFeatures, setTaxConfig, setVehicleTypes, setServiceOrderPrint, setQuickInvoice } = useTenantStore();
  const enabledModules = useTenantStore((s) => s.enabledModules) || [];
  const hasTreasury = enabledModules.includes('treasury');
  const hasWorkshop = enabledModules.includes('workshop');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [config, setConfig] = useState({
    company_name: '',
    business_name: '',
    tax_id: '',
    email: '',
    phone: '',
    address: '',
    website: '',
    logo_url: '',
    primary_color: '#2563eb',
    secondary_color: '#475569',
    pdf_config: { payment_notes: '', legal_note: '', quote_terms: '', quote_validity_days: '' },
    features: {},
    tax_config: {},
    business_config: { default_labor_cost_percentage: 40, cost_variation_alert_pct: 10 }
  });
  const [logoPreview, setLogoPreview] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  // ?tab=cotizaciones abre directo una pestaña (ej. desde el listado de Cotizaciones).
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'general');
  // Ocultar remisiones: el admin solo puede ACTIVARLO; una vez guardado la
  // sección deja de mostrarse y solo el superadmin lo desactiva desde su panel
  // (ver tenant.controller.js#updateConfig). Se toma del valor CARGADO, no
  // del estado local, para que el toggle no desaparezca al hacer clic.
  const [remisionHidingLocked, setRemisionHidingLocked] = useState(false);

  const TABS = [
    { id: 'general',     label: 'General',     Icon: Building2 },
    { id: 'facturacion', label: 'Facturación',  Icon: Receipt },
    { id: 'ventas',      label: 'Ventas',       Icon: ShoppingCart },
    { id: 'cotizaciones', label: 'Cotizaciones', Icon: FileText },
    { id: 'taller',      label: 'Taller',       Icon: Wrench },
    { id: 'inventario',  label: 'Inventario',   Icon: Package },
    { id: 'datos',       label: 'Datos personales', Icon: ShieldCheck },
    // Conexión de Meta (token, webhook, desconectar): solo administradores.
    ...(isAdmin ? [{ id: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle }] : []),
  ];
  const isWhatsAppTab = activeTab === 'whatsapp' && isAdmin;

  useEffect(() => {
    loadConfig();
  }, []);

  const toggleFeature = (key) => {
    setConfig(prev => ({
      ...prev,
      features: { ...prev.features, [key]: !prev.features?.[key] }
    }));
  };

  const loadConfig = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/tenant/config');
      if (response.data.success) {
        const data = response.data.data;
        // Normalizar features con sus defaults
        const normalizedFeatures = {
          hide_remision_tax: true,   // remisiones (Ventas) ocultan IVA por defecto
          hide_invoice_tax: false,   // facturas muestran IVA por defecto
          hide_workorder_tax: true,  // órdenes de trabajo (Taller) ocultan IVA por defecto — config independiente de remisiones
          ...(data.features || {}),
        };
        const normalizedBusinessConfig = {
          default_labor_cost_percentage: 40,
          cost_variation_alert_pct: 10,
          ...(data.business_config || {}),
        };
        setConfig({ ...data, features: normalizedFeatures, business_config: normalizedBusinessConfig });
        setRemisionHidingLocked(data.features?.hide_remisiones_for_non_admin === true);
        // ✅ Manejar tanto URLs locales como de Cloudinary
        if (response.data.data.logo_url) {
          const logoUrl = response.data.data.logo_url;
          // Si es URL de Cloudinary (contiene http), usar directamente
          if (logoUrl.startsWith('http')) {
            setLogoPreview(logoUrl);
          } else {
            // Si es nombre de archivo local, construir URL
            const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
            setLogoPreview(`${baseUrl}/uploads/logos/${logoUrl}`);
          }
        }
      }
    } catch (error) {
      toast.error('Error al cargar la configuración');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setConfig(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        toast('Tipo de archivo no permitido. Solo se permiten imágenes JPG, PNG o WEBP');
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        toast('El archivo es demasiado grande. El tamaño máximo es 5MB');
        return;
      }

      setLogoFile(file);
      
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadLogo = async () => {
    if (!logoFile) {
      toast('Selecciona un archivo primero');
      return;
    }

    try {
      setUploadingLogo(true);
      const formData = new FormData();
      formData.append('logo', logoFile);

      const response = await axios.post('/tenant/logo', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (response.data.success) {
        toast.success('Logo subido exitosamente');
        setConfig(prev => ({
          ...prev,
          logo_url: response.data.data.logo_url
        }));
        setLogoFile(null);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al subir el logo');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleDeleteLogo = async () => {
    if (!(await confirmDialog('¿Estás seguro de eliminar el logo?', { confirmText: 'Eliminar', tone: 'danger' }))) {
      return;
    }

    try {
      const response = await axios.delete('/tenant/logo');
      if (response.data.success) {
        toast.success('Logo eliminado exitosamente');
        setConfig(prev => ({
          ...prev,
          logo_url: ''
        }));
        setLogoPreview(null);
        setLogoFile(null);
      }
    } catch (error) {
      toast.error('Error al eliminar el logo');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const activatingRemisionHiding = config.features?.hide_remisiones_for_non_admin === true && !remisionHidingLocked;
    if (activatingRemisionHiding && !(await confirmDialog(
      'Vas a ocultar las remisiones a TODOS los usuarios, incluidos los administradores.\n\n' +
      'Al guardar se cerrarán todas las sesiones abiertas de la empresa (también la tuya), ' +
      'esta opción desaparecerá de la configuración y solo el superadministrador de Pitbox ' +
      'podrá desactivarla.',
      { title: '¿Ocultar las remisiones?', confirmText: 'Guardar y cerrar sesiones', tone: 'danger' },
    ))) return;

    try {
      setSaving(true);
      const response = await axios.put('/tenant/config', config);
      
      if (response.data.success) {
        toast.success('Configuración guardada exitosamente');
        // Sincronizar features y tax_config en el store global para que otros
        // componentes (ej. ProductFormModal) lean las tarifas ICA al toque.
        setFeatures(config.features || {});
        setTaxConfig(config.tax_config || {});
        setVehicleTypes(config.business_config?.vehicle_types);
        setServiceOrderPrint(config.business_config?.service_order_print);
        setQuickInvoice(config.business_config?.workshop_quick_invoice === true);
        invalidateRetentionCatalog();
        // El backend ya invalidó todas las sesiones del tenant
        // (utils/sessionRevocation.js): cerrar la propia de una vez.
        if (activatingRemisionHiding) {
          toast.success('Remisiones ocultas. Inicia sesión nuevamente.');
          logout();
          navigate('/login');
        }
      }
    } catch (error) {
      toast.error('Error al guardar la configuración');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loading />;
  }

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Configuración</h1>
          <p className="text-sm text-gray-500 mt-0.5">Datos y personalización de tu empresa</p>
        </div>

        {/* Pestañas — cada una filtra qué cards se muestran, pero el <form>
            sigue siendo uno solo: Guardar Cambios manda TODO config.state
            sin importar qué pestaña esté activa, así no se pierden cambios
            hechos en una pestaña al pasar a otra antes de guardar. */}
        <div className="flex flex-wrap gap-1 border-b border-gray-200">
          {TABS.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <tab.Icon size={16} strokeWidth={2} />
              {tab.label}
            </button>
          ))}
        </div>

        {isWhatsAppTab && <WhatsAppSettingsTab />}

        {!isWhatsAppTab && !canEdit && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
            Estás viendo la configuración en solo lectura. Solo un Administrador o un Gerente puede cambiarla.
          </div>
        )}

        <form onSubmit={handleSubmit} className={isWhatsAppTab ? 'hidden' : 'space-y-6'}>
          <fieldset disabled={!canEdit} className="space-y-6 min-w-0">
          {/* ============ GENERAL ============ */}
          {activeTab === 'general' && (
          <>
          {/* Logo */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-4">Logo de la Empresa</h2>
              
              <div className="flex items-start gap-6">
                <div className="flex-shrink-0">
                  <div className="w-32 h-32 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center overflow-hidden bg-gray-50">
                    {logoPreview ? (
                      <img 
                        src={logoPreview} 
                        alt="Logo preview" 
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <div className="text-center text-gray-400">
                        <svg className="w-12 h-12 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <p className="text-xs">Sin logo</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex-1">
                  <p className="text-sm text-gray-600 mb-3">
                    Formatos permitidos: JPG, PNG, WEBP. Tamaño máximo: 5MB
                  </p>
                  
                  <div className="flex gap-2 mb-3">
                    <label className="flex-1">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/jpg,image/webp"
                        onChange={handleLogoChange}
                        className="hidden"
                      />
                      <div className="px-4 py-2 bg-white border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 text-center">
                        Seleccionar archivo
                      </div>
                    </label>
                    
                    {logoFile && (
                      <Button
                        type="button"
                        onClick={handleUploadLogo}
                        disabled={uploadingLogo}
                      >
                        {uploadingLogo ? 'Subiendo...' : 'Subir Logo'}
                      </Button>
                    )}
                  </div>

                  {config.logo_url && (
                    <Button
                      type="button"
                      onClick={handleDeleteLogo}
                      variant="danger"
                      size="sm"
                    >
                      Eliminar logo actual
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Información de la empresa */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-4">Información de la Empresa</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Nombre Comercial"
                  name="company_name"
                  value={config.company_name}
                  onChange={handleChange}
                  required
                />
                
                <Input
                  label="Razón Social"
                  name="business_name"
                  value={config.business_name || ''}
                  onChange={handleChange}
                />
                
                <Input
                  label="NIT / Tax ID"
                  name="tax_id"
                  value={config.tax_id || ''}
                  onChange={handleChange}
                />
                
                <Input
                  label="Email"
                  type="email"
                  name="email"
                  value={config.email}
                  onChange={handleChange}
                  required
                />
                
                <Input
                  label="Teléfono"
                  name="phone"
                  value={config.phone || ''}
                  onChange={handleChange}
                />
                
                <Input
                  label="Sitio Web"
                  name="website"
                  value={config.website || ''}
                  onChange={handleChange}
                  placeholder="https://www.ejemplo.com"
                />
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Dirección
                  </label>
                  <textarea
                    name="address"
                    value={config.address || ''}
                    onChange={handleChange}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                {/* Color de marca: lo usan los PDF de factura, remisión y
                    cotización y las páginas que ve el cliente. */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Color de la marca</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={/^#[0-9a-f]{6}$/i.test(config.primary_color || '') ? config.primary_color : '#2563eb'}
                      onChange={(e) => setConfig(prev => ({ ...prev, primary_color: e.target.value }))}
                      className="h-10 w-14 cursor-pointer rounded border border-gray-300 bg-white p-1"
                      aria-label="Color de la marca"
                    />
                    <input
                      type="text"
                      value={config.primary_color || ''}
                      onChange={(e) => setConfig(prev => ({ ...prev, primary_color: e.target.value.trim() }))}
                      placeholder="#2563eb"
                      maxLength={7}
                      className="w-28 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-mono"
                    />
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    Se usa en el PDF de facturas, remisiones y cotizaciones y en las páginas que recibe el cliente. Si es muy claro, el PDF lo oscurece para que se lea.
                  </p>
                </div>
              </div>
            </div>
          </Card>
          </>
          )}

          {/* ============ FACTURACIÓN ============ */}
          {activeTab === 'facturacion' && (
          <>
          {/* Configuración de Facturas / PDF */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">Configuración de Facturas</h2>
              <p className="text-sm text-gray-500 mb-5">
                Estos textos aparecerán en el pie de cada factura, remisión o cotización generada.
              </p>
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Observaciones de pago
                    <span className="ml-2 text-xs text-gray-400 font-normal">(cuentas bancarias, instrucciones, etc.)</span>
                  </label>
                  <textarea
                    value={config.pdf_config?.payment_notes || ''}
                    onChange={(e) => setConfig(prev => ({ ...prev, pdf_config: { ...prev.pdf_config, payment_notes: e.target.value } }))}
                    rows={4}
                    placeholder={"Ej: Pagos a cuenta Bancolombia Ahorros Nro. 000-123456-78\nTitular: MI EMPRESA S.A.S.\nEnviar comprobante a: pagos@miempresa.com"}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-mono resize-y"
                  />
                  <p className="text-xs text-gray-400 mt-1">Puedes usar varias líneas. Se imprimen tal como las escribas.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Texto legal / pie de página
                    <span className="ml-2 text-xs text-gray-400 font-normal">(opcional)</span>
                  </label>
                  <textarea
                    value={config.pdf_config?.legal_note || ''}
                    onChange={(e) => setConfig(prev => ({ ...prev, pdf_config: { ...prev.pdf_config, legal_note: e.target.value } }))}
                    rows={2}
                    placeholder="Ej: Este documento se asimila a una Letra de Cambio según el Art. 774 del Código de Comercio."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm resize-y"
                  />
                  <p className="text-xs text-gray-400 mt-1">Se imprime como "Efectos legales" en las facturas (no en remisiones).</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Garantía
                    <span className="ml-2 text-xs text-gray-400 font-normal">(opcional)</span>
                  </label>
                  <textarea
                    value={config.pdf_config?.warranty_note || ''}
                    onChange={(e) => setConfig(prev => ({ ...prev, pdf_config: { ...prev.pdf_config, warranty_note: e.target.value } }))}
                    rows={2}
                    placeholder="Ej: 3 meses o 5.000 km en mano de obra. Repuestos con la garantía del fabricante."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm resize-y"
                  />
                  <p className="text-xs text-gray-400 mt-1">Aparece en facturas y remisiones, junto al monto en letras.</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Ocultar remisiones: el admin solo lo activa; una vez activo, solo
              el superadmin lo desactiva (y lo ve) desde su panel. */}
          {isAdmin && !remisionHidingLocked && (
            <Card>
              <div className="p-6">
                <h2 className="text-xl font-semibold mb-1">Visibilidad de remisiones</h2>
                <p className="text-sm text-gray-500 mb-5">
                  Oculta las remisiones a todos los usuarios de la empresa.
                </p>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex-1 mr-4">
                    <p className="font-medium text-gray-900 text-sm">Ocultar remisiones</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      No aparecen en el historial de ventas, el dashboard, los informes ni en la cartera o el historial
                      del cliente, tampoco para los administradores. Las órdenes de trabajo cerradas con remisión no
                      suman en los ingresos del taller. Siguen contando en inventario, contabilidad y caja, y quien crea
                      una remisión puede abrirla e imprimirla al terminarla.
                      <strong className="block mt-1 text-amber-700">
                        Al guardar se cierran todas las sesiones abiertas. Una vez activada, solo el superadministrador puede desactivarla.
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFeature('hide_remisiones_for_non_admin')}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
                      config.features?.hide_remisiones_for_non_admin ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      config.features?.hide_remisiones_for_non_admin ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>
              </div>
            </Card>
          )}

          {/* Mostrar/ocultar IVA discriminado en documentos de Ventas */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">IVA en documentos de venta</h2>
              <p className="text-sm text-gray-500 mb-5">
                Controla si el IVA se discrimina (Subtotal + IVA) o va incluido sin desglosar, por tipo de documento.
              </p>
              <div className="space-y-4">

                {/* Toggle: Ocultar IVA en remisiones */}
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex-1 mr-4">
                    <p className="font-medium text-gray-900 text-sm">Ocultar IVA en remisiones</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Las remisiones incluyen IVA internamente, pero no se muestra ni discrimina en pantalla ni en el PDF.
                      Útil para negocios que manejan remisiones sin desglose tributario.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFeature('hide_remision_tax')}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
                      config.features?.hide_remision_tax ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      config.features?.hide_remision_tax ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>

                {/* Toggle: Ocultar IVA en facturas */}
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex-1 mr-4">
                    <p className="font-medium text-gray-900 text-sm">Ocultar IVA en facturas</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Las facturas incluyen IVA internamente, pero no se muestra ni discrimina en pantalla ni en el PDF.
                      Útil para negocios que emiten facturas sin desglose tributario visible.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFeature('hide_invoice_tax')}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
                      config.features?.hide_invoice_tax ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      config.features?.hide_invoice_tax ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>

              </div>
            </div>
          </Card>

          {/* IVA en compras: discriminado (descontable) o al costo */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">IVA en compras</h2>
              <p className="text-sm text-gray-500 mb-5">
                Define si el IVA de las facturas de proveedor se discrimina o se lleva al costo de los productos.
              </p>
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex-1 mr-4">
                  <p className="font-medium text-gray-900 text-sm">No discriminar IVA en compras (IVA al costo)</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    El IVA pagado no se lleva a IVA descontable: se suma al costo de cada producto (kardex y costo promedio)
                    y el costo se digita con IVA incluido. Aplica a las compras que se creen desde ahora; las ya registradas no cambian.
                    Si la empresa no es responsable de IVA, el IVA ya va al costo aunque esta opción esté apagada.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFeature('purchase_iva_to_cost')}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
                    config.features?.purchase_iva_to_cost ? 'bg-blue-600' : 'bg-gray-300'
                  }`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    config.features?.purchase_iva_to_cost ? 'translate-x-6' : 'translate-x-1'
                  }`} />
                </button>
              </div>
            </div>
          </Card>

          {/* Facturar remisiones ya confirmadas */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">Facturación de remisiones</h2>
              <p className="text-sm text-gray-500 mb-5">
                Permite convertir remisiones ya confirmadas (incluso pagadas) en factura electrónica.
              </p>
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex-1 mr-4">
                  <p className="font-medium text-gray-900 text-sm">Permitir facturar remisiones</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Una remisión se puede convertir en factura, o varias del mismo cliente se pueden agrupar en una sola.
                    Solo aplica a remisiones del mes en curso. Requiere una resolución de facturación electrónica activa.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFeature('allow_remision_to_invoice')}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
                    config.features?.allow_remision_to_invoice ? 'bg-blue-600' : 'bg-gray-300'
                  }`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    config.features?.allow_remision_to_invoice ? 'translate-x-6' : 'translate-x-1'
                  }`} />
                </button>
              </div>
            </div>
          </Card>

          {/* Impresión de etiquetas (códigos de barras) */}
          <Card>
            <div className="p-6 flex items-center justify-between">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                  <Printer size={20} strokeWidth={2} />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Impresión de etiquetas</p>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Ajusta la impresión de códigos de barras a tu impresora y papel: tamaño de etiqueta, columnas del rollo u hoja
                    adhesiva, resolución y calibración.
                  </p>
                </div>
              </div>
              <Link
                  to="/settings/label-printing"
                  className="flex-shrink-0 ml-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  Configurar →
                </Link>
            </div>
          </Card>

          {/* Impresión POS (tirilla) */}
          <Card>
            <div className="p-6 flex items-center justify-between">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                  <Printer size={20} strokeWidth={2} />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Impresión POS (tirilla)</p>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Facturas, remisiones, recibos de pago y cierres de caja en impresora de tirilla de 58 u 80 mm, con impresión
                    automática. Se configura en cada equipo.
                  </p>
                </div>
              </div>
              <Link
                  to="/settings/pos-printing"
                  className="flex-shrink-0 ml-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  Configurar →
                </Link>
            </div>
          </Card>

          {/* Facturación Electrónica DIAN */}
          {canConfigureDian && <Card>
            <div className="p-6 flex items-center justify-between">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                  <Landmark size={20} strokeWidth={2} />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Facturación Electrónica DIAN</p>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Configura el envío de facturas electrónicas ante la DIAN: software ID, certificado digital,
                    resolución de numeración y set de pruebas.
                  </p>
                </div>
              </div>
              <Link
                  to="/dian/config"
                  className="flex-shrink-0 ml-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  Configurar →
                </Link>
            </div>
          </Card>}

          {/* Configuración de Impuestos */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">Configuración de Impuestos</h2>
              <p className="text-sm text-gray-500 mb-5">
                Define los impuestos y retenciones que aplica tu empresa. Se usan en facturas, notas crédito/débito y el XML de la DIAN.
              </p>
              <TaxConfigSection
                taxConfig={config.tax_config}
                onChange={(tax_config) => setConfig(prev => ({ ...prev, tax_config }))}
              />
            </div>
          </Card>
          </>
          )}

          {/* ============ VENTAS ============ */}
          {activeTab === 'ventas' && (
          <>
          {/* Campos del formulario de ventas */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">Campos del formulario de ventas</h2>
              <p className="text-sm text-gray-500 mb-5">
                Activa o desactiva campos según cómo trabaje tu negocio en ventas directas (fuera de una orden de trabajo).
              </p>
              <div className="space-y-4">

                {/* Toggle: Campo de vehículo y placa en ventas */}
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex-1 mr-4">
                    <p className="font-medium text-gray-900 text-sm">Habilitar campo de vehículo y placa en ventas</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Muestra los campos de placa del vehículo y kilometraje en el formulario de ventas.
                      Ideal para talleres mecánicos. Desactívalo si tu negocio no maneja vehículos en ventas directas.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFeature('vehicle_field_enabled')}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
                      config.features?.vehicle_field_enabled ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      config.features?.vehicle_field_enabled ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>

                {/* Toggle: Técnico en factura de venta directa */}
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex-1 mr-4">
                    <p className="font-medium text-gray-900 text-sm">Habilitar técnico en ventas directas</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Permite asignar un técnico a cada factura o remisión de venta, sin necesidad de pasar
                      por una orden de trabajo. Solo aparecen usuarios con rol "Técnico".
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFeature('technician_field_enabled')}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
                      config.features?.technician_field_enabled ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      config.features?.technician_field_enabled ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>

                {/* Toggle: Exigir caja abierta para cobrar (solo con Tesorería).
                    business_config.require_open_cash_session; sin definir = exigir. */}
                {hasTreasury && (() => {
                  const requireCash = config.business_config?.require_open_cash_session !== false;
                  return (
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex-1 mr-4">
                        <p className="font-medium text-gray-900 text-sm">Exigir caja abierta para cobrar</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Con esta opción activa, cualquier cobro, anticipo o devolución de dinero (en efectivo o
                          por otro medio) exige una caja abierta en la sede. Si la desactivas, se puede cobrar sin
                          caja abierta: si hay una caja abierta el pago queda en su cuadre; si no, no aparece en
                          ningún cierre de caja (sí en Flujo de Caja y en contabilidad).
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => setConfig(prev => ({
                          ...prev,
                          business_config: { ...prev.business_config, require_open_cash_session: !requireCash },
                        }))}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 disabled:opacity-50 ${
                          requireCash ? 'bg-blue-600' : 'bg-gray-300'
                        }`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          requireCash ? 'translate-x-6' : 'translate-x-1'
                        }`} />
                      </button>
                    </div>
                  );
                })()}

              </div>
            </div>
          </Card>
          </>
          )}

          {/* ============ COTIZACIONES ============ */}
          {activeTab === 'cotizaciones' && (() => {
            const pdf = config.pdf_config || {};
            const setPdf = (key, value) => setConfig(prev => ({ ...prev, pdf_config: { ...prev.pdf_config, [key]: value } }));
            const days = parseInt(pdf.quote_validity_days, 10) || DEFAULT_QUOTE_VALIDITY_DAYS;
            const sampleUntil = new Date();
            sampleUntil.setDate(sampleUntil.getDate() + days);
            const previewTerms = [
              `Oferta válida hasta el ${sampleUntil.toLocaleDateString('es-CO')}.`,
              pdf.quote_terms?.trim() || DEFAULT_QUOTE_TERMS,
              pdf.payment_notes?.trim(),
            ].filter(Boolean).join('\n\n');
            return (
          <>
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">Vigencia</h2>
              <p className="text-sm text-gray-500 mb-5">
                Días que una cotización nueva queda vigente. Se puede cambiar en cada cotización; vencida, el
                cliente ya no puede aprobarla desde el enlace.
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={pdf.quote_validity_days ?? ''}
                  onChange={(e) => setPdf('quote_validity_days', e.target.value)}
                  placeholder={String(DEFAULT_QUOTE_VALIDITY_DAYS)}
                  className="w-28 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                />
                <span className="text-sm text-gray-600">días desde la fecha de emisión</span>
              </div>
              <p className="text-xs text-gray-400 mt-1">Vacío = {DEFAULT_QUOTE_VALIDITY_DAYS} días. Entre 1 y 365.</p>
            </div>
          </Card>

          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">Condiciones comerciales</h2>
              <p className="text-sm text-gray-500 mb-5">
                Aparecen en el PDF de la cotización y en el enlace que recibe el cliente: forma de pago, tiempos de
                entrega, garantía, anticipo, etc.
              </p>
              <textarea
                value={pdf.quote_terms || ''}
                onChange={(e) => setPdf('quote_terms', e.target.value)}
                rows={6}
                placeholder={"Ej: Forma de pago: 50% de anticipo y saldo contra entrega.\nTiempo de entrega: 3 días hábiles después de la aprobación.\nGarantía: 3 meses en mano de obra.\nPrecios incluyen IVA."}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm resize-y"
              />
              <p className="text-xs text-gray-400 mt-1">
                Puedes usar varias líneas. Si lo dejas vacío, el PDF usa un texto genérico. Las observaciones de
                pago (pestaña Facturación) también se agregan en la cotización.
              </p>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">Así se verá en el PDF</p>
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: config.primary_color || '#1e3a8a' }}>Condiciones comerciales</p>
                  <p className="text-sm text-gray-700 whitespace-pre-line">{previewTerms}</p>
                </div>
              </div>
            </div>
          </Card>
          </>
            );
          })()}

          {/* ============ TALLER ============ */}
          {activeTab === 'taller' && (
          <>
          {/* IVA en órdenes de trabajo */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">IVA en órdenes de trabajo</h2>
              <p className="text-sm text-gray-500 mb-5">
                Configuración propia del Taller, independiente del IVA de remisiones/facturas de Ventas.
              </p>
              <div className="space-y-4">

                {/* Toggle: Ocultar IVA en órdenes de trabajo (Taller) — config
                    independiente de la de remisiones de Ventas, para que
                    cambiar una no afecte la otra sin querer. */}
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex-1 mr-4">
                    <p className="font-medium text-gray-900 text-sm">Ocultar IVA en órdenes de trabajo</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Aplica a la vista interna de la OT, al enlace público que ve el cliente y al PDF de la OT:
                      no se discrimina Subtotal/IVA, solo el total (IVA incluido).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFeature('hide_workorder_tax')}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${
                      config.features?.hide_workorder_tax ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      config.features?.hide_workorder_tax ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>

              </div>
            </div>
          </Card>

          {/* Taller — Bahías por sede + enlace de la pantalla del TV (guarda al instante) */}
          {hasWorkshop && <WorkshopBaysSettings canEdit={canEdit} />}
          {hasWorkshop && <WorkOrderTypesSettings canEdit={canEdit} />}

          {/* Taller — Tipos de vehículo que atiende (tipo de establecimiento) */}
          <VehicleTypesSettings
            businessConfig={config.business_config}
            onChange={(types) => setConfig(prev => ({
              ...prev,
              business_config: { ...prev.business_config, vehicle_types: types },
            }))}
          />

          {/* Taller — Facturar la OT en un solo paso (business_config.workshop_quick_invoice) */}
          {hasWorkshop && (
            <Card>
              <div className="p-6 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold mb-1">Facturar OT en un solo paso</h2>
                  <p className="text-sm text-gray-500">
                    Muestra el botón <strong>Facturar ya</strong> en las OT recibidas, en proceso o en espera: la OT pasa a Listo y
                    se genera la factura o remisión de una vez, sin cambiar de estado a mano. Útil para servicios rápidos.
                    La OT no debe tener ítems pendientes de aprobación del cliente.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setConfig(prev => ({
                    ...prev,
                    business_config: { ...prev.business_config, workshop_quick_invoice: !prev.business_config?.workshop_quick_invoice },
                  }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 disabled:opacity-50 ${
                    config.business_config?.workshop_quick_invoice ? 'bg-blue-600' : 'bg-gray-300'
                  }`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    config.business_config?.workshop_quick_invoice ? 'translate-x-6' : 'translate-x-1'
                  }`} />
                </button>
              </div>
            </Card>
          )}

          {/* Taller — Orden de servicio impresa (condiciones, desprendible, retiro) */}
          {hasWorkshop && (
            <ServiceOrderPrintSettings
              businessConfig={config.business_config}
              onChange={(value) => setConfig(prev => ({
                ...prev,
                business_config: { ...prev.business_config, service_order_print: value },
              }))}
            />
          )}

          {/* Taller — Recordatorios de SOAT y técnico-mecánica */}
          <VehicleReminderSettings
            businessConfig={config.business_config}
            onChange={(value) => setConfig(prev => ({
              ...prev,
              business_config: { ...prev.business_config, vehicle_reminders: value },
            }))}
          />

          {/* Taller — Costo estimado de mano de obra */}
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">Costo de Mano de Obra</h2>
              <p className="text-sm text-gray-500 mb-5">
                Los técnicos cobran comisión variable, y esa comisión solo se conoce con certeza
                cuando la orden de trabajo ya fue liquidada. Mientras tanto, los reportes de
                Ganancia, Rentabilidad y Margen por OT usan este porcentaje estimado sobre el
                ingreso de mano de obra para aproximar el costo real. Una vez liquidada la
                comisión, el reporte usa el valor real en su lugar.
              </p>
              <div className="max-w-xs">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  % estimado de costo de mano de obra
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={config.business_config?.default_labor_cost_percentage ?? 40}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const value = raw === '' ? '' : Math.min(100, Math.max(0, parseFloat(raw)));
                      setConfig(prev => ({
                        ...prev,
                        business_config: { ...prev.business_config, default_labor_cost_percentage: value }
                      }));
                    }}
                    className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
                </div>
              </div>
            </div>
          </Card>
          </>
          )}

          {/* ============ INVENTARIO ============ */}
          {activeTab === 'inventario' && (
          <Card>
            <div className="p-6">
              <h2 className="text-xl font-semibold mb-1">Alertas de costo de compra</h2>
              <p className="text-sm text-gray-500 mb-5">
                Al recibir una compra o registrar una compra rápida, Pitbox compara el nuevo costo con el último
                costo de compra del producto. Si cambia más de este porcentaje (hacia arriba o hacia abajo), crea
                una alerta en Alertas de Stock → Costo y precio. Con 0 no se generan alertas por variación; las de
                precio retenido (cuando el precio de venta por margen quedaría por debajo del actual) se generan siempre.
              </p>
              <div className="max-w-xs">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Variación de costo que genera alerta
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={config.business_config?.cost_variation_alert_pct ?? 10}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const value = raw === '' ? '' : Math.min(100, Math.max(0, parseFloat(raw)));
                      setConfig(prev => ({
                        ...prev,
                        business_config: { ...prev.business_config, cost_variation_alert_pct: value }
                      }));
                    }}
                    className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
                </div>
              </div>
            </div>
          </Card>
          )}

          {/* ============ DATOS PERSONALES (habeas data / ingreso) ============ */}
          {activeTab === 'datos' && (
            <ConsentSettingsTab
              businessConfig={config.business_config}
              onChange={(key, value) => setConfig(prev => ({
                ...prev,
                business_config: { ...prev.business_config, [key]: value },
              }))}
            />
          )}

          </fieldset>

          {/* Botones de acción — siempre visibles, sin importar la pestaña
              activa: el submit manda config completo (todas las pestañas),
              así que Guardar Cambios funciona igual desde cualquiera.
              Ocultos en solo lectura. */}
          {canEdit && (
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={loadConfig}
            >
              Cancelar
            </Button>
            
            <Button
              type="submit"
              disabled={saving}
              loading={saving}
            >
              Guardar Cambios
            </Button>
          </div>
          )}
        </form>
      </div>
    </Layout>
  );
};

export default TenantSettingsPage;