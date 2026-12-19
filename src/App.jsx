import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect, lazy, Suspense } from 'react';
import LoginPage from './pages/auth/LoginPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import WorkOrderPublicPage from './pages/workshop/WorkOrderPublicPage';
import SeguimientoPublicoPage from './pages/ensambladora/SeguimientoPublicoPage';
import QuotePublicPage from './pages/sales/QuotePublicPage';
import ConsentPublicPage from './pages/legal/ConsentPublicPage';
import OrderListPublicPage from './pages/order-lists/OrderListPublicPage';
import ApprovalPublicPage from './pages/approvals/ApprovalPublicPage';
import Loading from './components/common/Loading';
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'));
const ProductsPage = lazy(() => import('./pages/products/ProductsPage'));
const ProductDetailPage = lazy(() => import('./pages/products/ProductDetailPage'));
const CategoriesPage = lazy(() => import('./pages/categories/CategoriesPage'));
const CombosPage = lazy(() => import('./pages/combos/CombosPage'));
const SuppliersPage = lazy(() => import('./pages/suppliers/SuppliersPage'));
const PurchasesPage = lazy(() => import('./pages/purchases/PurchasesPage'));
const PurchaseFormPage = lazy(() => import('./pages/purchases/PurchaseFormPage'));
const PurchaseDetailPage = lazy(() => import('./pages/purchases/PurchaseDetailPage'));
const DianDocumentsPage = lazy(() => import('./pages/purchases/DianDocumentsPage'));
const AdjustmentsPage = lazy(() => import('./pages/adjustments/AdjustmentsPage'));
const AdjustmentFormPage = lazy(() => import('./pages/adjustments/AdjustmentFormPage'));
const AdjustmentDetailPage = lazy(() => import('./pages/adjustments/AdjustmentDetailPage'));
const PhysicalCountsPage = lazy(() => import('./pages/inventory/PhysicalCountsPage'));
const PhysicalCountPage = lazy(() => import('./pages/inventory/PhysicalCountPage'));
const PhysicalCountDetailPage = lazy(() => import('./pages/inventory/PhysicalCountDetailPage'));
const PhysicalCountLivePage = lazy(() => import('./pages/inventory/PhysicalCountLivePage'));
const MovementsPage = lazy(() => import('./pages/movements/MovementsPage'));
const FiscalReportsPage = lazy(() => import('./pages/reports/FiscalReportsPage'));
const KardexPage = lazy(() => import('./pages/inventory/KardexPage'));
const StockAlertsPage = lazy(() => import('./pages/stock-alerts/StockAlertsPage'));
const OrderListsPage = lazy(() => import('./pages/order-lists/OrderListsPage'));
const OrderListDetailPage = lazy(() => import('./pages/order-lists/OrderListDetailPage'));
const ProjectsPage = lazy(() => import('./pages/projects/ProjectsPage'));
const OphthalmicHomePage = lazy(() => import('./pages/ophthalmic/OphthalmicHomePage'));
const OphthalmicSettingsPage = lazy(() => import('./pages/ophthalmic/OphthalmicSettingsPage'));
const OphthalmicTemplateEditorPage = lazy(() => import('./pages/ophthalmic/OphthalmicTemplateEditorPage'));
const OphthalmicRdaPage = lazy(() => import('./pages/ophthalmic/OphthalmicRdaPage'));
const PublicBookingPage = lazy(() => import('./pages/ophthalmic/PublicBookingPage'));
const PublicBookingStatusPage = lazy(() => import('./pages/ophthalmic/PublicBookingStatusPage'));
const OphthalmicPatientsPage = lazy(() => import('./pages/ophthalmic/OphthalmicPatientsPage'));
const OphthalmicPatientPage = lazy(() => import('./pages/ophthalmic/OphthalmicPatientPage'));
const OphthalmicAgendaPage = lazy(() => import('./pages/ophthalmic/OphthalmicAgendaPage'));
const OphthalmicEncounterPage = lazy(() => import('./pages/ophthalmic/OphthalmicEncounterPage'));
const OphthalmicChargesPage = lazy(() => import('./pages/ophthalmic/OphthalmicChargesPage'));
const OpticalOrdersPage = lazy(() => import('./pages/optical/OpticalOrdersPage'));
const OpticalOrderPage = lazy(() => import('./pages/optical/OpticalOrderPage'));
const OpticalCatalogPage = lazy(() => import('./pages/optical/OpticalCatalogPage'));
const OpticalLabsPage = lazy(() => import('./pages/optical/OpticalLabsPage'));
const OpticalIncidentsPage = lazy(() => import('./pages/optical/OpticalIncidentsPage'));
const OpticalIncidentPage = lazy(() => import('./pages/optical/OpticalIncidentPage'));
const OpticalTrackingPage = lazy(() => import('./pages/optical/OpticalTrackingPage'));
const OphthalmicRemindersPage = lazy(() => import('./pages/ophthalmic/OphthalmicRemindersPage'));
const OphthalmicRipsPage = lazy(() => import('./pages/ophthalmic/OphthalmicRipsPage'));
const OphthalmicRipsInvoicePage = lazy(() => import('./pages/ophthalmic/OphthalmicRipsInvoicePage'));
const OphthalmicPayersPage = lazy(() => import('./pages/ophthalmic/OphthalmicPayersPage'));
const TenantRolePermissionsPage = lazy(() => import('./pages/settings/TenantRolePermissionsPage'));
const ApprovalsPage = lazy(() => import('./pages/approvals/ApprovalsPage'));
const ApprovalRulesPage = lazy(() => import('./pages/settings/ApprovalRulesPage'));
const PaymentBatchesPage = lazy(() => import('./pages/finance/PaymentBatchesPage'));
const PaymentBatchDetailPage = lazy(() => import('./pages/finance/PaymentBatchDetailPage'));
const ProjectDetailPage = lazy(() => import('./pages/projects/ProjectDetailPage'));
const WorkHoursPage = lazy(() => import('./pages/projects/WorkHoursPage'));
const MaintenancePage = lazy(() => import('./pages/projects/MaintenancePage'));
const MaintenanceInstallationPage = lazy(() => import('./pages/projects/MaintenanceInstallationPage'));
const ToolsPage = lazy(() => import('./pages/tools/ToolsPage'));
const ToolDetailPage = lazy(() => import('./pages/tools/ToolDetailPage'));
const SolarStudiesPage = lazy(() => import('./pages/solar/SolarStudiesPage'));
const SolarStudyPage = lazy(() => import('./pages/solar/SolarStudyPage'));
const SolarSettingsPage = lazy(() => import('./pages/solar/SolarSettingsPage'));
const SolarLeadsPage = lazy(() => import('./pages/solar/SolarLeadsPage'));
const SolarSimulatorPage = lazy(() => import('./pages/solar/SolarSimulatorPage'));
const PriceAdjustmentsPage = lazy(() => import('./pages/price-adjustments/PriceAdjustmentsPage'));
const PayableAlertsPage = lazy(() => import('./pages/payable-alerts/PayableAlertsPage'));
const UsersPage = lazy(() => import('./pages/users/UsersPage'));
const UserForm = lazy(() => import('./pages/users/UserForm'));
const SalesPage = lazy(() => import('./pages/sales/SalesPage'));
const RecurringInvoicesPage = lazy(() => import('./pages/sales/RecurringInvoicesPage'));
const PendingBillingPage = lazy(() => import('./pages/sales/PendingBillingPage'));
const SalesReportPage = lazy(() => import('./pages/sales/SalesReportPage'));
const SellerCommissionsPage = lazy(() => import('./pages/sales/SellerCommissionsPage'));
const QuotesPage = lazy(() => import('./pages/sales/QuotesPage'));
const SaleFormPage = lazy(() => import('./pages/sales/SaleFormPage'));
const SaleDetailPage = lazy(() => import('./pages/sales/SaleDetailPage'));
const AccountsReceivablePage = lazy(() => import('./pages/sales/AccountsReceivablePage'));
const CustomerAdvancesPage = lazy(() => import('./pages/finance/CustomerAdvancesPage'));
const CustomerAdvanceAlertsPage = lazy(() => import('./pages/customer-advance-alerts/CustomerAdvanceAlertsPage'));
const AccountsPayablePage = lazy(() => import('./pages/finance/AccountsPayablePage'));
const ExpensesPage = lazy(() => import('./pages/finance/ExpensesPage'));
const SupportDocumentsPage = lazy(() => import('./pages/finance/SupportDocumentsPage'));
const CashFlowPage = lazy(() => import('./pages/finance/CashFlowPage'));
const CashSessionsPage = lazy(() => import('./pages/finance/CashSessionsPage'));
const ReceiptsPage = lazy(() => import('./pages/finance/ReceiptsPage'));
const ChartOfAccountsPage = lazy(() => import('./pages/accounting/ChartOfAccountsPage'));
const JournalEntriesPage = lazy(() => import('./pages/accounting/JournalEntriesPage'));
const AccountMappingsPage = lazy(() => import('./pages/accounting/AccountMappingsPage'));
const AccountMigrationsPage = lazy(() => import('./pages/accounting/AccountMigrationsPage'));
const IcaPage = lazy(() => import('./pages/accounting/IcaPage'));
const Simple2593Page = lazy(() => import('./pages/accounting/Simple2593Page'));
const DeferredRevenuesPage = lazy(() => import('./pages/accounting/DeferredRevenuesPage'));
const IvaProrrateoPage = lazy(() => import('./pages/accounting/IvaProrrateoPage'));
const FinancialReportsPage = lazy(() => import('./pages/accounting/FinancialReportsPage'));
const NiifStatementsPage = lazy(() => import('./pages/accounting/NiifStatementsPage'));
const NiifMeasurementsPage = lazy(() => import('./pages/accounting/NiifMeasurementsPage'));
const FiscalReconciliationPage = lazy(() => import('./pages/accounting/FiscalReconciliationPage'));
const FiscalPeriodsPage = lazy(() => import('./pages/accounting/FiscalPeriodsPage'));
const AccountingHealthPage = lazy(() => import('./pages/accounting/AccountingHealthPage'));
const OpeningBalancesPage = lazy(() => import('./pages/accounting/OpeningBalancesPage'));
const FixedAssetsPage = lazy(() => import('./pages/accounting/FixedAssetsPage'));
const FixedAssetDetailPage = lazy(() => import('./pages/accounting/FixedAssetDetailPage'));
const LoansPage = lazy(() => import('./pages/accounting/LoansPage'));
const LoanDetailPage = lazy(() => import('./pages/accounting/LoanDetailPage'));
const BankAccountsPage = lazy(() => import('./pages/accounting/BankAccountsPage'));
const ThirdPartySetupPage = lazy(() => import('./pages/accounting/ThirdPartySetupPage'));
const RoundingAdjustmentsPage = lazy(() => import('./pages/accounting/RoundingAdjustmentsPage'));
const ExogenaPage = lazy(() => import('./pages/accounting/ExogenaPage'));
const TaxClassificationPage = lazy(() => import('./pages/accounting/TaxClassificationPage'));
const BankReconciliationPage = lazy(() => import('./pages/accounting/BankReconciliationPage'));
// Lazy: son las únicas páginas dentro del alcance de la PWA "Taller" instalada
// (offline + precache del Service Worker, ver frontend/src/pwa/sw.js). El resto
// del módulo workshop (reportes, productividad, comisiones) sigue siendo eager.
const WorkOrdersPage = lazy(() => import('./pages/workshop/WorkOrdersPage'));
const WorkOrderFormPage = lazy(() => import('./pages/workshop/WorkOrderFormPage'));
const WorkOrderDetailPage = lazy(() => import('./pages/workshop/WorkOrderDetailPage'));
const VehiclesPage = lazy(() => import('./pages/workshop/VehiclesPage'));
const VehicleDetailPage = lazy(() => import('./pages/workshop/VehicleDetailPage'));
const InspectionsPage = lazy(() => import('./pages/workshop/InspectionsPage'));
const InspectionDetailPage = lazy(() => import('./pages/workshop/InspectionDetailPage'));
const InspectionTemplatesPage = lazy(() => import('./pages/workshop/InspectionTemplatesPage'));
const InspectionVerifyPage = lazy(() => import('./pages/workshop/InspectionVerifyPage'));
const ScannerPage = lazy(() => import('./pages/workshop/ScannerPage'));
// Módulo Ensambladora (Fase 1 — consulta de vehículos vs el Core)
const VinSearchPage = lazy(() => import('./pages/ensambladora/VinSearchPage'));
const VehiculoDetailPage = lazy(() => import('./pages/ensambladora/VehiculoDetailPage'));
const VentaFormPage = lazy(() => import('./pages/ensambladora/VentaFormPage'));
const AlistamientoFormPage = lazy(() => import('./pages/ensambladora/AlistamientoFormPage'));
const EntregaFormPage = lazy(() => import('./pages/ensambladora/EntregaFormPage'));
// Fase 4 — garantías
const GarantiaFormPage = lazy(() => import('./pages/ensambladora/GarantiaFormPage'));
const GarantiaReenviarPage = lazy(() => import('./pages/ensambladora/GarantiaReenviarPage'));
// Fase 3 — revisiones periódicas
const AgendaRevisionesPage = lazy(() => import('./pages/ensambladora/AgendaRevisionesPage'));
const RevisionFormPage = lazy(() => import('./pages/ensambladora/RevisionFormPage'));
// Fase 5 — tarifario y liquidaciones
const LiquidacionesPage = lazy(() => import('./pages/ensambladora/LiquidacionesPage'));
const GarantiasPage = lazy(() => import('./pages/ensambladora/GarantiasPage'));
const LiquidacionDetailPage = lazy(() => import('./pages/ensambladora/LiquidacionDetailPage'));
// Fase 7 — técnicos/asesores
const TecnicosPage = lazy(() => import('./pages/ensambladora/TecnicosPage'));
// Cotización de moto no vendida
const CotizarPage = lazy(() => import('./pages/ensambladora/CotizarPage'));
// Fase 8 — panel de monitoreo de sincronización
const SyncMonitorPage = lazy(() => import('./pages/ensambladora/SyncMonitorPage'));
const AuditoriaPage = lazy(() => import('./pages/ensambladora/AuditoriaPage'));
const TechnicianProductivityPage = lazy(() => import('./pages/workshop/productivity/TechnicianProductivityPage'));
const CommissionSettlementsPage = lazy(() => import('./pages/workshop/commissions/CommissionSettlementsPage'));
const CommissionSettlementDetailPage = lazy(() => import('./pages/workshop/commissions/CommissionSettlementDetailPage'));
const CommissionProductsReportPage = lazy(() => import('./pages/workshop/commissions/CommissionProductsReportPage'));
const CommissionCategoriesPage = lazy(() => import('./pages/workshop/commissions/CommissionCategoriesPage'));
const DiagramPointsEditorPage = lazy(() => import('./pages/workshop/DiagramPointsEditorPage'));
const DiagramLibraryPage = lazy(() => import('./pages/workshop/DiagramLibraryPage'));
const WorkshopReportPage = lazy(() => import('./pages/workshop/WorkshopReportPage'));
const AppointmentsPage = lazy(() => import('./pages/workshop/AppointmentsPage'));
const AppointmentSettingsPage = lazy(() => import('./pages/workshop/AppointmentSettingsPage'));
import PublicAppointmentPage from './pages/workshop/PublicAppointmentPage';
const WorkshopDisplayPage = lazy(() => import('./pages/workshop/WorkshopDisplayPage'));
const WorkshopBoardPage = lazy(() => import('./pages/workshop/WorkshopBoardPage'));
import VehiclePortalPage from './pages/workshop/VehiclePortalPage';
const MaintenanceTypesPage = lazy(() => import('./pages/workshop/MaintenanceTypesPage'));
const LaborTimesPage = lazy(() => import('./pages/workshop/LaborTimesPage'));
const ImpulsaInboxPage = lazy(() => import('./pages/workshop/ImpulsaInboxPage'));
const CustomersPage = lazy(() => import('./pages/customers/CustomersPage'));
const CustomerDetailPage = lazy(() => import('./pages/crm/CustomerDetailPage'));
const PipelinePage = lazy(() => import('./pages/crm/PipelinePage'));
const FollowUpsPage = lazy(() => import('./pages/crm/FollowUpsPage'));
const CrmDashboardPage = lazy(() => import('./pages/crm/CrmDashboardPage'));
const WhatsAppInboxPage = lazy(() => import('./pages/crm/WhatsAppInboxPage'));
const MetaIntegrationSettingsPage = lazy(() => import('./pages/crm/MetaIntegrationSettingsPage'));
const RewardsPage = lazy(() => import('./pages/crm/RewardsPage'));
const CrmSettingsPage = lazy(() => import('./pages/crm/CrmSettingsPage'));
const WarehousesPage = lazy(() => import('./pages/warehouses/WarehousesPage'));
const BranchesPage = lazy(() => import('./pages/branches/BranchesPage'));
import NoBranchAssignedPage from './pages/branches/NoBranchAssignedPage';
const TenantSettingsPage = lazy(() => import('./pages/settings/TenantSettingsPage'));
const LabelPrintingSettingsPage = lazy(() => import('./pages/settings/LabelPrintingSettingsPage'));
const PosPrintingSettingsPage = lazy(() => import('./pages/settings/PosPrintingSettingsPage'));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage'));
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'));
const NexaApprovalsPage = lazy(() => import('./pages/nexa/NexaApprovalsPage'));

