// frontend/src/pages/dian/DianConfigPage.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getDianConfig, updateDianConfig,
  getDianResolutions, createDianResolution, updateDianResolution,
  deactivateResolution, reactivateResolution, deleteResolution,
  testDianConnection, testDianConnectionProd, getHabilitacionStatus,
  sendAutoTestDocuments, sendFullHabilitacionSet,
  diagnoseCert,
} from '../../api/dian';
import { branchesService } from '../../api/branches';
import Layout from '../../components/layout/Layout';
import DivipolaCitySelect from '../../components/common/DivipolaCitySelect';
import { FISCAL_RESPONSIBILITIES, parseResponsibilities } from '../../constants/fiscalResponsibilities';
import { confirmDialog } from '../../utils/dialogs';
import {
  Cog6ToothIcon,
  ClipboardDocumentListIcon,
  RocketLaunchIcon,
  CheckCircleIcon,
  ClockIcon,
  ArrowPathIcon,
  SignalIcon,
  ArrowUpTrayIcon,
  DocumentTextIcon,
  MagnifyingGlassIcon,
  ExclamationTriangleIcon,
  InboxIcon,
} from '@heroicons/react/24/outline';
import { localeDate } from '../../utils/formatters';

// Factura Electrónica y Documento Soporte son documentos ORIGINALES: la DIAN
// les otorga su propia resolución de numeración (número, fecha, vigencia).
// Notas crédito/débito NO -- son ajustes que reutilizan la numeración de la
// factura que referencian, así que solo definen prefijo y rango propios.
const REQUIRES_DIAN_RESOLUTION = ['invoice', 'support_document'];

