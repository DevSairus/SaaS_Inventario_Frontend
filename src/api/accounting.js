// frontend/src/api/accounting.js
import api from './axios';

export const chartOfAccountsAPI = {
  getAll: async () => (await api.get('/accounting/chart-of-accounts')).data,
  create: async (payload) => (await api.post('/accounting/chart-of-accounts', payload)).data,
  update: async (id, payload) => (await api.put(`/accounting/chart-of-accounts/${id}`, payload)).data,
  delete: async (id) => (await api.delete(`/accounting/chart-of-accounts/${id}`)).data,
  niifRubros: async () => (await api.get('/accounting/chart-of-accounts/niif-rubros')).data,
  importTemplate: async () => (await api.get('/accounting/chart-of-accounts/import/template', { responseType: 'blob' })).data,
  importFile: async (file, { dryRun = true, updateExisting = false, skipErrors = false, moveTo = null } = {}) => {
    const fd = new FormData();
    fd.append('archivo', file);
    if (moveTo && Object.keys(moveTo).length) fd.append('move_to', JSON.stringify(moveTo));
    return (await api.post('/accounting/chart-of-accounts/import', fd, { params: { dry_run: dryRun, update_existing: updateExisting, skip_errors: skipErrors }, headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
};

// Conciliación fiscal (soporte del formato 2516)
export const fiscalReconciliationAPI = {
  esf: async (year) => (await api.get(`/accounting/fiscal-reconciliation/${year}/esf`)).data,
  eri: async (year) => (await api.get(`/accounting/fiscal-reconciliation/${year}/eri`)).data,
  getSettings: async (year) => (await api.get(`/accounting/fiscal-reconciliation/${year}/settings`)).data,
  saveSettings: async (year, payload) => (await api.put(`/accounting/fiscal-reconciliation/${year}/settings`, payload)).data,
  adjustments: async (year) => (await api.get(`/accounting/fiscal-reconciliation/${year}/adjustments`)).data,
  createAdjustment: async (year, payload) => (await api.post(`/accounting/fiscal-reconciliation/${year}/adjustments`, payload)).data,
  deleteAdjustment: async (id) => (await api.delete(`/accounting/fiscal-reconciliation/adjustments/${id}`)).data,
  copyPrevious: async (year) => (await api.post(`/accounting/fiscal-reconciliation/${year}/adjustments/copy-previous`)).data,
  exportExcel: async (year) => api.get(`/accounting/fiscal-reconciliation/${year}/export`, { responseType: 'blob' }),
};

// Mediciones NIIF de cierre: receivable_impairment | inventory_nrv | fx_remeasurement
export const niifMeasurementsAPI = {
  preview: async (kind, payload) => (await api.post(`/accounting/niif-measurements/${kind}/preview`, payload)).data,
  apply: async (kind, payload) => (await api.post(`/accounting/niif-measurements/${kind}/apply`, payload)).data,
  history: async (kind) => (await api.get('/accounting/niif-measurements', { params: { kind } })).data,
  reverse: async (id, reason) => (await api.post(`/accounting/niif-measurements/${id}/reverse`, { reason })).data,
  trm: async (date) => (await api.get('/accounting/niif-measurements/trm', { params: { date } })).data,
};

// Estados financieros NIIF para Pymes: financial-position | comprehensive-income | equity-changes
export const niifStatementsAPI = {
  get: async (report, params) => (await api.get(`/accounting/reports/niif/${report}`, { params })).data,
  exportExcel: async (report, params) => api.get(`/accounting/reports/niif/${report}/export`, { params, responseType: 'blob' }),
  exportPdf: async (report, params) => api.get(`/accounting/reports/niif/${report}/export`, { params: { ...params, format: 'pdf' }, responseType: 'blob' }),
  packagePdf: async (params) => api.get('/accounting/reports/niif-package/pdf', { params, responseType: 'blob' }),
  saveNote: async (year, key, payload) => (await api.put(`/accounting/reports/niif-notes/${year}/${key}`, payload)).data,
  saveSignatures: async (year, payload) => (await api.put(`/accounting/reports/niif-signatures/${year}`, payload)).data,
};

export const journalEntriesAPI = {
  getAll: async (params = {}, config = {}) => (await api.get('/accounting/journal-entries', { params, ...config })).data,
  getById: async (id) => (await api.get(`/accounting/journal-entries/${id}`)).data,
  create: async (payload) => (await api.post('/accounting/journal-entries', payload)).data,
  update: async (id, payload) => (await api.put(`/accounting/journal-entries/${id}`, payload)).data,
  post: async (id) => (await api.patch(`/accounting/journal-entries/${id}/post`)).data,
  void: async (id, reason) => (await api.patch(`/accounting/journal-entries/${id}/void`, { reason })).data,
  reverse: async (id, reason) => (await api.patch(`/accounting/journal-entries/${id}/reverse`, { reason })).data,
  // Cambia solo la cuenta de una línea (sin valores), con motivo obligatorio.
  changeLineAccount: async (id, lineId, payload) => (await api.patch(`/accounting/journal-entries/${id}/lines/${lineId}/account`, payload)).data,
};

// Terceros contables (clientes, proveedores y empleados en un solo buscador)
export const thirdPartiesAPI = {
  search: async (q, params = {}) => (await api.get('/accounting/third-parties', { params: { q, ...params } })).data,
};

export const THIRD_PARTY_TYPE_LABELS = { customer: 'Cliente', supplier: 'Proveedor', employee: 'Empleado' };

// ICA por municipio (configuración, pre-liquidación y causación)
export const icaAPI = {
  getConfig: async () => (await api.get('/accounting/ica/config')).data,
  createMunicipality: async (payload) => (await api.post('/accounting/ica/municipalities', payload)).data,
  updateMunicipality: async (id, payload) => (await api.put(`/accounting/ica/municipalities/${id}`, payload)).data,
  deleteMunicipality: async (id) => (await api.delete(`/accounting/ica/municipalities/${id}`)).data,
  setActivities: async (id, activities) => (await api.put(`/accounting/ica/municipalities/${id}/activities`, { activities })).data,
  assignBranches: async (assignments) => (await api.put('/accounting/ica/branches', { assignments })).data,
  report: async (params) => (await api.get('/accounting/ica/report', { params })).data,
  listSettlements: async (params = {}) => (await api.get('/accounting/ica/settlements', { params })).data,
  createSettlement: async (payload) => (await api.post('/accounting/ica/settlements', payload)).data,
  voidSettlement: async (id, reason) => (await api.patch(`/accounting/ica/settlements/${id}/void`, { reason })).data,
};

// Ingresos diferidos (anualidades, semestralidades): lista y amortización
export const deferredRevenueAPI = {
  list: async (params = {}) => (await api.get('/accounting/deferred-revenues', { params })).data,
  amortize: async (id = null) => (await api.post('/accounting/deferred-revenues/amortize', id ? { id } : {})).data,
};

// Formulario 2593 — Recibo electrónico del SIMPLE (cálculo por bimestre)
export const simple2593API = {
  get: async (year, period) => (await api.get('/accounting/simple-2593', { params: { year, period } })).data,
  list: async (year) => (await api.get('/accounting/simple-2593/receipts', { params: { year } })).data,
  save: async (year, period, inputs) => (await api.put('/accounting/simple-2593', { year, period, inputs })).data,
  present: async (year, period, inputs, formNumber) => (await api.post('/accounting/simple-2593/present', { year, period, inputs, form_number: formNumber })).data,
  reopen: async (year, period) => (await api.post('/accounting/simple-2593/reopen', { year, period })).data,
  exportExcel: async (year, period) => (await api.get('/accounting/simple-2593/export', { params: { year, period }, responseType: 'blob' })).data,
};

// Prorrateo del IVA descontable por período (art. 490 E.T.)
export const ivaProrrateoAPI = {
  report: async (params) => (await api.get('/accounting/iva-prorrateo', { params })).data,
  createEntry: async (payload) => (await api.post('/accounting/iva-prorrateo', payload)).data,
};

// Migración de movimientos entre cuentas (solo contabilidad)
export const accountMigrationsAPI = {
  list: async () => (await api.get('/accounting/account-migrations')).data,
  preview: async (payload) => (await api.post('/accounting/account-migrations/preview', payload)).data,
  thirdParties: async (params) => (await api.get('/accounting/account-migrations/third-parties', { params })).data,
  execute: async (payload) => (await api.post('/accounting/account-migrations', payload)).data,
};

export const accountMappingsAPI = {
  getAll: async () => (await api.get('/accounting/account-mappings')).data,
  create: async (payload) => (await api.post('/accounting/account-mappings', payload)).data,
  upsert: async (eventType, accountId) =>
    (await api.put(`/accounting/account-mappings/${eventType}`, { account_id: accountId })).data,
  remove: async (eventType) => (await api.delete(`/accounting/account-mappings/${eventType}`)).data,
  auditHistory: async (eventType) => (await api.get(`/accounting/account-mappings/${eventType}/audit`)).data,
};

export const accountingHealthAPI = {
  summary: async (params = {}) => (await api.get('/accounting/health', { params })).data,
  generateEntry: async (sourceType, sourceId) =>
    (await api.post(`/accounting/health/missing-entries/${sourceType}/${sourceId}/generate`)).data,
  generateAllEntries: async (items) =>
    (await api.post('/accounting/health/missing-entries/generate-all', { items })).data,
};

export const fixedAssetsAPI = {
  getAll: async (params = {}, config = {}) => (await api.get('/accounting/fixed-assets', { params, ...config })).data,
  getById: async (id) => (await api.get(`/accounting/fixed-assets/${id}`)).data,
  getReport: async (params = {}) => (await api.get('/accounting/fixed-assets/report', { params })).data,
  create: async (payload) => (await api.post('/accounting/fixed-assets', payload)).data,
  update: async (id, payload) => (await api.put(`/accounting/fixed-assets/${id}`, payload)).data,
  dispose: async (id, payload) => (await api.post(`/accounting/fixed-assets/${id}/dispose`, payload)).data,
  changeEstimate: async (id, payload) => (await api.post(`/accounting/fixed-assets/${id}/change-estimate`, payload)).data,
  impair: async (id, payload) => (await api.post(`/accounting/fixed-assets/${id}/impairments`, payload)).data,
  recordUsage: async (id, payload) => (await api.post(`/accounting/fixed-assets/${id}/usage`, payload)).data,
  getConfig: async () => (await api.get('/accounting/fixed-assets/config')).data,
  getFiscalReport: async (year) => (await api.get('/accounting/fixed-assets/fiscal-report', { params: { year } })).data,
  runDepreciation: async (period) => (await api.post('/accounting/fixed-assets/run-depreciation', period ? { period } : {})).data,
};

export const FIXED_ASSET_CATEGORY_LABELS = {
  vehiculo: 'Vehículo',
  maquinaria: 'Maquinaria',
  equipo_computo: 'Equipo de Cómputo',
  equipo_comunicacion: 'Equipo de Comunicación',
  muebles_enseres: 'Muebles y Enseres',
  construcciones: 'Construcciones y Edificaciones',
  terrenos: 'Terrenos (no se deprecian)',
  otro: 'Otro',
};

export const DEPRECIATION_METHOD_LABELS = {
  linea_recta: 'Línea recta',
  saldos_decrecientes: 'Saldos decrecientes (doble saldo)',
  unidades_produccion: 'Unidades de producción (horas, km, unidades)',
  menor_cuantia: 'Menor cuantía (hasta 50 UVT, todo en el mes de compra)',
  no_deprecia: 'No se deprecia',
};

export const loansAPI = {
  getAll: async (params = {}, config = {}) => (await api.get('/accounting/loans', { params, ...config })).data,
  getById: async (id) => (await api.get(`/accounting/loans/${id}`)).data,
  getReport: async () => (await api.get('/accounting/loans/report')).data,
  create: async (payload) => (await api.post('/accounting/loans', payload)).data,
  // Tabla de amortización sin guardar (sistema, periodicidad, tasa, gracia).
  preview: async (payload) => (await api.post('/accounting/loans/preview', payload)).data,
  payInstallment: async (loanId, installmentId, payload) => (await api.post(`/accounting/loans/${loanId}/installments/${installmentId}/pay`, payload)).data,
};

export const AMORTIZATION_SYSTEM_LABELS = {
  frances: 'Francés (cuota fija)',
  aleman: 'Alemán (abono fijo a capital)',
  americano: 'Americano (capital al final)',
};
export const PAYMENT_FREQUENCY_LABELS = { 1: 'Mensual', 2: 'Bimestral', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' };

export const LOAN_TYPE_LABELS = {
  bancario: 'Bancario',
  tercero: 'Con Tercero',
};

// Terceros nuevos pendientes de revisión contable (3.2).
export const thirdPartySetupAPI = {
  listPending: async () => (await api.get('/accounting/third-parties/pending-setup')).data,
  markConfigured: async (kind, id) => (await api.post(`/accounting/third-parties/${kind}/${id}/configured`)).data,
};

// Ajuste al peso (5.1): configuración y bitácora.
export const roundingAdjustmentAPI = {
  getConfig: async () => (await api.get('/accounting/rounding-adjustment/config')).data,
  updateConfig: async (payload) => (await api.put('/accounting/rounding-adjustment/config', payload)).data,
  list: async (params = {}) => (await api.get('/accounting/rounding-adjustments', { params })).data,
};

// Conciliación Bancaria (Fase 3 del plan de Contabilidad Pitbox).
export const bankAccountsAPI = {
  getAll: async (params = {}) => (await api.get('/accounting/bank-accounts', { params })).data,
  // Cuentas activas para el selector al cobrar/pagar -- endpoint sin rol
  // contable (cajeros, vendedores).
  getOptions: async () => (await api.get('/bank-account-options')).data,
  getById: async (id) => (await api.get(`/accounting/bank-accounts/${id}`)).data,
  create: async (payload) => (await api.post('/accounting/bank-accounts', payload)).data,
  update: async (id, payload) => (await api.put(`/accounting/bank-accounts/${id}`, payload)).data,

  // Import: multipart/form-data. `columnMapping`/`amountFormat` solo hacen
  // falta la primera vez que se ve el layout de un banco (si ya hay
  // plantilla guardada para la firma detectada, se aplica sola).
  previewImport: async (bankAccountId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return (await api.post(`/accounting/bank-accounts/${bankAccountId}/import/preview`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })).data;
  },
  runImport: async (bankAccountId, file, { columnMapping, dateFormat, amountFormat } = {}) => {
    const formData = new FormData();
    formData.append('file', file);
    if (columnMapping) formData.append('column_mapping', JSON.stringify(columnMapping));
    if (dateFormat) formData.append('date_format', dateFormat);
    if (amountFormat) formData.append('amount_format', JSON.stringify(amountFormat));
    return (await api.post(`/accounting/bank-accounts/${bankAccountId}/import`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })).data;
  },

  getReconciliation: async (bankAccountId, params = {}) =>
    (await api.get(`/accounting/bank-accounts/${bankAccountId}/reconciliation`, { params })).data,
  runAutoMatch: async (bankAccountId, toleranceDays) =>
    (await api.post(`/accounting/bank-accounts/${bankAccountId}/reconciliation/run-auto-match`, toleranceDays ? { tolerance_days: toleranceDays } : {})).data,
  matchManually: async (bankAccountId, txId, journalEntryLineId) =>
    (await api.post(`/accounting/bank-accounts/${bankAccountId}/reconciliation/${txId}/match`, { journal_entry_line_id: journalEntryLineId })).data,
  unmatch: async (bankAccountId, txId) =>
    (await api.post(`/accounting/bank-accounts/${bankAccountId}/reconciliation/${txId}/unmatch`)).data,
  ignore: async (bankAccountId, txId) =>
    (await api.post(`/accounting/bank-accounts/${bankAccountId}/reconciliation/${txId}/ignore`)).data,
};

export const RECONCILIATION_STATUS_LABELS = {
  pendiente: { label: 'Pendiente', className: 'bg-amber-100 text-amber-800' },
  conciliada: { label: 'Conciliada', className: 'bg-green-100 text-green-800' },
  ignorada: { label: 'Ignorada', className: 'bg-gray-200 text-gray-700' },
};

// Información Exógena DIAN (Fase 4 del plan de Contabilidad Pitbox).
export const exogenaAPI = {
  getFormats: async () => (await api.get('/accounting/exogena/formats')).data,
  toggleFormat: async (code, isEnabled) => (await api.put(`/accounting/exogena/formats/${code}`, { is_enabled: isEnabled })).data,
  setFormatOptions: async (code, options) => (await api.put(`/accounting/exogena/formats/${code}`, { options })).data,
  getConcepts: async (code, year) => (await api.get(`/accounting/exogena/formats/${code}/concepts`, { params: { year } })).data,
  saveConcepts: async (code, mappings) => (await api.put(`/accounting/exogena/formats/${code}/concepts`, { mappings })).data,
  getReadiness: async (code, year) => (await api.get(`/accounting/exogena/formats/${code}/readiness`, { params: { year } })).data,
  // format: 'xml' (archivo a presentar a la DIAN) | 'excel' (revisión legible)
  generate: async (code, year, format = 'xml') => api.get(`/accounting/exogena/formats/${code}/generate`, { params: { year, format }, responseType: 'blob' }),

  getManualRecords: async (formatCode, year) =>
    (await api.get('/accounting/exogena/manual-records', { params: { format_code: formatCode, year } })).data,
  createManualRecord: async (payload) => (await api.post('/accounting/exogena/manual-records', payload)).data,
  updateManualRecord: async (id, payload) => (await api.put(`/accounting/exogena/manual-records/${id}`, payload)).data,
  deleteManualRecord: async (id) => (await api.delete(`/accounting/exogena/manual-records/${id}`)).data,

  getShareholders: async (year) => (await api.get('/accounting/exogena/shareholders', { params: { year } })).data,
  createShareholder: async (payload) => (await api.post('/accounting/exogena/shareholders', payload)).data,
  updateShareholder: async (id, payload) => (await api.put(`/accounting/exogena/shareholders/${id}`, payload)).data,
  deleteShareholder: async (id) => (await api.delete(`/accounting/exogena/shareholders/${id}`)).data,
};

export const fiscalPeriodsAPI = {
  getAll: async (params = {}) => (await api.get('/accounting/fiscal-periods', { params })).data,
  close: async (id) => (await api.patch(`/accounting/fiscal-periods/${id}/close`)).data,
  reopen: async (id, reason) => (await api.patch(`/accounting/fiscal-periods/${id}/reopen`, { reason })).data,
};

export const financialReportsAPI = {
  trialBalance: async (params) => (await api.get('/accounting/reports/trial-balance', { params })).data,
  // Con saldo anterior/nuevo saldo, niveles del PUC y chequeos de cuadre.
  trialBalanceDetail: async (params) => (await api.get('/accounting/reports/trial-balance/detail', { params })).data,
  // Saldo de una cuenta por tercero (params: account_id, from, to, branch_id).
  // Cuadre por tercero: contabilidad vs. Cuentas por Cobrar / por Pagar (type=customer|supplier).
  thirdPartyReconciliation: async (params) => (await api.get('/accounting/reports/third-party-reconciliation', { params })).data,
  trialBalanceThirdParties: async (params) => (await api.get('/accounting/reports/trial-balance/third-parties', { params })).data,
  balanceGeneral: async (params) => (await api.get('/accounting/reports/balance-general', { params })).data,
  incomeStatement: async (params) => (await api.get('/accounting/reports/income-statement', { params })).data,
  // Resultado por proyecto (dimensión de proyecto; params: from, to, project_id, include_drafts)
  projects: async (params) => (await api.get('/accounting/reports/projects', { params })).data,
  libroDiario: async (params) => (await api.get('/accounting/reports/libro-diario', { params })).data,
  libroMayor: async (accountId, params) => (await api.get(`/accounting/reports/libro-mayor/${accountId}`, { params })).data,
  libroAuxiliar: async (params) => (await api.get('/accounting/reports/libro-auxiliar', { params })).data,
  libroIva: async (params) => (await api.get('/accounting/reports/libro-iva', { params })).data,
  aging: async (params) => (await api.get('/accounting/reports/aging', { params })).data,
  trialBalanceComparativo: async (params) => (await api.get('/accounting/reports/trial-balance-comparativo', { params })).data,
  retenciones: async (params) => (await api.get('/accounting/reports/retenciones', { params })).data,
  retencionesPracticadas: async (params) => (await api.get('/accounting/reports/retenciones-practicadas', { params })).data,
  cashflowIndirecto: async (params) => (await api.get('/accounting/reports/cashflow-indirecto', { params })).data,

  // Exportación Excel/PDF — mismos filtros que su endpoint JSON equivalente.
  exportTrialBalance: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/trial-balance/export', { params: { ...params, format }, responseType: 'blob' }),
  exportBalanceGeneral: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/balance-general/export', { params: { ...params, format }, responseType: 'blob' }),
  exportIncomeStatement: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/income-statement/export', { params: { ...params, format }, responseType: 'blob' }),
  exportLibroDiario: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/libro-diario/export', { params: { ...params, format }, responseType: 'blob' }),
  exportLibroMayor: (accountId, params = {}, format = 'excel') =>
    api.get(`/accounting/reports/libro-mayor/${accountId}/export`, { params: { ...params, format }, responseType: 'blob' }),
  exportLibroAuxiliar: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/libro-auxiliar/export', { params: { ...params, format }, responseType: 'blob' }),
  exportLibroIva: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/libro-iva/export', { params: { ...params, format }, responseType: 'blob' }),
  exportAging: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/aging/export', { params: { ...params, format }, responseType: 'blob' }),
  exportTrialBalanceComparativo: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/trial-balance-comparativo/export', { params: { ...params, format }, responseType: 'blob' }),
  exportRetenciones: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/retenciones/export', { params: { ...params, format }, responseType: 'blob' }),
  exportRetencionesPracticadas: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/retenciones-practicadas/export', { params: { ...params, format }, responseType: 'blob' }),
  exportCashflowIndirecto: (params = {}, format = 'excel') =>
    api.get('/accounting/reports/cashflow-indirecto/export', { params: { ...params, format }, responseType: 'blob' }),
};

export const openingBalancesAPI = {
  list: async (params = {}) => (await api.get('/accounting/opening-balances', { params })).data,
  createReceivable: async (payload) => (await api.post('/accounting/opening-balances/receivable', payload)).data,
  createPayable: async (payload) => (await api.post('/accounting/opening-balances/payable', payload)).data,
  createAccount: async (payload) => (await api.post('/accounting/opening-balances/account', payload)).data,
  createInventory: async (payload) => (await api.post('/accounting/opening-balances/inventory', payload)).data,
  getBridgeStatus: async () => (await api.get('/accounting/opening-balances/bridge-status')).data,
  closeBridge: async (payload) => (await api.post('/accounting/opening-balances/bridge-status/close', payload)).data,
  voidOpeningBalance: async (id, reason) => (await api.post(`/accounting/opening-balances/${id}/void`, { reason })).data,
  registerPayment: async (id, payload) => (await api.post(`/accounting/opening-balances/${id}/payments`, payload)).data,
};

export const ACCOUNT_TYPE_LABELS = {
  activo: 'Activo',
  pasivo: 'Pasivo',
  patrimonio: 'Patrimonio',
  ingreso: 'Ingreso',
  gasto: 'Gasto',
  costo: 'Costo',
};

export const SOURCE_TYPE_LABELS = {
  sale: 'Venta',
  purchase: 'Compra',
  expense: 'Gasto',
  cash_session: 'Cierre de Caja',
  manual: 'Manual',
  adjustment: 'Ajuste',
  payroll: 'Nómina',
  payroll_provisions: 'Aportes y provisiones de nómina',
  payroll_payment: 'Pago de nómina',
  payroll_cesantias_year_end: 'Causación anual de cesantías',
  payroll_provision_adjustment: 'Ajuste anual de provisiones de nómina',
  project_material: 'Materiales a obra (proyecto)',
  project_labor: 'Nómina reclasificada a obras',
  project_retention: 'Retención de garantía (obra)',
  payment: 'Recaudo de cartera',
  purchase_payment: 'Pago a proveedor',
  expense_payment: 'Pago de gasto',
  work_order_payment: 'Abono de OT',
  customer_return: 'Devolución de cliente',
  supplier_return: 'Devolución a proveedor',
  credit_note: 'Nota crédito',
  debit_note: 'Nota débito',
  customer_advance: 'Anticipo de cliente',
  customer_advance_application: 'Aplicación de anticipo',
  customer_advance_refund: 'Devolución de anticipo',
  customer_advance_reassignment: 'Traslado de anticipo',
  fixed_asset_depreciation: 'Depreciación',
  fixed_asset_disposal: 'Baja de activo fijo',
  fixed_asset_impairment: 'Deterioro de activo fijo',
  loan_payment: 'Pago de préstamo',
  reclassification: 'Reclasificación',
  ica_settlement: 'Liquidación ICA',
  ica_autoretention: 'Autorretención ICA',
  iva_prorrateo: 'Prorrateo de IVA',
  opening_balance: 'Saldo inicial',
  year_end_close: 'Cierre de año',
  internal_consumption: 'Consumo interno',
  inventory_adjustment: 'Ajuste de inventario',
  product_cost_correction: 'Corrección de costo (ajuste de precio)',
  product_initial_stock: 'Inventario inicial',
  product_bulk_import: 'Importación de inventario',
  niif_receivable_impairment: 'Deterioro de cartera (NIIF)',
  niif_inventory_nrv: 'Deterioro de inventarios — VNR (NIIF)',
  niif_fx_remeasurement: 'Diferencia en cambio (NIIF)',
  niif_deferred_tax: 'Impuesto diferido (NIIF)',
};

// Clasificación tributaria de compras (pantalla del contador): concepto de
// retención por categoría y excepciones por producto.
export const taxClassificationAPI = {
  overview: async (year) => (await api.get('/accounting/tax-classification', { params: { year } })).data,
  lines: async (year, concept_id, paging = {}) => (await api.get('/accounting/tax-classification/lines', { params: { year, concept_id, ...paging } })).data,
  saveCategories: async (assignments) => (await api.put('/accounting/tax-classification/categories', { assignments })).data,
  products: async (params) => (await api.get('/accounting/tax-classification/products', { params })).data,
  saveProducts: async (product_ids, concept_id) => (await api.put('/accounting/tax-classification/products', { product_ids, concept_id })).data,
};