// Módulo Nómina Electrónica
const EmployeesPage = lazy(() => import('./pages/payroll/EmployeesPage'));
const ContractAlertsPage = lazy(() => import('./pages/payroll/ContractAlertsPage'));
const VacationBookPage = lazy(() => import('./pages/payroll/VacationBookPage'));
const PayrollOpeningBalancesPage = lazy(() => import('./pages/payroll/PayrollOpeningBalancesPage'));
const VacationPaymentsPage = lazy(() => import('./pages/payroll/VacationPaymentsPage'));
const PayrollConceptsPage = lazy(() => import('./pages/payroll/PayrollConceptsPage'));
const PayrollPeriodsPage = lazy(() => import('./pages/payroll/PayrollPeriodsPage'));
const PayrollPeriodDetailPage = lazy(() => import('./pages/payroll/PayrollPeriodDetailPage'));
const PayrollDocumentsPage = lazy(() => import('./pages/payroll/PayrollDocumentsPage'));
const PayrollDocumentDetailPage = lazy(() => import('./pages/payroll/PayrollDocumentDetailPage'));
const PayrollCertificatesPage = lazy(() => import('./pages/payroll/PayrollCertificatesPage'));
const EmployeeTerminationPage = lazy(() => import('./pages/payroll/EmployeeTerminationPage'));
const PayrollCostsDashboardPage = lazy(() => import('./pages/payroll/PayrollCostsDashboardPage'));
const PayrollPilaPage = lazy(() => import('./pages/payroll/PayrollPilaPage'));
const PayrollSettingsPage = lazy(() => import('./pages/payroll/PayrollSettingsPage'));

