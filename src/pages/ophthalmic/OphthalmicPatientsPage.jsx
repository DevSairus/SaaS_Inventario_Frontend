// frontend/src/pages/ophthalmic/OphthalmicPatientsPage.jsx
// Consultorio oftálmico — pacientes (Fase 1). Búsqueda por documento, nombre
// o celular; la ficha y la creación están en OphthalmicPatientPage.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Search, Users } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import Pagination from '../../components/common/Pagination';
import usePaginatedList from '../../hooks/usePaginatedList';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { ophthalmicApi } from '../../api/ophthalmic';

export default function OphthalmicPatientsPage() {
  const navigate = useNavigate();
  const can = usePermissions();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [inactive, setInactive] = useState(false);

  useEffect(() => { const t = setTimeout(() => setSearch(input.trim()), 300); return () => clearTimeout(t); }, [input]);

  const list = usePaginatedList(
    (params, opts) => ophthalmicApi.listPatients(params, opts),
    { filters: { search, include_inactive: inactive ? 'true' : undefined }, onError: (e) => toast.error(e.response?.data?.message || 'No se pudieron cargar los pacientes') },
  );

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><Users className="w-6 h-6" /> Pacientes</h1>
            <p className="text-sm text-gray-500 mt-0.5">Ficha con los datos que pide el RIPS. El paciente queda ligado al cliente que se factura.</p>
          </div>
          {can('ophthalmic.patients.write') && (
            <Link to="/ophthalmic/patients/new" className="inline-flex items-center gap-2 px-4 py-2.5 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700">
              <Plus className="w-4 h-4" /> Nuevo paciente
            </Link>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="relative sm:w-96">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Documento, nombre o celular" className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800" />
          </div>
          <label className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-2">
            <input type="checkbox" checked={inactive} onChange={(e) => setInactive(e.target.checked)} /> Incluir inactivos
          </label>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
          <Pagination {...list.paginationProps} variant="top" className="px-4 py-2 border-b border-gray-100 dark:border-white/10" />
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Documento</th><th className="px-4 py-2">Paciente</th><th className="px-4 py-2">Edad</th>
                <th className="px-4 py-2">Celular</th><th className="px-4 py-2">Municipio</th><th className="px-4 py-2">Aseguradora</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {list.loading && list.rows.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {!list.loading && list.rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">{search ? 'Ningún paciente coincide con la búsqueda.' : 'Aún no hay pacientes.'}</td></tr>
              )}
              {list.rows.map((p) => (
                <tr key={p.id} onClick={() => navigate(`/ophthalmic/patients/${p.id}`)} className={`cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/40 ${p.is_active ? '' : 'opacity-50'}`}>
                  <td className="px-4 py-2 whitespace-nowrap font-mono">{p.document_type} {p.document_number}</td>
                  <td className="px-4 py-2 font-medium text-gray-900 dark:text-gray-100">{p.full_name}</td>
                  <td className="px-4 py-2">{p.age ?? '—'}</td>
                  <td className="px-4 py-2">{p.mobile || p.phone || '—'}</td>
                  <td className="px-4 py-2">{p.residence_city_name || '—'}</td>
                  <td className="px-4 py-2">{p.insurer_name || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination {...list.paginationProps} />
        </div>
      </div>
    </Layout>
  );
}
