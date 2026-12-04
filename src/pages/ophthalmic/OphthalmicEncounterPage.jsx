// frontend/src/pages/ophthalmic/OphthalmicEncounterPage.jsx
// Consultorio oftálmico — atención (Fase 2): historia clínica en borrador,
// firma, versiones y correcciones, datos RIPS de la consulta, fórmulas
// (PDF) y órdenes de ayudas diagnósticas con su resultado y adjuntos.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ChevronDown, FileSignature, FileText, Glasses, Microscope, Plus, Save, Stethoscope } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import AttachmentsPanel from '../../components/attachments/AttachmentsPanel';
import ClinicalTemplateForm from '../../components/ophthalmic/ClinicalTemplateForm';
import EncounterRdaCard from '../../components/ophthalmic/EncounterRdaCard';
import PatientStatementCard from '../../components/ophthalmic/PatientStatementCard';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { confirmDialog, promptDialog } from '../../utils/dialogs';
import { formatDateTime, formatDate } from '../../utils/formatters';
import { ophthalmicApi, openPrescriptionPdf, openEncounterPdf, ENCOUNTER_STATUS } from '../../api/ophthalmic';
import { opticalApi } from '../../api/optical';
import useTenantStore from '../../store/tenantStore';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const primary = 'inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60';
const secondary = 'inline-flex items-center gap-2 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60';
const apiMsg = (e, fallback) => e?.response?.data?.message || fallback;

// Tarjeta plegable (acordeón): la cabecera abre y cierra; `summary` se ve
// también cerrada para no tener que abrirla solo a mirar.
function Card({ title, icon: Icon, actions, summary, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-2 text-left min-w-0 flex-1">
          <ChevronDown className={`w-4 h-4 text-gray-500 shrink-0 transition-transform ${open ? '' : '-rotate-90'}`} />
          <h2 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">{Icon && <Icon className="w-4 h-4" />} {title}</h2>
          {summary && <span className="text-xs text-gray-500 truncate">{summary}</span>}
        </button>
        {open && actions}
      </div>
      {open && <div className="px-4 pb-4 space-y-3">{children}</div>}
    </section>
  );
}

// Firma digital de la versión con el certificado de FE de la empresa.
function SignatureBadge({ info, integrity }) {
  if (integrity === false) {
    return <span className="text-xs font-medium px-2 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200">El contenido no coincide con su huella: revisar</span>;
  }
  if (!info?.signed) {
    return <span className="text-xs text-gray-500" title="Configura el certificado digital en Facturación electrónica para firmar las nuevas versiones">Sin firma digital</span>;
  }
  return (
    <span
      className={`text-xs font-medium px-2 py-0.5 rounded ${info.valid ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200' : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200'}`}
      title={`Certificado: ${info.subject || ''}${info.organization ? ` (${info.organization})` : ''} · serie ${info.serial_number} · emitido por ${info.issuer} · vigente hasta ${String(info.valid_to || '').slice(0, 10)} · ${info.algorithm}`}
    >
      {info.valid ? 'Firma digital válida' : 'Firma digital inválida'} · {info.organization || info.subject}
    </span>
  );
}

