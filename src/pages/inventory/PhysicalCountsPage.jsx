import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, Upload, ClipboardList, ScanLine, FileSpreadsheet, Loader2 } from 'lucide-react';
import Modal from '../../components/common/Modal';
import { warehousesService } from '../../api/warehouses';
import Layout from '../../components/layout/Layout';
import { physicalCountsAPI } from '../../api/physicalCounts';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import toast from 'react-hot-toast';
import Pagination from '../../components/common/Pagination';
import { getPreferredPageSize } from '../../utils/pageSize';
import useUrlPageSync from '../../hooks/useUrlPageSync';
import { usePermissions } from '../../store/tenantPermissionsStore';

// Historial de sesiones de conteo físico.
// Ver: 00 - Documentación/Pitbox-Tecnicos-InventarioFisico-EnTramite-Analisis-y-Plan.md, sección 2.3.
const PhysicalCountsPage = () => {
  const navigate = useNavigate();
  const can = usePermissions();
  const [counts, setCounts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pagination, setPagination] = useState(() => ({ total: 0, page: 1, limit: getPreferredPageSize(), pages: 0 }));

  const fetchCounts = async (page = 1, limit = pagination.limit) => {
    setIsLoading(true);
    try {
      const response = await physicalCountsAPI.getAll({ page, limit });
      setCounts(response.data || []);
      if (response.pagination) setPagination(response.pagination);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al obtener el historial de conteos');
    } finally {
      setIsLoading(false);
    }
  };

  // Conteo en línea: sesión vacía donde se agregan productos buscándolos o escaneándolos.
  const [liveOpen, setLiveOpen] = useState(false);
  const [liveForm, setLiveForm] = useState({ warehouse_id: '', blind: false, notes: '' });
  const [warehouses, setWarehouses] = useState([]);
  const [creatingLive, setCreatingLive] = useState(false);
  const openLive = () => {
    setLiveOpen(true);
    if (!warehouses.length) warehousesService.getAll({ limit: 200 }).then((r) => setWarehouses(r?.data || r || [])).catch(() => {});
  };
  const createLive = async () => {
    setCreatingLive(true);
    try {
      const r = await physicalCountsAPI.createLive({ ...liveForm, warehouse_id: liveForm.warehouse_id || null });
      navigate(`/inventory/physical-counts/${r.data.id}/live`);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo iniciar el conteo');
    } finally { setCreatingLive(false); }
  };
  const openCount = (c) => navigate(c.count_mode === 'live' ? `/inventory/physical-counts/${c.id}/live` : `/inventory/physical-counts/${c.id}`);

  const [searchParams] = useSearchParams();
  useEffect(() => {
    // Con ?page=N la primera carga la hace useUrlPageSync
    if (Number(searchParams.get('page')) > 1) return;
    fetchCounts(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useUrlPageSync(pagination.page, fetchCounts);

  const getStatusBadge = (status) => {
    const badges = {
      open: 'bg-yellow-100 text-yellow-800',
      applied: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800'
    };
    const labels = {
      open: 'Abierto',
      applied: 'Aplicado',
      cancelled: 'Cancelado'
    };
    return (
      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${badges[status] || 'bg-gray-100 text-gray-800'}`}>
        {labels[status] || status}
      </span>
    );
  };

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100">Inventario físico</h1>
            <p className="text-sm text-gray-500 mt-0.5 dark:text-gray-500">Conteos en línea (buscando o escaneando productos) o por plantilla de Excel</p>
          </div>
          {can('inventory.physical_counts.create') && (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={openLive}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors"
              >
                <ScanLine className="w-4 h-4" />
                Contar en línea
              </button>
              <button
                onClick={() => navigate('/inventory/physical-counts/new')}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-indigo-300 text-indigo-700 hover:bg-indigo-50 rounded-lg text-sm font-semibold transition-colors dark:text-indigo-300 dark:border-indigo-500/40 dark:hover:bg-indigo-500/10"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Conteo por Excel
              </button>
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow overflow-hidden dark:bg-graphite">
          {pagination.total > 0 && (
            <Pagination
              variant="top"
              className="px-4 py-2 border-b border-gray-100 dark:border-white/10"
              currentPage={pagination.page}
              totalPages={pagination.pages}
              totalItems={pagination.total}
              pageSize={pagination.limit}
              onPageChange={fetchCounts}
              onPageSizeChange={(limit) => fetchCounts(1, limit)}
            />
          )}
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
              <p className="mt-2 text-gray-600 dark:text-gray-400">Cargando conteos...</p>
            </div>
          ) : counts.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-500">
              <ClipboardList className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-600" />
              <p className="mt-2">No se han realizado conteos físicos</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10">
                  <thead className="bg-gray-50 dark:bg-graphite-2">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase dark:text-gray-500">Número</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase dark:text-gray-500">Fecha</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase dark:text-gray-500">Tipo</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase dark:text-gray-500">Bodega / Categoría</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase dark:text-gray-500">Estado</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase dark:text-gray-500">Sobrantes</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase dark:text-gray-500">Faltantes</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase dark:text-gray-500">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200 dark:bg-graphite dark:divide-white/10">
                    {counts.map((c) => (
                      <tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-gray-100">
                          {c.count_number}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-500">
                          {c.generated_at ? formatDateTime(c.generated_at) : '—'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                          {c.count_mode === 'live'
                            ? <span>En línea · {c.total_products || 0} ref.{c.blind ? ' · ciego' : ''}</span>
                            : 'Excel'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-100">
                          {c.count_mode === 'live'
                            ? (c.warehouse?.name || 'Bodega por defecto')
                            : <>{c.warehouse?.name || 'Todas'} / {c.category?.name || 'Todas'}</>}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {getStatusBadge(c.status)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-green-600">
                          {formatCurrency(c.surplus_value || 0)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-red-600">
                          {formatCurrency(c.shortage_value || 0)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex items-center justify-end gap-3">
                            {c.status === 'open' && c.count_mode === 'live' && (
                              <button
                                onClick={() => openCount(c)}
                                className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300"
                                title="Continuar contando"
                              >
                                <ScanLine className="w-5 h-5" />
                              </button>
                            )}
                            {c.status === 'open' && c.count_mode !== 'live' && (
                              <button
                                onClick={() => navigate(`/inventory/physical-counts/${c.id}/upload`)}
                                className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300"
                                title="Continuar / subir Excel de conteo"
                              >
                                <Upload className="w-5 h-5" />
                              </button>
                            )}
                            <button
                              onClick={() => openCount(c)}
                              className="text-blue-600 hover:text-blue-900"
                              title="Ver detalle"
                            >
                              <Eye className="w-5 h-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                className="bg-white px-4 py-3 border-t border-gray-200 dark:bg-graphite dark:border-white/10"
                currentPage={pagination.page}
                totalPages={pagination.pages}
                totalItems={pagination.total}
                pageSize={pagination.limit}
                onPageChange={fetchCounts}
                onPageSizeChange={(limit) => fetchCounts(1, limit)}
              />
            </>
          )}
        </div>
      </div>

      <Modal isOpen={liveOpen} onClose={() => setLiveOpen(false)} title="Contar en línea" size="sm">
        <div className="space-y-4 text-sm">
          <p className="text-gray-600 dark:text-gray-300">
            Abre un conteo vacío y ve agregando los productos a medida que los cuentas, buscándolos o con el escáner. Puedes dejarlo abierto
            y continuar otro día, y pueden contar varias personas a la vez. Al terminar se revisan las diferencias y se genera el ajuste.
          </p>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">Bodega de los ajustes
            <select value={liveForm.warehouse_id} onChange={(e) => setLiveForm({ ...liveForm, warehouse_id: e.target.value })}
              className="mt-1 w-full border border-gray-300 dark:border-white/10 rounded-lg px-3 py-2 text-sm dark:bg-graphite-2 dark:text-gray-100">
              <option value="">Bodega por defecto</option>
              {(Array.isArray(warehouses) ? warehouses : []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">Nota (opcional)
            <input value={liveForm.notes} onChange={(e) => setLiveForm({ ...liveForm, notes: e.target.value })} placeholder="Ej. estantería A, lubricantes"
              className="mt-1 w-full border border-gray-300 dark:border-white/10 rounded-lg px-3 py-2 text-sm dark:bg-graphite-2 dark:text-gray-100" />
          </label>
          <label className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
            <input type="checkbox" className="mt-0.5" checked={liveForm.blind} onChange={(e) => setLiveForm({ ...liveForm, blind: e.target.checked })} />
            <span>Conteo ciego: quien cuenta no ve la cantidad del sistema (sí la ve quien revisa y aplica).</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLiveOpen(false)} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 dark:text-gray-200 dark:border-white/10">Cancelar</button>
            <button type="button" onClick={createLive} disabled={creatingLive} className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold disabled:opacity-50 inline-flex items-center gap-2">
              {creatingLive && <Loader2 className="w-4 h-4 animate-spin" />} Empezar a contar
            </button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};

export default PhysicalCountsPage;
