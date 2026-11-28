import { confirmDialog } from '../../utils/dialogs';
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, XCircle, Package, Calendar, User, FileText } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import useCustomerReturnsStore from '../../store/customerReturnsStore';
import toast from 'react-hot-toast';
import { formatNumber } from '../../utils/formatters';
import useIsManagement from '../../hooks/useIsManagement';
import ApproveCustomerReturnModal from '../../components/sales/ApproveCustomerReturnModal';
import ReverseReturnModal from '../../components/returns/ReverseReturnModal';
import ReturnStatusTimeline from '../../components/returns/ReturnStatusTimeline';
import { customerReturnsApi } from '../../api/customerReturns';
import api from '../../api/axios';
import { CUSTOMER_RETURN_REASONS, RETURN_ITEM_CONDITIONS, labelOf } from '../../utils/returnLabels';

const CustomerReturnDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  // Aprobar/rechazar: checkRole('admin', 'manager', 'accountant').
  const canManage = useIsManagement();
  const { getReturnById, rejectReturn } = useCustomerReturnsStore();
  
  const [customerReturn, setCustomerReturn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  useEffect(() => {
    loadReturnDetail();
  }, [id]);

  const loadReturnDetail = async () => {
    try {
      setLoading(true);
      const data = await getReturnById(id);
      setCustomerReturn(data);
    } catch (error) {
      toast.error('Error al cargar la devolución');
      navigate('/sales/customer-returns');
    } finally {
      setLoading(false);
    }
  };

  const [issuingNote, setIssuingNote] = useState(false);
  const [showReverseModal, setShowReverseModal] = useState(false);

  const handleDelete = async () => {
    if (!(await confirmDialog(`¿Eliminar la devolución ${customerReturn.return_number}?`, { confirmText: 'Eliminar', tone: 'danger' }))) return;
    try {
      await customerReturnsApi.delete(id);
      toast.success('Devolución eliminada');
      navigate('/sales/customer-returns');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al eliminar');
    }
  };

  // Reintento de la nota crédito electrónica si falló al aprobar.
  const handleIssueCreditNote = async () => {
    setIssuingNote(true);
    try {
      const res = await api.post(`/sales/customer-returns/${id}/credit-note`);
      toast.success(res.data?.message || 'Nota crédito creada');
      loadReturnDetail();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al crear la nota crédito');
    } finally {
      setIssuingNote(false);
    }
  };

  const handleReject = async () => {
    try {
      await rejectReturn(id, rejectionReason);
      setShowRejectModal(false);
      setRejectionReason('');
      toast.success('Devolución rechazada');
      loadReturnDetail();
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
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${badges[status]}`}>
        {labels[status]}
      </span>
    );
  };

  const getDestinationBadge = (destination) => {
    const badges = {
      inventory: 'bg-blue-100 text-blue-800',
      discard: 'bg-red-100 text-red-800',
      repair: 'bg-yellow-100 text-yellow-800',
      quarantine: 'bg-orange-100 text-orange-800',
      retained: 'bg-purple-100 text-purple-800',
      none: 'bg-gray-100 text-gray-700'
    };
    const labels = {
      inventory: 'Inventario',
      discard: 'Descartar',
      repair: 'Reparación',
      quarantine: 'Cuarentena',
      retained: 'Retenido en OT',
      none: 'Sin inventario'
    };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${badges[destination] || 'bg-gray-100 text-gray-700'}`}>
        {labels[destination] || destination || '-'}
      </span>
    );
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </Layout>
    );
  }

  if (!customerReturn) {
    return (
      <Layout>
        <div className="p-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900">Devolución no encontrada</h2>
            <button
              onClick={() => navigate('/sales/customer-returns')}
              className="mt-4 text-blue-600 hover:text-blue-800"
            >
              Volver a devoluciones
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/sales/customer-returns')}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Volver a devoluciones
          </button>
          
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{customerReturn.return_number}</h1>
              <p className="text-gray-600 mt-1">Detalle de devolución de cliente</p>
            </div>
            <div className="flex items-center gap-3">
              {getStatusBadge(customerReturn.status)}
              {customerReturn.status === 'approved' && canManage && (
                <button
                  onClick={() => setShowReverseModal(true)}
                  className="flex items-center gap-2 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50"
                >
                  Reversar devolución
                </button>
              )}
              {customerReturn.status === 'pending' && canManage && (
                <>
                  <button
                    onClick={() => setShowApproveModal(true)}
                    className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                  >
                    <CheckCircle className="w-5 h-5" />
                    Aprobar
                  </button>
                  <button
                    onClick={() => setShowRejectModal(true)}
                    className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
                  >
                    <XCircle className="w-5 h-5" />
                    Rechazar
                  </button>
                  <button
                    onClick={handleDelete}
                    className="flex items-center gap-2 border border-red-200 text-red-600 px-4 py-2 rounded-lg hover:bg-red-50"
                  >
                    Eliminar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Main Info */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* Customer Info */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3 mb-4">
              <User className="w-6 h-6 text-blue-600" />
              <h2 className="text-lg font-semibold">Cliente</h2>
            </div>
            <div className="space-y-2">
              <div>
                <p className="text-sm text-gray-600">Nombre</p>
                <p className="font-medium">
                  {customerReturn.customer?.business_name || 
                   `${customerReturn.customer?.first_name || ''} ${customerReturn.customer?.last_name || ''}`.trim() || 
                   'N/A'}
                </p>
              </div>
              {customerReturn.customer?.email && (
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <p className="font-medium">{customerReturn.customer.email}</p>
                </div>
              )}
              {customerReturn.customer?.phone && (
                <div>
                  <p className="text-sm text-gray-600">Teléfono</p>
                  <p className="font-medium">{customerReturn.customer.phone}</p>
                </div>
              )}
            </div>
          </div>

          {/* Return Info */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3 mb-4">
              <Calendar className="w-6 h-6 text-blue-600" />
              <h2 className="text-lg font-semibold">Información</h2>
            </div>
            <div className="space-y-2">
              <div>
                <p className="text-sm text-gray-600">Venta Original</p>
                <p className="font-medium">{customerReturn.sale?.sale_number || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Fecha de Devolución</p>
                <p className="font-medium">
                  {new Date(customerReturn.return_date + 'T12:00:00').toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Creado por</p>
                <p className="font-medium">{customerReturn.created_by_user?.name || 'N/A'}</p>
              </div>
            </div>
          </div>

          {/* Totals */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3 mb-4">
              <Package className="w-6 h-6 text-blue-600" />
              <h2 className="text-lg font-semibold">Resumen</h2>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <p className="text-sm text-gray-600">Subtotal</p>
                <p className="font-medium">${formatNumber(parseFloat(customerReturn.subtotal || 0), 2)}</p>
              </div>
              {customerReturn.discount_amount > 0 && (
                <div className="flex justify-between">
                  <p className="text-sm text-gray-600">Descuento</p>
                  <p className="font-medium text-red-600">
                    -${formatNumber(parseFloat(customerReturn.discount_amount), 2)}
                  </p>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t">
                <p className="text-base font-semibold">Total</p>
                <p className="text-xl font-bold text-blue-600">
                  ${formatNumber(parseFloat(customerReturn.total_amount), 2)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Reason */}
        {customerReturn.reason && (
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <div className="flex items-center gap-3 mb-3">
              <FileText className="w-6 h-6 text-blue-600" />
              <h2 className="text-lg font-semibold">Motivo de la Devolución</h2>
            </div>
            <p className="text-gray-700">{labelOf(CUSTOMER_RETURN_REASONS, customerReturn.reason)}</p>
          </div>
        )}

        {/* Items */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="p-6">
            <h2 className="text-lg font-semibold mb-4">Productos Devueltos</h2>
          </div>
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Producto</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">SKU</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Cantidad</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Precio Unit.</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Subtotal</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Destino</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Condición</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {customerReturn.items?.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900">
                      {item.product?.name || item.saleItem?.product_name || 'N/A'}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {item.product?.sku || item.saleItem?.product_sku || (item.saleItem?.item_type === 'free_line' ? 'Línea libre' : 'N/A')}
                  </td>
                  <td className="px-6 py-4 text-right text-sm text-gray-900">
                    {item.quantity}
                  </td>
                  <td className="px-6 py-4 text-right text-sm text-gray-900">
                    ${formatNumber(parseFloat(item.unit_price), 2)}
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-medium text-gray-900">
                    ${formatNumber(parseFloat(item.subtotal), 2)}
                  </td>
                  <td className="px-6 py-4 text-center">
                    {getDestinationBadge(item.destination)}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {labelOf(RETURN_ITEM_CONDITIONS, item.condition)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ReturnStatusTimeline history={customerReturn.history} />

        {customerReturn.status === 'reversed' && (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-5 mt-6">
            <h3 className="font-semibold text-gray-800 mb-1">Reversada</h3>
            <p className="text-sm text-gray-700">{customerReturn.reversal_reason}</p>
            {customerReturn.reversed_at && <p className="text-xs text-gray-500 mt-1">{new Date(customerReturn.reversed_at).toLocaleString('es-CO')}</p>}
            {Number(customerReturn.reversal_amount || 0) > 0 && (
              <p className="text-sm text-gray-700 mt-1">Movimiento de dinero de la reversión: ${formatNumber(parseFloat(customerReturn.reversal_amount || 0), 2)} en {customerReturn.reversal_method || 'Efectivo'}</p>
            )}
          </div>
        )}

        {/* Approval/Rejection Info */}
        {(customerReturn.status === 'approved' || customerReturn.status === 'rejected') && (
          <div className="bg-white rounded-lg shadow-sm p-6 mt-6">
            <h2 className="text-lg font-semibold mb-4">
              {customerReturn.status === 'approved' ? 'Información de Aprobación' : 'Información de Rechazo'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">
                  {customerReturn.status === 'approved' ? 'Aprobado por' : 'Rechazado por'}
                </p>
                <p className="font-medium">
                  {(customerReturn.status === 'approved'
                    ? customerReturn.approved_by_user?.name
                    : customerReturn.rejected_by_user?.name) || 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Fecha</p>
                <p className="font-medium">
                  {new Date(
                    customerReturn.status === 'approved' 
                      ? customerReturn.approved_at 
                      : customerReturn.rejected_at
                  ).toLocaleString()}
                </p>
              </div>
            </div>
            {customerReturn.status === 'approved' && (customerReturn.credit_note || customerReturn.requires_credit_note) && (
              <div className="mt-4">
                <p className="text-sm text-gray-600">Nota crédito electrónica</p>
                {customerReturn.credit_note ? (
                  <p className="font-medium">
                    {customerReturn.credit_note.dian_invoice_number || customerReturn.credit_note.sale_number}
                    {' · '}
                    {{ accepted: 'Aceptada por la DIAN', rejected: 'Rechazada', pending: 'Pendiente de envío', sending: 'Enviando' }[customerReturn.credit_note.dian_status] || customerReturn.credit_note.dian_status}
                    {customerReturn.credit_note.dian_status === 'rejected' && customerReturn.credit_note.dian_error_message && (
                      <span className="block text-sm text-red-600">{customerReturn.credit_note.dian_error_message}</span>
                    )}
                  </p>
                ) : (
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-medium text-orange-700">Pendiente: la factura es electrónica y no se emitió la nota crédito.</span>
                    {canManage && (
                      <button
                        onClick={handleIssueCreditNote}
                        disabled={issuingNote}
                        className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                      >
                        {issuingNote ? 'Emitiendo...' : 'Emitir nota crédito'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {customerReturn.status === 'approved' && customerReturn.receivable_reduction != null && (
              <div className="mt-4 space-y-0.5 text-sm">
                {Number(customerReturn.receivable_reduction) > 0 && (
                  <p>Se descontó de lo que debía el cliente: <strong>${formatNumber(parseFloat(customerReturn.receivable_reduction), 2)}</strong></p>
                )}
                {(() => {
                  const r = customerReturn.retention_reversal || {};
                  const total = Number(r.retefuente || 0) + Number(r.reteiva || 0) + Number(r.reteica || 0);
                  return total > 0 ? <p>Retenciones del cliente reversadas: <strong>${formatNumber(total, 2)}</strong></p> : null;
                })()}
              </div>
            )}
            {customerReturn.status === 'approved' && customerReturn.settlement_type && (
              <div className="mt-4">
                <p className="text-sm text-gray-600">Dinero a favor del cliente</p>
                <p className="font-medium">
                  {customerReturn.settlement_type === 'credit'
                    ? `Quedó como saldo a favor${customerReturn.credit_advance ? ` (anticipo ${customerReturn.credit_advance.advance_number})` : ''}`
                    : `Devuelta: ${formatNumber(parseFloat(customerReturn.refund_amount || 0), 2)} en ${customerReturn.refund_method || 'Efectivo'}`}
                </p>
              </div>
            )}
            {((customerReturn.status === 'approved' && customerReturn.approval_notes) ||
              (customerReturn.status === 'rejected' && customerReturn.rejection_reason)) && (
              <div className="mt-4">
                <p className="text-sm text-gray-600">Notas</p>
                <p className="font-medium">
                  {customerReturn.status === 'approved' 
                    ? customerReturn.approval_notes 
                    : customerReturn.rejection_reason}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {showReverseModal && (
        <ReverseReturnModal
          mode="customer"
          ret={customerReturn}
          onClose={() => setShowReverseModal(false)}
          onReversed={() => { setShowReverseModal(false); loadReturnDetail(); }}
        />
      )}

      {/* Approve Modal */}
      {showApproveModal && (
        <ApproveCustomerReturnModal
          customerReturn={customerReturn}
          onClose={() => setShowApproveModal(false)}
          onApproved={() => { setShowApproveModal(false); loadReturnDetail(); }}
        />
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-lg font-bold mb-4">Rechazar Devolución</h3>
            <p className="text-gray-600 mb-4">
              ¿Estás seguro de rechazar la devolución {customerReturn.return_number}?
            </p>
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
    </Layout>
  );
};

export default CustomerReturnDetailPage;