function ExamOrderItem({ order, label, defaultOpen, children, right }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`rounded-lg border border-gray-200 dark:border-gray-700 ${order.status === 'anulada' ? 'opacity-50' : ''}`}>
      <div className="flex flex-wrap justify-between gap-2 text-sm px-3 py-2">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-2 text-left min-w-0">
          <ChevronDown className={`w-4 h-4 text-gray-500 shrink-0 transition-transform ${open ? '' : '-rotate-90'}`} />
          <span>{label}</span>
        </button>
        {right}
      </div>
      {open && <div className="px-3 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

// ── Datos RIPS de la consulta ────────────────────────────────────────────────

function RipsPanel({ value, onChange, catalogs, readOnly }) {
  const v = value || {};
  const set = (k) => (e) => onChange({ ...v, [k]: e.target.value });
  const dx = [...(v.diagnoses || [])];
  while (dx.length < 4) dx.push({ code: '', description: '' });
  const setDx = (i, k) => (e) => {
    const next = dx.map((d, j) => (j === i ? { ...d, [k]: k === 'code' ? e.target.value.toUpperCase() : e.target.value } : d));
    onChange({ ...v, diagnoses: next.filter((d) => d.code || d.description) });
  };
  const labelOf = (list, code) => list.find((x) => x.code === code)?.label || code || '—';

  if (readOnly) {
    return (
      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
        <div><dt className="text-gray-500">CUPS</dt><dd className="font-mono">{v.cups_code || '—'}</dd></div>
        <div><dt className="text-gray-500">N.º de autorización</dt><dd>{v.authorization_number || '—'}</dd></div>
        <div><dt className="text-gray-500">Finalidad</dt><dd>{labelOf(catalogs.purposes, v.purpose_code)}</dd></div>
        <div><dt className="text-gray-500">Causa</dt><dd>{labelOf(catalogs.causes, v.cause_code)}</dd></div>
        <div className="sm:col-span-2">
          <dt className="text-gray-500">Diagnósticos (CIE-10) · {labelOf(catalogs.diagnosis_types, v.diagnosis_type)}</dt>
          <dd>
            {(v.diagnoses || []).length ? (
              <ul>{v.diagnoses.map((d, i) => <li key={d.code}><span className="font-mono">{d.code}</span> {d.description}{i === 0 ? ' (principal)' : ''}</li>)}</ul>
            ) : '—'}
          </dd>
        </div>
      </dl>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <span className={label}>Código CUPS de la consulta *</span>
          <input value={v.cups_code || ''} onChange={set('cups_code')} maxLength={6} className={`${input} font-mono`} placeholder="6 caracteres" />
        </div>
        <div>
          <span className={label}>N.º de autorización</span>
          <input value={v.authorization_number || ''} onChange={set('authorization_number')} maxLength={30} className={input} placeholder="Si el pagador la exige" />
        </div>
        <div>
          <span className={label}>Finalidad *</span>
          <select value={v.purpose_code || ''} onChange={set('purpose_code')} className={input}>
            <option value="">Seleccionar…</option>
            {catalogs.purposes.map((p) => <option key={p.code} value={p.code}>{p.code} · {p.label}</option>)}
          </select>
        </div>
        <div>
          <span className={label}>Causa de la atención *</span>
          <select value={v.cause_code || ''} onChange={set('cause_code')} className={input}>
            <option value="">Seleccionar…</option>
            {catalogs.causes.map((p) => <option key={p.code} value={p.code}>{p.code} · {p.label}</option>)}
          </select>
        </div>
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <span className={label}>Diagnósticos CIE-10 * <span className="font-normal text-gray-500">(el primero es el principal)</span></span>
          <select value={v.diagnosis_type || ''} onChange={set('diagnosis_type')} className="px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800">
            <option value="">Tipo de diagnóstico…</option>
            {catalogs.diagnosis_types.map((p) => <option key={p.code} value={p.code}>{p.label}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          {dx.map((d, i) => (
            <div key={i} className="flex gap-2">
              <input value={d.code} onChange={setDx(i, 'code')} maxLength={6} placeholder={i === 0 ? 'Principal' : `Relacionado ${i}`} className="w-28 px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm font-mono bg-white dark:bg-gray-800" />
              <input value={d.description} onChange={setDx(i, 'description')} maxLength={250} placeholder="Descripción" className="flex-1 px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800" />
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500 mt-1">Ej.: H521 Miopía, H522 Astigmatismo, H524 Presbicia. El catálogo completo CIE-10 y CUPS llega con la fase de RIPS.</p>
      </div>
    </div>
  );
}

// ── Fórmula ──────────────────────────────────────────────────────────────────

const EYE_GLASSES = [['esfera', 'Esfera', 0.25], ['cilindro', 'Cilindro', 0.25], ['eje', 'Eje', 1], ['adicion', 'Adición', 0.25], ['prisma', 'Prisma', 0.25], ['dnp', 'DNP mm', 0.5], ['altura', 'Altura mm', 0.5], ['av', 'AV', null]];
const EYE_CL = [['esfera', 'Esfera', 0.25], ['cilindro', 'Cilindro', 0.25], ['eje', 'Eje', 1], ['adicion', 'Adición', 0.25], ['curva_base', 'Curva base', 0.01], ['diametro', 'Diámetro', 0.1], ['av', 'AV', null]];

function PrescriptionModal({ open, onClose, onSaved, encounter, catalogs }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    // Parte de la refracción final firmada.
    const last = encounter.records[encounter.records.length - 1]?.content || {};
    const eye = (e) => ({
      esfera: last.subj_esfera?.[e] ?? '', cilindro: last.subj_cilindro?.[e] ?? '', eje: last.subj_eje?.[e] ?? '',
      adicion: last.subj_adicion?.[e] ?? '', av: last.subj_av?.[e] ?? '',
    });
    setForm({ kind: 'gafas', od: eye('od'), oi: eye('oi'), dp: '', tipo_lente: 'Monofocal', filtro: '', uso: 'Permanente', cantidad: 1, valid_months: 12, indicaciones: '', material: '', reemplazo: '' });
  }, [open, encounter]);

  if (!open || !form) return null;
  const glasses = form.kind === 'gafas';
  const cols = glasses ? EYE_GLASSES : EYE_CL;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setEye = (eye, k) => (e) => setForm((f) => ({ ...f, [eye]: { ...f[eye], [k]: e.target.value } }));

  const save = async (e) => {
    e.preventDefault();
    if (!(await confirmDialog('La fórmula queda firmada a tu nombre y no se puede editar (solo anular). ¿Emitirla?'))) return;
    setSaving(true);
    try {
      const r = await ophthalmicApi.issuePrescription(encounter.id, { ...form, cantidad: Number(form.cantidad), valid_months: Number(form.valid_months) });
      toast.success(r.data.message);
      onSaved(r.data.data.id);
    } catch (err) {
      toast.error(apiMsg(err, 'No se pudo emitir la fórmula'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Nueva fórmula" size="lg">
      <form onSubmit={save} className="space-y-4 p-1">
        <div className="flex gap-2">
          {[['gafas', 'Gafas'], ['lentes_contacto', 'Lentes de contacto']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setForm((f) => ({ ...f, kind: k, tipo_lente: k === 'gafas' ? 'Monofocal' : catalogs.contact_lens_types[0] }))}
              className={`px-3 py-1.5 rounded-lg text-sm border ${form.kind === k ? 'border-orange-600 bg-orange-50 text-orange-700 dark:bg-orange-900/20' : 'border-gray-300 dark:border-gray-600'}`}>{l}</button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-xs text-gray-500 uppercase"><th />{cols.map(([k, l]) => <th key={k} className="px-1 py-1 font-medium">{l}</th>)}</tr></thead>
            <tbody>
              {['od', 'oi'].map((eye) => (
                <tr key={eye}>
                  <td className="pr-2 font-semibold">{eye.toUpperCase()}</td>
                  {cols.map(([k, l, step]) => (
                    <td key={k} className="px-1 py-1">
                      <input aria-label={`${l} ${eye.toUpperCase()}`} type={step ? 'number' : 'text'} step={step || undefined} inputMode={step ? 'decimal' : undefined}
                        value={form[eye][k] ?? ''} onChange={setEye(eye, k)} className="w-20 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {glasses && (
            <div className="flex items-center gap-2 text-sm mt-2">
              <span className="text-gray-600">Base del prisma:</span>
              {['od', 'oi'].map((eye) => (
                <select key={eye} aria-label={`Base del prisma ${eye.toUpperCase()}`} value={form[eye].base_prisma || ''} onChange={setEye(eye, 'base_prisma')} className="px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800">
                  <option value="">{eye.toUpperCase()} —</option>
                  {catalogs.prism_bases.map((b) => <option key={b} value={b}>{eye.toUpperCase()} {b}</option>)}
                </select>
              ))}
            </div>
          )}
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <span className={label}>{glasses ? 'Tipo de lente' : 'Tipo de lente de contacto'}</span>
            <select value={form.tipo_lente} onChange={set('tipo_lente')} className={input}>
              {(glasses ? catalogs.lens_types : catalogs.contact_lens_types).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          {glasses ? (
            <>
              <div><span className={label}>Distancia pupilar (mm)</span><input type="number" step="0.5" value={form.dp} onChange={set('dp')} className={input} placeholder="O DNP por ojo" /></div>
              <div><span className={label}>Filtro / tratamientos</span><input value={form.filtro} onChange={set('filtro')} maxLength={200} className={input} placeholder="Antirreflejo, fotocromático…" /></div>
            </>
          ) : (
            <>
              <div><span className={label}>Material / marca</span><input value={form.material} onChange={set('material')} maxLength={150} className={input} /></div>
              <div><span className={label}>Reemplazo</span><input value={form.reemplazo} onChange={set('reemplazo')} maxLength={100} className={input} placeholder="Diario, mensual…" /></div>
            </>
          )}
          <div>
            <span className={label}>Forma de uso</span>
            <select value={form.uso} onChange={set('uso')} className={input}>{catalogs.uses.map((u) => <option key={u} value={u}>{u}</option>)}</select>
          </div>
          <div><span className={label}>Cantidad</span><input type="number" min={1} max={12} value={form.cantidad} onChange={set('cantidad')} className={input} /></div>
          <div><span className={label}>Vigencia (meses)</span><input type="number" min={1} max={24} value={form.valid_months} onChange={set('valid_months')} className={input} /></div>
        </div>
        <div><span className={label}>Indicaciones</span><textarea rows={2} value={form.indicaciones} onChange={set('indicaciones')} maxLength={2000} className={input} /></div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving} className={primary}><FileSignature className="w-4 h-4" /> {saving ? 'Emitiendo…' : 'Firmar y emitir'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Página ───────────────────────────────────────────────────────────────────

export default function OphthalmicEncounterPage() {
  const { id } = useParams();
  const can = usePermissions();
  const canWrite = can('ophthalmic.clinical.write');
  const canRx = can('ophthalmic.prescriptions.write');
  const canAnnul = can('ophthalmic.clinical.annul');
  const navigate = useNavigate();
  const hasOptical = (useTenantStore((s) => s.enabledModules) || []).includes('ophthalmic_optical');
  const canOrder = hasOptical && can('optical.orders.write');

  const [enc, setEnc] = useState(null);
  const [catalogs, setCatalogs] = useState(null);
  const [me, setMe] = useState(null);
  const [content, setContent] = useState({});
  const [rips, setRips] = useState({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [versionIdx, setVersionIdx] = useState(null);
  const [correcting, setCorrecting] = useState(false);
  const [showRx, setShowRx] = useState(false);
  const [exam, setExam] = useState({ exam_type: '', exam_name: '', cups_code: '', eye: 'AO', indication: '' });
  const [results, setResults] = useState({});

  const load = useCallback(async () => {
    try {
      const r = await ophthalmicApi.getEncounter(id);
      const data = r.data.data;
      setEnc(data);
      setVersionIdx(data.records.length ? data.records.length - 1 : null);
      if (data.status === 'borrador') {
        setContent(data.draft_content || {});
        setRips(data.draft_rips || {});
      }
      setDirty(false);
      setCorrecting(false);
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo cargar la atención'));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    ophthalmicApi.clinicalCatalogs().then((r) => setCatalogs(r.data.data)).catch(() => {});
    ophthalmicApi.myProfessional().then((r) => setMe(r.data.data)).catch(() => setMe(null));
  }, []);

  // Aviso al salir con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const canSign = Boolean(me?.has_profile && me?.is_active);
  const record = enc && versionIdx !== null ? enc.records[versionIdx] : null;
  const editing = enc && (enc.status === 'borrador' || correcting);

  const onContent = (c) => { setContent(c); setDirty(true); };
  const onRips = (r) => { setRips(r); setDirty(true); };

  const saveDraft = async () => {
    setBusy(true);
    try {
      await ophthalmicApi.saveDraft(id, { content, rips });
      setDirty(false);
      toast.success('Borrador guardado');
      return true;
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo guardar'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const sign = async () => {
    if (!(await confirmDialog('Al firmar, la historia clínica queda cerrada a tu nombre. Los cambios posteriores se hacen como corrección con motivo. ¿Firmar?'))) return;
    if (dirty && !(await saveDraft())) return;
    setBusy(true);
    try {
      await ophthalmicApi.signEncounter(id);
      toast.success('Historia clínica firmada');
      await load();
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo firmar'));
    } finally {
      setBusy(false);
    }
  };

  const startCorrection = () => {
    const last = enc.records[enc.records.length - 1];
    setContent(last.content);
    setRips(last.rips);
    setVersionIdx(enc.records.length - 1);
    setCorrecting(true);
  };

  const submitCorrection = async () => {
    const reason = await promptDialog('Motivo de la corrección', { title: 'Firmar corrección', required: true, multiline: true, placeholder: 'Ej.: error de digitación en la esfera del OD' });
    if (!reason?.trim()) return;
    setBusy(true);
    try {
      const r = await ophthalmicApi.correctEncounter(id, { content, rips, reason: reason.trim() });
      toast.success(r.data.message);
      await load();
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo firmar la corrección'));
    } finally {
      setBusy(false);
    }
  };

  const annul = async () => {
    const reason = await promptDialog('Motivo de la anulación', { title: 'Anular atención', required: true, multiline: true });
    if (!reason?.trim()) return;
    try {
      await ophthalmicApi.annulEncounter(id, reason.trim());
      toast.success('Atención anulada');
      await load();
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo anular'));
    }
  };

  const annulRx = async (rx) => {
    const reason = await promptDialog(`Motivo para anular la fórmula ${rx.number}`, { title: 'Anular fórmula', required: true });
    if (!reason?.trim()) return;
    try {
      await ophthalmicApi.annulPrescription(rx.id, reason.trim());
      toast.success('Fórmula anulada');
      await load();
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo anular'));
    }
  };

  const pdf = (rxId) => openPrescriptionPdf(rxId).catch((e) => toast.error(apiMsg(e, 'No se pudo abrir el PDF')));
  const orderGlasses = async (rx) => {
    try {
      const r = await opticalApi.createOrder({ prescription_id: rx.id, kind: 'gafa_completa' });
      toast.success(r.data.message);
      navigate(`/optical/orders/${r.data.data.id}`);
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo crear el pedido'));
    }
  };

  const addExam = async (e) => {
    e.preventDefault();
    try {
      await ophthalmicApi.addExamOrder(id, exam);
      toast.success('Orden creada');
      setExam({ exam_type: '', exam_name: '', cups_code: '', eye: 'AO', indication: '' });
      await load();
    } catch (err) {
      toast.error(apiMsg(err, 'No se pudo crear la orden'));
    }
  };

  const saveResult = async (order) => {
    try {
      await ophthalmicApi.setExamResult(order.id, results[order.id]);
      toast.success('Resultado registrado');
      await load();
    } catch (err) {
      toast.error(apiMsg(err, 'No se pudo guardar el resultado'));
    }
  };

  const cancelExam = async (order) => {
    if (!(await confirmDialog('¿Anular esta orden?'))) return;
    try {
      await ophthalmicApi.cancelExamOrder(order.id);
      await load();
    } catch (err) {
      toast.error(apiMsg(err, 'No se pudo anular la orden'));
    }
  };

  const changeTemplate = async (key) => {
    if (!key || key === enc.template_key) return;
    if (!(await confirmDialog('Al cambiar de plantilla se conserva lo que exista en la nueva; los demás datos del borrador se pierden. ¿Cambiar?'))) return;
    setBusy(true);
    try {
      await ophthalmicApi.saveDraft(id, { content, rips, template_key: key });
      toast.success('Plantilla cambiada');
      await load();
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo cambiar la plantilla'));
    } finally {
      setBusy(false);
    }
  };

  const examLabel = useMemo(() => (o) => (o.exam_type === 'otro' ? o.exam_name : catalogs?.exam_types.find((t) => t.code === o.exam_type)?.label || o.exam_type), [catalogs]);

  if (!enc || !catalogs) return <Layout><p className="text-sm text-gray-500">Cargando…</p></Layout>;

  const p = enc.patient;
  const shownContent = editing ? content : record?.content || {};
  const shownRips = editing ? rips : record?.rips || {};

  return (
    <Layout>
      <div className="space-y-5 max-w-5xl">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <Link to={`/ophthalmic/patients/${enc.patient_id}`} className="text-sm text-gray-500 hover:underline inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> {p?.full_name}</Link>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mt-1">
              <Stethoscope className="w-6 h-6" /> {enc.template.name}
              <span className={`text-xs font-medium px-2 py-0.5 rounded ${ENCOUNTER_STATUS[enc.status]?.cls}`}>{ENCOUNTER_STATUS[enc.status]?.label}</span>
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              <span className="font-mono">{p?.document_type} {p?.document_number}</span> · {formatDateTime(enc.started_at)} · {enc.professional_name} · {enc.branch_name}
              {enc.payer_type && <> · {enc.payer_type === 'particular' ? 'Particular' : enc.payer_name}</>}
            </p>
            {enc.status === 'anulada' && <p className="text-sm text-red-600 mt-1">Anulada el {formatDateTime(enc.annulled_at)}: {enc.annulled_reason}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {enc.status === 'borrador' && canWrite && (
              <>
                <button type="button" onClick={saveDraft} disabled={busy || !dirty} className={secondary}><Save className="w-4 h-4" /> Guardar borrador</button>
                <button type="button" onClick={sign} disabled={busy || !canSign} title={canSign ? '' : 'Necesitas perfil profesional activo'} className={primary}><FileSignature className="w-4 h-4" /> Firmar</button>
              </>
            )}
            {enc.status === 'firmada' && !correcting && <button type="button" onClick={() => openEncounterPdf(id).catch((e) => toast.error(apiMsg(e, 'No se pudo abrir el PDF')))} className={secondary}><FileText className="w-4 h-4" /> Resumen PDF</button>}
            {enc.status === 'firmada' && canWrite && canSign && !correcting && <button type="button" onClick={startCorrection} className={secondary}>Corregir</button>}
            {correcting && (
              <>
                <button type="button" onClick={() => { setCorrecting(false); setDirty(false); }} className={secondary}>Cancelar corrección</button>
                <button type="button" onClick={submitCorrection} disabled={busy} className={primary}><FileSignature className="w-4 h-4" /> Firmar corrección</button>
              </>
            )}
            {enc.status !== 'anulada' && canAnnul && !correcting && <button type="button" onClick={annul} className={`${secondary} text-red-600`}>Anular</button>}
          </div>
        </div>

        {enc.status === 'borrador' && canWrite && !canSign && (
          <p className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-200">
            Puedes diligenciar el borrador, pero solo firma un optómetra u oftalmólogo con perfil profesional activo (Consultorio → Configuración → Profesionales).
          </p>
        )}

        {enc.records.length > 0 && !correcting && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-gray-500">Versión:</span>
            {enc.records.map((r, i) => (
              <button key={r.id} type="button" onClick={() => setVersionIdx(i)}
                className={`px-2 py-1 rounded border ${i === versionIdx ? 'border-orange-600 text-orange-700 bg-orange-50 dark:bg-orange-900/20' : 'border-gray-300 dark:border-gray-600'}`}>
                v{r.version}{i === enc.records.length - 1 ? ' (vigente)' : ''}
              </button>
            ))}
            {record && (
              <span className="text-gray-500">
                Firmada por {record.professional_snapshot?.name} ({record.professional_snapshot?.profession_label}, reg. {record.professional_snapshot?.registration_number}) el {formatDateTime(record.signed_at)}
                {record.correction_reason && <> · Corrección: «{record.correction_reason}»</>}
              </span>
            )}
            {record && <SignatureBadge info={record.digital_signature_info} integrity={record.integrity_ok} />}
          </div>
        )}
        {enc.status === 'borrador' && canWrite && catalogs.templates.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-gray-500">Plantilla:</span>
            <select value={catalogs.templates.some((t) => t.key === enc.template_key) ? enc.template_key : ''} onChange={(e) => changeTemplate(e.target.value)} disabled={busy}
              className="px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800">
              {!catalogs.templates.some((t) => t.key === enc.template_key) && <option value="">{enc.template.name} (v{enc.template_version})</option>}
              {catalogs.templates.map((t) => <option key={t.key} value={t.key}>{t.name}{t.custom ? ' (de la empresa)' : ''}</option>)}
            </select>
          </div>
        )}
        {correcting && <p className="text-sm text-orange-700">Corrigiendo sobre la versión {enc.records[enc.records.length - 1].version}. Al firmar queda como versión {enc.records.length + 1} y la anterior se conserva.</p>}

        <ClinicalTemplateForm key={`${enc.template_key}@${enc.template_version}:${editing ? 'e' : versionIdx}`} template={enc.template} content={shownContent} onChange={editing && canWrite ? onContent : undefined} readOnly={!editing || !canWrite} />

        <PatientStatementCard patientId={enc.patient_id} encounterId={id} canWrite={canWrite} readOnly={enc.status === 'anulada'} />

        <Card
          title="Datos de la consulta (RIPS)"
          defaultOpen={Boolean(editing)}
          summary={[shownRips.cups_code && `CUPS ${shownRips.cups_code}`, ...(shownRips.diagnoses || []).map((d) => d.code)].filter(Boolean).join(' · ')}
        >
          <RipsPanel value={shownRips} onChange={onRips} catalogs={catalogs} readOnly={!editing || !canWrite} />
        </Card>

        {enc.status !== 'borrador' && (
          <Card
            title="Fórmulas"
            icon={Glasses}
            summary={enc.prescriptions.length ? `${enc.prescriptions.length} fórmula(s)` : ''}
            actions={enc.status === 'firmada' && canRx && canSign && !correcting && (
              <button type="button" onClick={() => setShowRx(true)} className={secondary}><Plus className="w-4 h-4" /> Nueva fórmula</button>
            )}
          >
            {enc.prescriptions.length === 0 ? <p className="text-sm text-gray-500">Sin fórmulas.</p> : (
              <ul className="divide-y divide-gray-100 dark:divide-gray-700 text-sm">
                {enc.prescriptions.map((rx) => (
                  <li key={rx.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <span className={rx.annulment ? 'line-through text-gray-400' : ''}>
                      <span className="font-mono font-medium">{rx.number}</span> · {rx.kind === 'gafas' ? 'Gafas' : 'Lentes de contacto'} · vigente hasta {formatDate(rx.valid_until)}
                    </span>
                    <span className="flex gap-2">
                      {rx.annulment && <span className="text-xs text-red-600" title={rx.annulment.reason}>Anulada</span>}
                      <button type="button" onClick={() => pdf(rx.id)} className="text-orange-700 hover:underline inline-flex items-center gap-1"><FileText className="w-4 h-4" /> PDF</button>
                      {!rx.annulment && rx.kind === 'gafas' && canOrder && <button type="button" onClick={() => orderGlasses(rx)} className="text-orange-700 hover:underline">Pedido de gafas</button>}
                      {!rx.annulment && canAnnul && <button type="button" onClick={() => annulRx(rx)} className="text-red-600 hover:underline">Anular</button>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {enc.status === 'firmada' && <EncounterRdaCard key={`rda-${enc.current_version}`} encounterId={id} canWrite={canWrite} />}

        <Card
          title="Ayudas diagnósticas"
          icon={Microscope}
          defaultOpen={enc.exam_orders.some((o) => o.status === 'ordenada') || (enc.status !== 'anulada' && enc.exam_orders.length === 0)}
          summary={enc.exam_orders.length ? `${enc.exam_orders.filter((o) => o.status !== 'anulada').length} orden(es) · ${enc.exam_orders.filter((o) => o.status === 'ordenada').length} pendiente(s)` : ''}
        >
          {enc.exam_orders.length === 0 && <p className="text-sm text-gray-500">Sin órdenes.</p>}
          <div className="space-y-3">
            {enc.exam_orders.map((o) => (
              <ExamOrderItem
                key={o.id}
                order={o}
                defaultOpen={o.status === 'ordenada'}
                label={<><span className="font-medium">{examLabel(o)}</span> · {o.eye}{o.cups_code && <span className="font-mono"> · {o.cups_code}</span>}{o.indication && <span className="text-gray-500"> · {o.indication}</span>}</>}
                right={(
                  <span className="flex gap-2 items-center">
                    <span className="text-xs text-gray-500">{o.status === 'ordenada' ? 'Pendiente de resultado' : o.status === 'con_resultado' ? `Resultado ${formatDateTime(o.result_at)}` : 'Anulada'}</span>
                    {o.status === 'ordenada' && canWrite && <button type="button" onClick={() => cancelExam(o)} className="text-xs text-red-600 hover:underline">Anular</button>}
                  </span>
                )}
              >
                {o.status === 'con_resultado' && <p className="text-sm whitespace-pre-wrap">{o.result_text}</p>}
                {o.status === 'ordenada' && canWrite && (
                  <div className="flex gap-2">
                    <textarea rows={2} value={results[o.id] || ''} onChange={(e) => setResults((r) => ({ ...r, [o.id]: e.target.value }))} placeholder="Resultado o interpretación" className={input} />
                    <button type="button" onClick={() => saveResult(o)} className={secondary}>Guardar</button>
                  </div>
                )}
                {o.status !== 'anulada' && <AttachmentsPanel entityType="oc_exam_order" entityId={o.id} title="Archivos del examen" kinds={['photo', 'other']} compact readOnly={!canWrite} emptyHint="Arrastra aquí el informe o las imágenes del equipo" />}
              </ExamOrderItem>
            ))}
          </div>
          {enc.status !== 'anulada' && canWrite && (
            <form onSubmit={addExam} className="grid sm:grid-cols-6 gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
              <select value={exam.exam_type} onChange={(e) => setExam((x) => ({ ...x, exam_type: e.target.value }))} required className={`${input} sm:col-span-2`}>
                <option value="">Ordenar examen…</option>
                {catalogs.exam_types.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
              </select>
              {exam.exam_type === 'otro' && <input value={exam.exam_name} onChange={(e) => setExam((x) => ({ ...x, exam_name: e.target.value }))} placeholder="Nombre del examen" required maxLength={150} className={`${input} sm:col-span-2`} />}
              <select value={exam.eye} onChange={(e) => setExam((x) => ({ ...x, eye: e.target.value }))} className={input}>
                <option value="AO">Ambos ojos</option><option value="OD">OD</option><option value="OI">OI</option>
              </select>
              <input value={exam.cups_code} onChange={(e) => setExam((x) => ({ ...x, cups_code: e.target.value.toUpperCase() }))} maxLength={6} placeholder="CUPS" className={`${input} font-mono`} />
              <input value={exam.indication} onChange={(e) => setExam((x) => ({ ...x, indication: e.target.value }))} placeholder="Indicación" className={`${input} sm:col-span-2`} />
              <button type="submit" className={secondary}><Plus className="w-4 h-4" /> Ordenar</button>
            </form>
          )}
        </Card>
      </div>

      {showRx && (
        <PrescriptionModal
          open={showRx}
          encounter={enc}
          catalogs={catalogs}
          onClose={() => setShowRx(false)}
          onSaved={async (rxId) => { setShowRx(false); await load(); if (await confirmDialog('¿Abrir el PDF de la fórmula?')) pdf(rxId); }}
        />
      )}
    </Layout>
  );
}