// Movimientos Avanzados
const CustomerReturnsPage = lazy(() => import('./pages/sales/CustomerReturnsPage'));
const CustomerReturnFormPage = lazy(() => import('./pages/sales/CustomerReturnFormPage'));
const CustomerReturnDetailPage = lazy(() => import('./pages/sales/CustomerReturnDetailPage'));
const SupplierReturnsPage = lazy(() => import('./pages/inventory/SupplierReturnsPage'));
const SupplierReturnFormPage = lazy(() => import('./pages/inventory/SupplierReturnFormPage'));
const SupplierReturnDetailPage = lazy(() => import('./pages/inventory/SupplierReturnDetailPage'));
const TransfersPage = lazy(() => import('./pages/inventory/TransfersPage'));
const TransferFormPage = lazy(() => import('./pages/inventory/TransferFormPage'));
const TransferReceivePage = lazy(() => import('./pages/inventory/TransferReceivePage'));
const TransferDetailPage = lazy(() => import('./pages/inventory/TransferDetailPage'));
const InternalConsumptionsPage = lazy(() => import('./pages/inventory/InternalConsumptionsPage'));
const InternalConsumptionFormPage = lazy(() => import('./pages/inventory/InternalConsumptionFormPage'));
const InternalConsumptionDetailPage = lazy(() => import('./pages/inventory/InternalConsumptionDetailPage'));

// Super Admin
import SuperAdminLayout from './components/layout/SuperAdminLayout';
const SuperAdminDashboard = lazy(() => import('./pages/superadmin/Dashboard'));
const TenantsList = lazy(() => import('./pages/superadmin/TenantsList'));
const TenantForm = lazy(() => import('./pages/superadmin/TenantForm'));
const TenantDetail = lazy(() => import('./pages/superadmin/TenantDetail'));
const TenantUsers = lazy(() => import('./pages/superadmin/TenantUsers'));
const Analytics = lazy(() => import('./pages/superadmin/Analytics'));
const RolePermissionsPage = lazy(() => import('./pages/superadmin/RolePermissionsPage'));
const PlatformUsers = lazy(() => import('./pages/superadmin/PlatformUsers'));
const SubscriptionPlansManagement = lazy(() => import('./pages/superadmin/SubscriptionPlansManagement'));
const SuperAdminSubscriptionsList = lazy(() => import('./pages/superadmin/SuperAdminSubscriptionsList'));
const SubscriptionInvoicesManagement = lazy(() => import('./pages/superadmin/SubscriptionInvoicesManagement'));
const SubscriptionManagement = lazy(() => import('./pages/superadmin/SubscriptionManagement'));
const SuperAdminMercadoPagoConfig = lazy(() => import('./pages/superadmin/SuperAdminMercadoPagoConfig'));
const SuperAdminNcfConfig = lazy(() => import('./pages/superadmin/SuperAdminNcfConfig'));
const SuperAdminMetaConfig = lazy(() => import('./pages/superadmin/SuperAdminMetaConfig'));
const SuperAdminEnsambladoraConfig = lazy(() => import('./pages/superadmin/SuperAdminEnsambladoraConfig'));
const SuperAdminImpulsaConfig = lazy(() => import('./pages/superadmin/SuperAdminImpulsaConfig'));
const TenantMigrationStatus = lazy(() => import('./pages/superadmin/TenantMigrationStatus'));
const AnnouncementsManagement = lazy(() => import('./pages/superadmin/AnnouncementsManagement'));
const BlogManagement = lazy(() => import('./pages/superadmin/BlogManagement'));
const BlogPostForm = lazy(() => import('./pages/superadmin/BlogPostForm'));
const BlogListPage = lazy(() => import('./pages/BlogListPage'));
const BlogPostPage = lazy(() => import('./pages/BlogPostPage'));
import AnnouncementsModal from './components/common/AnnouncementsModal';

// ✅ DIAN — Facturación Electrónica
const DianConfigPage = lazy(() => import('./pages/dian/DianConfigPage'));
const DianEventsPage = lazy(() => import('./pages/dian/DianEventsPage'));

// Soporte — Cliente
const ManualsHub = lazy(() => import('./pages/support/manuals/ManualsHub'));
const ManualReader = lazy(() => import('./pages/support/manuals/ManualReader'));
const MyTickets = lazy(() => import('./pages/support/MyTickets'));
const TicketDetail = lazy(() => import('./pages/support/TicketDetail'));
const CreateTicket = lazy(() => import('./pages/support/CreateTicket'));

// Soporte — SuperAdmin
const SupportInbox = lazy(() => import('./pages/superadmin/support/SupportInbox'));
const SupportTicketDetail = lazy(() => import('./pages/superadmin/support/SupportTicketDetail'));
const SupportAnalytics = lazy(() => import('./pages/superadmin/support/SupportAnalytics'));
const RemoteSessionsHistory = lazy(() => import('./pages/superadmin/support/RemoteSessionsHistory'));

// Auth / Session
import SessionMonitor from './components/auth/SessionMonitor';
import { Toaster } from 'react-hot-toast';
import DialogHost from './components/common/DialogHost';
import PrivateRoute from './components/auth/PrivateRoute';
import useAuthStore from './store/authStore';
import useTenantStore from './store/tenantStore';
import SessionKeepAlive from './components/SessionKeepAlive';
import RemoteSessionNotifier from './components/common/RemoteSessionNotifier';
import PwaBootstrap from './pwa/PwaBootstrap';
import InstallPrompt from './pwa/components/InstallPrompt';
import ImpersonationBanner from './components/common/ImpersonationBanner';
import { ROLES, ROUTES } from './utils/constants';
import { getPlatformAccess, getPlatformHome } from './utils/platformAccess';
import { MANAGEMENT_ROLES } from './hooks/useIsManagement';

