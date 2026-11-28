import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Search, Eye, CheckCircle, XCircle, Plus } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { formatNumber } from '../../utils/formatters';
import Pagination from '../../components/common/Pagination';
import { getPreferredPageSize } from '../../utils/pageSize';
import useUrlPageSync from '../../hooks/useUrlPageSync';
import useIsManagement from '../../hooks/useIsManagement';
import { SUPPLIER_RETURN_REASONS, labelOf } from '../../utils/returnLabels';
import ApproveSupplierReturnModal from '../../components/inventory/ApproveSupplierReturnModal';

const SupplierReturnsPage = () => {
  const navigate = useNavigate();
  // Aprobar/rechazar: checkRole('admin', 'manager', 'accountant') en el backend.
  const canManage = useIsManagement();
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    page: 1,
    limit: getPreferredPageSize()
  });
  const [pagination, setPagination] = useState({ total: 0, pages: 0 });
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  useEffect(() => {
    fetchReturns();
  }, [filters]);
  useUrlPageSync(filters.page, (page) => setFilters(prev => ({ ...prev, page })));

  const fetchReturns = async () => {
    setLoading(true);
    try {
      const response = await api.get('/inventory/supplier-returns', { params: filters });
      setReturns(response.data.data || []);
      setPagination(response.data.pagination || { total: 0, pages: 0 });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error cargando las devoluciones');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    try {
      await api.put(`/inventory/supplier-returns/${selectedReturn.id}/reject`, { rejection_reason: rejectionReason });
      setShowRejectModal(false);
      setRejectionReason('');
      setSelectedReturn(null);
      toast.success('Devolución rechazada');
      fetchReturns();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al rechazar');
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: 'bg-yellow-100 text-yellow-800',
      approved: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
      reversed: 'bg-gray-200 text-gray-700'
    };
    const labels = {
      pending: 'Pendiente',
      approved: 'Aprobada',
      rejected: 'Rechazada',
      reversed: 'Reversada'
    };
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${badges[status]}`}>
        {labels[status]}
      </span>
    );
  };

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Devoluciones a Proveedores</h1>
            <p className="text-gray-600 mt-1">Gestiona las devoluciones de productos a proveedores</p>
          </div>
          <button
            onClick={() => navigate('/inventory/supplier-returns/new')}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            <Plus className="w-5 h-5" />
            Nueva Devolución
          </button>
        </div>

        {!canManage && (
          <div className="bg-blue-50 border border-blue-200 text-blue-800 text-sm rounded-lg px-4 py-3">
            Puedes registrar y consultar devoluciones. Las pendientes las aprueba un administrador, gerente o contador.
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Buscar por número de devolución..."
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 1 }))}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setFilters(prev => ({ ...prev, status: '', page: 1 }))}
                className={`px-4 py-2 rounded-lg ${!filters.status ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'}`}
              >
                Todos
              </button>
              <button
                onClick={() => setFilters(prev => ({ ...prev, status: 'pending', page: 1 }))}
                className={`px-4 py-2 rounded-lg ${filters.status === 'pending' ? 'bg-yellow-600 text-white' : 'bg-gray-100 text-gray-700'}`}
              >
                Pendientes
              </button>
              <button
                onClick={() => setFilters(prev => ({ ...prev, status: 'approved', page: 1 }))}
                className={`px-4 py-2 rounded-lg ${filters.status === 'approved' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700'}`}
              >
                Aprobadas
              </button>
              <button
                onClick={() => setFilters(prev => ({ ...prev, status: 'rejected', page: 1 }))}
                className={`px-4 py-2 rounded-lg ${filters.status === 'rejected' ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700'}`}
              >
                Rechazadas
              </button>
              <button
                onClick={() => setFilters(prev => ({ ...prev, status: 'reversed', page: 1 }))}
                className={`px-4 py-2 rounded-lg ${filters.status === 'reversed' ? 'bg-gray-600 text-white' : 'bg-gray-100 text-gray-700'}`}
              >
                Reversadas
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {pagination.total > 0 && (
            <Pagination
              variant="top"
              className="px-4 py-2 border-b border-gray-100 dark:border-white/10"
              currentPage={filters.page}
              totalPages={pagination.pages}
              onPageChange={(page) => setFilters(prev => ({ ...prev, page }))}
              totalItems={pagination.total}
              pageSize={filters.limit}
              onPageSizeChange={(limit) => setFilters(prev => ({ ...prev, limit, page: 1 }))}
            />
          )}
          {loading ? (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : returns.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No hay devoluciones</h3>
              <p className="text-gray-600">Crea una nueva devolución para comenzar</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Número</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Proveedor</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Compra</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fecha</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Motivo</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Estado</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Acciones</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {returns.map((ret) => (
                  <tr key={ret.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{ret.return_number}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{ret.supplier?.name || 'N/A'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{ret.purchase?.purchase_number || 'N/A'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500">
                        {new Date(ret.return_date).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{labelOf(SUPPLIER_RETURN_REASONS, ret.reason)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        ${formatNumber(parseFloat(ret.total_amount), 2)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(ret.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => navigate(`/inventory/supplier-returns/${ret.id}`)}
                          className="text-blue-600 hover:text-blue-900"
                          title="Ver detalle"
                        >
                          <Eye className="w-5 h-5" />
                        </button>
                        {canManage && ret.status === 'pending' && (
                          <>
                            <button
                              onClick={() => {
                                setSelectedReturn(ret);
                                setShowApproveModal(true);
                              }}
                              className="text-green-600 hover:text-green-900"
                              title="Aprobar"
                            >
                              <CheckCircle className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => {
                                setSelectedReturn(ret);
                                setShowRejectModal(true);
                              }}
                              className="text-red-600 hover:text-red-900"
                              title="Rechazar"
                            >
                              <XCircle className="w-5 h-5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
          {pagination.total > 0 && (
            <div className="px-4 py-3 border-t border-gray-200">
              <Pagination
                currentPage={filters.page}
                totalPages={pagination.pages}
                onPageChange={(page) => setFilters(prev => ({ ...prev, page }))}
                totalItems={pagination.total}
                pageSize={filters.limit}
                onPageSizeChange={(limit) => setFilters(prev => ({ ...prev, limit, page: 1 }))}
              />
            </div>
          )}
        </div>

        {showApproveModal && selectedReturn && (
          <ApproveSupplierReturnModal
            supplierReturn={selectedReturn}
            onClose={() => { setShowApproveModal(false); setSelectedReturn(null); }}
            onApproved={() => { setShowApproveModal(false); setSelectedReturn(null); fetchReturns(); }}
          />
        )}

        {showRejectModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h3 className="text-lg font-bold mb-4">Rechazar Devolución</h3>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Motivo del rechazo (requerido)"
                className="w-full border border-gray-300 rounded-lg p-2 mb-4"
                rows="3"
                required
              />
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => {
                    setShowRejectModal(false);
                    setRejectionReason('');
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleReject}
                  disabled={!rejectionReason}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  Rechazar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default SupplierReturnsPage;