// frontend/src/api/payroll.js
//
// Cliente API del módulo de Nómina Electrónica. Espeja exactamente las
// rutas montadas en backend/src/server.js bajo /api/payroll/* (ver
// routes/payroll/*.routes.js) — no hay endpoints inventados aquí.
//
// Convención: igual que suppliers.js/adjustments.js, cada función retorna
// `response.data` (el body JSON `{ success, data, message, pagination? }`),
// EXCEPTO las descargas de XML/PDF, que retornan la respuesta axios cruda
// con `responseType: 'blob'` (mismo patrón que sales.js#generatePDF) porque
// el componente necesita el blob completo, no un JSON.
import api from './axios';

// ── Saldos iniciales de nómina — /api/payroll/opening-balances ───────
export const payrollOpeningBalancesAPI = {
  list: async (year) => (await api.get('/payroll/opening-balances', { params: { year } })).data,
  save: async (data) => (await api.put('/payroll/opening-balances', data)).data,
  remove: async (id) => (await api.delete(`/payroll/opening-balances/${id}`)).data,
  generateEntry: async (year) => (await api.post('/payroll/opening-balances/entry', { year })).data,
  // Excel: plantilla con los empleados del año e importación (validar con dryRun).
  importTemplate: async (year) => (await api.get('/payroll/opening-balances/import/template', { params: { year }, responseType: 'blob' })).data,
  importFile: async (file, { year, dryRun = true } = {}) => {
    const fd = new FormData();
    fd.append('archivo', file);
    return (await api.post('/payroll/opening-balances/import', fd, { params: { year, dry_run: dryRun }, headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
};

// ── Empleados — /api/payroll/employees ──────────────────────────────
export const employeesAPI = {
  getAll: async (params = {}) => {
    const response = await api.get('/payroll/employees', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/payroll/employees/${id}`);
    return response.data;
  },
  create: async (employeeData) => {
    const response = await api.post('/payroll/employees', employeeData);
    return response.data;
  },
  update: async (id, employeeData) => {
    const response = await api.put(`/payroll/employees/${id}`, employeeData);
    return response.data;
  },
  deactivate: async (id) => {
    const response = await api.patch(`/payroll/employees/${id}/deactivate`);
    return response.data;
  },
  activate: async (id) => {
    const response = await api.patch(`/payroll/employees/${id}/activate`);
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/payroll/employees/${id}`);
    return response.data;
  },
  getStats: async () => {
    const response = await api.get('/payroll/employees/stats');
    return response.data;
  },
  // Mejora #5: contratos a término fijo por vencer (o ya vencidos) dentro
  // de `days` días (default 30 en el backend). Solo lectura.
  getExpiringContracts: async (days) => {
    const response = await api.get('/payroll/employees/contracts/expiring', { params: { days } });
    return response.data;
  },
  // Libro de vacaciones: resumen de todos, detalle de uno y saldo inicial.
  getVacationBooks: async (params = {}) => {
    const response = await api.get('/payroll/employees/vacations', { params });
    return response.data;
  },
  getVacationBook: async (id, params = {}) => {
    const response = await api.get(`/payroll/employees/${id}/vacations`, { params });
    return response.data;
  },
  setVacationOpening: async (id, data) => {
    const response = await api.put(`/payroll/employees/${id}/vacations/opening`, data);
    return response.data;
  },
};

// ── Conceptos de nómina — /api/payroll/concepts ─────────────────────
// Nota: a diferencia de empleados/periodos/documentos, getAll aquí NO pagina
// (el controller retorna `findAll`, sin `pagination` en la respuesta) — es
// un catálogo, se espera una lista corta.
export const payrollConceptsAPI = {
  getAll: async (params = {}) => {
    const response = await api.get('/payroll/concepts', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/payroll/concepts/${id}`);
    return response.data;
  },
  create: async (conceptData) => {
    const response = await api.post('/payroll/concepts', conceptData);
    return response.data;
  },
  update: async (id, conceptData) => {
    const response = await api.put(`/payroll/concepts/${id}`, conceptData);
    return response.data;
  },
  deactivate: async (id) => {
    const response = await api.patch(`/payroll/concepts/${id}/deactivate`);
    return response.data;
  },
  activate: async (id) => {
    const response = await api.patch(`/payroll/concepts/${id}/activate`);
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/payroll/concepts/${id}`);
    return response.data;
  },
};

// ── Periodos de nómina — /api/payroll/periods ───────────────────────
export const payrollPeriodsAPI = {
  // 6.1 — flujograma: etapas, validaciones previas, responsables y bitácora.
  getWorkflow: async (id) => (await api.get(`/payroll/periods/${id}/workflow`)).data,
  getAll: async (params = {}) => {
    const response = await api.get('/payroll/periods', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/payroll/periods/${id}`);
    return response.data;
  },
  create: async (periodData) => {
    const response = await api.post('/payroll/periods', periodData);
    return response.data;
  },
  update: async (id, periodData) => {
    const response = await api.put(`/payroll/periods/${id}`, periodData);
    return response.data;
  },
  // Sugiere fechas para un periodo nuevo (basado en el último periodo de
  // esa sede+tipo, o en la quincena/mes en curso si no hay ninguno) — solo
  // una sugerencia editable, no crea nada.
  suggestNext: async ({ branch_id, period_type } = {}) => {
    const response = await api.get('/payroll/periods/suggest-next', { params: { branch_id, period_type } });
    return response.data;
  },
  // Vuelve a calcular liquidation_preview de un periodo ya 'liquidado' —
  // para cuando el usuario agrega/borra novedades después de liquidar.
  recalculatePreview: async (id) => {
    const response = await api.post(`/payroll/periods/${id}/recalculate-preview`);
    return response.data;
  },
  // Copia las novedades de un periodo anterior (autodetectado por sede+
  // periodicidad si no se pasa source_period_id) — ver copyNovedadesFromPreviousPeriod.
  copyNovedades: async (id, source_period_id) => {
    const response = await api.post(`/payroll/periods/${id}/copy-novedades`, { source_period_id });
    return response.data;
  },
  // Horas extra y recargos desde la planilla de las obras (Fase 4, req. 1.1).
  getProjectHours: async (id) => (await api.get(`/payroll/periods/${id}/project-hours`)).data,
  generateProjectHours: async (id) => (await api.post(`/payroll/periods/${id}/project-hours`)).data,
  // Avanza el periodo UNA posición en abierto -> liquidado -> emitido ->
  // cerrado (ver PERIOD_STATUS_ORDER en constants/payroll.js). Al pasar a
  // 'liquidado' el backend calcula (sin tocar la DIAN) y devuelve
  // `data.preview` con el detalle por empleado. Cuando status='emitido', el
  // backend liquida+emite todos los empleados activos y puede responder 200
  // (todos aceptados) o 207 (aceptados parcialmente, el periodo NO avanza y
  // queda en 'liquidado'). Como 207 sigue siendo un 2xx, axios NO lanza
  // error en ese caso: el store debe leer `response.success` para
  // distinguirlo de un 200 real, no solo el catch.
  changeStatus: async (id, status) => {
    const response = await api.patch(`/payroll/periods/${id}/status`, { status });
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/payroll/periods/${id}`);
    return response.data;
  },
};

// ── Novedades — /api/payroll/novedades ──────────────────────────────
// Siempre se consultan/crean en el contexto de un periodo abierto/liquidado
// (ver validaciones en payrollNovedades.controller.js).
export const payrollNovedadesAPI = {
  // payroll_period_id es obligatorio; employee_id es opcional (filtra por
  // empleado dentro del periodo).
  getAll: async ({ payroll_period_id, employee_id } = {}) => {
    const response = await api.get('/payroll/novedades', {
      params: { payroll_period_id, employee_id },
    });
    return response.data;
  },
  // Body: { employee_id, payroll_period_id, payroll_concept_id?,
  //         dian_category?, payload?, unpaid_days?, notes? }
  // Debe traer dian_category (ver NOVEDAD_CATEGORIES en constants/payroll.js)
  // o unpaid_days > 0 — el backend rechaza si no viene ninguno de los dos.
  create: async (novedadData) => {
    const response = await api.post('/payroll/novedades', novedadData);
    return response.data;
  },
  // Días y valor sugeridos mientras se captura (fechas/cantidad → pesos).
  suggest: async (data) => {
    const response = await api.post('/payroll/novedades/suggest', data);
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/payroll/novedades/${id}`);
    return response.data;
  },
};

// ── Documentos de nómina — /api/payroll/documents ───────────────────
// Solo lectura + Nota de Ajuste. La emisión del NominaIndividual normal
// vive en payrollPeriodsAPI.changeStatus('emitido'), no aquí.
export const payrollDocumentsAPI = {
  getAll: async (params = {}) => {
    const response = await api.get('/payroll/documents', { params });
    return response.data;
  },
  // Incluye `resumen` (resumenLiquidacionParaImpresion) y `adjustments`
  // (histórico de Notas de Ajuste ya asociadas a este documento).
  getById: async (id) => {
    const response = await api.get(`/payroll/documents/${id}`);
    return response.data;
  },
  // Devuelve la respuesta axios cruda (responseType: blob) — el documento
  // aún no tiene XML si no ha sido emitido (400 del backend en ese caso).
  downloadXml: (id) => api.get(`/payroll/documents/${id}/xml`, { responseType: 'blob' }),
  // Ídem — 400 si el documento no tiene liquidación generada todavía.
  downloadPdf: (id) => api.get(`/payroll/documents/${id}/pdf`, { responseType: 'blob' }),
  // Crea la Nota de Ajuste (Reemplazar/Eliminar). Requiere que el
  // PayrollDocument esté 'accepted' con CUNE — si no, el backend responde
  // 400. Responde 201 de inmediato con la fila en 'pending'; el envío real
  // a la DIAN es fire-and-forget — hay que refrescar vía getById para ver
  // el estado final (pending -> sending -> accepted/rejected).
  createAdjustment: async (payrollDocumentId, { adjustment_type, reason }) => {
    const response = await api.post(`/payroll/documents/${payrollDocumentId}/adjustments`, {
      adjustment_type,
      reason,
    });
    return response.data;
  },
};

// ── Certificados de Ingresos y Retenciones — /api/payroll/certificates ──
// Mejora #6: solo lectura, agrega PayrollDocument ya aceptados por la DIAN
// por año fiscal. No crea ni modifica nada.
export const payrollCertificatesAPI = {
  // Empleados con al menos un documento aceptado en `year` (default: año
  // calendario anterior, calculado en el backend) + total neto pagado.
  getAvailable: async (year) => {
    const response = await api.get('/payroll/certificates', { params: { year } });
    return response.data;
  },
  // Resumen agregado (JSON) de un empleado para un año — usado antes de
  // descargar el PDF. 404 si el empleado no tiene documentos aceptados ese año.
  getSummary: async (employeeId, year) => {
    const response = await api.get(`/payroll/certificates/${employeeId}`, { params: { year } });
    return response.data;
  },
  // Devuelve la respuesta axios cruda (responseType: blob) — mismo patrón
  // que payrollDocumentsAPI.downloadPdf.
  downloadPdf: (employeeId, year) => api.get(`/payroll/certificates/${employeeId}/pdf`, { params: { year }, responseType: 'blob' }),
};

// ── Liquidación definitiva / finiquito — /api/payroll/termination ──
// Mejora #7: cálculo de cesantías/intereses/prima/vacaciones pendientes al
// retirar un empleado, + emisión del Documento Soporte de Nómina de esa
// liquidación a la DIAN. Ver payrollTerminationService.js.
// ── Liquidación de vacaciones fuera de período (6.5) — /api/payroll/vacations ──
export const payrollVacationPaymentsAPI = {
  list: async (params = {}) => (await api.get('/payroll/vacations', { params })).data,
  create: async (data) => (await api.post('/payroll/vacations', data)).data,
  pay: async (id, data) => (await api.post(`/payroll/vacations/${id}/pay`, data)).data,
  attach: async (id, periodId) => (await api.post(`/payroll/vacations/${id}/attach`, { period_id: periodId })).data,
  void: async (id, reason) => (await api.post(`/payroll/vacations/${id}/void`, { reason })).data,
  // PDF del comprobante. Respuesta axios cruda (blob).
  downloadPdf: (id) => api.get(`/payroll/vacations/${id}/pdf`, { responseType: 'blob' }),
};

export const payrollTerminationAPI = {
  // Empleados con termination_date registrada — candidatos a liquidar —
  // con already_settled indicando si ya se emitió con éxito antes.
  getPending: async () => {
    const response = await api.get('/payroll/termination/pending');
    return response.data;
  },
  // PDF del comprobante de liquidación (6.3). Respuesta axios cruda (blob).
  // Si ya fue emitida y aceptada se arma con lo firmado; si no, es un borrador.
  downloadPdf: (employeeId, { indemnizacion, bonifRetiro } = {}) => api.get(`/payroll/termination/${employeeId}/pdf`, {
    params: { indemnizacion, bonifRetiro },
    responseType: 'blob',
  }),
  // Cálculo completo SIN persistir nada — para revisar antes de emitir.
  preview: async (employeeId, { indemnizacion, bonifRetiro } = {}) => {
    const response = await api.get(`/payroll/termination/${employeeId}/preview`, {
      params: { indemnizacion, bonifRetiro },
    });
    return response.data;
  },
  // Emite el documento a la DIAN. Puede responder 207 (DIAN rechazó, no es
  // un error de red) — el caller debe leer response.data igual que en
  // payrollPeriodsAPI.changeStatus.
  emit: async (employeeId, { indemnizacion, bonifRetiro } = {}) => {
    const response = await api.post(`/payroll/termination/${employeeId}/emit`, {
      indemnizacion, bonifRetiro,
    });
    return response.data;
  },
};

// ── Dashboard de costos de nómina — /api/payroll/dashboard ──────────
// Mejora #8: solo lectura, agrega PayrollDocument/PayrollNovedad ya
// aceptados por la DIAN. No crea ni modifica nada.
export const payrollDashboardAPI = {
  // params opcionales: { desde, hasta } (YYYY-MM-DD) — por defecto,
  // últimos 12 meses (calculado en el backend) — y { branch_id } para
  // aislar una sola sede.
  get: async (params = {}) => {
    const response = await api.get('/payroll/dashboard', { params });
    return response.data;
  },
};

// ── Configuración de nómina (porcentajes de recargo) ────────────────
// GET es de lectura libre; PUT requiere admin/super_admin (el backend lo
// valida, esto es solo el cliente HTTP).
// Planilla PILA del mes (backend/src/services/payroll/pila/). `download`
// devuelve la respuesta axios cruda (blob), igual que las demás descargas.
export const payrollPilaAPI = {
  preview: async (year, month) => {
    const response = await api.get('/payroll/pila/preview', { params: { year, month } });
    return response.data;
  },
  download: (year, month) => api.get('/payroll/pila/download', { params: { year, month }, responseType: 'blob' }),
  // Planilla anterior (TXT o Excel): devuelve cambios propuestos, sin escribir nada.
  analyzeImport: async (file) => {
    const form = new FormData();
    form.append('file', file);
    const response = await api.post('/payroll/pila/import/analyze', form, { headers: { 'Content-Type': 'multipart/form-data' } });
    return response.data;
  },
  applyImport: async (changes) => {
    const response = await api.post('/payroll/pila/import/apply', { changes });
    return response.data;
  },
  // Excel con la plantilla de la empresa (o la estándar). Blob crudo.
  downloadExcel: (year, month) => api.get('/payroll/pila/download-excel', { params: { year, month }, responseType: 'blob' }),
  getExcelTemplate: async () => (await api.get('/payroll/pila/excel-template')).data,
  learnExcelTemplate: async (file) => {
    const form = new FormData();
    form.append('file', file);
    return (await api.post('/payroll/pila/excel-template/learn', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  saveExcelTemplate: async (template) => (await api.put('/payroll/pila/excel-template', { template })).data,
  resetExcelTemplate: async () => (await api.delete('/payroll/pila/excel-template')).data,
};

export const payrollSettingsAPI = {
  get: async () => {
    const response = await api.get('/payroll/settings');
    return response.data;
  },
  update: async (percentages) => {
    const response = await api.put('/payroll/settings', percentages);
    return response.data;
  },
  // Carga el catálogo de EPS/AFP/cesantías/ARL/cajas/SENA/ICBF como proveedores marcados
  loadFundCatalog: async () => {
    const response = await api.post('/payroll/settings/fund-catalog');
    return response.data;
  },
};

// ── Contabilidad de nómina — comprobantes y desembolsos ────────────
// Ver backend/src/services/payroll/payrollAccountingService.js.
export const payrollAccountingAPI = {
  // Comprobantes del periodo, pagos registrados, documentos con su estado
  // de pago y seguridad social pendiente.
  getPeriod: async (periodId) => {
    const response = await api.get(`/payroll/periods/${periodId}/accounting`);
    return response.data;
  },
  // Genera los comprobantes de un periodo emitido que no los tenga (no duplica).
  generate: async (periodId) => {
    const response = await api.post(`/payroll/periods/${periodId}/accounting/generate`);
    return response.data;
  },
  // Body: { payment_type: 'net_pay'|'social_security', payment_date,
  //         bank_account_id?, reference?, employee_ids? }
  createPayment: async (periodId, payment) => {
    const response = await api.post(`/payroll/periods/${periodId}/payments`, payment);
    return response.data;
  },
  voidPayment: async (periodId, paymentId, reason) => {
    const response = await api.post(`/payroll/periods/${periodId}/payments/${paymentId}/void`, { reason });
    return response.data;
  },
  // Reemplaza los comprobantes del periodo por unos recalculados — admin.
  // Las notas de ajuste aceptadas lo hacen solas.
  regenerate: async (periodId) => {
    const response = await api.post(`/payroll/periods/${periodId}/accounting/regenerate`);
    return response.data;
  },
  // Cierre anual: causación (modo year_end) o ajuste de lo provisionado (monthly) — admin.
  closeCesantiasYear: async (year) => {
    const response = await api.post('/payroll/settings/cesantias-year-end', { year });
    return response.data;
  },
  // Saldo de cesantías al 31-dic por empleado, lo consignado y lo pendiente.
  getCesantiasAnnual: async (year) => {
    const response = await api.get('/payroll/settings/cesantias-annual', { params: { year } });
    return response.data;
  },
  // Body: { year, payment_date, bank_account_id?, reference?, employee_ids? }
  consignCesantias: async (payload) => {
    const response = await api.post('/payroll/settings/cesantias-annual/consign', payload);
    return response.data;
  },
  voidCesantiasPayment: async (paymentId, reason) => {
    const response = await api.post(`/payroll/settings/cesantias-annual/payments/${paymentId}/void`, { reason });
    return response.data;
  },
};

// ── Default export (compatibilidad con el estilo de dian.js) ───────
const payrollAPI = {
  employees: employeesAPI,
  concepts: payrollConceptsAPI,
  periods: payrollPeriodsAPI,
  novedades: payrollNovedadesAPI,
  documents: payrollDocumentsAPI,
  certificates: payrollCertificatesAPI,
  termination: payrollTerminationAPI,
  dashboard: payrollDashboardAPI,
  settings: payrollSettingsAPI,
  accounting: payrollAccountingAPI,
};

export default payrollAPI;