// frontend/src/components/ophthalmic/ClinicalTemplatesSettings.jsx
// Consultorio → Configuración → Plantillas de historia clínica: las de fábrica
// (se personalizan creando una copia de la empresa) y las de la empresa
// (editar = versión nueva; activar o retirar para atenciones nuevas).
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ophthalmicApi } from '../../api/ophthalmic';

const fieldCount = (t) => t.sections.reduce((n, s) => n + s.fields.length, 0);

export default function ClinicalTemplatesSettings() {
  const [data, setData] = useState(null);
  const load = useCallback(() => {
    ophthalmicApi.templateDesigns().then((r) => setData(r.data.data)).catch((e) => {
      toast.error(e.response?.data?.message || 'No se pudieron cargar las plantillas');
      setData({ builtin: [], custom: [] });
    });
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (t) => {
    try {
      const r = await ophthalmicApi.setTemplateActive(t.key, !t.is_active);
      toast.success(r.data.message);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo actualizar');
    }
  };
  const nameOf = (key) => data?.builtin.find((b) => b.key === key)?.name || key;

  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">Plantillas de historia clínica</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Personaliza los campos: oculta los que no usas, cambia nombres, ordena y agrega campos o secciones propias. Cada cambio crea una versión
            nueva; las historias ya firmadas se siguen viendo con la versión con que se llenaron. Aplica a todas las sedes.
          </p>
        </div>
        <Link to="/ophthalmic/templates/new" className="text-sm px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700">Nueva desde cero</Link>
      </div>
      {!data ? <p className="text-sm text-gray-500">Cargando…</p> : (
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xs font-medium uppercase text-gray-500 mb-2">De fábrica</h3>
            <ul className="divide-y divide-gray-100 dark:divide-gray-700 rounded-lg border border-gray-200 dark:border-gray-700 text-sm">
              {data.builtin.map((t) => (
                <li key={t.key} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {t.name} <span className="text-xs text-gray-500">v{t.version} · {fieldCount(t)} campos</span>
                    {t.replaced_by && <span className="block text-xs text-amber-700">Reemplazada por la de la empresa</span>}
                  </span>
                  <Link to={`/ophthalmic/templates/new?base=${t.key}`} className="text-orange-700 hover:underline">Personalizar</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-medium uppercase text-gray-500 mb-2">De la empresa</h3>
            {data.custom.length === 0 ? <p className="text-sm text-gray-500">Aún no hay plantillas propias.</p> : (
              <ul className="divide-y divide-gray-100 dark:divide-gray-700 rounded-lg border border-gray-200 dark:border-gray-700 text-sm">
                {data.custom.map((t) => (
                  <li key={t.key} className={`px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${t.is_active ? '' : 'opacity-60'}`}>
                    <span>
                      {t.name} <span className="text-xs text-gray-500">v{t.version} · {fieldCount(t)} campos</span>
                      <span className="block text-xs text-gray-500">
                        {t.base_key ? `Basada en ${nameOf(t.base_key)}` : 'Desde cero'}
                        {t.replaces_base && t.is_active && ' · se usa en lugar de la de fábrica'}
                        {!t.is_active && ' · retirada'}
                      </span>
                    </span>
                    <span className="flex gap-3">
                      <Link to={`/ophthalmic/templates/${t.key}`} className="text-orange-700 hover:underline">Editar</Link>
                      <button type="button" onClick={() => toggle(t)} className={t.is_active ? 'text-red-600 hover:underline' : 'text-green-700 hover:underline'}>
                        {t.is_active ? 'Retirar' : 'Activar'}
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
