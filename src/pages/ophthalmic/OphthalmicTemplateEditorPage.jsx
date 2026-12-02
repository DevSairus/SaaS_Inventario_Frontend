// frontend/src/pages/ophthalmic/OphthalmicTemplateEditorPage.jsx
// Consultorio → Configuración → editor de una plantilla de historia clínica de
// la empresa. Parte de una de fábrica (?base=optometria) o de cero (/new), o
// edita una existente (/:key). Guardar crea una versión nueva en el backend,
// que vuelve a validar todo (los campos de fábrica solo admiten mostrar u
// ocultar y renombrar; los obligatorios no se pueden ocultar).
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Eye, FileStack, Plus, Save, Trash2 } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import ClinicalTemplateForm from '../../components/ophthalmic/ClinicalTemplateForm';
import { confirmDialog } from '../../utils/dialogs';
import { ophthalmicApi } from '../../api/ophthalmic';

const input = 'w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800 disabled:bg-gray-100 dark:disabled:bg-gray-900';
const iconBtn = 'p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-30';

const TYPE_LABELS = {
  text: 'Texto corto', textarea: 'Texto largo', number: 'Número', select: 'Lista de opciones', date: 'Fecha',
  diopter: 'Dioptrías (±0,25)', axis: 'Eje (0-180)', va: 'Agudeza visual',
};

let seq = 0;
const uid = () => `u${(seq += 1)}`;
const slug = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30);
const move = (list, i, d) => {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const n = [...list];
  [n[i], n[j]] = [n[j], n[i]];
  return n;
};

const fromBaseField = (f, visible = true) => ({ uid: uid(), key: f.key, base: true, visible, label: f.label, baseLabel: f.label, type: f.type, eyes: Boolean(f.eyes), required: Boolean(f.required), unit: f.unit });
const fromCustomField = (f) => ({
  uid: uid(), key: f.key, base: false, visible: true, label: f.label, type: f.type, eyes: Boolean(f.eyes), required: Boolean(f.required),
  options: (f.options || []).join('\n'), min: f.min ?? '', max: f.max ?? '', step: f.step ?? '', unit: f.unit || '',
});
const newCustomField = () => ({ uid: uid(), key: null, base: false, visible: true, label: '', type: 'text', eyes: false, required: false, options: '', min: '', max: '', step: '', unit: '', open: true });

/** Estado del editor: secciones de la plantilla + campos de fábrica no usados (ocultos). */
function initialState(base, custom) {
  const baseFields = new Map();
  for (const s of base?.sections || []) for (const f of s.fields) baseFields.set(f.key, f);
  const src = custom || base;
  const sections = (src?.sections || []).map((s, i) => ({
    uid: uid(), key: s.key, title: s.title, open: i === 0,
    fields: s.fields.map((f) => (baseFields.has(f.key) && !f.custom ? { ...fromBaseField(baseFields.get(f.key)), label: f.label } : fromCustomField(f))),
  }));
  if (custom && base) {
    const used = new Set(sections.flatMap((s) => s.fields.map((f) => f.key)));
    for (const bs of base.sections) {
      const missing = bs.fields.filter((f) => !used.has(f.key));
      if (!missing.length) continue;
      const target = sections.find((s) => s.key === bs.key);
      if (target) target.fields.push(...missing.map((f) => fromBaseField(f, false)));
      else sections.push({ uid: uid(), key: bs.key, title: bs.title, open: false, fields: missing.map((f) => fromBaseField(f, false)) });
    }
  }
  if (!sections.length) sections.push({ uid: uid(), key: null, title: '', open: true, fields: [newCustomField()] });
  return sections;
}

