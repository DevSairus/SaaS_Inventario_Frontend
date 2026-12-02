// frontend/src/components/ophthalmic/PatientStatementCard.jsx
// Antecedentes manifestados por el paciente (problemas de salud, alergias,
// medicamentos, antecedentes familiares). Se registran en la atención; cada
// cambio es una versión nueva y se reporta al Ministerio como RDA paciente.
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronDown, ClipboardList, Plus, Save, Trash2 } from 'lucide-react';
import { ophthalmicApi } from '../../api/ophthalmic';
import { formatDateTime } from '../../utils/formatters';

const input = 'w-full px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800 disabled:bg-gray-100 dark:disabled:bg-gray-900';
const EMPTY = { problems: [], allergies: [], medications: [], family: [] };
const NEW = {
  problems: { code: '', text: '' },
  allergies: { type: '', text: '' },
  medications: { text: '', dosage: '' },
  family: { relationship: '', code: '', text: '' },
};

function Group({ title, hint, items, onAdd, readOnly, children }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">{title}</h3>
        {!readOnly && <button type="button" onClick={onAdd} className="text-xs text-orange-700 hover:underline inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Agregar</button>}
      </div>
      {items.length === 0 && <p className="text-xs text-gray-500">{hint}</p>}
      {children}
    </div>
  );
}

export default function PatientStatementCard({ patientId, encounterId, canWrite, readOnly: forceRo }) {
  const [cats, setCats] = useState(null);
  const [st, setSt] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const ro = forceRo || !canWrite;

  useEffect(() => {
    Promise.all([ophthalmicApi.rdaCatalogs(), ophthalmicApi.getPatientStatement(patientId)])
      .then(([c, s]) => {
        setCats(c.data.data);
        const d = s.data.data;
        setSt(d);
        if (d) setForm({ problems: d.problems || [], allergies: d.allergies || [], medications: d.medications || [], family: d.family || [] });
      })
      .catch(() => setCats({ allergy_types: [], family_relationships: [] }));
  }, [patientId]);

  const add = (k) => { setForm((f) => ({ ...f, [k]: [...f[k], { ...NEW[k] }] })); setDirty(true); };
  const del = (k, i) => { setForm((f) => ({ ...f, [k]: f[k].filter((_, j) => j !== i) })); setDirty(true); };
  const set = (k, i, field) => (e) => { const v = e.target.value; setForm((f) => ({ ...f, [k]: f[k].map((x, j) => (j === i ? { ...x, [field]: v } : x)) })); setDirty(true); };

  const save = async () => {
    setBusy(true);
    try {
      const r = await ophthalmicApi.saveStatement(encounterId, form);
      const d = r.data.data;
      setSt(d);
      setForm({ problems: d.problems || [], allergies: d.allergies || [], medications: d.medications || [], family: d.family || [] });
      setDirty(false);
      toast.success(r.data.message);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudieron guardar los antecedentes');
    } finally {
      setBusy(false);
    }
  };

  if (!cats) return null;
  const count = form.problems.length + form.allergies.length + form.medications.length + form.family.length;
  const summary = st ? `versión ${st.version} · ${count ? `${count} registro(s)` : 'sin antecedentes declarados'}` : 'Sin registrar';
  const rm = (k, i) => !ro && <button type="button" onClick={() => del(k, i)} className="p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded shrink-0" aria-label="Quitar"><Trash2 className="w-4 h-4" /></button>;

  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full flex items-center gap-2 px-4 py-3 text-left">
        <ChevronDown className={`w-4 h-4 text-gray-500 shrink-0 transition-transform ${open ? '' : '-rotate-90'}`} />
        <h2 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2"><ClipboardList className="w-4 h-4" /> Antecedentes del paciente</h2>
        <span className={`text-xs ${st ? 'text-gray-500' : 'text-amber-700'}`}>{summary}{dirty ? ' · cambios sin guardar' : ''}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-4">
          <p className="text-xs text-gray-500">
            Lo que el paciente manifiesta. Se reporta al Ministerio como RDA paciente al firmar la atención (o al guardar, si ya está firmada).
            Si no declara nada, guarda las listas vacías.
            {st && <> Última versión: {formatDateTime(st.created_at)}.</>}
          </p>
          <div className="grid lg:grid-cols-2 gap-5">
            <Group title="Problemas de salud" hint="No declara problemas de salud." items={form.problems} onAdd={() => add('problems')} readOnly={ro}>
              {form.problems.map((x, i) => (
                <div key={i} className="flex gap-2">
                  <input value={x.code || ''} onChange={set('problems', i, 'code')} disabled={ro} placeholder="CIE-10 (opcional)" maxLength={6} className={`${input} w-32 font-mono uppercase`} />
                  <input value={x.text || ''} onChange={set('problems', i, 'text')} disabled={ro} placeholder="Ej.: diabetes tipo 2, hipertensión" maxLength={250} className={input} />
                  {rm('problems', i)}
                </div>
              ))}
            </Group>
            <Group title="Alergias e intolerancias" hint="No declara alergias." items={form.allergies} onAdd={() => add('allergies')} readOnly={ro}>
              {form.allergies.map((x, i) => (
                <div key={i} className="flex gap-2">
                  <select value={x.type || ''} onChange={set('allergies', i, 'type')} disabled={ro} className={`${input} w-44`}>
                    <option value="">Tipo…</option>
                    {cats.allergy_types.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
                  </select>
                  <input value={x.text || ''} onChange={set('allergies', i, 'text')} disabled={ro} placeholder="Ej.: penicilina" maxLength={250} className={input} />
                  {rm('allergies', i)}
                </div>
              ))}
            </Group>
            <Group title="Medicamentos que toma" hint="No toma medicamentos." items={form.medications} onAdd={() => add('medications')} readOnly={ro}>
              {form.medications.map((x, i) => (
                <div key={i} className="flex gap-2">
                  <input value={x.text || ''} onChange={set('medications', i, 'text')} disabled={ro} placeholder="Medicamento" maxLength={250} className={input} />
                  <input value={x.dosage || ''} onChange={set('medications', i, 'dosage')} disabled={ro} placeholder="Dosis (opcional)" maxLength={250} className={input} />
                  {rm('medications', i)}
                </div>
              ))}
            </Group>
            <Group title="Antecedentes familiares" hint="No declara antecedentes familiares." items={form.family} onAdd={() => add('family')} readOnly={ro}>
              {form.family.map((x, i) => (
                <div key={i} className="flex gap-2">
                  <select value={x.relationship || ''} onChange={set('family', i, 'relationship')} disabled={ro} className={`${input} w-32`}>
                    <option value="">Parentesco…</option>
                    {cats.family_relationships.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
                  </select>
                  <input value={x.code || ''} onChange={set('family', i, 'code')} disabled={ro} placeholder="CIE-10" maxLength={6} className={`${input} w-24 font-mono uppercase`} />
                  <input value={x.text || ''} onChange={set('family', i, 'text')} disabled={ro} placeholder="Ej.: glaucoma" maxLength={250} className={input} />
                  {rm('family', i)}
                </div>
              ))}
            </Group>
          </div>
          {!ro && (
            <div className="flex justify-end">
              <button type="button" onClick={save} disabled={busy || (!dirty && st)} className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium whitespace-nowrap hover:bg-orange-700 disabled:opacity-60">
                <Save className="w-4 h-4" /> {st ? 'Guardar antecedentes' : 'Registrar antecedentes'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
