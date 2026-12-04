// frontend/src/components/ophthalmic/ProfessionalsSettings.jsx
// Consultorio → Configuración → Profesionales: perfil profesional de cada
// usuario (profesión, documento, registro, firma). Solo quien tiene perfil
// activo firma historias clínicas y fórmulas. Guarda al instante.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BadgeCheck, PenLine } from 'lucide-react';
import Modal from '../common/Modal';
import { ophthalmicApi, PROFESSIONS } from '../../api/ophthalmic';

// RETHUSqualification (guía RDA 1.0.3): P = profesión, Q = especialidad médica.
const RETHUS = [
  { code: 'P10', label: 'Optometría (profesión)' }, { code: '006', label: 'Optometría' }, { code: 'P18', label: 'Ortoptista' }, { code: 'Q06', label: 'Oftalmología' },
  { code: 'Q0601', label: 'Oftalmología oncológica' }, { code: 'Q0602', label: 'Oftalmología pediátrica' },
];

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

/** Lee una imagen y la reduce a máx. 600×200 px en PNG (data URL). */
function imageToSignature(file) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg)$/.test(file.type)) { reject(new Error('Usa una imagen PNG o JPG')); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 600 / img.width, 200 / img.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('No se pudo leer la imagen'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

function ProfileModal({ userId, onClose, onSaved, documentTypes }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    ophthalmicApi.getProfessionalProfile(userId)
      .then((r) => {
        const p = r.data.data;
        setForm({
          name: p.name,
          profession: p.profession || 'optometrist',
          document_type: p.document_type || 'CC',
          document_number: p.document_number || '',
          registration_number: p.registration_number || '',
          specialty: p.specialty || '',
          rethus_code: p.rethus_code || '',
          is_active: p.has_profile ? p.is_active : true,
          signature_image: p.signature_image || null,
          signatureChanged: false,
        });
      })
      .catch((e) => { toast.error(e.response?.data?.message || 'No se pudo cargar el perfil'); onClose(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (!form) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const pickSignature = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await imageToSignature(file);
      setForm((f) => ({ ...f, signature_image: dataUrl, signatureChanged: true }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { name: _n, signatureChanged, signature_image: sig, ...rest } = form;
      await ophthalmicApi.saveProfessionalProfile(userId, { ...rest, ...(signatureChanged ? { signature_image: sig } : {}) });
      toast.success('Perfil profesional guardado');
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`Perfil profesional — ${form.name}`}>
      <form onSubmit={save} className="space-y-4 p-1">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <span className={label}>Profesión *</span>
            <select value={form.profession} onChange={set('profession')} className={input}>
              {PROFESSIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>Registro profesional *</span>
            <input value={form.registration_number} onChange={set('registration_number')} required maxLength={50} className={input} placeholder="Tarjeta profesional / RETHUS" />
          </div>
          <div>
            <span className={label}>Tipo de documento *</span>
            <select value={form.document_type} onChange={set('document_type')} className={input}>
              {documentTypes.map((d) => <option key={d.code} value={d.code}>{d.label}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>Número de documento *</span>
            <input value={form.document_number} onChange={set('document_number')} required maxLength={20} className={input} />
          </div>
          <div className="sm:col-span-2">
            <span className={label}>Especialidad</span>
            <input value={form.specialty} onChange={set('specialty')} maxLength={100} className={input} placeholder="Opcional (ej. glaucoma, segmento anterior)" />
          </div>
          <div>
            <span className={label}>Cualificación RETHUS (para el RDA)</span>
            <input value={form.rethus_code} onChange={(e) => setForm((f) => ({ ...f, rethus_code: e.target.value.toUpperCase() }))} list="rethus-codes" maxLength={10}
              placeholder={`Vacío = ${form.profession === 'ophthalmologist' ? 'Q06 Oftalmología' : 'P10 Optometría'}`} className={`${input} font-mono`} />
            <datalist id="rethus-codes">
              {RETHUS.map((q) => <option key={q.code} value={q.code}>{q.label}</option>)}
            </datalist>
            <p className="text-xs text-gray-500 mt-1">Código de cualificación del RETHUS (tabla RETHUSqualification del Ministerio). Escribe el que figure para el profesional, por ejemplo 006 o P10 para optometría.</p>
          </div>
        </div>
        <div>
          <span className={label}>Firma</span>
          <div className="flex flex-wrap items-center gap-3">
            {form.signature_image
              ? <img src={form.signature_image} alt="Firma" className="h-16 max-w-[240px] object-contain border border-gray-200 dark:border-gray-700 rounded bg-white" />
              : <span className="text-sm text-gray-500">Sin firma: la fórmula sale con la línea para firmar a mano.</span>}
            <label className="text-sm text-orange-700 hover:underline cursor-pointer">
              {form.signature_image ? 'Cambiar' : 'Subir imagen'}
              <input type="file" accept="image/png,image/jpeg" onChange={pickSignature} className="hidden" />
            </label>
            {form.signature_image && (
              <button type="button" onClick={() => setForm((f) => ({ ...f, signature_image: null, signatureChanged: true }))} className="text-sm text-red-600 hover:underline">Quitar</button>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-1">Firma escaneada en fondo blanco. Se imprime en las fórmulas.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> Perfil activo (puede firmar)
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving} className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60">{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ProfessionalsSettings() {
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const [documentTypes, setDocumentTypes] = useState([]);

  const load = useCallback(() => {
    ophthalmicApi.listProfessionalProfiles().then((r) => setRows(r.data.data || [])).catch((e) => { setRows([]); toast.error(e.response?.data?.message || 'No se pudieron cargar los profesionales'); });
  }, []);
  useEffect(() => {
    load();
    ophthalmicApi.clinicalCatalogs().then((r) => setDocumentTypes(r.data.data.document_types)).catch(() => {});
  }, [load]);

  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-3">
      <div>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">Profesionales</h2>
        <p className="text-sm text-gray-500 mt-0.5">Solo los optómetras y oftalmólogos con perfil activo firman historias clínicas y fórmulas. Aplica a todas las sedes.</p>
      </div>
      <div className="divide-y divide-gray-100 dark:divide-gray-700 rounded-lg border border-gray-200 dark:border-gray-700">
        {!rows && <p className="p-3 text-sm text-gray-500">Cargando…</p>}
        {rows?.map((u) => (
          <div key={u.user_id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
            <span>
              <span className="font-medium text-gray-900 dark:text-gray-100">{u.name}</span>
              {u.has_profile ? (
                <span className={`ml-2 inline-flex items-center gap-1 ${u.is_active ? 'text-green-700 dark:text-green-400' : 'text-gray-400'}`}>
                  <BadgeCheck className="w-4 h-4" /> {u.profession_label} · reg. {u.registration_number}{u.has_signature ? ' · con firma' : ''}{u.is_active ? '' : ' · inactivo'}
                </span>
              ) : <span className="ml-2 text-gray-400">Sin perfil profesional</span>}
            </span>
            <button type="button" onClick={() => setEditing(u.user_id)} disabled={!documentTypes.length} className="inline-flex items-center gap-1 text-orange-700 hover:underline disabled:opacity-50">
              <PenLine className="w-4 h-4" /> {u.has_profile ? 'Editar' : 'Crear perfil'}
            </button>
          </div>
        ))}
      </div>
      {editing && <ProfileModal userId={editing} documentTypes={documentTypes} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </section>
  );
}