/** Definición que se manda al backend (y que alimenta la vista previa). */
function buildPayload(sections) {
  const usedSections = new Set(sections.map((s) => s.key).filter(Boolean));
  const usedFields = new Set(sections.flatMap((s) => s.fields.map((f) => f.key)).filter(Boolean));
  const uniq = (root, used) => {
    let k = root;
    for (let i = 2; used.has(k); i += 1) k = `${root.slice(0, 36)}_${i}`;
    used.add(k);
    return k;
  };
  return sections
    .map((s) => ({
      key: s.key || uniq(`s_${slug(s.title) || 'seccion'}`, usedSections),
      title: s.title.trim(),
      fields: s.fields.filter((f) => f.visible).map((f) => {
        if (f.base) return { key: f.key, label: f.label.trim() || f.baseLabel };
        const out = { key: f.key || uniq(`x_${slug(f.label) || 'campo'}`, usedFields), label: f.label.trim(), type: f.type, eyes: f.eyes, required: f.required };
        if (f.type === 'select') out.options = f.options.split(/\n|,/).map((o) => o.trim()).filter(Boolean);
        if (f.type === 'number') Object.assign(out, { min: f.min, max: f.max, step: f.step, unit: f.unit });
        return out;
      }),
    }))
    .filter((s) => s.fields.length);
}

