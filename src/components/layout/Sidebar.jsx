// Sidebar.jsx — toggle manual, sin hover-expand

import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useAuthStore from "../../store/authStore";
import useTenantStore from "../../store/tenantStore";
import NexaIcon from "../common/NexaIcon";

const ROLE_LABELS = {
  super_admin: "Super Admin", admin: "Administrador", manager: "Gerente", accountant: "Contador",
  seller: "Vendedor", warehouse_keeper: "Bodeguero", inventory_lead: "Líder de inventarios", accounting_assistant: "Auxiliar contable", technician: "Técnico", user: "Usuario", viewer: "Visualizador",
};

const I = {
  dashboard: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>,
  wrench:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>,
  cart:      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg>,
  box:       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>,
  chart:     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>,
  file:      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/></svg>,
  gear:      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>,
  users:     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>,
  logout:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  chevron:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="w-2.5 h-2.5 shrink-0 transition-transform duration-200"><polyline points="9 18 15 12 9 6"/></svg>,
  collapse:  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[15px] h-[15px] shrink-0"><path d="M11 19l-7-7 7-7"/><path d="M19 19l-7-7 7-7"/></svg>,
  wallet:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M21 12V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h14a2 2 0 002-2v-5"/><path d="M21 12h-4a2 2 0 000 4h4v-4z"/><path d="M3 7l5.5-4L14 7"/></svg>,
  bank:      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><line x1="3" y1="21" x2="21" y2="21"/><line x1="5" y1="21" x2="5" y2="10"/><line x1="9" y1="21" x2="9" y2="10"/><line x1="15" y1="21" x2="15" y2="10"/><line x1="19" y1="21" x2="19" y2="10"/><polygon points="12 3 21 8 3 8"/></svg>,
  book:      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>,
  headset:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M3 18v-6a9 9 0 0118 0v6"/><path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/></svg>,
  nexa:      <NexaIcon size={17} className="rounded-[4px] shrink-0" />,
  target:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/></svg>,
  briefcase: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16"/></svg>,
  eye:       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
  car:       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[17px] h-[17px] shrink-0"><path d="M5 11l1.5-4.5A2 2 0 018.4 5h7.2a2 2 0 011.9 1.5L19 11"/><rect x="3" y="11" width="18" height="6" rx="1.5"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>,
};