// El landing ya no es parte de la SPA: es una página estática propia (index.html,
// ver src/landing/). Cuando un usuario sin sesión llega a "/" dentro de la SPA
// (p. ej. tras cerrar sesión), se hace una carga completa para que el servidor
// entregue el landing. La marca en sessionStorage evita un bucle si algún
// servidor respondiera la SPA en "/" (en ese caso se manda a /login).
function LandingRedirect() {
  const loop = (() => {
    try { return Date.now() - Number(sessionStorage.getItem('landing_redirect_at') || 0) < 5000; }
    catch { return false; }
  })();
  useEffect(() => {
    if (loop) return;
    try { sessionStorage.setItem('landing_redirect_at', String(Date.now())); } catch { /* noop */ }
    window.location.replace('/');
  }, [loop]);
  return loop ? <Navigate to={ROUTES.LOGIN} replace /> : <Loading fullScreen />;
}

// Redirigir según rol
function RoleBasedRedirect() {
  const { user, isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <LandingRedirect />;
  const platformHome = getPlatformHome(user);
  if (platformHome) return <Navigate to={platformHome} replace />;
  return <Navigate to={ROUTES.DASHBOARD} replace />;
}

// /settings/whatsapp ahora es la pestaña WhatsApp de Configuración; conserva
// los parámetros (ej. ?connected=1 del callback de Meta).
function WhatsAppSettingsRedirect() {
  const params = new URLSearchParams(useLocation().search);
  params.set('tab', 'whatsapp');
  return <Navigate to={`/settings?${params}`} replace />;
}

function SuperAdminRoute({ children, roles }) {
  const { user, isAuthenticated } = useAuthStore();
  const allowed = roles || [ROLES.SUPER_ADMIN];
  if (!isAuthenticated) return <Navigate to={ROUTES.LOGIN} replace />;
  if (!allowed.includes(user?.role)) return <Navigate to={getPlatformHome(user) || ROUTES.DASHBOARD} replace />;
  return children;
}

// Pantallas solo del owner (usuarios de plataforma) -- utils/platformAccess.js.
function OwnerRoute({ children }) {
  const user = useAuthStore((s) => s.user);
  if (!getPlatformAccess(user).isOwner) return <Navigate to={getPlatformHome(user) || ROUTES.SUPERADMIN_DASHBOARD} replace />;
  return children;
}

// `module` es opcional: la key del catálogo de módulos (backend/src/config/modules.catalog.js)
// que protege esta ruta. Si el tenant no la tiene habilitada, se bloquea el acceso directo
// por URL en vez de dejar que la página dispare un 403 al pedir datos a la API.
// `roles` es opcional: lista de roles de USUARIO (no de módulo) permitidos — mismo criterio
// que ya aplica el backend en server.js para /api/accounting. Sin esto, un vendedor podía
// entrar a /accounting/* escribiendo la URL directamente y ver la pantalla vacía/con errores
// 403 en vez de ser redirigido.
// Cuentas por Pagar/Cobrar, Gastos, Documentos Soporte, Flujo de Caja y
// Configuración DIAN: mismo criterio que checkRole en las rutas del backend.
const MGMT_ROLES = MANAGEMENT_ROLES;

function TenantRoute({ children, module, roles }) {
  const { user, isAuthenticated } = useAuthStore();
  const enabledModules = useTenantStore((s) => s.enabledModules);
  if (!isAuthenticated) return <Navigate to={ROUTES.LOGIN} replace />;
  const platformHome = getPlatformHome(user);
  if (platformHome) return <Navigate to={platformHome} replace />;
  // enabledModules === null: todavía no se cargó el config del tenant, no bloquear todavía.
  // `module` puede ser un string (un solo módulo requerido) o un array (basta con
  // CUALQUIERA de esos módulos) -- ej. Cotizaciones es accesible con Ventas, Taller o CRM.
  if (module && enabledModules) {
    const hasModuleAccess = Array.isArray(module)
      ? module.some((m) => enabledModules.includes(m))
      : enabledModules.includes(module);
    if (!hasModuleAccess) {
      return <Navigate to={ROUTES.DASHBOARD} replace />;
    }
  }
  // El Líder de inventarios hereda de bodeguero en las listas fijas de roles
  // (igual que middleware/auth.js#checkRole en el backend).
  if (roles && !roles.includes(user?.role) && !(user?.role === 'inventory_lead' && roles.includes('warehouse_keeper')) && !(user?.role === 'accounting_assistant' && roles.includes('accountant'))) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }
  return children;
}

