// frontend/src/api/ophthalmic.js
// Consultorio oftálmico. Ver backend/src/routes/ophthalmic/ophthalmic.routes.js.
import api from './axios';

export const ophthalmicApi = {
  // Fase 0: configuración del consultorio por sede.
  getSettings: (branchId) => api.get('/ophthalmic/settings', { params: { branch_id: branchId || undefined } }),
  listBranches: () => api.get('/ophthalmic/settings/branches'),
  saveSettings: (data) => api.put('/ophthalmic/settings', data),

  // Fase 1: pacientes.
  patientCatalogs: () => api.get('/ophthalmic/patients/catalogs'),
  listPatients: (params, opts) => api.get('/ophthalmic/patients', { params, ...(opts || {}) }),
  getPatient: (id) => api.get(`/ophthalmic/patients/${id}`),
  createPatient: (data) => api.post('/ophthalmic/patients', data),
  updatePatient: (id, data) => api.put(`/ophthalmic/patients/${id}`, data),

  // Fase 1: agenda y admisión.
  professionals: () => api.get('/ophthalmic/appointments/professionals'),
  listAppointments: (params) => api.get('/ophthalmic/appointments', { params }),
  createAppointment: (data) => api.post('/ophthalmic/appointments', data),
  confirmAppointment: (id) => api.patch(`/ophthalmic/appointments/${id}/confirm`),
  rescheduleAppointment: (id, data) => api.patch(`/ophthalmic/appointments/${id}/reschedule`, data),
  cancelAppointment: (id, reason) => api.patch(`/ophthalmic/appointments/${id}/cancel`, { reason }),
  noShowAppointment: (id) => api.patch(`/ophthalmic/appointments/${id}/no-show`),
  admitAppointment: (id, data) => api.patch(`/ophthalmic/appointments/${id}/admit`, data),
  attendAppointment: (id) => api.patch(`/ophthalmic/appointments/${id}/attend`),
  sendAppointmentWhatsApp: (id, type) => api.post(`/ophthalmic/appointments/${id}/whatsapp`, { type }),

  // Fase 2: profesionales, atención, historia clínica, fórmulas y ayudas diagnósticas.
  clinicalCatalogs: () => api.get('/ophthalmic/clinical/catalogs'),
  templateDesigns: () => api.get('/ophthalmic/clinical/template-designs'),
  saveTemplateDesign: (data) => api.post('/ophthalmic/clinical/template-designs', data),
  setTemplateActive: (key, active) => api.patch(`/ophthalmic/clinical/template-designs/${key}/active`, { active }),
  myProfessional: () => api.get('/ophthalmic/professionals/me'),
  listProfessionalProfiles: () => api.get('/ophthalmic/professionals'),
  getProfessionalProfile: (userId) => api.get(`/ophthalmic/professionals/${userId}`),
  saveProfessionalProfile: (userId, data) => api.put(`/ophthalmic/professionals/${userId}`, data),
  clinicalHistory: (patientId) => api.get(`/ophthalmic/patients/${patientId}/clinical-history`),
  accessLog: (patientId) => api.get(`/ophthalmic/patients/${patientId}/access-log`),
  openEncounter: (appointmentId) => api.post('/ophthalmic/encounters', { appointment_id: appointmentId }),
  getEncounter: (id) => api.get(`/ophthalmic/encounters/${id}`),
  saveDraft: (id, data) => api.put(`/ophthalmic/encounters/${id}/draft`, data),
  signEncounter: (id) => api.post(`/ophthalmic/encounters/${id}/sign`),
  correctEncounter: (id, data) => api.post(`/ophthalmic/encounters/${id}/corrections`, data),
  annulEncounter: (id, reason) => api.post(`/ophthalmic/encounters/${id}/annul`, { reason }),
  issuePrescription: (encounterId, data) => api.post(`/ophthalmic/encounters/${encounterId}/prescriptions`, data),
  prescriptionPdf: (id) => api.get(`/ophthalmic/prescriptions/${id}/pdf`, { responseType: 'blob' }),
  encounterPdf: (id) => api.get(`/ophthalmic/encounters/${id}/pdf`, { responseType: 'blob' }),
  // RDA (Resumen Digital de Atención)
  rdaCatalogs: () => api.get('/ophthalmic/rda/catalogs'),
  getRdaConfig: (branchId) => api.get('/ophthalmic/rda/config', { params: { branch_id: branchId } }),
  saveRdaConfig: (data) => api.put('/ophthalmic/rda/config', data),
  testRdaConfig: (branchId) => api.post('/ophthalmic/rda/config/test', { branch_id: branchId }),
  listRda: (params, opts = {}) => api.get('/ophthalmic/rda/documents', { params, ...opts }),
  encounterRda: (id) => api.get(`/ophthalmic/encounters/${id}/rda`),
  generateRda: (id, kind = 'consulta') => api.post(`/ophthalmic/encounters/${id}/rda`, { kind }),
  getPatientStatement: (patientId) => api.get(`/ophthalmic/patients/${patientId}/statement`),
  saveStatement: (encounterId, data) => api.put(`/ophthalmic/encounters/${encounterId}/statement`, data),
  sendRda: (docId) => api.post(`/ophthalmic/rda/documents/${docId}/send`),
  rdaJson: (docId) => api.get(`/ophthalmic/rda/documents/${docId}/json`, { responseType: 'blob' }),
  annulPrescription: (id, reason) => api.post(`/ophthalmic/prescriptions/${id}/annul`, { reason }),
  addExamOrder: (encounterId, data) => api.post(`/ophthalmic/encounters/${encounterId}/exam-orders`, data),
  setExamResult: (id, resultText) => api.patch(`/ophthalmic/exam-orders/${id}/result`, { result_text: resultText }),
  cancelExamOrder: (id) => api.patch(`/ophthalmic/exam-orders/${id}/cancel`),

  // Fase 3: tarifas y cobro de la consulta.
  listTariffs: () => api.get('/ophthalmic/tariffs'),
  tariffProducts: (search) => api.get('/ophthalmic/tariffs/products', { params: { search: search || undefined } }),
  setTariff: (type, productId) => api.put(`/ophthalmic/tariffs/${type}`, { product_id: productId || null }),
  createDefaultTariffs: (prices) => api.post('/ophthalmic/tariffs/defaults', { prices }),
  chargePreview: (appointmentId) => api.get(`/ophthalmic/appointments/${appointmentId}/charge`),
  chargeAppointment: (appointmentId, data) => api.post(`/ophthalmic/appointments/${appointmentId}/charge`, data),
  listCharges: (params) => api.get('/ophthalmic/charges', { params }),
  // Fase 5: controles por vencer
  listRxReminders: (params) => api.get('/ophthalmic/rx-reminders', { params }),
  sendRxReminder: (prescriptionId, channel) => api.post(`/ophthalmic/rx-reminders/${prescriptionId}`, { channel }),
  // Fase 6: RIPS, factura en salud, pagadores, radicación y glosas
  ripsCatalogs: () => api.get('/ophthalmic/rips/catalogs'),
  listContracts: (params) => api.get('/ophthalmic/contracts', { params }),
  saveContract: (id, data) => (id ? api.put(`/ophthalmic/contracts/${id}`, data) : api.post('/ophthalmic/contracts', data)),
  getRipsConfig: () => api.get('/ophthalmic/rips/config'),
  saveRipsConfig: (data) => api.put('/ophthalmic/rips/config', data),
  testRipsConfig: () => api.post('/ophthalmic/rips/config/test', {}),
  listRipsInvoices: (params) => api.get('/ophthalmic/rips/invoices', { params }),
  getRipsInvoice: (saleId) => api.get(`/ophthalmic/rips/invoices/${saleId}`),
  generateRips: (saleId) => api.post(`/ophthalmic/rips/invoices/${saleId}/generate`, {}),
  ripsAdjustment: (saleId) => api.post(`/ophthalmic/rips/invoices/${saleId}/adjustment`, {}),
  sendRips: (docId) => api.post(`/ophthalmic/rips/documents/${docId}/send`, {}),
  ripsFiling: (docId, data) => api.post(`/ophthalmic/rips/documents/${docId}/filing`, data),
  ripsJson: (docId) => api.get(`/ophthalmic/rips/documents/${docId}/json`, { responseType: 'blob' }),
  createGlosa: (saleId, data) => api.post(`/ophthalmic/rips/invoices/${saleId}/glosas`, data),
  respondGlosa: (id, data) => api.post(`/ophthalmic/rips/glosas/${id}/respond`, data),
};