const NAV = [
  { id: "dashboard", label: "Dashboard",  icon: "dashboard", path: "/dashboard" },
  {
    id: "workshop", label: "Taller", icon: "wrench", module: "workshop",
    children: [
      {
        label: "Histórico",
        path: "/workshop/work-orders",
        // Activo en el listado y en detalles, pero NO en /new
        excludePaths: ["/workshop/work-orders/new"],
      },
      {
        label: "Orden de Trabajo",
        path: "/workshop/work-orders/new",
      },
      { label: "Tablero del taller",    path: "/workshop/board" },
      // OT que llegan de Impulsa (Auteco) por FTP: revisión y homologación.
      { label: "Impulsa (Auteco)",      path: "/workshop/impulsa", module: "impulsa" },
      { label: "Vehículos",             path: "/workshop/vehicles" },
      { label: "Peritajes",             path: "/workshop/inspections" },
      { label: "Agenda de citas",       path: "/workshop/appointments" },
      // appointments.routes.js: GET /config solo admin/manager (ni siquiera super_admin).
      { label: "Configurar horarios",   path: "/workshop/appointments/settings", roles: ["admin", "manager"] },
      // maintenanceTypes.routes.js: escritura solo admin/manager/super_admin.
      { label: "Mantenimientos",        path: "/workshop/maintenance-types", roles: ["admin", "manager", "super_admin"] },
      // laborTimes.routes.js: el tempario se consulta abierto, se edita con admin/manager.
      { label: "Tempario",              path: "/workshop/labor-times" },
      { label: "Productividad",         path: "/workshop/productivity", roles: ["admin", "manager", "super_admin"] },
      { label: "Reporte Taller",        path: "/workshop/report" },
      { label: "Liquidación Servicios", path: "/workshop/commission-settlements" },
      { label: "Comisiones Productos",  path: "/workshop/commission-products" },
      // Sobre toda la facturación (no solo repuestos); misma pantalla que en Ventas.
      { label: "Comisión vendedores",   path: "/sales/seller-commissions", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
      { label: "Comisiones · Categorías", path: "/workshop/commission-categories", roles: ["admin", "super_admin"] },
      // diagramTemplates.routes.js: PUT /settings y PATCH /:id/points solo admin/super_admin.
      { label: "Biblioteca de diagramas", path: "/workshop/diagram-library", roles: ["admin", "super_admin"] },
      { label: "Calibrar diagramas",    path: "/workshop/diagram-points-editor", roles: ["admin", "super_admin"] },
    ],
  },
  {
    id: "ensambladora", label: "Ensambladora", icon: "car", module: "ensambladora",
    children: [
      { label: "Consultar vehículo", path: "/ensambladora/buscar" },
      { label: "Cotizar", path: "/ensambladora/cotizar" },
      { label: "Revisiones pendientes", path: "/ensambladora/revisiones" },
      { label: "Liquidaciones", path: "/ensambladora/liquidaciones" },
      { label: "Garantías", path: "/ensambladora/garantias" },
      { label: "Técnicos y asesores", path: "/ensambladora/tecnicos" },
      { label: "Sincronización", path: "/ensambladora/sync" },
      { label: "Auditoría", path: "/ensambladora/auditoria" },
    ],
  },
  {
    id: "projects", label: "Proyectos", icon: "briefcase", module: "projects",
    children: [
      { label: "Proyectos", path: "/projects" },
      { label: "Horarios", path: "/work-hours" },
      { label: "Mantenimientos", path: "/maintenance" },
      { label: "Cotizador solar", path: "/solar" },
      { label: "Interesados (simulador)", path: "/solar/leads" },
      { label: "Herramientas", path: "/tools" },
    ],
  },
  {
    // Óptica del consultorio (Fase 4). Ver pages/optical.
    id: "optical", label: "Óptica", icon: "eye", module: "ophthalmic_optical",
    children: [
      { label: "Pedidos de gafas", path: "/optical/orders" },
      { label: "Catálogo", path: "/optical/catalog" },
      { label: "Laboratorios", path: "/optical/labs" },
      { label: "Posventa", path: "/optical/incidents" },
    ],
  },
  {
    // Consultorio oftálmico (Fases 0 y 1). Ver pages/ophthalmic.
    id: "ophthalmic", label: "Consultorio", icon: "eye", module: "ophthalmic_clinic",
    children: [
      { label: "Inicio", path: "/ophthalmic", excludePaths: ["/ophthalmic/agenda", "/ophthalmic/patients", "/ophthalmic/settings", "/ophthalmic/encounters", "/ophthalmic/charges", "/ophthalmic/reminders", "/ophthalmic/rips", "/ophthalmic/payers", "/ophthalmic/templates", "/ophthalmic/rda"] },
      { label: "Agenda", path: "/ophthalmic/agenda" },
      { label: "Pacientes", path: "/ophthalmic/patients" },
      { label: "Cobros", path: "/ophthalmic/charges" },
      { label: "Controles por vencer", path: "/ophthalmic/reminders" },
      // Fase 6: RIPS y factura en salud (permiso ophthalmic.rips: por defecto gerencia y contabilidad).
      { label: "RIPS y radicación", path: "/ophthalmic/rips", roles: ["admin", "manager", "accountant", "accounting_assistant", "super_admin"] },
      { label: "Pagadores y contratos", path: "/ophthalmic/payers", roles: ["admin", "manager", "accountant", "accounting_assistant", "super_admin"] },
      // RDA al Ministerio (Res. 1888 de 2025): permiso ophthalmic.clinical.read.
      { label: "RDA (Ministerio)", path: "/ophthalmic/rda" },
      // Equipos diagnósticos (hoja de vida, mantenimiento, calibración): el módulo Herramientas.
      { label: "Equipos", path: "/tools" },
      // PUT /api/ophthalmic/settings exige ophthalmic.settings (por defecto admin/manager).
      { label: "Configuración", path: "/ophthalmic/settings", roles: ["admin", "manager", "super_admin"] },
    ],
  },
  {
    id: "sales", label: "Ventas", icon: "cart", module: "sales",
    children: [
      { label: "Nueva Venta",      path: "/sales/new" },
      { label: "Historial Ventas", path: "/sales", excludePaths: ["/sales/report", "/sales/seller-commissions"] },
      // Solo si la empresa factura remisiones y no las oculta (ver hasFeature).
      { label: "Pendientes por facturar", path: "/sales/pending-billing", feature: "allow_remision_to_invoice", hideIfFeature: "hide_remisiones_for_non_admin" },
      { label: "Facturación recurrente", path: "/sales/recurring" },
      // salesReports.controller.js: admin/manager/accountant (+ super_admin).
      { label: "Informe de ventas", path: "/sales/report", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
      { label: "Comisión vendedores", path: "/sales/seller-commissions", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
      { label: "Clientes",         path: "/customers" },
    ],
  },
  {
    id: "crm", label: "CRM", icon: "target", module: "crm",
    children: [
      { label: "Negocios en curso",  path: "/crm/pipeline" },
      { label: "WhatsApp",           path: "/crm/whatsapp" },
      { label: "Seguimientos",       path: "/crm/followups" },
      { label: "Resultados",         path: "/crm/dashboard" },
      { label: "Recompensas",        path: "/crm/rewards" },
      { label: "Configuración",      path: "/crm/settings", roles: ["admin", "manager", "super_admin"], excludePaths: ["/crm/settings/meta"] },
      { label: "Integración Meta",   path: "/crm/settings/meta", module: "crm_meta_leads" },
    ],
  },
  {
    id: "quotes", label: "Cotizaciones", icon: "file", module: ["sales", "workshop", "crm"],
    children: [
      { label: "Nueva cotización", path: "/quotes/new" },
      { label: "Listado",          path: "/quotes" },
    ],
  },
  {
    id: "cartera", label: "Cartera", icon: "wallet", module: "receivables",
    children: [
      // Resumen/antigüedad de cartera -- accounts-receivable.routes.js solo
      // permite admin/manager/accountant en /summary y /aging-report (el
      // resto de rutas de ese módulo sí admite "seller", pero esta pantalla
      // carga el resumen al entrar).
      { label: "Cuentas por Cobrar",   path: "/accounts-receivable", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
      { label: "Anticipos",            path: "/customer-advances" },
      { label: "Antigüedad de Anticipos", path: "/customer-advance-alerts" },
      { label: "Devoluciones Clientes", path: "/sales/customer-returns" },
      { label: "Dev. Proveedores",     path: "/inventory/supplier-returns" },
    ],
  },
  {
    id: "treasury", label: "Tesorería", icon: "bank", module: "treasury",
    children: [
      // accounts-payable/expenses/cashflow: admin/manager/accountant only en
      // el backend -- "seller" no debe ver estas opciones (era el origen de
      // los 403 al cargar el dashboard/menú).
      { label: "Cuentas por Pagar",   path: "/accounts-payable", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
      // Lotes de pago con archivo plano (permisos payments.schedule / payments.approve).
      { label: "Pagos programados",   path: "/payment-batches", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
      { label: "Gastos Operativos",   path: "/expenses", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
      { label: "Documentos Soporte DIAN", path: "/support-documents", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
      { label: "Flujo de Caja",       path: "/cashflow", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
      // Cajas y Recibos sí admiten "seller" (cashSessions.routes.js / receipts.routes.js).
      { label: "Cajas",               path: "/cash-sessions" },
      { label: "Recibos",             path: "/receipts" },
    ],
  },
  {
    id: "accounting", label: "Contabilidad", icon: "book", module: "accounting",
    // Solo roles de gestión — un vendedor o bodeguero no debería ver ni
    // entrar a los libros contables (el backend ya lo bloquea con checkRole
    // + requireModule('accounting') en server.js; esto solo evita mostrar un
    // menú que igual daría 403).
    roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"],
    children: [
      { label: "Plan de Cuentas",     path: "/accounting/chart-of-accounts" },
      { label: "Asientos Contables",  path: "/accounting/journal-entries" },
      { label: "Mapeo de Cuentas",    path: "/accounting/account-mappings" },
      { label: "Migración de Cuentas", path: "/accounting/account-migrations", roles: ["admin", "super_admin", "accountant", "accounting_assistant"] },
      { label: "Reportes Financieros", path: "/accounting/reports" },
      { label: "Estados Financieros NIIF", path: "/accounting/niif-statements" },
      { label: "Ajustes NIIF de cierre", path: "/accounting/niif-measurements", roles: ["admin", "super_admin", "accountant", "accounting_assistant"] },
      { label: "Conciliación fiscal", path: "/accounting/fiscal-reconciliation" },
      { label: "Períodos Fiscales",    path: "/accounting/fiscal-periods" },
      { label: "Salud Contable",       path: "/accounting/health" },
      { label: "Saldos Iniciales",     path: "/accounting/opening-balances" },
      { label: "Activos Fijos",        path: "/accounting/fixed-assets" },
      { label: "Créditos",             path: "/accounting/loans" },
      { label: "Cuentas Bancarias",    path: "/accounting/bank-accounts" },
      { label: "Terceros por configurar", path: "/accounting/third-party-setup" },
      { label: "Ajuste al peso",       path: "/accounting/rounding-adjustments" },
      { label: "Clasificación tributaria", path: "/accounting/tax-classification" },
      { label: "Ingresos diferidos",   path: "/accounting/deferred-revenues" },
      { label: "ICA",                  path: "/accounting/ica" },
      { label: "Formulario 2593 (SIMPLE)", path: "/accounting/simple-2593" },
      { label: "Prorrateo de IVA",     path: "/accounting/iva-prorrateo" },
      { label: "Exógena DIAN",         path: "/accounting/exogena" },
    ],
  },
  {
    id: "payroll", label: "Nómina", icon: "users", module: "payroll",
    children: [
      { label: "Empleados",           path: "/payroll/employees" },
      { label: "Alertas de contrato", path: "/payroll/contract-alerts" },
      { label: "Libro de vacaciones", path: "/payroll/vacations" },
      { label: "Pago de vacaciones",  path: "/payroll/vacation-payments" },
      { label: "Conceptos",           path: "/payroll/concepts" },
      { label: "Periodos",            path: "/payroll/periods" },
      { label: "Documentos",          path: "/payroll/documents" },
      { label: "Certificados",        path: "/payroll/certificates" },
      { label: "Seguridad social (PILA)", path: "/payroll/pila", roles: ["admin", "super_admin", "accountant", "accounting_assistant", "manager"] },
      { label: "Liquidación definitiva", path: "/payroll/termination" },
      { label: "Saldos iniciales",    path: "/payroll/opening-balances", roles: ["admin", "super_admin", "accountant", "accounting_assistant"] },
      { label: "Dashboard de costos", path: "/payroll/costs-dashboard" },
      { label: "Configuración",        path: "/payroll/settings", roles: ["admin", "super_admin"] },
    ],
  },
  {
    id: "inventory", label: "Inventario", icon: "box", module: "inventory",
    children: [
      { label: "Productos",         path: "/products" },
      { label: "Compras",           path: "/purchases" },
      { label: "Pedidos a proveedores", path: "/order-lists" },
      { label: "Movimientos",       path: "/movements" },
      { label: "Kardex",            path: "/inventory/kardex" },
      { label: "Ajustes",           path: "/adjustments" },
      { label: "Ajustes de precio", path: "/price-adjustments" },
      { label: "Inventario físico", path: "/inventory/physical-counts" },
      { label: "Categorias",        path: "/categories" },
      { label: "Combos",            path: "/combos" },
      { label: "Transferencias",    path: "/inventory/transfers" },
      { label: "Consumos Internos", path: "/inventory/internal-consumptions" },
      { label: "Bodegas",           path: "/warehouses" },
      { label: "Sedes",             path: "/branches" },
      { label: "Proveedores",       path: "/suppliers" },
      { label: "Alertas de Stock",  path: "/stock-alerts" },
    ],
  },
  { id: "reports",  label: "Informes", icon: "chart", path: "/reports" },
  // Renta sin contabilidad: sale de los documentos, no exige el módulo contable.
  { id: "fiscal-reports", label: "Informes fiscales", icon: "file", path: "/reports/fiscal", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
  // Órdenes de compra que esperan visto bueno (services/approvals en el backend).
  { id: "approvals", label: "Aprobaciones", icon: "file", path: "/approvals" },
  // aiProposals.controller.js: solo admin/manager/accountant (y super_admin).
  { id: "nexa", label: "Aprobaciones NEXA", icon: "nexa", path: "/nexa/aprobaciones", module: "ai_assistant", roles: ["admin", "super_admin", "manager", "accountant", "accounting_assistant"] },
  {
    id: "support", label: "Soporte", icon: "headset",
    children: [
      { label: "Centro de Ayuda", path: "/support/manuals" },
      { label: "Mis Tickets",     path: "/support/tickets" },
    ],
  },
  // user.routes.js: GET /users solo admin/super_admin/manager/seller.
  { id: "users",    label: "Usuarios",  icon: "users", path: "/users", roles: ["admin", "super_admin", "manager", "seller"] },
  { id: "settings", label: "Ajustes",   icon: "gear",  path: "/settings" },
];

export default function Sidebar({ isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  // El Líder de inventarios hereda de bodeguero en las listas fijas de roles.
  const hasRole = (roles) => roles.includes(user?.role)
    || (user?.role === 'inventory_lead' && roles.includes('warehouse_keeper'))
    || (user?.role === 'accounting_assistant' && roles.includes('accountant'));
  const enabledModules = useTenantStore((s) => s.enabledModules);
  const tenantFeatures = useTenantStore((s) => s.features);
  // Hijo condicionado a una opción de Ajustes (features del tenant).
  const hasFeature = (child) =>
    (!child.feature || tenantFeatures?.[child.feature] === true)
    && (!child.hideIfFeature || tenantFeatures?.[child.hideIfFeature] !== true);
  const currentPath = location.pathname;

  // `module` puede ser un string (un solo módulo requerido) o un array (basta
  // con tener CUALQUIERA de esos módulos) -- ej. "Cotizaciones" es visible
  // para quien tenga Ventas, Taller o CRM, ya que los tres generan cotizaciones.
  const hasModule = (module) =>
    !module || enabledModules === null ||
    (Array.isArray(module) ? module.some((m) => enabledModules.includes(m)) : enabledModules.includes(module));

  // enabledModules === null: config del tenant aún no cargó, no ocultar nada todavía.
  const visibleNav = NAV.filter(
    (item) => hasModule(item.module) && (!item.roles || hasRole(item.roles))
  );

  // Un child con `module` propio (ej. "Integración Meta" bajo CRM) se
  // filtra aparte de su grupo -- el grupo puede estar habilitado (crm)
  // mientras el sub-módulo específico no lo esté todavía. Mismo criterio
  // para `roles`: grupos como "Cartera" o "Tesorería" mezclan hijos con
  // distinto permiso en el backend (ej. "Cajas"/"Recibos" sí son de
  // vendedor, "Cuentas por Pagar"/"Gastos" no), así que el rol también se
  // filtra por hijo, no solo a nivel de grupo.
  const visibleChildren = (item) =>
    (item.children || []).filter(
      (child) => hasModule(child.module) && (!child.roles || hasRole(child.roles)) && hasFeature(child)
    );

  const childIsActive = (child) => {
    const base = currentPath === child.path || currentPath.startsWith(child.path + "/");
    if (!base) return false;
    if (child.excludePaths?.some(ep => currentPath === ep || currentPath.startsWith(ep + "/"))) return false;
    return true;
  };

  const activeGroupId = visibleNav.find(item =>
    visibleChildren(item).some(c => childIsActive(c))
  )?.id ?? null;

  const [openGroup, setOpenGroup] = useState(activeGroupId);
  const expanded = !isCollapsed;

  const isActive    = (path) => currentPath === path || currentPath.startsWith(path + "/");
  const groupActive = (item) => item.path ? isActive(item.path) : visibleChildren(item).some(c => childIsActive(c));

  const toggleGroup = (id) => {
    if (!expanded) { setIsCollapsed(false); setOpenGroup(id); return; }
    setOpenGroup(p => p === id ? null : id);
  };

  const handleLogout = () => { logout(); navigate("/login"); };

  const NavContent = ({ inMobile = false }) => (
    <>
      {visibleNav.map((item) => {
        const active = groupActive(item);
        const isOpen = openGroup === item.id;

        if (!item.children) {
          return (
            <Link
              key={item.id}
              to={item.path}
              onClick={() => inMobile && setIsMobileOpen(false)}
              title={!expanded && !inMobile ? item.label : undefined}
              className={[
                "relative flex items-center gap-2.5 h-8 px-[14px] text-[12.5px] font-medium transition-colors duration-100",
                active ? "text-[#E84510] bg-[#CF3A0B]/10" : "text-gray-400 hover:text-gray-100 hover:bg-white/[0.05]",
              ].join(" ")}
            >
              {active && <ActiveBar />}
              {I[item.icon]}
              {(expanded || inMobile) && <span className="whitespace-nowrap">{item.label}</span>}
            </Link>
          );
        }

        return (
          <div key={item.id}>
            <button
              onClick={() => toggleGroup(item.id)}
              title={!expanded && !inMobile ? item.label : undefined}
              className={[
                "w-full relative flex items-center gap-2.5 h-8 px-[14px] text-[12.5px] font-medium transition-colors duration-100",
                active ? "text-[#E84510] bg-[#CF3A0B]/10" : "text-gray-400 hover:text-gray-100 hover:bg-white/[0.05]",
              ].join(" ")}
            >
              {active && <ActiveBar />}
              {I[item.icon]}
              {(expanded || inMobile) && (
                <>
                  <span className="flex-1 text-left whitespace-nowrap">{item.label}</span>
                  <span style={{ transform: isOpen ? "rotate(90deg)" : "rotate(0)" }}>{I.chevron}</span>
                </>
              )}
            </button>
            {(expanded || inMobile) && (
              <div style={{ maxHeight: isOpen ? `${visibleChildren(item).length * 28}px` : "0px", overflow: "hidden", transition: "max-height 190ms ease" }}>
                {visibleChildren(item).map((child) => {
                  const childActive = childIsActive(child);
                  return (
                    <Link
                      key={child.path}
                      to={child.path}
                      onClick={() => inMobile && setIsMobileOpen(false)}
                      className={[
                        "flex items-center h-7 pl-10 pr-4 text-[11.5px] whitespace-nowrap transition-colors duration-100",
                        childActive ? "text-[#E84510] bg-[#CF3A0B]/10 font-medium" : "text-gray-500 hover:text-gray-200 hover:bg-white/[0.04]",
                      ].join(" ")}
                    >
                      <span className={`w-1 h-1 rounded-full mr-2 shrink-0 ${childActive ? "bg-[#E84510]" : "bg-gray-600"}`} />
                      {child.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </>
  );

  return (
    <>
      {/* ── DESKTOP sidebar ── */}
      <aside
        style={{ width: expanded ? "232px" : "52px", transition: "width 200ms cubic-bezier(0.4,0,0.2,1)" }}
        className="hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col bg-gray-900 border-r border-white/[0.06] overflow-hidden"
      >
        <div className="flex items-center h-10 border-b border-white/[0.06] shrink-0 px-[14px]">
          <div className="w-6 h-6 rounded-md bg-[#CF3A0B] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" className="w-3 h-3">
                <circle cx="12" cy="12" r="9" stroke="white" strokeWidth="2" fill="none"/>
                <line x1="12" y1="9.5" x2="12" y2="3" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                <line x1="14.56" y1="11.28" x2="20.56" y2="9.33" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                <line x1="13.76" y1="13.72" x2="17.51" y2="19.17" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                <line x1="10.24" y1="13.72" x2="6.49" y2="19.17" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                <line x1="9.44" y1="11.28" x2="3.44" y2="9.33" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                <circle cx="12" cy="12" r="2" fill="white"/>
              </svg>
          </div>
          {expanded && (
            <>
              <span className="text-white font-semibold text-[13px] whitespace-nowrap ml-2.5 flex-1">Pitbox</span>
              <button onClick={() => setIsCollapsed(true)} title="Colapsar menú" className="p-1 rounded-md text-gray-500 hover:text-gray-300 hover:bg-white/[0.06] transition-colors">
                {I.collapse}
              </button>
            </>
          )}
          {!expanded && (
            <button onClick={() => setIsCollapsed(false)} title="Expandir menú" className="absolute right-0 top-0 h-10 w-full flex items-center justify-center text-gray-500 hover:text-gray-300 hover:bg-white/[0.06] transition-colors" />
          )}
        </div>

        <nav className="sidebar-scroll flex-1 overflow-y-auto overflow-x-hidden py-1">
          <NavContent />
        </nav>

        <div className="border-t border-white/[0.06] shrink-0">
          {expanded ? (
            <div className="flex items-center gap-2.5 h-10 px-[14px]">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#CF3A0B] to-[#E84510] flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                {(user?.first_name?.[0] ?? "U").toUpperCase()}
              </div>
              <Link to="/profile" title="Mi Perfil" className="flex-1 min-w-0 hover:opacity-80">
                <p className="text-[11.5px] font-medium text-gray-200 truncate leading-tight">{user?.first_name} {user?.last_name}</p>
                <p className="text-[10.5px] text-gray-500 truncate leading-tight">{ROLE_LABELS[user?.role] ?? user?.role ?? "Usuario"}</p>
              </Link>
              <button onClick={handleLogout} title="Cerrar sesión" className="p-1 rounded-md text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0">
                {I.logout}
              </button>
            </div>
          ) : (
            <button onClick={handleLogout} title="Cerrar sesión" className="w-full flex items-center justify-center h-10 text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors">
              {I.logout}
            </button>
          )}
        </div>
      </aside>

      <div className="hidden lg:block shrink-0" style={{ width: expanded ? "232px" : "52px", transition: "width 200ms cubic-bezier(0.4,0,0.2,1)" }} />

      {/* ── MOBILE overlay sidebar ── */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsMobileOpen(false)} />
          <div className="relative w-64 flex flex-col bg-gray-900 h-full shadow-2xl">
            <div className="flex items-center justify-between h-10 px-[14px] border-b border-white/[0.06] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-md bg-[#CF3A0B] flex items-center justify-center">
                  <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" className="w-3 h-3">
                    <circle cx="12" cy="12" r="9" stroke="white" strokeWidth="2" fill="none"/>
                    <line x1="12" y1="9.5" x2="12" y2="3" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                    <line x1="14.56" y1="11.28" x2="20.56" y2="9.33" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                    <line x1="13.76" y1="13.72" x2="17.51" y2="19.17" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                    <line x1="10.24" y1="13.72" x2="6.49" y2="19.17" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                    <line x1="9.44" y1="11.28" x2="3.44" y2="9.33" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                    <circle cx="12" cy="12" r="2" fill="white"/>
                  </svg>
                </div>
                <span className="text-white font-semibold text-[13px]">Pitbox</span>
              </div>
              <button onClick={() => setIsMobileOpen(false)} className="p-1 text-gray-400 hover:text-white transition-colors">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
                  <path d="M18 6L6 18M6 6l12 12"/>
                </svg>
              </button>
            </div>

            <nav className="sidebar-scroll flex-1 overflow-y-auto py-1">
              <NavContent inMobile />
            </nav>

            <div className="border-t border-white/[0.06] shrink-0">
              <div className="flex items-center gap-2.5 h-10 px-[14px]">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#CF3A0B] to-[#E84510] flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                  {(user?.first_name?.[0] ?? "U").toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11.5px] font-medium text-gray-200 truncate">{user?.first_name} {user?.last_name}</p>
                  <p className="text-[10.5px] text-gray-500 capitalize truncate">{user?.role ?? "usuario"}</p>
                </div>
                <button onClick={handleLogout} className="p-1 rounded-md text-gray-500 hover:text-red-400 transition-colors">
                  {I.logout}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ActiveBar() {
  return <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#CF3A0B] rounded-r-full" />;
}