function FieldRow({ f, i, count, onChange, onMove, onRemove }) {
  const set = (k) => (e) => onChange({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <div className={`rounded-lg border border-gray-200 dark:border-gray-700 p-2 space-y-2 ${f.visible ? '' : 'bg-gray-50 dark:bg-gray-900/40'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300" title={f.base && f.required ? 'Obligatorio: no se puede ocultar' : 'Mostrar en la historia clínica'}>
          <input type="checkbox" checked={f.visible} disabled={f.base && f.required} onChange={set('visible')} /> Mostrar
        </label>
        <input value={f.label} onChange={set('label')} placeholder={f.base ? f.baseLabel : 'Nombre del campo'} maxLength={120} className={`${input} flex-1 min-w-[10rem]`} />
        {f.base ? (
          <span className="text-xs text-gray-500">{TYPE_LABELS[f.type]}{f.eyes ? ' · OD/OI' : ''}{f.required ? ' · obligatorio' : ''} · de fábrica</span>
        ) : (
          <>
            <select value={f.type} onChange={set('type')} className={`${input} w-auto`}>
              {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={f.eyes} onChange={set('eyes')} /> Por ojo (OD/OI)</label>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={f.required} onChange={set('required')} /> Obligatorio</label>
          </>
        )}
        <span className="flex items-center ml-auto">
          <button type="button" className={iconBtn} disabled={i === 0} onClick={() => onMove(-1)} aria-label="Subir"><ArrowUp className="w-4 h-4" /></button>
          <button type="button" className={iconBtn} disabled={i === count - 1} onClick={() => onMove(1)} aria-label="Bajar"><ArrowDown className="w-4 h-4" /></button>
          {!f.base && <button type="button" className={`${iconBtn} text-red-600`} onClick={onRemove} aria-label="Quitar campo"><Trash2 className="w-4 h-4" /></button>}
        </span>
      </div>
      {!f.base && f.type === 'select' && (
        <textarea value={f.options} onChange={set('options')} rows={2} placeholder="Opciones, una por línea (o separadas por coma)" className={input} />
      )}
      {!f.base && f.type === 'number' && (
        <div className="grid grid-cols-4 gap-2">
          <input value={f.min} onChange={set('min')} placeholder="Mínimo" inputMode="decimal" className={input} />
          <input value={f.max} onChange={set('max')} placeholder="Máximo" inputMode="decimal" className={input} />
          <input value={f.step} onChange={set('step')} placeholder="Paso" inputMode="decimal" className={input} />
          <input value={f.unit} onChange={set('unit')} placeholder="Unidad (mm, s…)" maxLength={20} className={input} />
        </div>
      )}
    </div>
  );
}

export default function OphthalmicTemplateEditorPage() {
  const { key } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const baseParam = params.get('base');
  const editingKey = key && key !== 'new' ? key : null;

  const [designs, setDesigns] = useState(null);
  const [name, setName] = useState('');
  const [replacesBase, setReplacesBase] = useState(false);
  const [sections, setSections] = useState(null);
  const [preview, setPreview] = useState(false);
  const [previewContent, setPreviewContent] = useState({});
  const [saving, setSaving] = useState(false);

  const current = editingKey ? designs?.custom.find((t) => t.key === editingKey) : null;
  const baseKey = current ? current.base_key : baseParam;
  const base = designs?.builtin.find((t) => t.key === baseKey) || null;

  useEffect(() => {
    ophthalmicApi.templateDesigns().then((r) => setDesigns(r.data.data)).catch((e) => toast.error(e.response?.data?.message || 'No se pudo cargar'));
  }, []);
  useEffect(() => {
    if (!designs || sections) return;
    if (editingKey && !current) { toast.error('Plantilla no encontrada'); return; }
    setSections(initialState(base, current));
    setName(current ? current.name : base ? `${base.name} (personalizada)` : '');
    setReplacesBase(current ? current.replaces_base : Boolean(base && !base.replaced_by));
  }, [designs, sections, editingKey, current, base]);

  const payload = useMemo(() => (sections ? buildPayload(sections) : []), [sections]);
  const previewTemplate = useMemo(() => {
    if (!preview) return null;
    const baseFields = new Map();
    for (const s of base?.sections || []) for (const f of s.fields) baseFields.set(f.key, f);
    return {
      sections: payload.map((s) => ({
        ...s,
        fields: s.fields.map((f) => (baseFields.has(f.key) ? { ...baseFields.get(f.key), label: f.label } : { ...f, options: f.options || [], min: f.min === '' ? undefined : Number(f.min), max: f.max === '' ? undefined : Number(f.max) })),
      })),
    };
  }, [preview, payload, base]);

  const setSection = (i, patch) => setSections((ss) => ss.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const setField = (si, fi, f) => setSections((ss) => ss.map((s, j) => (j === si ? { ...s, fields: s.fields.map((x, k) => (k === fi ? f : x)) } : s)));

  const removeSection = async (i) => {
    const s = sections[i];
    if (s.fields.some((f) => f.base && f.required)) { toast.error('Esta sección tiene campos obligatorios de fábrica y no se puede quitar'); return; }
    if (s.fields.some((f) => f.base)) {
      // Una sección de fábrica no se borra: se ocultan sus campos (se pueden volver a mostrar).
      setSection(i, { fields: s.fields.filter((f) => f.base).map((f) => ({ ...f, visible: false })), open: false });
      return;
    }
    if (!(await confirmDialog(`¿Quitar la sección «${s.title || 'sin título'}» y sus campos?`))) return;
    setSections((ss) => ss.filter((_, j) => j !== i));
  };

  const save = async () => {
    if (!name.trim()) { toast.error('Escribe el nombre de la plantilla'); return; }
    if (sections.some((s) => s.fields.some((f) => f.visible) && !s.title.trim())) { toast.error('Hay una sección sin título'); return; }
    if (sections.some((s) => s.fields.some((f) => !f.base && f.visible && !f.label.trim()))) { toast.error('Hay un campo sin nombre'); return; }
    setSaving(true);
    try {
      const r = await ophthalmicApi.saveTemplateDesign({ key: editingKey || undefined, base_key: baseKey || undefined, name: name.trim(), replaces_base: replacesBase, sections: payload });
      toast.success(r.data.message);
      navigate('/ophthalmic/settings');
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  if (!designs || !sections) return <Layout><p className="text-sm text-gray-500">Cargando…</p></Layout>;

  const hiddenCount = sections.reduce((n, s) => n + s.fields.filter((f) => !f.visible).length, 0);

  return (
    <Layout>
      <div className="space-y-4 max-w-5xl">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <Link to="/ophthalmic/settings" className="text-sm text-gray-500 hover:underline inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Configuración del consultorio</Link>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mt-1">
              <FileStack className="w-6 h-6" /> {current ? `Editar plantilla (v${current.version})` : 'Nueva plantilla'}
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {base ? `Basada en «${base.name}» de fábrica.` : 'Desde cero: solo campos propios.'} Al guardar queda como versión nueva; las historias firmadas no cambian.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPreview((p) => !p)} className="inline-flex items-center gap-2 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm whitespace-nowrap hover:bg-gray-50 dark:hover:bg-gray-700">
              <Eye className="w-4 h-4" /> {preview ? 'Volver al editor' : 'Vista previa'}
            </button>
            <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium whitespace-nowrap hover:bg-orange-700 disabled:opacity-60">
              <Save className="w-4 h-4" /> {saving ? 'Guardando…' : 'Guardar versión'}
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 grid sm:grid-cols-2 gap-3">
          <div>
            <span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nombre</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className={input} placeholder="Ej.: Consulta de optometría — Sede Centro" />
          </div>
          {base && (
            <label className="flex gap-2 items-start text-sm pt-6">
              <input type="checkbox" className="mt-1" checked={replacesBase} onChange={(e) => setReplacesBase(e.target.checked)} />
              <span>
                Usarla en lugar de «{base.name}» de fábrica
                <span className="block text-xs text-gray-500">Las citas que abrían la de fábrica abren esta. Si no, queda disponible para elegirla en la atención.</span>
              </span>
            </label>
          )}
        </div>

        {preview ? (
          <ClinicalTemplateForm template={previewTemplate} content={previewContent} onChange={setPreviewContent} />
        ) : (
          <>
            {hiddenCount > 0 && <p className="text-xs text-gray-500">{hiddenCount} campo(s) de fábrica ocultos: aparecen en gris dentro de su sección; marca «Mostrar» para volver a usarlos.</p>}
            {sections.map((s, si) => {
              const visible = s.fields.filter((f) => f.visible).length;
              return (
                <section key={s.uid} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                  <div className="flex items-center gap-2 px-3 py-2">
                    <button type="button" onClick={() => setSection(si, { open: !s.open })} className={iconBtn} aria-label={s.open ? 'Contraer' : 'Expandir'}>
                      <ChevronDown className={`w-4 h-4 transition-transform ${s.open ? '' : '-rotate-90'}`} />
                    </button>
                    <input value={s.title} onChange={(e) => setSection(si, { title: e.target.value })} placeholder="Título de la sección" maxLength={100} className={`${input} font-semibold flex-1`} />
                    <span className={`text-xs whitespace-nowrap ${visible ? 'text-gray-500' : 'text-amber-700'}`}>{visible ? `${visible} campo(s)` : 'oculta'}</span>
                    <button type="button" className={iconBtn} disabled={si === 0} onClick={() => setSections((ss) => move(ss, si, -1))} aria-label="Subir sección"><ArrowUp className="w-4 h-4" /></button>
                    <button type="button" className={iconBtn} disabled={si === sections.length - 1} onClick={() => setSections((ss) => move(ss, si, 1))} aria-label="Bajar sección"><ArrowDown className="w-4 h-4" /></button>
                    <button type="button" className={`${iconBtn} text-red-600`} onClick={() => removeSection(si)} aria-label="Quitar sección"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  {s.open && (
                    <div className="px-3 pb-3 space-y-2">
                      {s.fields.map((f, fi) => (
                        <FieldRow
                          key={f.uid} f={f} i={fi} count={s.fields.length}
                          onChange={(nf) => setField(si, fi, nf)}
                          onMove={(d) => setSection(si, { fields: move(s.fields, fi, d) })}
                          onRemove={() => setSection(si, { fields: s.fields.filter((_, k) => k !== fi) })}
                        />
                      ))}
                      <button type="button" onClick={() => setSection(si, { fields: [...s.fields, newCustomField()] })} className="text-sm text-orange-700 hover:underline inline-flex items-center gap-1">
                        <Plus className="w-4 h-4" /> Agregar campo
                      </button>
                    </div>
                  )}
                </section>
              );
            })}
            <button
              type="button"
              onClick={() => setSections((ss) => [...ss.map((s) => ({ ...s, open: false })), { uid: uid(), key: null, title: '', open: true, fields: [newCustomField()] }])}
              className="inline-flex items-center gap-2 px-3 py-2 border border-dashed border-gray-400 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              <Plus className="w-4 h-4" /> Agregar sección
            </button>
          </>
        )}
      </div>
    </Layout>
  );
}