export const RIPS_STATUS = {
  sin_generar: { label: 'Sin generar', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200' },
  generado: { label: 'Generado', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200' },
  con_errores: { label: 'Con errores', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' },
  validado: { label: 'Listo para enviar', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200' },
  enviado: { label: 'Enviado', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200' },
  aceptado: { label: 'Con CUV', cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200' },
  rechazado: { label: 'Rechazado por el MUV', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' },
  reemplazado: { label: 'Reemplazado', cls: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-300' },
};

export const COP = (n) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(n) || 0);

// Agendamiento en línea: configuración (interna) y página pública /citas/:slug.
export const onlineBookingApi = {
  getConfig: (branchId) => api.get('/ophthalmic/online-booking', { params: { branch_id: branchId } }),
  saveConfig: (data) => api.put('/ophthalmic/online-booking', data),
  qr: () => api.get('/ophthalmic/online-booking/qr.png', { responseType: 'blob' }),
  publicInfo: (slug) => api.get(`/public/ophthalmic/${slug}`),
  availability: (slug, branchId, params) => api.get(`/public/ophthalmic/${slug}/${branchId}/availability`, { params }),
  book: (slug, branchId, data) => api.post(`/public/ophthalmic/${slug}/${branchId}/appointments`, data),
  status: (token) => api.get(`/public/ophthalmic-appointments/${token}`),
  cancel: (token, reason) => api.post(`/public/ophthalmic-appointments/${token}/cancel`, { reason }),
  divipola: () => api.get('/public/divipola'),
};

export const RDA_STATUS = {
  generado: { label: 'Listo para enviar', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200' },
  con_errores: { label: 'Con errores', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' },
  enviado: { label: 'Enviado', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200' },
  aceptado: { label: 'Aceptado', cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200' },
  duplicado: { label: 'Ya recibido', cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200' },
  rechazado: { label: 'Rechazado', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' },
  error: { label: 'Error de envío', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
  reemplazado: { label: 'Reemplazado', cls: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-300' },
};

/** Abre un PDF en otra pestaña (la pestaña se abre en el clic para que no la bloqueen). */
async function openPdf(load) {
  const win = window.open('', '_blank');
  try {
    const r = await load();
    const url = URL.createObjectURL(new Blob([r.data], { type: 'application/pdf' }));
    if (win) win.location.href = url; else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    win?.close();
    throw e;
  }
}
export const openEncounterPdf = (id) => openPdf(() => ophthalmicApi.encounterPdf(id));

/** Abre el PDF de una fórmula en otra pestaña (la pestaña se abre en el clic para que no la bloqueen). */
export async function openPrescriptionPdf(id) {
  const win = window.open('', '_blank');
  try {
    const r = await ophthalmicApi.prescriptionPdf(id);
    const url = URL.createObjectURL(new Blob([r.data], { type: 'application/pdf' }));
    if (win) win.location.href = url; else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    win?.close();
    throw e;
  }
}

export const ENCOUNTER_STATUS = {
  borrador: { label: 'Borrador', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
  firmada: { label: 'Firmada', cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200' },
  anulada: { label: 'Anulada', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' },
};

export const PROVIDER_TYPES = [
  { value: 'independent_professional', label: 'Profesional independiente' },
  { value: 'ips', label: 'IPS (institución prestadora)' },
];

export const PROFESSIONS = [
  { value: 'optometrist', label: 'Optómetra' },
  { value: 'ophthalmologist', label: 'Oftalmólogo' },
];

export const HABILITATED_SERVICES = [
  { value: 'consulta_optometria', label: 'Consulta de optometría' },
  { value: 'consulta_oftalmologia', label: 'Consulta de oftalmología' },
  { value: 'procedimientos', label: 'Procedimientos' },
  { value: 'ayudas_diagnosticas', label: 'Ayudas diagnósticas' },
];

export const providerTypeLabel = (v) => PROVIDER_TYPES.find((p) => p.value === v)?.label || '—';

export const APPOINTMENT_TYPES = [
  { value: 'consulta_optometria', label: 'Consulta de optometría' },
  { value: 'consulta_oftalmologia', label: 'Consulta de oftalmología' },
  { value: 'control', label: 'Control' },
  { value: 'ayuda_diagnostica', label: 'Ayuda diagnóstica' },
  { value: 'adaptacion_lentes_contacto', label: 'Adaptación de lentes de contacto' },
];
export const appointmentTypeLabel = (v) => APPOINTMENT_TYPES.find((t) => t.value === v)?.label || v;

export const APPOINTMENT_STATUS = {
  programada: { label: 'Programada', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200' },
  confirmada: { label: 'Confirmada', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200' },
  en_sala: { label: 'En sala', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
  atendida: { label: 'Atendida', cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200' },
  no_asistio: { label: 'No asistió', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' },
  cancelada: { label: 'Cancelada', cls: 'bg-red-50 text-red-500 line-through dark:bg-red-900/20 dark:text-red-300' },
};

export const patientFullName = (p) => (p ? [p.first_name, p.second_name, p.first_last_name, p.second_last_name].filter(Boolean).join(' ') : '');