function App() {
  const { isAuthenticated, user } = useAuthStore();
  const isTenantUser = isAuthenticated && user?.role !== ROLES.SUPER_ADMIN && user?.role !== ROLES.SUPPORT;
  const fetchFeatures = useTenantStore((s) => s.fetchFeatures);
  const resetTenantStore = useTenantStore((s) => s.reset);

  // Superadmin/soporte no tienen tenant: /tenant/config no aplica (y a un
  // superadmin con acceso restringido le responde 403 -> toast de error).
  // Al impersonar, el usuario pasa a ser de tenant y la carga se dispara.
  useEffect(() => {
    if (isTenantUser) {
      fetchFeatures();
    } else if (!isAuthenticated) {
      resetTenantStore();
    }
  }, [isAuthenticated, isTenantUser, fetchFeatures, resetTenantStore]);

  return (
    <BrowserRouter>
      <SessionKeepAlive />
      <PwaBootstrap />
      <InstallPrompt />
      <ImpersonationBanner />
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3000,
          style: { background: '#363636', color: '#fff' },
          success: { duration: 3000, iconTheme: { primary: '#10b981', secondary: '#fff' } },
          error:   { duration: 4000, iconTheme: { primary: '#ef4444', secondary: '#fff' } },
        }}
      />
      {/* Diálogos de la app en vez de window.confirm/prompt (utils/dialogs.js) */}
      <DialogHost />
      <SessionMonitor />
      {isTenantUser && <RemoteSessionNotifier />}

      <Routes>
        {/* Root */}
        <Route path="/" element={<RoleBasedRedirect />} />
        {/* Destino del redirect del landing estático cuando ya hay sesión. */}
        <Route path="/inicio" element={<RoleBasedRedirect />} />

        {/* Públicas */}
        <Route path="/bienvenida"     element={<LandingRedirect />} />
        <Route path="/login"          element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/ot/:token"      element={<WorkOrderPublicPage />} />
        {/* Link que recibe el cliente: la cotización (con aprobación) y el
            resto de documentos de venta tienen URL propia. /public/quote
            se conserva para los enlaces ya enviados. */}
        <Route path="/cotizacion/:token"   element={<QuotePublicPage />} />
        <Route path="/documento/:token"    element={<QuotePublicPage />} />
        <Route path="/public/quote/:token" element={<QuotePublicPage />} />
        <Route path="/agendar/:slug"       element={<PublicAppointmentPage />} />
        {/* Pantalla de taller para el TV de la sede (sin login). */}
        <Route path="/pantalla-taller/:token" element={<Suspense fallback={<div className="h-screen bg-zinc-950" />}><WorkshopDisplayPage /></Suspense>} />
        <Route path="/simulador/:slug"     element={<Suspense fallback={<Loading fullScreen />}><SolarSimulatorPage /></Suspense>} />
        {/* Habeas data / acta de ingreso: el cliente acepta con un código OTP */}
        <Route path="/autorizacion/:token" element={<ConsentPublicPage />} />
        {/* Pedido a proveedor compartido por WhatsApp (enlace al PDF) */}
        <Route path="/pedido/:token" element={<OrderListPublicPage />} />
        {/* Aprobación desde el correo (enlace de un solo uso, sin sesión) */}
        <Route path="/aprobar/:token" element={<ApprovalPublicPage />} />
        <Route path="/portal/vehiculo/:token" element={<VehiclePortalPage />} />
        <Route path="/peritaje/:token" element={<Suspense fallback={<Loading fullScreen />}><InspectionVerifyPage /></Suspense>} />
        <Route path="/gafas/:token" element={<Suspense fallback={<Loading fullScreen />}><OpticalTrackingPage /></Suspense>} />
        {/* Agendamiento en línea del consultorio (enlace para redes sociales) */}
        <Route path="/citas/estado/:token" element={<Suspense fallback={<Loading fullScreen />}><PublicBookingStatusPage /></Suspense>} />
        <Route path="/citas/:slug" element={<Suspense fallback={<Loading fullScreen />}><PublicBookingPage /></Suspense>} />
        <Route path="/blog"           element={<Suspense fallback={<Loading fullScreen />}><BlogListPage /></Suspense>} />
        <Route path="/blog/:slug"     element={<Suspense fallback={<Loading fullScreen />}><BlogPostPage /></Suspense>} />
        <Route path="/ensambladora/seguimiento/:tipo/:token" element={<SeguimientoPublicoPage />} />
        <Route path="/sin-sede"       element={<NoBranchAssignedPage />} />

        {/* ─── Super Admin ─────────────────────────────────── */}
        <Route
          path="/superadmin"
          element={<SuperAdminRoute><SuperAdminLayout /></SuperAdminRoute>}
        >
          <Route index element={<Navigate to="/superadmin/dashboard" replace />} />
          <Route path="dashboard"           element={<Suspense fallback={<Loading fullScreen />}><SuperAdminDashboard /></Suspense>} />
          <Route path="tenants"             element={<Suspense fallback={<Loading fullScreen />}><TenantsList /></Suspense>} />
          <Route path="tenants/new"         element={<Suspense fallback={<Loading fullScreen />}><TenantForm /></Suspense>} />
          <Route path="tenants/:id"         element={<Suspense fallback={<Loading fullScreen />}><TenantDetail /></Suspense>} />
          <Route path="tenants/:id/edit"    element={<Suspense fallback={<Loading fullScreen />}><TenantForm /></Suspense>} />
          <Route path="tenants/:id/users"   element={<Suspense fallback={<Loading fullScreen />}><TenantUsers /></Suspense>} />
          <Route path="tenants/:id/subscription" element={<Suspense fallback={<Loading fullScreen />}><SubscriptionManagement /></Suspense>} />
          <Route path="subscription-plans"  element={<Suspense fallback={<Loading fullScreen />}><SubscriptionPlansManagement /></Suspense>} />
          <Route path="subscriptions"       element={<Suspense fallback={<Loading fullScreen />}><SuperAdminSubscriptionsList /></Suspense>} />
          <Route path="subscriptions/:id"   element={<Suspense fallback={<Loading fullScreen />}><SubscriptionManagement /></Suspense>} />
          <Route path="subscription-invoices" element={<Suspense fallback={<Loading fullScreen />}><SubscriptionInvoicesManagement /></Suspense>} />
          <Route path="mercadopago-config"  element={<Suspense fallback={<Loading fullScreen />}><SuperAdminMercadoPagoConfig /></Suspense>} />
          <Route path="ncf-config"          element={<Suspense fallback={<Loading fullScreen />}><SuperAdminNcfConfig /></Suspense>} />
          <Route path="meta-config"         element={<Suspense fallback={<Loading fullScreen />}><SuperAdminMetaConfig /></Suspense>} />
          <Route path="ensambladora-config" element={<Suspense fallback={<Loading fullScreen />}><SuperAdminEnsambladoraConfig /></Suspense>} />
          <Route path="impulsa-config"      element={<Suspense fallback={<Loading fullScreen />}><SuperAdminImpulsaConfig /></Suspense>} />
          <Route path="tenant-migration"    element={<Suspense fallback={<Loading fullScreen />}><TenantMigrationStatus /></Suspense>} />
          <Route path="announcements"       element={<Suspense fallback={<Loading fullScreen />}><AnnouncementsManagement /></Suspense>} />
          <Route path="blog"                element={<Suspense fallback={<Loading fullScreen />}><BlogManagement /></Suspense>} />
          <Route path="blog/nuevo"          element={<Suspense fallback={<Loading fullScreen />}><BlogPostForm /></Suspense>} />
          <Route path="blog/:id"            element={<Suspense fallback={<Loading fullScreen />}><BlogPostForm /></Suspense>} />
          <Route path="analytics"           element={<Suspense fallback={<Loading fullScreen />}><Analytics /></Suspense>} />
          <Route path="permissions"         element={<Suspense fallback={<Loading fullScreen />}><RolePermissionsPage /></Suspense>} />
          <Route path="platform-users"      element={<OwnerRoute><Suspense fallback={<Loading fullScreen />}><PlatformUsers /></Suspense></OwnerRoute>} />
        </Route>

        {/* Soporte SuperAdmin — accesible para super_admin y support */}
        <Route
          path="/superadmin"
          element={<SuperAdminRoute roles={[ROLES.SUPER_ADMIN, ROLES.SUPPORT]}><SuperAdminLayout /></SuperAdminRoute>}
        >
          <Route path="support/tickets"     element={<Suspense fallback={<Loading fullScreen />}><SupportInbox /></Suspense>} />
          <Route path="support/tickets/:id" element={<Suspense fallback={<Loading fullScreen />}><SupportTicketDetail /></Suspense>} />
          <Route path="support/stats"       element={<Suspense fallback={<Loading fullScreen />}><SupportAnalytics /></Suspense>} />
          <Route path="support/remote-sessions" element={<Suspense fallback={<Loading fullScreen />}><RemoteSessionsHistory /></Suspense>} />
        </Route>

        {/* ─── Tenant ──────────────────────────────────────── */}
        <Route path="dashboard"  element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><DashboardPage /></Suspense></TenantRoute>} />
        <Route path="products/:id" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><ProductDetailPage /></Suspense></TenantRoute>} />
        <Route path="products"   element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><ProductsPage /></Suspense></TenantRoute>} />
        <Route path="categories" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><CategoriesPage /></Suspense></TenantRoute>} />
        <Route path="combos" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><CombosPage /></Suspense></TenantRoute>} />
        <Route path="suppliers"  element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><SuppliersPage /></Suspense></TenantRoute>} />

        {/* Compras */}
        <Route path="purchases"          element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PurchasesPage /></Suspense></TenantRoute>} />
        <Route path="purchases/new"      element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PurchaseFormPage /></Suspense></TenantRoute>} />
        <Route path="purchases/dian-documents" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><DianDocumentsPage /></Suspense></TenantRoute>} />
        <Route path="purchases/edit/:id" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PurchaseFormPage /></Suspense></TenantRoute>} />
        <Route path="purchases/:id"      element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PurchaseDetailPage /></Suspense></TenantRoute>} />

        {/* Ajustes */}
        <Route path="adjustments"          element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><AdjustmentsPage /></Suspense></TenantRoute>} />
        <Route path="adjustments/new"      element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><AdjustmentFormPage /></Suspense></TenantRoute>} />
        <Route path="adjustments/edit/:id" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><AdjustmentFormPage /></Suspense></TenantRoute>} />
        <Route path="adjustments/:id"      element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><AdjustmentDetailPage /></Suspense></TenantRoute>} />
        <Route path="inventory/physical-counts"     element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PhysicalCountsPage /></Suspense></TenantRoute>} />
        <Route path="inventory/physical-counts/new" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PhysicalCountPage /></Suspense></TenantRoute>} />
        <Route path="inventory/physical-counts/:id/upload" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PhysicalCountPage /></Suspense></TenantRoute>} />
        <Route path="inventory/physical-counts/:id/live" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PhysicalCountLivePage /></Suspense></TenantRoute>} />
        <Route path="inventory/physical-counts/:id" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PhysicalCountDetailPage /></Suspense></TenantRoute>} />

        <Route path="movements"   element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><MovementsPage /></Suspense></TenantRoute>} />
        <Route path="inventory/kardex" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><KardexPage /></Suspense></TenantRoute>} />
        <Route path="stock-alerts" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><StockAlertsPage /></Suspense></TenantRoute>} />
        <Route path="order-lists"     element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><OrderListsPage /></Suspense></TenantRoute>} />
        <Route path="order-lists/:id" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><OrderListDetailPage /></Suspense></TenantRoute>} />
        <Route path="projects"     element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><ProjectsPage /></Suspense></TenantRoute>} />
        <Route path="projects/:id" element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><ProjectDetailPage /></Suspense></TenantRoute>} />
        <Route path="work-hours"   element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><WorkHoursPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicHomePage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/settings" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicSettingsPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/rda" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicRdaPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/templates/:key" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicTemplateEditorPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/agenda" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicAgendaPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/patients" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicPatientsPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/patients/new" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicPatientPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/patients/:id" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicPatientPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/encounters/:id" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicEncounterPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/charges" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicChargesPage /></Suspense></TenantRoute>} />
        <Route path="optical/orders" element={<TenantRoute module="ophthalmic_optical"><Suspense fallback={<Loading fullScreen />}><OpticalOrdersPage /></Suspense></TenantRoute>} />
        <Route path="optical/orders/:id" element={<TenantRoute module="ophthalmic_optical"><Suspense fallback={<Loading fullScreen />}><OpticalOrderPage /></Suspense></TenantRoute>} />
        <Route path="optical/catalog" element={<TenantRoute module="ophthalmic_optical"><Suspense fallback={<Loading fullScreen />}><OpticalCatalogPage /></Suspense></TenantRoute>} />
        <Route path="optical/labs" element={<TenantRoute module="ophthalmic_optical"><Suspense fallback={<Loading fullScreen />}><OpticalLabsPage /></Suspense></TenantRoute>} />
        <Route path="optical/incidents" element={<TenantRoute module="ophthalmic_optical"><Suspense fallback={<Loading fullScreen />}><OpticalIncidentsPage /></Suspense></TenantRoute>} />
        <Route path="optical/incidents/:id" element={<TenantRoute module="ophthalmic_optical"><Suspense fallback={<Loading fullScreen />}><OpticalIncidentPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/rips" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicRipsPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/rips/:saleId" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicRipsInvoicePage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/payers" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicPayersPage /></Suspense></TenantRoute>} />
        <Route path="ophthalmic/reminders" element={<TenantRoute module="ophthalmic_clinic"><Suspense fallback={<Loading fullScreen />}><OphthalmicRemindersPage /></Suspense></TenantRoute>} />
        <Route path="maintenance"  element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><MaintenancePage /></Suspense></TenantRoute>} />
        <Route path="maintenance/installations/:id" element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><MaintenanceInstallationPage /></Suspense></TenantRoute>} />
        <Route path="tools"        element={<TenantRoute module={['projects', 'ophthalmic_clinic']}><Suspense fallback={<Loading fullScreen />}><ToolsPage /></Suspense></TenantRoute>} />
        <Route path="tools/:id"    element={<TenantRoute module={['projects', 'ophthalmic_clinic']}><Suspense fallback={<Loading fullScreen />}><ToolDetailPage /></Suspense></TenantRoute>} />
        <Route path="solar"          element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><SolarStudiesPage /></Suspense></TenantRoute>} />
        <Route path="solar/leads"    element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><SolarLeadsPage /></Suspense></TenantRoute>} />
        <Route path="solar/settings" element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><SolarSettingsPage /></Suspense></TenantRoute>} />
        <Route path="solar/new"      element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><SolarStudyPage /></Suspense></TenantRoute>} />
        <Route path="solar/:id"      element={<TenantRoute module="projects"><Suspense fallback={<Loading fullScreen />}><SolarStudyPage /></Suspense></TenantRoute>} />
        <Route path="price-adjustments" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><PriceAdjustmentsPage /></Suspense></TenantRoute>} />

        {/* ── Ventas ─────────────────────────────────── */}
        <Route path="sales"          element={<TenantRoute module="sales"><Suspense fallback={<Loading fullScreen />}><SalesPage /></Suspense></TenantRoute>} />
        <Route path="sales/recurring" element={<TenantRoute module="sales" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><RecurringInvoicesPage /></Suspense></TenantRoute>} />
        {/* Informe de ventas y comisión de vendedores: también para empresas solo con Taller (sus OT facturan). */}
        <Route path="sales/report" element={<TenantRoute module={['sales', 'workshop']} roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><SalesReportPage /></Suspense></TenantRoute>} />
        <Route path="sales/seller-commissions" element={<TenantRoute module={['sales', 'workshop']} roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><SellerCommissionsPage /></Suspense></TenantRoute>} />
        <Route path="sales/pending-billing" element={<TenantRoute module="sales"><Suspense fallback={<Loading fullScreen />}><PendingBillingPage /></Suspense></TenantRoute>} />
        <Route path="sales/new"      element={<TenantRoute module="sales"><Suspense fallback={<Loading fullScreen />}><SaleFormPage /></Suspense></TenantRoute>} />
        <Route path="sales/:id/edit" element={<TenantRoute module="sales"><Suspense fallback={<Loading fullScreen />}><SaleFormPage /></Suspense></TenantRoute>} />
        <Route path="accounts-receivable" element={<TenantRoute module="receivables" roles={MGMT_ROLES}><Suspense fallback={<Loading fullScreen />}><AccountsReceivablePage /></Suspense></TenantRoute>} />
        <Route path="customer-advances" element={<TenantRoute module="receivables"><Suspense fallback={<Loading fullScreen />}><CustomerAdvancesPage /></Suspense></TenantRoute>} />
        <Route path="customer-advance-alerts" element={<TenantRoute module="receivables"><Suspense fallback={<Loading fullScreen />}><CustomerAdvanceAlertsPage /></Suspense></TenantRoute>} />

        {/* ── Cotizaciones — sección independiente de Ventas ─────────── */}
        <Route path="quotes" element={<TenantRoute module={["sales", "workshop", "crm"]}><Suspense fallback={<Loading fullScreen />}><QuotesPage /></Suspense></TenantRoute>} />
        {/* Formulario y detalle reusan los de Ventas (SaleFormPage /
            SaleDetailPage en modo cotización), pero con rutas propias: una
            cotización no es una venta hasta que se aprueba y se convierte. */}
        <Route path="quotes/new"      element={<TenantRoute module={["sales", "workshop", "crm"]}><Suspense fallback={<Loading fullScreen />}><SaleFormPage /></Suspense></TenantRoute>} />
        <Route path="quotes/:id/edit" element={<TenantRoute module={["sales", "workshop", "crm"]}><Suspense fallback={<Loading fullScreen />}><SaleFormPage /></Suspense></TenantRoute>} />
        <Route path="quotes/:id"      element={<TenantRoute module={["sales", "workshop", "crm"]}><Suspense fallback={<Loading fullScreen />}><SaleDetailPage /></Suspense></TenantRoute>} />

        {/* ── Tesorería ──────────────────────────────── */}
        <Route path="accounts-payable" element={<TenantRoute module="treasury" roles={MGMT_ROLES}><Suspense fallback={<Loading fullScreen />}><AccountsPayablePage /></Suspense></TenantRoute>} />
        <Route path="payable-alerts"   element={<TenantRoute module="treasury"><Suspense fallback={<Loading fullScreen />}><PayableAlertsPage /></Suspense></TenantRoute>} />
        <Route path="expenses"         element={<TenantRoute module="treasury" roles={MGMT_ROLES}><Suspense fallback={<Loading fullScreen />}><ExpensesPage /></Suspense></TenantRoute>} />
        <Route path="support-documents" element={<TenantRoute module="treasury" roles={MGMT_ROLES}><Suspense fallback={<Loading fullScreen />}><SupportDocumentsPage /></Suspense></TenantRoute>} />
        <Route path="cashflow"         element={<TenantRoute module="treasury" roles={MGMT_ROLES}><Suspense fallback={<Loading fullScreen />}><CashFlowPage /></Suspense></TenantRoute>} />
        <Route path="accounting/chart-of-accounts" element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><ChartOfAccountsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/journal-entries"   element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><JournalEntriesPage /></Suspense></TenantRoute>} />
        <Route path="accounting/account-mappings"  element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><AccountMappingsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/reports"           element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><FinancialReportsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/niif-statements"   element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><NiifStatementsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/niif-measurements" element={<TenantRoute module="accounting" roles={['admin', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><NiifMeasurementsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/fiscal-reconciliation" element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><FiscalReconciliationPage /></Suspense></TenantRoute>} />
        <Route path="accounting/fiscal-periods"    element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><FiscalPeriodsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/health"            element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><AccountingHealthPage /></Suspense></TenantRoute>} />
        <Route path="accounting/opening-balances"  element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><OpeningBalancesPage /></Suspense></TenantRoute>} />
        <Route path="accounting/fixed-assets"      element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><FixedAssetsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/fixed-assets/:id"  element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><FixedAssetDetailPage /></Suspense></TenantRoute>} />
        <Route path="accounting/loans"             element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><LoansPage /></Suspense></TenantRoute>} />
        <Route path="accounting/loans/:id"         element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><LoanDetailPage /></Suspense></TenantRoute>} />
        <Route path="accounting/bank-accounts"                     element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><BankAccountsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/third-party-setup"                 element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><ThirdPartySetupPage /></Suspense></TenantRoute>} />
        <Route path="accounting/rounding-adjustments"              element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><RoundingAdjustmentsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/bank-accounts/:id/reconciliation"  element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><BankReconciliationPage /></Suspense></TenantRoute>} />
        <Route path="accounting/ica"                element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><IcaPage /></Suspense></TenantRoute>} />
        <Route path="accounting/deferred-revenues"  element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><DeferredRevenuesPage /></Suspense></TenantRoute>} />
        <Route path="accounting/simple-2593"        element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><Simple2593Page /></Suspense></TenantRoute>} />
        <Route path="accounting/iva-prorrateo"      element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><IvaProrrateoPage /></Suspense></TenantRoute>} />
        <Route path="accounting/account-migrations" element={<TenantRoute module="accounting" roles={['admin', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><AccountMigrationsPage /></Suspense></TenantRoute>} />
        <Route path="accounting/tax-classification" element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><TaxClassificationPage /></Suspense></TenantRoute>} />
        <Route path="accounting/exogena"                          element={<TenantRoute module="accounting" roles={['admin', 'manager', 'accountant', 'accounting_assistant']}><Suspense fallback={<Loading fullScreen />}><ExogenaPage /></Suspense></TenantRoute>} />

        {/* ── Nómina Electrónica ─────────────────────── */}
        <Route path="payroll/employees"      element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><EmployeesPage /></Suspense></TenantRoute>} />
        <Route path="payroll/contract-alerts" element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><ContractAlertsPage /></Suspense></TenantRoute>} />
        <Route path="payroll/opening-balances" element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><PayrollOpeningBalancesPage /></Suspense></TenantRoute>} />
        <Route path="payroll/vacations"      element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><VacationBookPage /></Suspense></TenantRoute>} />
        <Route path="payroll/vacation-payments" element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><VacationPaymentsPage /></Suspense></TenantRoute>} />
        <Route path="payroll/concepts"       element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><PayrollConceptsPage /></Suspense></TenantRoute>} />
        <Route path="payroll/periods"        element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><PayrollPeriodsPage /></Suspense></TenantRoute>} />
        <Route path="payroll/periods/:id"    element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><PayrollPeriodDetailPage /></Suspense></TenantRoute>} />
        <Route path="payroll/documents"      element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><PayrollDocumentsPage /></Suspense></TenantRoute>} />
        <Route path="payroll/documents/:id"  element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><PayrollDocumentDetailPage /></Suspense></TenantRoute>} />
        <Route path="payroll/certificates"   element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><PayrollCertificatesPage /></Suspense></TenantRoute>} />
        <Route path="payroll/termination"    element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><EmployeeTerminationPage /></Suspense></TenantRoute>} />
        <Route path="payroll/costs-dashboard" element={<TenantRoute module="payroll"><Suspense fallback={<Loading fullScreen />}><PayrollCostsDashboardPage /></Suspense></TenantRoute>} />
        <Route path="payroll/pila"           element={<TenantRoute module="payroll" roles={[ROLES.ADMIN, 'accountant', 'accounting_assistant', 'manager']}><Suspense fallback={<Loading fullScreen />}><PayrollPilaPage /></Suspense></TenantRoute>} />
        <Route path="payroll/settings"       element={<TenantRoute module="payroll" roles={[ROLES.ADMIN]}><Suspense fallback={<Loading fullScreen />}><PayrollSettingsPage /></Suspense></TenantRoute>} />
        <Route path="cash-sessions"    element={<TenantRoute module="treasury"><Suspense fallback={<Loading fullScreen />}><CashSessionsPage /></Suspense></TenantRoute>} />
        <Route path="receipts"         element={<TenantRoute module="treasury"><Suspense fallback={<Loading fullScreen />}><ReceiptsPage /></Suspense></TenantRoute>} />

        {/* ── Taller ─────────────────────────────────── */}
        {/* Lazy + Suspense: estas 6 rutas son el alcance completo de la PWA
            "Taller" instalada (mobile-only, con offline). Ver frontend/src/pwa/. */}
        <Route path="workshop/work-orders"             element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><WorkOrdersPage /></Suspense></TenantRoute>} />
        <Route path="workshop/board"                   element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><WorkshopBoardPage /></Suspense></TenantRoute>} />
        <Route path="workshop/report"                  element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><WorkshopReportPage /></Suspense></TenantRoute>} />
        <Route path="workshop/appointments"            element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><AppointmentsPage /></Suspense></TenantRoute>} />
        <Route path="workshop/appointments/settings"   element={<TenantRoute module="workshop" roles={['admin', 'manager']}><Suspense fallback={<Loading fullScreen />}><AppointmentSettingsPage /></Suspense></TenantRoute>} />
        <Route path="workshop/work-orders/new"         element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><WorkOrderFormPage /></Suspense></TenantRoute>} />
        <Route path="workshop/work-orders/:id"         element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><WorkOrderDetailPage /></Suspense></TenantRoute>} />
        <Route path="workshop/vehicles"                element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><VehiclesPage /></Suspense></TenantRoute>} />
        <Route path="workshop/vehicles/:id"            element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><VehicleDetailPage /></Suspense></TenantRoute>} />
        <Route path="workshop/inspections"             element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><InspectionsPage /></Suspense></TenantRoute>} />
        <Route path="workshop/inspections/templates"   element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><InspectionTemplatesPage /></Suspense></TenantRoute>} />
        <Route path="workshop/inspections/:id"         element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><InspectionDetailPage /></Suspense></TenantRoute>} />
        <Route path="workshop/scan"                    element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><ScannerPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/buscar"              element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><VinSearchPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/vehiculos/:vin"      element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><VehiculoDetailPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/vehiculos/:vin/venta"        element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><VentaFormPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/vehiculos/:vin/alistamiento" element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><AlistamientoFormPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/vehiculos/:vin/entrega"      element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><EntregaFormPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/vehiculos/:vin/garantia"     element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><GarantiaFormPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/garantias/:localId/reenviar" element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><GarantiaReenviarPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/revisiones"                  element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><AgendaRevisionesPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/vehiculos/:vin/revision"     element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><RevisionFormPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/liquidaciones"                element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><LiquidacionesPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/liquidaciones/:id"            element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><LiquidacionDetailPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/garantias"                    element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><GarantiasPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/tecnicos"                     element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><TecnicosPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/cotizar"                      element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><CotizarPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/sync"                         element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><SyncMonitorPage /></Suspense></TenantRoute>} />
        <Route path="ensambladora/auditoria"                    element={<TenantRoute module="ensambladora"><Suspense fallback={<Loading fullScreen />}><AuditoriaPage /></Suspense></TenantRoute>} />
        <Route path="workshop/productivity"            element={<TenantRoute module="workshop" roles={['admin', 'manager', 'super_admin']}><Suspense fallback={<Loading fullScreen />}><TechnicianProductivityPage /></Suspense></TenantRoute>} />
        <Route path="workshop/commission-settlements"  element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><CommissionSettlementsPage /></Suspense></TenantRoute>} />
        <Route path="workshop/commission-settlements/:id" element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><CommissionSettlementDetailPage /></Suspense></TenantRoute>} />
        <Route path="workshop/commission-products"     element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><CommissionProductsReportPage /></Suspense></TenantRoute>} />
        <Route path="workshop/commission-categories"   element={<TenantRoute module="workshop" roles={['admin', 'super_admin']}><Suspense fallback={<Loading fullScreen />}><CommissionCategoriesPage /></Suspense></TenantRoute>} />
        <Route path="workshop/labor-times"             element={<TenantRoute module="workshop"><Suspense fallback={<Loading fullScreen />}><LaborTimesPage /></Suspense></TenantRoute>} />
        <Route path="workshop/impulsa"                 element={<TenantRoute module="impulsa"><Suspense fallback={<Loading fullScreen />}><ImpulsaInboxPage /></Suspense></TenantRoute>} />
        <Route path="workshop/maintenance-types"       element={<TenantRoute module="workshop" roles={['admin', 'manager', 'super_admin']}><Suspense fallback={<Loading fullScreen />}><MaintenanceTypesPage /></Suspense></TenantRoute>} />
        <Route path="workshop/diagram-library"         element={<TenantRoute module="workshop" roles={['admin', 'super_admin']}><Suspense fallback={<Loading fullScreen />}><DiagramLibraryPage /></Suspense></TenantRoute>} />
        <Route path="workshop/diagram-points-editor"   element={<TenantRoute module="workshop" roles={['admin', 'super_admin']}><Suspense fallback={<Loading fullScreen />}><DiagramPointsEditorPage /></Suspense></TenantRoute>} />

        {/* Customer Returns — ANTES de la ruta dinámica :id */}
        <Route path="sales/customer-returns"      element={<TenantRoute module="receivables"><Suspense fallback={<Loading fullScreen />}><CustomerReturnsPage /></Suspense></TenantRoute>} />
        <Route path="sales/customer-returns/new"  element={<TenantRoute module="receivables"><Suspense fallback={<Loading fullScreen />}><CustomerReturnFormPage /></Suspense></TenantRoute>} />
        <Route path="sales/customer-returns/:id"  element={<TenantRoute module="receivables"><Suspense fallback={<Loading fullScreen />}><CustomerReturnDetailPage /></Suspense></TenantRoute>} />

        {/* Sale Detail — después de las rutas específicas */}
        <Route path="sales/:id" element={<TenantRoute module="sales"><Suspense fallback={<Loading fullScreen />}><SaleDetailPage /></Suspense></TenantRoute>} />

        {/* Clientes */}
        <Route path="customers"     element={<TenantRoute module="sales"><Suspense fallback={<Loading fullScreen />}><CustomersPage /></Suspense></TenantRoute>} />
        <Route path="customers/:id" element={<TenantRoute module="sales"><Suspense fallback={<Loading fullScreen />}><CustomerDetailPage /></Suspense></TenantRoute>} />

        {/* CRM — pipeline, seguimiento y dashboard */}
        {/* Cotizar es un formulario propio del CRM, no una opción dentro de
            Ventas (ver SaleFormPage: isCrmQuoteMode) -- reusa el mismo
            componente que /sales/new para no duplicar ~800 líneas. */}
        <Route path="crm/quotes/new" element={<TenantRoute module={["sales", "workshop", "crm"]}><Suspense fallback={<Loading fullScreen />}><SaleFormPage /></Suspense></TenantRoute>} />
        <Route path="crm/whatsapp"  element={<TenantRoute module="crm"><Suspense fallback={<Loading fullScreen />}><WhatsAppInboxPage /></Suspense></TenantRoute>} />
        <Route path="crm/pipeline"  element={<TenantRoute module="crm"><Suspense fallback={<Loading fullScreen />}><PipelinePage /></Suspense></TenantRoute>} />
        <Route path="crm/followups" element={<TenantRoute module="crm"><Suspense fallback={<Loading fullScreen />}><FollowUpsPage /></Suspense></TenantRoute>} />
        <Route path="crm/dashboard" element={<TenantRoute module="crm"><Suspense fallback={<Loading fullScreen />}><CrmDashboardPage /></Suspense></TenantRoute>} />
        <Route path="crm/rewards"   element={<TenantRoute module="crm"><Suspense fallback={<Loading fullScreen />}><RewardsPage /></Suspense></TenantRoute>} />
        <Route path="crm/settings/meta" element={<TenantRoute module="crm_meta_leads"><Suspense fallback={<Loading fullScreen />}><MetaIntegrationSettingsPage /></Suspense></TenantRoute>} />
        <Route path="crm/settings" element={<TenantRoute module="crm"><Suspense fallback={<Loading fullScreen />}><CrmSettingsPage /></Suspense></TenantRoute>} />

        {/* ── Inventario – Movimientos Avanzados ────── */}
        <Route path="inventory/supplier-returns"        element={<TenantRoute module="receivables"><Suspense fallback={<Loading fullScreen />}><SupplierReturnsPage /></Suspense></TenantRoute>} />
        <Route path="inventory/supplier-returns/new"    element={<TenantRoute module="receivables"><Suspense fallback={<Loading fullScreen />}><SupplierReturnFormPage /></Suspense></TenantRoute>} />
        <Route path="inventory/supplier-returns/:id"    element={<TenantRoute module="receivables"><Suspense fallback={<Loading fullScreen />}><SupplierReturnDetailPage /></Suspense></TenantRoute>} />
        <Route path="inventory/transfers"              element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><TransfersPage /></Suspense></TenantRoute>} />
        <Route path="inventory/transfers/new"          element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><TransferFormPage /></Suspense></TenantRoute>} />
        <Route path="inventory/transfers/:id/receive"  element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><TransferReceivePage /></Suspense></TenantRoute>} />
        <Route path="inventory/transfers/:id"          element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><TransferDetailPage /></Suspense></TenantRoute>} />
        <Route path="inventory/internal-consumptions"      element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><InternalConsumptionsPage /></Suspense></TenantRoute>} />
        <Route path="inventory/internal-consumptions/new"  element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><InternalConsumptionFormPage /></Suspense></TenantRoute>} />
        <Route path="inventory/internal-consumptions/:id"  element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><InternalConsumptionDetailPage /></Suspense></TenantRoute>} />
        <Route path="warehouses" element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><WarehousesPage /></Suspense></TenantRoute>} />
        <Route path="branches"   element={<TenantRoute module="inventory"><Suspense fallback={<Loading fullScreen />}><BranchesPage /></Suspense></TenantRoute>} />

        {/* ── Configuración y Reportes ───────────────── */}
        <Route path="settings" element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><TenantSettingsPage /></Suspense></TenantRoute>} />
        {/* Perfiles de impresión de etiquetas: editar solo admin/gerente (lo controla la página y el backend). */}
        <Route path="settings/label-printing" element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><LabelPrintingSettingsPage /></Suspense></TenantRoute>} />
        <Route path="settings/pos-printing" element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><PosPrintingSettingsPage /></Suspense></TenantRoute>} />
        <Route path="payment-batches" element={<TenantRoute module="treasury"><Suspense fallback={<Loading fullScreen />}><PaymentBatchesPage /></Suspense></TenantRoute>} />
        <Route path="payment-batches/:id" element={<TenantRoute module="treasury"><Suspense fallback={<Loading fullScreen />}><PaymentBatchDetailPage /></Suspense></TenantRoute>} />
        <Route path="approvals" element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><ApprovalsPage /></Suspense></TenantRoute>} />
        <Route path="settings/approvals" element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><ApprovalRulesPage /></Suspense></TenantRoute>} />
        <Route path="settings/permissions" element={<TenantRoute roles={['admin']}><Suspense fallback={<Loading fullScreen />}><TenantRolePermissionsPage /></Suspense></TenantRoute>} />
        <Route path="settings/whatsapp" element={<TenantRoute roles={['admin']}><WhatsAppSettingsRedirect /></TenantRoute>} />

        <Route path="reports"  element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><ReportsPage /></Suspense></TenantRoute>} />
        <Route path="reports/fiscal" element={<TenantRoute roles={["admin", "super_admin", "manager", "accountant", "accounting_assistant"]}><Suspense fallback={<Loading fullScreen />}><FiscalReportsPage /></Suspense></TenantRoute>} />
        <Route path="nexa/aprobaciones" element={<TenantRoute module="ai_assistant"><Suspense fallback={<Loading fullScreen />}><NexaApprovalsPage /></Suspense></TenantRoute>} />
        <Route path="users"          element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><UsersPage /></Suspense></TenantRoute>} />
        <Route path="users/new"      element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><UserForm /></Suspense></TenantRoute>} />
        <Route path="users/:id/edit" element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><UserForm /></Suspense></TenantRoute>} />
        <Route path="profile"  element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><ProfilePage /></Suspense></TenantRoute>} />

        {/* ✅ DIAN — Facturación Electrónica ────────── */}
        <Route path="dian/config"  element={<TenantRoute roles={MGMT_ROLES}><Suspense fallback={<Loading fullScreen />}><DianConfigPage /></Suspense></TenantRoute>} />
        <Route path="dian/eventos" element={<TenantRoute roles={MGMT_ROLES}><Suspense fallback={<Loading fullScreen />}><DianEventsPage /></Suspense></TenantRoute>} />

        {/* ── Soporte ──────────────────────────────── */}
        {/* El Centro de Ayuda son los manuales (la FAQ se retiró: duplicaba los manuales y se desactualizaba). */}
        <Route path="support"              element={<Navigate to="/support/manuals" replace />} />
        <Route path="support/manuals"      element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><ManualsHub /></Suspense></TenantRoute>} />
        <Route path="support/manuals/:slug" element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><ManualReader /></Suspense></TenantRoute>} />
        <Route path="support/new-ticket"   element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><CreateTicket /></Suspense></TenantRoute>} />
        <Route path="support/tickets"      element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><MyTickets /></Suspense></TenantRoute>} />
        <Route path="support/tickets/:id"  element={<TenantRoute><Suspense fallback={<Loading fullScreen />}><TicketDetail /></Suspense></TenantRoute>} />

        {/* 404 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {isAuthenticated && <AnnouncementsModal />}
    </BrowserRouter>
  );
}

export default App;
