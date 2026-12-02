// frontend/src/components/ophthalmic/ClinicalTemplateForm.jsx
// Pinta una plantilla de historia clínica (de fábrica o de la empresa):
// editable (borrador o corrección) o de solo lectura (versión firmada). Los
// campos por ojo van en dos columnas OD / OI. El backend valida igual.
//
// Cada sección es un acordeón: arranca abierta solo la primera (y, al editar,
// las que tienen obligatorios sin llenar) para que la página no sea un scroll
// eterno. La cabecera muestra cuántos campos tienen dato.
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const inputCls = 'w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800';

const isEmpty = (v) => v === null || v === undefined || v === '';
const hasValue = (field, v) => (field.eyes ? !isEmpty(v?.od) || !isEmpty(v?.oi) : !isEmpty(v));
const isComplete = (field, v) => (field.eyes ? !isEmpty(v?.od) && !isEmpty(v?.oi) : !isEmpty(v));

const fmtValue = (field, v) => {
  if (isEmpty(v)) return '—';
  if (field.type === 'diopter') return `${v > 0 ? '+' : ''}${Number(v).toFixed(2)}`;
  if (field.type === 'axis') return `${v}°`;
  if (field.type === 'number' && field.unit) return `${v} ${field.unit}`;
  if (field.type === 'date') return String(v).split('-').reverse().join('/');
  return String(v);
};

function FieldInput({ field, value, onChange, eye }) {
  const label = eye ? `${field.label} ${eye.toUpperCase()}` : field.label;
  const common = { 'aria-label': label, className: inputCls, value: value ?? '', onChange: (e) => onChange(e.target.value) };
  switch (field.type) {
    case 'textarea':
      return <textarea rows={eye ? 2 : 3} maxLength={10000} {...common} />;
    case 'select':
      return (
        <select {...common}>
          <option value="">—</option>
          {field.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    case 'date':
      return <input type="date" {...common} />;
    case 'diopter':
      return <input type="number" step="0.25" min={field.min ?? -30} max={field.max ?? 30} inputMode="decimal" {...common} />;
    case 'axis':
      return <input type="number" step="1" min="0" max="180" inputMode="numeric" {...common} />;
    case 'number':
      return <input type="number" step={field.step ?? 'any'} min={field.min} max={field.max} inputMode="decimal" {...common} />;
    case 'va':
      return <input type="text" maxLength={20} placeholder="20/20" {...common} />;
    default:
      return <input type="text" maxLength={500} {...common} />;
  }
}

function SectionBody({ section, c, readOnly, set }) {
  const eyeFields = section.fields.filter((f) => f.eyes);
  const plainFields = section.fields.filter((f) => !f.eyes);
  return (
    <div className="px-4 pb-4 pt-1">
      {eyeFields.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm mb-2">
            <thead>
              <tr className="text-xs text-gray-500 uppercase text-left">
                <th className="py-1 pr-2 font-medium w-2/5" />
                <th className="py-1 px-1 font-medium">OD</th>
                <th className="py-1 px-1 font-medium">OI</th>
              </tr>
            </thead>
            <tbody>
              {eyeFields.map((f) => (readOnly && !hasValue(f, c[f.key]) ? null : (
                <tr key={f.key} className="align-top">
                  <td className="py-1 pr-2 text-gray-700 dark:text-gray-300">
                    {f.label}{f.required && !readOnly ? ' *' : ''}{f.unit ? <span className="text-xs text-gray-400"> ({f.unit})</span> : null}
                  </td>
                  {['od', 'oi'].map((eye) => (
                    <td key={eye} className="py-1 px-1">
                      {readOnly
                        ? <span className="whitespace-pre-wrap">{fmtValue(f, c[f.key]?.[eye])}</span>
                        : <FieldInput field={f} eye={eye} value={c[f.key]?.[eye]} onChange={set(f.key, eye)} />}
                    </td>
                  ))}
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      )}
      {plainFields.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-3">
          {plainFields.map((f) => (readOnly && isEmpty(c[f.key]) ? null : (
            <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
              <span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {f.label}{f.required && !readOnly ? ' *' : ''}{f.unit ? <span className="text-xs text-gray-400 font-normal"> ({f.unit})</span> : null}
              </span>
              {readOnly
                ? <p className="text-sm text-gray-900 dark:text-gray-100 whitespace-pre-wrap">{fmtValue(f, c[f.key])}</p>
                : <FieldInput field={f} value={c[f.key]} onChange={set(f.key)} />}
            </div>
          )))}
        </div>
      )}
    </div>
  );
}

export default function ClinicalTemplateForm({ template, content, onChange, readOnly = false }) {
  const c = content || {};
  const set = (key, eye) => (v) => {
    if (!onChange) return;
    if (eye) onChange({ ...c, [key]: { ...(c[key] || {}), [eye]: v } });
    else onChange({ ...c, [key]: v });
  };

  const visible = template.sections.filter((s) => !readOnly || s.fields.some((f) => hasValue(f, c[f.key])));

  // Abiertas al cargar: la primera y, al editar, las que tienen obligatorios pendientes.
  const [open, setOpen] = useState(() => {
    const keys = new Set(visible.slice(0, 1).map((s) => s.key));
    if (!readOnly) for (const s of visible) if (s.fields.some((f) => f.required && !isComplete(f, c[f.key]))) keys.add(s.key);
    return keys;
  });
  const toggle = (key) => setOpen((o) => {
    const n = new Set(o);
    if (n.has(key)) n.delete(key); else n.add(key);
    return n;
  });
  const allOpen = visible.length > 0 && visible.every((s) => open.has(s.key));

  if (!visible.length) return <p className="text-sm text-gray-500">Sin datos registrados.</p>;

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <button type="button" onClick={() => setOpen(allOpen ? new Set() : new Set(visible.map((s) => s.key)))} className="text-xs text-orange-700 hover:underline">
          {allOpen ? 'Contraer todo' : 'Expandir todo'}
        </button>
      </div>
      {visible.map((section) => {
        const filled = section.fields.filter((f) => hasValue(f, c[f.key])).length;
        const pending = !readOnly && section.fields.some((f) => f.required && !isComplete(f, c[f.key]));
        const isOpen = open.has(section.key);
        return (
          <section key={section.key} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={() => toggle(section.key)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <span className="font-semibold text-gray-900 dark:text-gray-100">{section.title}</span>
              <span className="flex items-center gap-2 shrink-0">
                {pending && <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">Obligatorio pendiente</span>}
                <span className={`text-xs ${filled ? 'text-green-700 dark:text-green-400' : 'text-gray-400'}`}>
                  {readOnly ? `${filled} dato${filled === 1 ? '' : 's'}` : `${filled}/${section.fields.length}`}
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </span>
            </button>
            {isOpen && <SectionBody section={section} c={c} readOnly={readOnly} set={set} />}
          </section>
        );
      })}
    </div>
  );
}