/* ── Status badge ────────────────────────────────────────────────── */
const StepBadge = ({ done }) => (
  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium
    ${done ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
    {done
      ? <><CheckCircleIcon className="w-3 h-3" /> Completado</>
      : <><ClockIcon className="w-3 h-3" /> Pendiente</>}
  </span>
);

/* ── Field wrapper ───────────────────────────────────────────────── */
const Field = ({ label, required, children, hint }) => (
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-1">
      {label}{required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
    {children}
    {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
  </div>
);

/* ── Section card ────────────────────────────────────────────────── */
const Section = ({ title, subtitle, children }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
    <div>
      <h3 className="font-semibold text-gray-900">{title}</h3>
      {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {children}
    </div>
  </div>
);

const inputCls = "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none";
const selectCls = inputCls;

/* ════════════════════════════════════════════════════════════════════
 * DianConfigPage
 * ════════════════════════════════════════════════════════════════════ */
export default function DianConfigPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('config');
  const [cfg, setCfg] = useState({});
  const [resolutions, setResolutions] = useState([]);
  const [branches, setBranches] = useState([]);
  const [habilitacion, setHabilitacion] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testResults, setTestResults] = useState(null);
  const [testDocType, setTestDocType] = useState('invoice');
  const [diagnosing, setDiagnosing] = useState(false);
  const [certDiag, setCertDiag] = useState(null);
  const [numberingRanges, setNumberingRanges] = useState(null);
  const [toast, setToast] = useState(null);
  const [showResForm, setShowResForm] = useState(false);
  const [editingResId, setEditingResId] = useState(null);
  const emptyResForm = {
    branch_id: '',
    resolution_number: '', resolution_date: '', prefix: '',
    from_number: '', to_number: '', current_number: '', valid_from: '', valid_to: '',
    document_type: 'invoice', is_test: true, notes: '',
    technical_key: '', test_set_id: '', _technical_key_set: false,
  };
  const [resForm, setResForm] = useState(emptyResForm);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    try {
      const [cfgRes, resRes, habRes, branchesRes] = await Promise.all([
        getDianConfig(),
        getDianResolutions(),
        getHabilitacionStatus(testDocType),
        branchesService.getAll(),
      ]);
      const raw = cfgRes.data.data || {};
      // Guardar flags de campos ya configurados antes de limpiar
      const pinSet = !!(raw.software_pin && raw.software_pin.includes('***'));
      const pinNominaSet = !!(raw.software_pin_nomina && raw.software_pin_nomina.includes('***'));
      const technicalKeySet = raw.technical_key === '[CONFIGURADO]';
      const certPasswordSet = raw.certificate_password === '[CONFIGURADO]';
      // Limpiar valores enmascarados para que no se reenvíen al guardar
      const clean = { ...raw, _pin_set: pinSet, _pin_nomina_set: pinNominaSet, _tech_key_set: technicalKeySet, _cert_pass_set: certPasswordSet };
      if (pinSet) clean.software_pin = '';
      if (pinNominaSet) clean.software_pin_nomina = '';
      if (technicalKeySet) clean.technical_key = '';
      if (clean.certificate_p12_base64 === '[CONFIGURADO]') clean.certificate_p12_base64 = '[CONFIGURADO]'; // se mantiene para indicador visual
      if (certPasswordSet) clean.certificate_password = '';
      setCfg(clean);
      setResolutions(resRes.data.data || []);
      setHabilitacion(habRes.data.data);
      const branchList = branchesRes.data || [];
      setBranches(branchList);
      const mainBranch = branchList.find(b => b.is_main) || branchList[0];
      if (mainBranch) {
        setResForm(p => ({ ...p, branch_id: p.branch_id || mainBranch.id }));
      }
    } catch (e) {
      showToast('Error cargando configuración DIAN', 'error');
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      // Limpiar campos enmascarados e internos antes de enviar
      const { _pin_set, _pin_nomina_set, _tech_key_set, _cert_pass_set, ...rest } = cfg;
      const toSend = { ...rest };
      if (toSend.software_pin === '') delete toSend.software_pin;
      if (toSend.software_pin_nomina === '') delete toSend.software_pin_nomina;
      if (toSend.technical_key === '') delete toSend.technical_key;
      if (toSend.certificate_password === '') delete toSend.certificate_password;
      await updateDianConfig(toSend);
      showToast('Configuración guardada exitosamente');
      await loadAll();
    } catch (e) {
      showToast(e.response?.data?.message || 'Error al guardar', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setNumberingRanges(null);
    try {
      const r = await testDianConnection();
      showToast(r.data.message || 'Conexión exitosa con DIAN');
      setNumberingRanges(r.data.data?.ranges || []);
    } catch (e) {
      showToast(e.response?.data?.message || 'Error de conexión con DIAN', 'error');
      setNumberingRanges(e.response?.data?.ranges || null);
    } finally {
      setTesting(false);
    }
  }

  // Si el rango de la DIAN quedó emparejado con una resolución de un tipo
  // distinto a factura (ej. Documento Soporte), su llave técnica pertenece
  // a ESA resolución, no a la configuración global de facturación — guardarla
  // ahí directamente evita que un clic aquí sobrescriba por error la llave
  // de facturación con la de otro tipo de documento.
  // La habilitación es por tipo de documento -- al cambiar el selector hay
  // que volver a consultar el checklist para ESE tipo, si no el panel de
  // envío queda oculto (o mal mostrado) con el estado del tipo anterior.
  async function handleTestDocTypeChange(newType) {
    setTestDocType(newType);
    setTestResults(null);
    try {
      const habRes = await getHabilitacionStatus(newType);
      setHabilitacion(habRes.data.data);
    } catch (e) {
      showToast('Error consultando estado de habilitación', 'error');
    }
  }

  async function handleUseThisTechnicalKey(range) {
    if (range.matchedResolutionId && range.matchedDocumentType && range.matchedDocumentType !== 'invoice') {
      try {
        await updateDianResolution(range.matchedResolutionId, { technical_key: range.technicalKey });
        showToast('Llave técnica guardada en la resolución correspondiente');
        await loadAll();
      } catch (e) {
        showToast(e.response?.data?.message || 'Error al guardar la llave técnica en la resolución', 'error');
      }
      return;
    }
    setCfg(p => ({ ...p, technical_key: range.technicalKey }));
    showToast('Llave técnica cargada en el formulario — recuerda hacer clic en "Guardar Configuración"');
  }

  async function handleTestConnectionProd() {
    setTesting(true);
    setNumberingRanges(null);
    try {
      const r = await testDianConnectionProd();
      showToast(r.data.message || '✅ Producción OK');
      setNumberingRanges(r.data.data?.ranges || []);
    } catch (e) {
      const d = e.response?.data;
      const msg = d?.diagnostico ? `${d.message} — ${d.diagnostico}` : (d?.message || 'Error');
      showToast(msg, 'error');
    } finally {
      setTesting(false);
    }
  }

  async function handleCreateResolution(e) {
    e.preventDefault();
    if (!resForm.branch_id) {
      showToast('Selecciona la sede para esta resolución', 'error');
      return;
    }
    try {
      const { _technical_key_set, ...toSend } = resForm;
      if (editingResId) {
        await updateDianResolution(editingResId, toSend);
        showToast('Resolución actualizada exitosamente');
      } else {
        await createDianResolution(toSend);
        showToast('Resolución creada exitosamente');
      }
      setShowResForm(false);
      setEditingResId(null);
      const mainBranch = branches.find(b => b.is_main) || branches[0];
      setResForm({ ...emptyResForm, branch_id: mainBranch?.id || '' });
      await loadAll();
    } catch (e) {
      showToast(e.response?.data?.message || (editingResId ? 'Error al actualizar resolución' : 'Error al crear resolución'), 'error');
    }
  }

  function handleEditResolution(r) {
    setEditingResId(r.id);
    setResForm({
      branch_id: r.branch_id || '',
      resolution_number: r.resolution_number || '',
      resolution_date: r.resolution_date || '',
      prefix: r.prefix || '',
      from_number: r.from_number ?? '',
      to_number: r.to_number ?? '',
      current_number: r.current_number ?? '',
      valid_from: r.valid_from || '',
      valid_to: r.valid_to || '',
      document_type: r.document_type || 'invoice',
      is_test: r.is_test,
      notes: r.notes || '',
      // technical_key llega enmascarado ('[CONFIGURADO]') si ya existía —
      // se limpia el input y se guarda el flag para mostrar el placeholder,
      // igual que ya hace loadAll() con cfg.technical_key.
      technical_key: r.technical_key === '[CONFIGURADO]' ? '' : (r.technical_key || ''),
      _technical_key_set: r.technical_key === '[CONFIGURADO]',
      test_set_id: r.test_set_id || '',
    });
    setShowResForm(true);
  }

  function handleCancelResForm() {
    setShowResForm(false);
    setEditingResId(null);
    const mainBranch = branches.find(b => b.is_main) || branches[0];
    setResForm({ ...emptyResForm, branch_id: mainBranch?.id || '' });
  }

  async function handleDeactivate(id) {
    if (!(await confirmDialog('¿Desactivar esta resolución?', { confirmText: 'Desactivar', tone: 'danger' }))) return;
    try {
      await deactivateResolution(id);
      showToast('Resolución desactivada');
      await loadAll();
    } catch {
      showToast('Error al desactivar resolución', 'error');
    }
  }

  async function handleReactivate(id) {
    if (!(await confirmDialog('Se desactivará cualquier otra resolución activa del mismo tipo en esta sede.', { title: '¿Reactivar esta resolución?', confirmText: 'Reactivar', tone: 'primary' }))) return;
    try {
      await reactivateResolution(id);
      showToast('Resolución reactivada');
      await loadAll();
    } catch (e) {
      showToast(e.response?.data?.message || 'Error al reactivar resolución', 'error');
    }
  }

  async function handleDeletePermanent(id) {
    if (!(await confirmDialog('Esta acción no se puede deshacer.', { title: '¿Eliminar esta resolución definitivamente?', confirmText: 'Eliminar', tone: 'danger' }))) return;
    try {
      await deleteResolution(id);
      showToast('Resolución eliminada');
      await loadAll();
    } catch (e) {
      showToast(e.response?.data?.message || 'Error al eliminar resolución', 'error');
    }
  }

  async function handleAutoTest(count) {
    setSendingTest(true);
    setTestResults(null);
    try {
      const r = await sendAutoTestDocuments(count, testDocType);
      const results = r.data.data || [];
      setTestResults(results);
      const allOk = results.every(d => d.accepted);
      showToast(allOk
        ? `${count} documento(s) de prueba aceptados por DIAN`
        : `Documentos enviados. Revise los resultados.`,
        allOk ? 'success' : 'error');
      await loadAll();
    } catch (e) {
      showToast(e.response?.data?.message || 'Error al enviar documentos de prueba', 'error');
    } finally {
      setSendingTest(false);
    }
  }

  async function handleFullSet() {
    setSendingTest(true);
    setTestResults(null);
    try {
      const r = await sendFullHabilitacionSet();
      const results = r.data.data || [];
      setTestResults(results);
      const accepted = results.filter(d => d.accepted).length;
      const allOk = accepted === results.length;
      showToast(allOk
        ? `✅ ${accepted}/${results.length} facturas aceptadas por la DIAN`
        : `${accepted}/${results.length} documentos aceptados. Revise los resultados.`,
        allOk ? 'success' : 'error');
      await loadAll();
    } catch (e) {
      showToast(e.response?.data?.message || 'Error al enviar set completo', 'error');
    } finally {
      setSendingTest(false);
    }
  }

  async function handleDiagnose() {
    setDiagnosing(true);
    setCertDiag(null);
    try {
      const r = await diagnoseCert();
      setCertDiag(r.data.data);
    } catch (e) {
      setCertDiag({ error: e.response?.data?.message || 'Error al diagnosticar certificado' });
    } finally {
      setDiagnosing(false);
    }
  }

  const tabs = [
    { key: 'config',      label: 'Configuración', Icon: Cog6ToothIcon },
    { key: 'resolutions', label: 'Resoluciones',  Icon: ClipboardDocumentListIcon },
    { key: 'habilitacion',label: 'Habilitación',  Icon: RocketLaunchIcon },
  ];

  return (
    <Layout>
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Facturación Electrónica DIAN</h1>
          <p className="text-gray-500 mt-1">Configure la integración con los servicios web de la DIAN</p>
        </div>
        {habilitacion && (
          <span className={`px-3 py-1 rounded-full text-sm font-medium
            ${habilitacion.current_environment === 'production'
              ? 'bg-green-100 text-green-800'
              : habilitacion.current_environment === 'simulation'
                ? 'bg-purple-100 text-purple-800'
                : 'bg-yellow-100 text-yellow-800'}`}>
            {habilitacion.current_environment === 'production' ? 'Producción'
              : habilitacion.current_environment === 'simulation' ? 'Simulación (demo)' : 'Habilitación/Pruebas'}
          </span>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium
          ${toast.type === 'error' ? 'bg-red-600 text-white' : 'bg-green-600 text-white'}`}>
          {toast.msg}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-4">
          {tabs.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5
                ${tab === t.key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              <t.Icon className="w-4 h-4" />{t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* ── TAB: Configuración ─────────────────────────────────────── */}
      {tab === 'config' && (
        <form onSubmit={handleSave} className="space-y-6">
          <Section title="Datos del Emisor" subtitle="Información del contribuyente facturador">
            <Field label="NIT (sin dígito verificación)" required>
              <input className={inputCls} value={cfg.nit || ''} placeholder="890901234"
                onChange={e => setCfg(p => ({ ...p, nit: e.target.value }))} />
            </Field>
            <Field label="Dígito de Verificación" required>
              <input className={inputCls} value={cfg.dv || ''} placeholder="5" maxLength={1}
                onChange={e => setCfg(p => ({ ...p, dv: e.target.value }))} />
            </Field>
            <Field label="Razón Social" required>
              <input className={inputCls} value={cfg.company_name || ''} placeholder="Mi Empresa S.A.S."
                onChange={e => setCfg(p => ({ ...p, company_name: e.target.value }))} />
            </Field>
            <Field label="Nombre Comercial">
              <input className={inputCls} value={cfg.trade_name || ''} placeholder="Nombre comercial"
                onChange={e => setCfg(p => ({ ...p, trade_name: e.target.value }))} />
            </Field>
            <Field label="Dirección">
              <input className={inputCls} value={cfg.address || ''} placeholder="Calle 123 # 45-67"
                onChange={e => setCfg(p => ({ ...p, address: e.target.value }))} />
            </Field>
            <div className="md:col-span-2">
              <DivipolaCitySelect
                required
                departmentCode={cfg.city_code ? cfg.city_code.substring(0, 2) : ''}
                cityCode={cfg.city_code || ''}
                onChange={({ cityCode, cityName, departmentName }) => {
                  setCfg(p => ({ ...p, city_code: cityCode, city: cityName, dept: departmentName }));
                }}
              />
            </div>
            <Field label="Régimen Tributario">
              <select className={selectCls} value={cfg.regime_code || '48'}
                onChange={e => setCfg(p => ({ ...p, regime_code: e.target.value }))}>
                <option value="48">48 - Responsable de IVA</option>
                <option value="49">49 - No responsable de IVA</option>
              </select>
            </Field>
            <Field label="Tipo de persona">
              <select className={selectCls} value={cfg.person_type || '1'}
                onChange={e => setCfg(p => ({ ...p, person_type: e.target.value }))}>
                <option value="1">Persona jurídica</option>
                <option value="2">Persona natural</option>
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Responsabilidades fiscales (casilla 53 del RUT)"
                hint="Marca todas las que tenga tu RUT. Salen en la factura electrónica y en su representación gráfica.">
                <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
                  {FISCAL_RESPONSIBILITIES.map(r => {
                    const selected = parseResponsibilities(cfg.tax_level_code);
                    const checked = selected.includes(r.code);
                    return (
                      <label key={r.code} className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                        <input type="checkbox" checked={checked}
                          onChange={e => setCfg(p => {
                            let next = parseResponsibilities(p.tax_level_code).filter(c => c !== r.code);
                            if (e.target.checked) next = r.code === 'R-99-PN' ? ['R-99-PN'] : [...next.filter(c => c !== 'R-99-PN'), r.code];
                            return { ...p, tax_level_code: next.length ? next.join(';') : 'R-99-PN' };
                          })} />
                        <span><b>{r.code}</b> {r.label}</span>
                      </label>
                    );
                  })}
                </div>
              </Field>
            </div>
            <Field label="Impuesto al consumo (INC)"
              hint="Márcalo si eres responsable del impuesto nacional al consumo (p. ej. restaurantes).">
              <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 pt-2">
                <input type="checkbox" checked={!!cfg.inc_responsible}
                  onChange={e => setCfg(p => ({ ...p, inc_responsible: e.target.checked }))} />
                Responsable de INC
              </label>
            </Field>
          </Section>

          <Section title="Software Facturador"
            subtitle="Credenciales del software registrado ante la DIAN como software propio">
            <Field label="Software ID (UUID)" required
              hint="UUID del software registrado en el portal DIAN">
              <input className={inputCls} value={cfg.software_id || ''}
                placeholder="56f2ae4e-9812-4fad-9255-08fcfcd5ccb0"
                onChange={e => setCfg(p => ({ ...p, software_id: e.target.value }))} />
            </Field>
            <Field label="PIN del Software" required
              hint="PIN suministrado por la DIAN al registrar el software">
              <input type="password" className={inputCls} value={cfg.software_pin || ''}
                placeholder={cfg._pin_set ? "••••• (ya configurado — dejar vacío para no cambiar)" : "PIN del software"}
                onChange={e => setCfg(p => ({ ...p, software_pin: e.target.value }))} />
            </Field>
            <Field label="NIT del Proveedor Tecnológico" required
              hint="Su propio NIT como software propio (= NIT del emisor)">
              <input className={inputCls} value={cfg.software_provider_nit || ''}
                placeholder="890901234"
                onChange={e => setCfg(p => ({ ...p, software_provider_nit: e.target.value }))} />
            </Field>
            <Field label="Llave Técnica (Technical Key)" required
              hint="Clave técnica suministrada por la DIAN para calcular el CUFE">
              <input type="password" className={inputCls} value={cfg.technical_key || ''}
                placeholder={cfg._tech_key_set ? "Ya configurado — dejar vacío para no cambiar" : "Clave técnica DIAN"}
                onChange={e => setCfg(p => ({ ...p, technical_key: e.target.value }))} />
            </Field>
            <Field label="Entorno" required>
              <select className={selectCls} value={cfg.environment || 'test'}
                onChange={e => setCfg(p => ({ ...p, environment: e.target.value }))}>
                <option value="test">Habilitación / Pruebas</option>
                <option value="production">Producción</option>
                <option value="simulation">Simulación (demo — no envía a la DIAN)</option>
              </select>
              {cfg.environment === 'simulation' && (
                <p className="mt-1.5 text-xs text-purple-700 bg-purple-50 border border-purple-200 rounded px-2 py-1.5">
                  Los documentos se generan y quedan aceptados al instante, pero <strong>no se envían a la DIAN</strong>: no tienen validez fiscal,
                  su PDF lleva marca de agua de demostración y no se envía correo al cliente. Los datos y el certificado que falten se completan
                  con valores de demo, y se crean resoluciones de simulación (prefijos SIM*) por sede.
                </p>
              )}
            </Field>
            <Field label="TestSetId" hint="ID del set de pruebas — se obtiene en el portal DIAN de habilitación">
              <input className={inputCls} value={cfg.test_set_id || ''}
                placeholder="ID del set de pruebas"
                onChange={e => setCfg(p => ({ ...p, test_set_id: e.target.value }))} />
            </Field>
          </Section>

          <Section title="Software de Nómina Electrónica"
            subtitle="Software habilitado ante la DIAN para el documento soporte de pago de nómina (es distinto al de facturación)">
            <Field label="Software ID de nómina (UUID)"
              hint="UUID del software de nómina registrado en el portal DIAN. Sin él no se puede emitir nómina electrónica.">
              <input className={inputCls} value={cfg.software_id_nomina || ''}
                placeholder="UUID del software de nómina"
                onChange={e => setCfg(p => ({ ...p, software_id_nomina: e.target.value }))} />
            </Field>
            <Field label="PIN del software de nómina"
              hint="PIN que definió al registrar el software de nómina en el portal DIAN">
              <input type="password" className={inputCls} value={cfg.software_pin_nomina || ''}
                placeholder={cfg._pin_nomina_set ? '••••• (ya configurado — dejar vacío para no cambiar)' : 'PIN del software de nómina'}
                onChange={e => setCfg(p => ({ ...p, software_pin_nomina: e.target.value }))} />
            </Field>
            <p className="md:col-span-2 text-xs text-gray-500">
              El <strong>TestSetId</strong> de habilitación de nómina se escribe en la resolución de numeración de tipo
              Nómina electrónica (más abajo). Con el entorno en Habilitación / Pruebas, los documentos de nómina se envían a ese set de pruebas.
            </p>
          </Section>

          <Section title="Certificado Digital"
            subtitle="Certificado P12/PFX expedido por entidad certificadora habilitada por la DIAN">
            <div className="md:col-span-2">
              <Field label="Certificado P12 (Base64)"
                hint="Pegue aquí el contenido del certificado .p12 codificado en Base64, o use el botón de carga">
                <div className="space-y-2">
                  <input type="file" accept=".p12,.pfx" className="block text-sm text-gray-500
                    file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0
                    file:text-sm file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    onChange={e => {
                      const file = e.target.files[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = ev => {
                        const b64 = ev.target.result.split(',')[1];
                        setCfg(p => ({ ...p, certificate_p12_base64: b64 }));
                      };
                      reader.readAsDataURL(file);
                    }} />
                  {cfg.certificate_p12_base64 && (
                    <p className="text-xs text-green-600 font-medium">
                      ✓ {cfg.certificate_p12_base64 === '[CONFIGURADO]'
                        ? 'Certificado configurado (guardado)'
                        : 'Certificado cargado (pendiente de guardar)'}
                    </p>
                  )}
                </div>
              </Field>
            </div>
            <Field label="Contraseña del Certificado">
              <input type="password" className={inputCls} value={cfg.certificate_password || ''}
                placeholder={cfg._cert_pass_set ? "Ya configurado — dejar vacío para no cambiar" : "Contraseña del P12"}
                onChange={e => setCfg(p => ({ ...p, certificate_password: e.target.value }))} />
            </Field>
          </Section>

          <div className="flex gap-3 justify-end pt-2">
            <button type="button" onClick={handleTestConnection} disabled={testing}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium
                text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors">
              {testing
                ? <><ArrowPathIcon className="w-4 h-4 inline mr-1 animate-spin" />Probando...</>
                : <><SignalIcon className="w-4 h-4 inline mr-1" />Probar Conexión DIAN</>}
            </button>
            <button type="button" onClick={handleTestConnectionProd} disabled={testing}
              className="px-4 py-2 border border-orange-400 rounded-lg text-sm font-medium
                text-orange-700 hover:bg-orange-50 disabled:opacity-50 transition-colors">
              {testing
                ? <><ArrowPathIcon className="w-4 h-4 inline mr-1 animate-spin" />Probando...</>
                : <><SignalIcon className="w-4 h-4 inline mr-1" />Probar Producción (diagnóstico)</>}
            </button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium
                hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {saving ? 'Guardando...' : 'Guardar Configuración'}
            </button>
          </div>

          {/* Rangos de numeración autorizados según la DIAN (GetNumberingRange) —
              incluye la llave técnica vigente por resolución, para detectar
              si la que tienes configurada quedó desactualizada. */}
          {numberingRanges && (
            <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
              <h3 className="font-semibold text-gray-900">Rangos de numeración según la DIAN</h3>
              {numberingRanges.length === 0 ? (
                <p className="text-sm text-gray-500">La DIAN no devolvió ningún rango autorizado para este NIT.</p>
              ) : (
                <div className="space-y-3">
                  {numberingRanges.map((r, i) => (
                    <div key={i} className={`rounded-lg border p-3 text-sm
                      ${!r.technicalKey ? 'bg-gray-50 border-gray-200' : r.technicalKeyMatches ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                      <p className="text-gray-800">
                        Resolución <strong>{r.resolutionNumber}</strong> ({r.resolutionDate}) &nbsp;|&nbsp;
                        Prefijo <strong>{r.prefix}</strong> &nbsp;|&nbsp;
                        Rango {r.fromNumber}–{r.toNumber} &nbsp;|&nbsp;
                        Vigencia {r.validFrom} a {r.validTo}
                        {r.matchedDocumentType && (
                          <>
                            &nbsp;|&nbsp;
                            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">
                              {{ invoice: 'Factura', credit_note: 'Nota Crédito', debit_note: 'Nota Débito', support_document: 'Documento Soporte', support_document_adjustment: 'Ajuste Doc. Soporte' }[r.matchedDocumentType] || r.matchedDocumentType}
                            </span>
                          </>
                        )}
                      </p>
                      {!r.matchedResolutionId && (
                        <p className="text-xs text-amber-700 mt-1">
                          No se encontró una resolución local con este prefijo/número — la comparación usa la llave técnica global de facturación. Verifique que el prefijo de la resolución coincida exactamente con el reportado por la DIAN.
                        </p>
                      )}
                      {!r.technicalKey ? (
                        // La DIAN no siempre asigna una llave técnica propia por
                        // resolución (viene nil) -- no es un error, significa que
                        // ese rango usa la llave técnica global. Mostrar el botón
                        // "usar esta llave" aquí solo confundiría: guardaría un
                        // valor vacío que el backend ignora silenciosamente.
                        <p className="text-xs text-gray-500 mt-1">
                          La DIAN no asignó una llave técnica propia para esta resolución — usa la llave técnica global (Configuración → Llave Técnica).
                        </p>
                      ) : r.technicalKeyMatches ? (
                        <p className="text-xs text-green-700 mt-1 flex items-center gap-1">
                          <CheckCircleIcon className="w-3.5 h-3.5" /> Llave técnica configurada coincide con la vigente
                        </p>
                      ) : (
                        <div className="mt-1.5 space-y-1">
                          <p className="text-xs text-red-700 font-medium">
                            ⚠️ La llave técnica configurada NO coincide con la que la DIAN reporta como vigente para esta resolución.
                          </p>
                          <p className="text-xs text-gray-600 font-mono break-all bg-white border border-gray-200 rounded px-2 py-1">
                            {r.technicalKey}
                          </p>
                          <button type="button" onClick={() => handleUseThisTechnicalKey(r)}
                            className="text-xs text-blue-600 hover:text-blue-800 underline">
                            Usar esta llave técnica
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>
      )}

      {/* ── TAB: Resoluciones ────────────────────────────────────────── */}
      {tab === 'resolutions' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm text-gray-600">
                Registre la resolución de facturación otorgada por la DIAN. El consecutivo
                de las facturas electrónicas se tomará de aquí.
              </p>
            </div>
            <button onClick={() => { setEditingResId(null); setShowResForm(true); }}
              disabled={branches.length === 0}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed">
              + Nueva Resolución
            </button>
          </div>

          {/* Aviso explícito: no se puede crear resolución sin sedes registradas */}
          {branches.length === 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
              <ExclamationTriangleIcon className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-800">
                  Aún no tienes sedes registradas
                </p>
                <p className="text-sm text-amber-700 mt-0.5">
                  Cada resolución DIAN debe asociarse a una sede. Crea al menos una sede
                  (por ejemplo, tu sede principal) antes de registrar una resolución.
                </p>
              </div>
              <button onClick={() => navigate('/branches')}
                className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 whitespace-nowrap">
                Crear sede
              </button>
            </div>
          )}

          {/* Formulario nueva resolución */}
          {showResForm && (
            <form onSubmit={handleCreateResolution}
              className="bg-blue-50 border border-blue-200 rounded-xl p-5 space-y-4">
              <h4 className="font-semibold text-gray-900">
                {editingResId ? 'Editar Resolución DIAN' : 'Nueva Resolución DIAN'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field label="Sede" required hint="Cada resolución pertenece a una sola sede">
                  <select className={selectCls} required value={resForm.branch_id}
                    onChange={e => setResForm(p => ({ ...p, branch_id: e.target.value }))}>
                    <option value="">Selecciona una sede...</option>
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}{b.is_main ? ' (Principal)' : ''}</option>
                    ))}
                  </select>
                </Field>
                {REQUIRES_DIAN_RESOLUTION.includes(resForm.document_type) && (
                  <>
                    <Field label="Número de Resolución" required>
                      <input className={inputCls} required value={resForm.resolution_number}
                        placeholder="18760000001"
                        onChange={e => setResForm(p => ({ ...p, resolution_number: e.target.value }))} />
                    </Field>
                    <Field label="Fecha Resolución" required>
                      <input type="date" className={inputCls} required value={resForm.resolution_date}
                        onChange={e => setResForm(p => ({ ...p, resolution_date: e.target.value }))} />
                    </Field>
                  </>
                )}
                <Field label="Prefijo" required hint="Máximo 4 caracteres (regla DIAN)">
                  <input className={inputCls} required value={resForm.prefix}
                    placeholder="SETP" maxLength={4}
                    onChange={e => setResForm(p => ({ ...p, prefix: e.target.value.toUpperCase() }))} />
                </Field>
                <Field label="Desde" required>
                  <input type="number" className={inputCls} required value={resForm.from_number}
                    placeholder="990000000"
                    onChange={e => setResForm(p => ({ ...p, from_number: e.target.value }))} />
                </Field>
                <Field label="Hasta" required>
                  <input type="number" className={inputCls} required value={resForm.to_number}
                    placeholder="995000000"
                    onChange={e => setResForm(p => ({ ...p, to_number: e.target.value }))} />
                </Field>
                <Field label="Consecutivo actual"
                  hint="Déjalo vacío para empezar desde 'Desde'. Útil si la numeración ya se venía usando en otro sistema.">
                  <input type="number" className={inputCls} value={resForm.current_number}
                    placeholder={resForm.from_number || 'Ej: 990000123'}
                    onChange={e => setResForm(p => ({ ...p, current_number: e.target.value }))} />
                </Field>
                <Field label="Aplica a" required hint="Factura y Documento Soporte tienen resolución propia de la DIAN. Las notas crédito/débito no la requieren — solo definen su propio prefijo y rango de numeración">
                  <select className={selectCls} required value={resForm.document_type}
                    onChange={e => setResForm(p => ({ ...p, document_type: e.target.value }))}>
                    <option value="invoice">Factura Electrónica</option>
                    <option value="credit_note">Nota Crédito</option>
                    <option value="debit_note">Nota Débito</option>
                    <option value="support_document">Documento Soporte (adquisiciones)</option>
                    <option value="support_document_adjustment">Nota de Ajuste Doc. Soporte</option>
                    <option value="payroll">Nómina electrónica</option>
                    <option value="payroll_adjustment">Nota de ajuste de nómina electrónica</option>
                  </select>
                </Field>
                <Field label="Tipo de Resolución">
                  <select className={selectCls} value={resForm.is_test}
                    onChange={e => setResForm(p => ({ ...p, is_test: e.target.value === 'true' }))}>
                    <option value="true">Habilitación / Pruebas</option>
                    <option value="false">Producción</option>
                  </select>
                </Field>
                {resForm.document_type !== 'invoice' && (
                  <>
                    <Field label="Llave Técnica propia (opcional)"
                      hint="Solo si la DIAN te dio una habilitación separada para este tipo de documento (ej. Documento Soporte) — su clave técnica NO es la misma que la de Facturación Electrónica DIAN → Configuración. Déjalo vacío para usar la llave técnica global.">
                      <input type="password" className={inputCls} value={resForm.technical_key}
                        placeholder={resForm._technical_key_set ? 'Ya configurada — dejar vacío para no cambiar' : 'Clave técnica de esta habilitación'}
                        onChange={e => setResForm(p => ({ ...p, technical_key: e.target.value }))} />
                    </Field>
                    <Field label="TestSetId propio (opcional)"
                      hint="Set de pruebas de esta habilitación específica, si es distinto al global.">
                      <input className={inputCls} value={resForm.test_set_id}
                        placeholder="ID del set de pruebas"
                        onChange={e => setResForm(p => ({ ...p, test_set_id: e.target.value }))} />
                    </Field>
                  </>
                )}
                {REQUIRES_DIAN_RESOLUTION.includes(resForm.document_type) && (
                  <>
                    <Field label="Válida Desde" required>
                      <input type="date" className={inputCls} required value={resForm.valid_from}
                        onChange={e => setResForm(p => ({ ...p, valid_from: e.target.value }))} />
                    </Field>
                    <Field label="Válida Hasta" required>
                      <input type="date" className={inputCls} required value={resForm.valid_to}
                        onChange={e => setResForm(p => ({ ...p, valid_to: e.target.value }))} />
                    </Field>
                  </>
                )}
                <Field label="Notas">
                  <input className={inputCls} value={resForm.notes}
                    placeholder="Notas opcionales"
                    onChange={e => setResForm(p => ({ ...p, notes: e.target.value }))} />
                </Field>
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={handleCancelResForm}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50">
                  Cancelar
                </button>
                <button type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
                  {editingResId ? 'Guardar Cambios' : 'Guardar Resolución'}
                </button>
              </div>
            </form>
          )}

          {/* Lista de resoluciones */}
          {resolutions.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <InboxIcon className="w-10 h-10 mx-auto mb-2 text-gray-300" />
              <p>No hay resoluciones registradas</p>
            </div>
          ) : (
            <div className="space-y-3">
              {resolutions.map(r => (
                <div key={r.id} className={`rounded-xl border p-4 flex items-start justify-between
                  ${r.is_active ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-100 opacity-60'}`}>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900">Res. {r.resolution_number}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">
                        {{ invoice: 'Factura', credit_note: 'Nota Crédito', debit_note: 'Nota Débito', support_document: 'Documento Soporte', support_document_adjustment: 'Ajuste Doc. Soporte', payroll: 'Nómina electrónica', payroll_adjustment: 'Ajuste de nómina' }[r.document_type] || r.document_type}
                      </span>
                      {r.technical_key === '[CONFIGURADO]' && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-medium">
                          Llave técnica propia
                        </span>
                      )}
                      {r.branch_id && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-medium">
                          {branches.find(b => b.id === r.branch_id)?.name || 'Sede'}
                        </span>
                      )}
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                        ${r.is_test ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>
                        {r.is_test ? 'Habilitación' : 'Producción'}
                      </span>
                      {!r.is_active && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-600">
                          Inactiva
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600">
                      Prefijo: <strong>{r.prefix}</strong> &nbsp;|&nbsp;
                      Rango: {r.from_number.toLocaleString()} – {r.to_number.toLocaleString()} &nbsp;|&nbsp;
                      Consecutivo actual: <strong className="text-blue-700">{r.current_number}</strong>
                    </p>
                    {r.valid_from && r.valid_to && (
                      <p className="text-xs text-gray-400">
                        Vigencia: {r.valid_from} al {r.valid_to}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5 ml-4 flex-shrink-0">
                    <button onClick={() => handleEditResolution(r)}
                      className="text-sm text-blue-600 hover:text-blue-800">
                      Editar
                    </button>
                    {r.is_active ? (
                      <button onClick={() => handleDeactivate(r.id)}
                        className="text-sm text-red-600 hover:text-red-800">
                        Desactivar
                      </button>
                    ) : (
                      <button onClick={() => handleReactivate(r.id)}
                        className="text-sm text-green-600 hover:text-green-800">
                        Reactivar
                      </button>
                    )}
                    <button onClick={() => handleDeletePermanent(r.id)}
                      className="text-sm text-gray-400 hover:text-red-700">
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB: Habilitación ──────────────────────────────────────── */}
      {tab === 'habilitacion' && habilitacion && (
        <div className="space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
            <h3 className="font-semibold text-blue-900 mb-1 flex items-center gap-2">
              <RocketLaunchIcon className="w-5 h-5" /> Proceso de Habilitación ante la DIAN
            </h3>
            <p className="text-sm text-blue-700">
              Para operar como software propio de facturación electrónica, debe completar los
              siguientes pasos y lograr que la DIAN acepte <strong>1 documento de prueba</strong>.
              Con la factura de prueba aceptada quedan habilitadas también las notas crédito y débito;
              el documento soporte tiene su propia habilitación.
            </p>
          </div>

          {/* Checklist */}
          <div className="space-y-3">
            {habilitacion.steps.map((step, i) => (
              <div key={step.key}
                className={`flex items-start gap-4 p-4 rounded-xl border
                  ${step.done
                    ? 'bg-green-50 border-green-200'
                    : 'bg-white border-gray-200'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold
                  ${step.done ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-500'}`}>
                  {step.done ? '✓' : i + 1}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <p className={`font-medium ${step.done ? 'text-green-800' : 'text-gray-800'}`}>
                      {step.label}
                    </p>
                    <StepBadge done={step.done} />
                  </div>
                  {step.details && (
                    <p className="text-xs text-gray-500 mt-0.5">{step.details}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Panel diagnóstico de certificado P12 */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                  <MagnifyingGlassIcon className="w-4 h-4 text-gray-500" /> Diagnóstico del certificado P12
                </h4>
                <p className="text-sm text-gray-500 mt-1">
                  Verifica que el certificado, la clave privada y el NIT estén correctamente configurados.
                  Si aparece <strong>InvalidSecurity</strong> en los envíos, ejecuta este diagnóstico primero.
                </p>
              </div>
              <button
                onClick={handleDiagnose}
                disabled={diagnosing}
                className="flex-shrink-0 px-4 py-2 bg-gray-700 text-white rounded-lg text-sm font-medium
                  hover:bg-gray-800 disabled:opacity-50 transition-colors flex items-center gap-2">
                {diagnosing
                  ? <><ArrowPathIcon className="w-4 h-4 animate-spin" /> Analizando...</>
                  : <><MagnifyingGlassIcon className="w-4 h-4" /> Diagnosticar certificado</>}
              </button>
            </div>

            {certDiag && !certDiag.error && (
              <div className="space-y-3 pt-2 border-t border-gray-100">
                {/* Issues banner */}
                {certDiag.issues?.length > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-1">
                    <p className="text-xs font-semibold text-red-800 uppercase tracking-wide">Problemas detectados</p>
                    {certDiag.issues.map((issue, i) => (
                      <p key={i} className="text-sm text-red-700">{issue}</p>
                    ))}
                  </div>
                )}
                {certDiag.issues?.length === 0 && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-2">
                    <CheckCircleIcon className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <p className="text-sm text-green-800 font-medium">
                      Certificado OK — clave, NIT y vigencia verificados correctamente.
                    </p>
                  </div>
                )}
                {/* Details grid */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { label: 'CN (empresa)', value: certDiag.cn },
                    { label: 'NIT certificado', value: certDiag.nit_cert, highlight: !certDiag.nit_match ? 'red' : 'green' },
                    { label: 'NIT configurado', value: certDiag.nit_config, highlight: !certDiag.nit_match ? 'red' : 'green' },
                    { label: 'Clave ↔ Cert', value: certDiag.key_cert_match ? '✅ Coinciden' : '❌ No coinciden', highlight: certDiag.key_cert_match ? 'green' : 'red' },
                    { label: 'Válido desde', value: certDiag.not_before ? localeDate(certDiag.not_before) : '?' },
                    { label: 'Vence', value: certDiag.not_after ? localeDate(certDiag.not_after) : '?', highlight: certDiag.is_expired ? 'red' : 'green' },
                    { label: 'Días restantes', value: certDiag.is_expired ? 'VENCIDO' : `${certDiag.days_remaining} días`, highlight: certDiag.is_expired ? 'red' : certDiag.days_remaining < 30 ? 'yellow' : 'green' },
                    { label: 'Software ID', value: certDiag.software_id },
                  ].map(({ label, value, highlight }) => (
                    <div key={label} className="bg-gray-50 rounded p-2">
                      <p className="text-gray-400 mb-0.5">{label}</p>
                      <p className={`font-mono font-medium text-xs break-all
                        ${highlight === 'red' ? 'text-red-700' :
                          highlight === 'green' ? 'text-green-700' :
                          highlight === 'yellow' ? 'text-amber-700' : 'text-gray-800'}`}>
                        {value || '—'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {certDiag?.error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <p className="text-sm text-red-700 font-medium">Error: {certDiag.error}</p>
              </div>
            )}
          </div>

          {/* Tipo de documento a probar -- SIEMPRE visible, incluso si la
              habilitación de facturación ya está completa: cada tipo de
              documento (ej. Documento Soporte) tiene su propio checklist de
              habilitación y puede seguir pendiente aunque el de factura ya
              esté 100%. */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-gray-700">Tipo de documento a probar</label>
              <select
                className={selectCls}
                value={testDocType}
                onChange={e => handleTestDocTypeChange(e.target.value)}>
                <option value="invoice">Factura Electrónica</option>
                <option value="support_document">Documento Soporte (adquisiciones)</option>
                <option value="payroll">Nómina electrónica</option>
              </select>
            </div>
            <p className="text-xs text-gray-500">
              Usa la resolución de habilitación (pruebas) activa de este tipo — y su llave técnica propia si la tiene configurada.
            </p>
          </div>

          {/* Panel de envío automático de documentos de prueba -- oculto solo
              cuando la habilitación del tipo SELECCIONADO ya está completa */}
          {!habilitacion.all_complete && (
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
              <div>
                <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                  <ArrowUpTrayIcon className="w-4 h-4 text-gray-500" /> Enviar documentos de prueba al set DIAN
                </h4>
                <p className="text-sm text-gray-500 mt-1">
                  Genera y envía documentos sintéticos válidos al set de pruebas DIAN sin necesidad de ventas reales.
                  Requiere: NIT, Software ID, PIN, Llave Técnica, TestSetId, certificado P12 y resolución de habilitación activa.
                  Los documentos de prueba siempre van al ambiente de habilitación de la DIAN, aunque la empresa ya facture en Producción.
                </p>
                {testDocType === 'payroll' && (
                  <p className="text-sm text-gray-600 mt-2 bg-blue-50 border border-blue-200 rounded px-3 py-2">
                    Nómina: se envía el documento de un empleado real con un mes completo calculado en el momento (sueldo, auxilio de
                    transporte, salud y pensión). <strong>No se crea periodo, documento de nómina ni asiento contable</strong>: solo se usa un
                    número de la resolución de pruebas de nómina. Requiere el Software ID y el PIN de nómina y el TestSetId en esa resolución.
                    Repite la prueba hasta completar los documentos que pida el set en el portal de la DIAN.
                  </p>
                )}
              </div>

              {/* Set completo — recomendado (solo disponible para Factura Electrónica) */}
              {testDocType === 'invoice' && (
              <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-indigo-900 text-sm flex items-center gap-1.5">
                      <RocketLaunchIcon className="w-4 h-4" /> Set Completo de Habilitación (recomendado)
                    </p>
                    <p className="text-xs text-indigo-700 mt-1">
                      Envía <strong>2 facturas de prueba</strong>. Basta con que la DIAN acepte una para quedar habilitado.
                    </p>
                  </div>
                  <button
                    onClick={handleFullSet}
                    disabled={sendingTest}
                    className="flex-shrink-0 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium
                      hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center gap-2">
                    {sendingTest
                      ? <><ClockIcon className="w-4 h-4 animate-pulse" /> Enviando...</>
                      : <><RocketLaunchIcon className="w-4 h-4" /> Enviar 2 facturas</>}
                  </button>
                </div>
              </div>
              )}

              {/* Parciales — prueba rápida */}
              <div className="flex gap-3 flex-wrap">
                <button
                  onClick={() => handleAutoTest(1)}
                  disabled={sendingTest}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium
                    text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors flex items-center gap-2">
                  {sendingTest
                    ? <><ClockIcon className="w-4 h-4 animate-pulse" /> Enviando...</>
                    : <><DocumentTextIcon className="w-4 h-4" /> Prueba rápida — 1 documento</>}
                </button>
                {testDocType !== 'payroll' && <button
                  onClick={() => handleAutoTest(2)}
                  disabled={sendingTest}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium
                    text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors flex items-center gap-2">
                  {sendingTest
                    ? <><ClockIcon className="w-4 h-4 animate-pulse" /> Enviando...</>
                    : <><DocumentTextIcon className="w-4 h-4" /> Prueba rápida — 2 documentos</>}
                </button>}
              </div>
              {sendingTest && (
                <p className="text-xs text-gray-500 italic">
                  La DIAN procesa de forma asíncrona — el set completo puede tardar 2–3 minutos...
                </p>
              )}

              {/* Resultados */}
              {testResults && testResults.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  {/* Resumen */}
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Resultados del envío</p>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full
                      ${testResults.every(r => r.accepted) ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                      {testResults.filter(r => r.accepted).length}/{testResults.length} aceptados
                    </span>
                  </div>

                  {/* Agrupado por tipo */}
                  {['factura', 'documento_soporte', 'nomina', 'nota_credito', 'nota_debito'].map(tipo => {
                    const grupo = testResults.filter(r => r.type === tipo || (!r.type && tipo === 'factura'));
                    if (!grupo.length) return null;
                    const tipoLabel = { factura: 'Facturas', documento_soporte: 'Documentos Soporte', nomina: 'Nómina electrónica', nota_credito: 'Notas Crédito', nota_debito: 'Notas Débito' }[tipo];
                    const tipoColor = { factura: 'blue', documento_soporte: 'teal', nomina: 'indigo', nota_credito: 'purple', nota_debito: 'orange' }[tipo];
                    return (
                      <div key={tipo}>
                        <p className={`text-xs font-semibold text-${tipoColor}-700 mb-1 mt-3`}>{tipoLabel}</p>
                        {grupo.map((r, idx) => (
                          <div key={idx} className={`rounded-lg p-3 text-sm mb-1.5
                            ${r.accepted ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                            <div className="flex items-start gap-3">
                              {r.accepted
                                ? <CheckCircleIcon className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                                : <ExclamationTriangleIcon className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />}
                              <div className="flex-1 min-w-0">
                                <p className={`font-medium ${r.accepted ? 'text-green-800' : 'text-red-800'}`}>
                                  {r.label || `Documento ${r.index}`}: {r.invoiceNumber || 'Error al generar'}
                                  {r.employee && <span className="text-xs font-normal text-gray-500 ml-2">· {r.employee}</span>}
                                  {r.refInvoice && r.refInvoice !== '—' && (
                                    <span className="text-xs font-normal text-gray-500 ml-2">← ref. {r.refInvoice}</span>
                                  )}
                                </p>
                                {r.accepted && r.cufe && (
                                  <p className="text-xs text-green-600 font-mono mt-0.5">
                                    {tipo === 'factura' ? 'CUFE' : tipo === 'documento_soporte' ? 'CUDS' : tipo === 'nomina' ? 'CUNE' : 'CUDE'}: {r.cufe?.substring(0, 32)}...
                                  </p>
                                )}
                                {!r.accepted && (
                                  <div className="mt-1 space-y-0.5">
                                    {r.error && <p className="text-xs text-red-700 font-medium">{r.error}</p>}
                                    {r.statusCode && <p className="text-xs text-red-600">Código: <strong>{r.statusCode}</strong></p>}
                                    {r.statusDescription && <p className="text-xs text-red-600">Descripción: {r.statusDescription}</p>}
                                    {r.statusMessage && r.statusMessage !== r.statusDescription && (
                                      <p className="text-xs text-red-600">Mensaje: {r.statusMessage}</p>
                                    )}
                                    {!r.error && !r.statusCode && !r.statusDescription && !r.statusMessage && (
                                      <p className="text-xs text-red-600">Rechazado — verifique NIT, Llave Técnica y certificado</p>
                                    )}
                                    {/* La DIAN suele responder con un mensaje genérico
                                        ("Validación contiene errores en campos mandatorios")
                                        y el detalle real de qué campo(s) fallaron viene acá,
                                        en `errors` — sin esto no hay forma de saber cuál dato
                                        corregir. */}
                                    {r.errors?.length > 0 && (
                                      <div className="mt-1 bg-red-100 border border-red-200 rounded p-2 space-y-0.5">
                                        <p className="text-xs font-semibold text-red-800 uppercase tracking-wide">Detalle del error</p>
                                        {r.errors.map((err, i) => (
                                          <p key={i} className="text-xs text-red-700">
                                            {err.code && <strong>{err.code}: </strong>}
                                            {err.description || err.message || JSON.stringify(err)}
                                          </p>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                                {!r.accepted && (
                                  <details className="mt-2">
                                    <summary className="text-xs text-blue-500 cursor-pointer hover:text-blue-700 font-medium">
                                      <MagnifyingGlassIcon className="w-3 h-3 inline mr-1" />Ver respuesta DIAN (debug)
                                    </summary>
                                    <pre className="text-xs bg-gray-900 text-green-400 rounded p-2 mt-1 overflow-x-auto whitespace-pre-wrap break-all max-h-60">
                                      {r.rawPreview || r.error || 'Sin respuesta del servidor DIAN'}
                                    </pre>
                                  </details>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {habilitacion.all_complete ? (
            <div className="bg-green-100 border border-green-300 rounded-xl p-5 text-center">
              <CheckCircleIcon className="w-10 h-10 mx-auto mb-2 text-green-500" />
              <p className="font-semibold text-green-900">
                ¡Proceso de habilitación completado!
              </p>
              <p className="text-sm text-green-700 mt-1">
                Puede cambiar el entorno a <strong>Producción</strong> en la pestaña de Configuración.
              </p>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-sm text-amber-800">
                <strong>Pasos pendientes:</strong> Complete la configuración de los campos marcados
                arriba, luego use el botón de envío automático para completar las pruebas requeridas por la DIAN.
              </p>
            </div>
          )}

          {/* Instrucciones */}
          <div className="bg-gray-50 rounded-xl p-5 space-y-3">
            <h4 className="font-semibold text-gray-900">📖 Guía de Habilitación como Software Propio</h4>
            <ol className="text-sm text-gray-700 space-y-2 list-decimal list-inside">
              <li>Ingrese al <a href="https://catalogo-vpfe-hab.dian.gov.co" target="_blank" rel="noreferrer"
                className="text-blue-600 underline">Portal Habilitación DIAN</a> con su firma electrónica</li>
              <li>En <strong>Software de Facturación</strong> registre su software como <em>software propio</em></li>
              <li>Obtenga el <strong>Software ID</strong>, <strong>PIN</strong> y <strong>Llave Técnica</strong></li>
              <li>En <strong>Set de Pruebas</strong> obtenga el <strong>TestSetId</strong></li>
              <li>Configure los datos en esta página y cargue el certificado digital</li>
              <li>Registre la resolución de habilitación (la DIAN la otorga con prefijo SETP)</li>
              <li>Envíe un documento de prueba (<strong>"Prueba rápida — 1 documento"</strong> o <strong>"Enviar 2 facturas"</strong>): basta con que la DIAN acepte uno</li>
              <li>Una vez aceptado, cambie el entorno a <strong>Producción</strong></li>
            </ol>
          </div>
        </div>
      )}
    </div>
    </Layout>
  );
}