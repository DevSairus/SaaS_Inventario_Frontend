// frontend/src/pages/sales/SaleDetailPage.jsx
import { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import useSalesStore from '../../store/salesStore';
import { 
  ArrowLeftIcon,
  CheckIcon,
  XMarkIcon,
  DocumentArrowDownIcon,
  PrinterIcon,
  PencilIcon,
  ClockIcon,
  EllipsisVerticalIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { RotateCcw, AlertTriangle, FileText, Wrench, Link2 } from 'lucide-react';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Loading from '../../components/common/Loading';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Dropdown from '../../components/common/Dropdown';
import { formatCurrency, formatDate, formatDateTime, toLocalDateString, formatQuantity } from '../../utils/formatters';
import AttachmentsPanel from '../../components/attachments/AttachmentsPanel';
import Layout from '../../components/layout/Layout';
import salesApi from '../../api/sales';
import { movementsAPI } from '../../api/movements';
import ConfirmSaleWithPaymentModal from '../../components/sales/ConfirmSaleWithPaymentModal';
import PendingBillingModal, { PendingBillingNotice } from '../../components/sales/PendingBillingModal';
import CustomerQuickViewModal from '../../components/customers/CustomerQuickViewModal';
import { fetchOtherPending } from '../../components/sales/PendingBillingPanel';
import RegisterRetentionsModal from '../../components/sales/RegisterRetentionsModal';
import { customerAdvancesAPI } from '../../api/customerAdvances';
import VoidSaleModal from '../../components/sales/VoidSaleModal';
import CreditDebitNoteModal from '../../components/sales/CreditDebitNoteModal';
import CompleteCustomerDianModal from '../../components/dian/CompleteCustomerDianModal';
import { DianDetailPanel } from '../../components/dian/DianStatusBadge';
import SaleRadianPanel from '../../components/sales/SaleRadianPanel';
import useTenantStore from '../../store/tenantStore';
import toast from 'react-hot-toast';
import DiagramMapEditor from '../../components/workshop/DiagramMapEditor';
import ConvertQuoteToWorkOrderModal from '../../components/sales/ConvertQuoteToWorkOrderModal';
import { groupDocumentItems } from '../../components/combos/comboUtils';
import { saleBalance } from '../../utils/saleAmounts';
import useIsManagement from '../../hooks/useIsManagement';
import useWhatsAppPitbox from '../../hooks/useWhatsAppPitbox';
import useAuthStore from '../../store/authStore';
import { getPosSettings, printPosDocument } from '../../utils/posPrinting';
import { SALE_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '../../constants/salesStatus';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Ciclo de la cotización (Sale.quote_status) -- mismas etiquetas que QuotesPage.
const QUOTE_STATUS_BADGES = {
  borrador:  { label: 'Borrador',  variant: 'secondary' },
  enviada:   { label: 'Enviada al cliente', variant: 'info' },
  aprobada:  { label: 'Aprobada',  variant: 'success' },
  parcial:   { label: 'Aprobada parcialmente', variant: 'info' },
  rechazada: { label: 'Rechazada', variant: 'danger' },
  vencida:   { label: 'Vencida',   variant: 'warning' },
  contratada: { label: 'Contrato en ejecución', variant: 'warning' },
  facturada: { label: 'Contrato facturado', variant: 'success' },
  cerrada:   { label: 'Contrato cerrado', variant: 'secondary' },
};

// quote_valid_until es solo fecha: al mediodía para que no cambie de día por zona horaria.
const dayOnly = (d) => `${String(d).slice(0, 10)}T12:00:00`;

export default function SaleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentSale, loading, fetchSaleById, confirmSale, cancelSale, deleteSale } = useSalesStore();
  const { features, enabledModules, fetchFeatures } = useTenantStore();
  const hideRemisionTax = features?.hide_remision_tax === true;
  const [confirmDialog, setConfirmDialog] = useState({ show: false, action: null });
  const [sendingWA, setSendingWA] = useState(false);
  const { sendFromBackend } = useWhatsAppPitbox();
  const [copyingLink, setCopyingLink] = useState(false);
  const [showConfirmWithPayment, setShowConfirmWithPayment] = useState(false);
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [showRetentions, setShowRetentions] = useState(false);
  const [lastPaymentIndex, setLastPaymentIndex] = useState(null);
  const [showVoidModal, setShowVoidModal] = useState(false);
  // Anular/devolver desde la venta crea y aprueba la devolución de una vez:
  // mismo permiso que aprobar devoluciones (checkRole en sales.routes.js).
  const isManagement = useIsManagement();
  // Vendedor (comisión por facturación): gerencia/contabilidad lo cambia en cualquier estado.
  const [sellerEdit, setSellerEdit] = useState(null); // null = sin editar; string = id elegido
  const [sellerOptions, setSellerOptions] = useState([]);
  const [sellerSaving, setSellerSaving] = useState(false);
  const startSellerEdit = async (current) => {
    try {
      if (!sellerOptions.length) {
        const res = await salesApi.getSellers();
        setSellerOptions(Array.isArray(res?.data?.data) ? res.data.data : []);
      }
      setSellerEdit(current || '');
    } catch {
      toast.error('No se pudieron cargar los vendedores');
    }
  };
  const saveSeller = async () => {
    setSellerSaving(true);
    try {
      await salesApi.setSeller(id, sellerEdit || null);
      toast.success('Vendedor actualizado');
      setSellerEdit(null);
      fetchSaleById(id);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'No se pudo cambiar el vendedor');
    } finally {
      setSellerSaving(false);
    }
  };
  const [showNoteModal, setShowNoteModal] = useState(null); // null | 'credit' | 'debit'
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [stockErrors, setStockErrors] = useState([]);
  const [invoicingBusy, setInvoicingBusy] = useState(false);
  // Se abre si confirmSale responde DIAN_CUSTOMER_INCOMPLETE -- ver
  // customerDianReadiness.js en el backend.
  const [dianIncompleteModal, setDianIncompleteModal] = useState(null); // { customerId, missingFields, paymentData } | null
  const [quoteStatusBusy, setQuoteStatusBusy] = useState(false);

  // Tirilla POS (Ajustes → Impresión POS): este equipo decide si tiene
  // impresora de tirilla y qué imprime solo.
  const tenantId = useAuthStore((s) => s.user?.tenant_id);
  const posEnabled = getPosSettings(tenantId).enabled;
  const posPrint = async (kind, docId, opts = {}) => {
    try {
      await printPosDocument(kind, docId, { tenantId, ...opts });
    } catch {
      toast.error('No se pudo imprimir la tirilla');
    }
  };
  const paymentIdsOf = (s) => new Set((s?.payment_history || []).map((p) => p.payment_id).filter(Boolean));
  // Recibo de cada pago que no estaba antes (puede ser más de uno en pago mixto).
  const printNewPayments = async (previousIds) => {
    const updated = useSalesStore.getState().currentSale;
    const fresh = (updated?.payment_history || []).filter((p) => p.payment_id && !previousIds.has(p.payment_id));
    for (const p of fresh) await posPrint('payment', p.payment_id, { auto: true });
  };

  const openPaymentReceipt = async (paymentIndex) => {
    if (posEnabled) {
      const history = currentSale?.payment_history || [];
      const payment = history[paymentIndex === -1 ? history.length - 1 : paymentIndex];
      if (payment?.payment_id) return posPrint('payment', payment.payment_id);
    }
    try {
      const res = await salesApi.generatePaymentReceipt(id, paymentIndex);
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(url, '_blank');
    } catch {
      toast.error('Error al generar recibo');
    }
  };

  const [paymentData, setPaymentData] = useState({
    amount: '',
    payment_method: 'efectivo',
    payment_date: toLocalDateString()
  });
  const [savingPayment, setSavingPayment] = useState(false);
  const [saleMovements, setSaleMovements] = useState([]);

  useEffect(() => {
    if (id) {
      fetchSaleById(id);
      fetchFeatures();
    }
  }, [id]);

  // El envío a la DIAN al guardar la venta corre en segundo plano en el
  // backend (no bloquea la respuesta) -- esta pantalla puede cargar
  // "Pendiente"/"Enviando" y quedarse así aunque la DIAN ya haya
  // respondido segundos después. Se refresca sola unas cuantas veces
  // mientras el estado siga en curso, para no obligar al usuario a
  // recargar manualmente para ver el resultado real.
  useEffect(() => {
    const dianPendingTypes = ['factura', 'nota_credito', 'nota_debito'];
    const isDianPending = currentSale
      && dianPendingTypes.includes(currentSale.document_type)
      && ['pending', 'sending'].includes(currentSale.dian_status);

    if (!isDianPending) return;

    let attempts = 0;
    const interval = setInterval(() => {
      attempts += 1;
      fetchSaleById(id);
      if (attempts >= 8) clearInterval(interval);
    }, 3000);

    return () => clearInterval(interval);
  }, [id, currentSale?.dian_status, currentSale?.document_type]);

  useEffect(() => {
    const loadMovements = async () => {
      if (currentSale && (currentSale.status === 'pending' || currentSale.status === 'completed') && id) {
        try {
          const response = await movementsAPI.getBySaleId(id);
          setSaleMovements(response.data || []);
        } catch (e) {
          setSaleMovements([]);
        }
      } else {
        setSaleMovements([]);
      }
    };
    loadMovements();
  }, [currentSale?.status, id]);

  // Aviso al confirmar una factura: el cliente tiene OT listas o remisiones
  // del mes sin facturar -> facturar sola, confirmar como remisión o agrupar.
  const [pendingNotice, setPendingNotice] = useState(null); // { others, paymentData } | null
  const [viewingCustomer, setViewingCustomer] = useState(false);
  const [groupBilling, setGroupBilling] = useState(false);

  const handleConfirmWithPayment = async (paymentData, { skipPendingCheck = false } = {}) => {
    const groupable = !currentSale?.aiu_enabled && !(parseFloat(currentSale?.global_discount_amount) > 0);
    if (!skipPendingCheck && ['factura', 'remision'].includes(paymentData?.document_type) && currentSale?.status === 'draft'
      && currentSale?.customer_id && groupable) {
      setConfirmingPayment(true);
      const found = await fetchOtherPending(currentSale.customer_id, { excludeSaleId: id });
      setConfirmingPayment(false);
      if (found) {
        setPendingNotice({ others: found.others, open: found.open, paymentData });
        return false;
      }
    }
    try {
      setConfirmingPayment(true);
      const wasConfirmed = ['pending', 'completed'].includes(currentSale?.status);
      const previousPaymentIds = paymentIdsOf(currentSale);
      const { advance_applications, excess_advance_amount, ...saleConfirmData } = paymentData;
      const cashPortion = saleConfirmData.paid_amount ?? currentSale?.total_amount;
      const excessAdvance = parseFloat(excess_advance_amount || 0);
      let createdAdvanceMsg = null;

      if (['pending', 'completed'].includes(currentSale?.status)) {
        // Venta ya confirmada: los anticipos seleccionados se aplican ANTES
        // del abono, para que el backend calcule bien el excedente (pago
        // mayor al saldo) que queda como anticipo nuevo.
        if (advance_applications && advance_applications.length > 0) {
          await customerAdvancesAPI.applyToSale(id, advance_applications);
        }
        // Si el anticipo cubre todo el saldo, paid_amount llega en 0 -- no
        // hay nada que registrar como abono (registerPayment exige monto > 0).
        if (saleConfirmData.payment_method === 'mixed' && saleConfirmData.payment_splits?.length) {
          // Pago mixto sobre una venta ya confirmada: un abono por medio de
          // pago, cada uno a su caja/cuenta bancaria.
          for (const split of saleConfirmData.payment_splits) {
            // Con excedente a anticipo, los últimos medios cubren el saldo y
            // lo que sobra de cada uno queda como anticipo con ese medio.
            const res = await salesApi.registerPayment(id, {
              amount: split.amount,
              payment_method: split.method,
              bank_account_id: split.bank_account_id,
              payment_date: toLocalDateString(),
              excess_to_advance: excessAdvance > 0 || undefined,
            });
            if (res?.data?.advance) createdAdvanceMsg = res.data.message;
          }
        } else if (parseFloat(cashPortion || 0) > 0) {
          const res = await salesApi.registerPayment(id, {
            amount: parseFloat(cashPortion) + excessAdvance,
            payment_method: saleConfirmData.payment_method,
            bank_account_id: saleConfirmData.bank_account_id,
            payment_date: toLocalDateString(),
            excess_to_advance: excessAdvance > 0 || undefined,
          });
          if (res?.data?.advance) createdAdvanceMsg = res.data.message;
        }
      } else {
        // advance_amount: el backend lo cuenta como pago para decidir
        // contado/crédito (XML DIAN), aunque el anticipo se aplique después.
        const advanceAmount = (advance_applications || []).reduce((s, a) => s + parseFloat(a.amount || 0), 0);
        await confirmSale(id, {
          ...saleConfirmData,
          advance_amount: advanceAmount || undefined,
          excess_advance_amount: excessAdvance > 0 ? excessAdvance : undefined,
        });
        if (excessAdvance > 0) createdAdvanceMsg = `Excedente de $${excessAdvance.toLocaleString('es-CO')} guardado como anticipo del cliente`;

        // Aplicar anticipo(s) seleccionados en el modal (Cartera) -- se hace
        // aparte porque el backend no permite aplicar anticipos sobre una
        // venta en borrador, así que va después de confirmar.
        if (advance_applications && advance_applications.length > 0) {
          await customerAdvancesAPI.applyToSale(id, advance_applications);
        }
      }

      if (createdAdvanceMsg) toast.success(createdAdvanceMsg, { duration: 6000 });
      setShowConfirmWithPayment(false);
      await fetchSaleById(id);
      if (wasConfirmed) printNewPayments(previousPaymentIds);
      else posPrint('sale', id, { auto: true, waitForDian: currentSale?.document_type === 'factura' });
      return true;
    } catch (error) {
      const data = error.response?.data || {};
      if (data.code === 'DIAN_CUSTOMER_INCOMPLETE') {
        setDianIncompleteModal({ customerId: data.customerId, missingFields: data.missingFields || [], paymentData });
      } else if (data.stock_errors && data.stock_errors.length > 0) {
        setStockErrors(data.stock_errors);
        toast.error(`Stock insuficiente en ${data.stock_errors.length} ítem(s). Revisa las alternativas disponibles.`);
      } else {
        toast.error('Error registrando pago: ' + (data.message || error.message));
      }
      return false;
    } finally {
      setConfirmingPayment(false);
    }
  };

  const handlePendingChoice = async (choice) => {
    const { paymentData } = pendingNotice;
    setPendingNotice(null);
    if (choice === 'hold') {
      setShowConfirmWithPayment(false);
      toast('La venta sigue en borrador. Confírmala cuando las OT del cliente estén listas.', { duration: 7000 });
      return;
    }
    if (choice === 'single') {
      await handleConfirmWithPayment(paymentData, { skipPendingCheck: true });
      return;
    }
    // 'wait' y 'group': se confirma como remisión (queda facturable este mes).
    const ok = await handleConfirmWithPayment({ ...paymentData, document_type: 'remision' }, { skipPendingCheck: true });
    if (ok && choice === 'group') setGroupBilling(true);
  };

  const handleSendWhatsApp = async () => {
    setSendingWA(true);
    await sendFromBackend(async () => (await salesApi.sendWhatsApp(id)).data, { sentText: 'Documento enviado por WhatsApp Pitbox.' });
    setSendingWA(false);
  };

  const handleCopyLink = async () => {
    setCopyingLink(true);
    try {
      const res = await salesApi.generateShareLink(id);
      const { url } = res.data;
      if (url) {
        await navigator.clipboard.writeText(url);
        toast.success('Enlace copiado al portapapeles');
      } else {
        toast.error('No se pudo generar el enlace.');
      }
    } catch (e) {
      toast.error(e.response?.data?.message || 'Error al generar el enlace');
    } finally {
      setCopyingLink(false);
    }
  };

  const handleCancel = async () => {
    try {
      await cancelSale(id);
      setConfirmDialog({ show: false, action: null });
      fetchSaleById(id);
    } catch (error) {
      toast.error('Error cancelando venta: ' + error.message);
    }
  };

  // Solo borradores: no han movido inventario, caja ni contabilidad.
  const handleDelete = async () => {
    try {
      await deleteSale(id);
      setConfirmDialog({ show: false, action: null });
      const wasQuote = currentSale?.document_type === 'cotizacion';
      toast.success(wasQuote ? 'Cotización eliminada' : 'Borrador eliminado');
      navigate(location.state?.from || (wasQuote ? '/quotes' : '/sales'));
    } catch (error) {
      setConfirmDialog({ show: false, action: null });
      toast.error('Error eliminando el borrador: ' + (error.response?.data?.message || error.message));
      fetchSaleById(id);
    }
  };

  // Remisión → factura electrónica (services/sales/remisionInvoicing.service.js)
  const handleConvertToInvoice = async () => {
    setConfirmDialog({ show: false, action: null });
    setInvoicingBusy(true);
    try {
      const res = await salesApi.convertToInvoice(id);
      toast.success(res.data?.message || 'Remisión convertida en factura', { duration: 5000 });
      await fetchSaleById(id);
    } catch (error) {
      const data = error.response?.data || {};
      if (data.code === 'DIAN_CUSTOMER_INCOMPLETE') {
        setDianIncompleteModal({ customerId: data.customerId, missingFields: data.missingFields || [], retryInvoicing: true });
      } else {
        toast.error(data.message || 'Error convirtiendo la remisión');
      }
    } finally {
      setInvoicingBusy(false);
    }
  };

  const handleAnnulConsolidated = async () => {
    setConfirmDialog({ show: false, action: null });
    setInvoicingBusy(true);
    try {
      const res = await salesApi.annulConsolidated(id);
      toast.success(res.data?.message || 'Anulación enviada a la DIAN', { duration: 7000 });
      await fetchSaleById(id);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error anulando la factura', { duration: 7000 });
    } finally {
      setInvoicingBusy(false);
    }
  };

  const handleRevertInvoicing = async () => {
    setConfirmDialog({ show: false, action: null });
    setInvoicingBusy(true);
    try {
      const res = await salesApi.revertInvoicing(id);
      toast.success(res.data?.message || 'Facturación revertida', { duration: 5000 });
      await fetchSaleById(id);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error revirtiendo la facturación');
    } finally {
      setInvoicingBusy(false);
    }
  };

  const handleRegisterPayment = async () => {
    try {
      setSavingPayment(true);
      const previousPaymentIds = paymentIdsOf(currentSale);
      const result = await salesApi.registerPayment(id, {
        amount: parseFloat(paymentData.amount),
        payment_method: paymentData.payment_method,
        payment_date: paymentData.payment_date
      });
      setShowPaymentForm(false);
      setPaymentData({ amount: '', payment_method: 'efectivo', payment_date: toLocalDateString() });
      const newHistory = result?.data?.data?.payment_history || [];
      setLastPaymentIndex(newHistory.length - 1);
      await fetchSaleById(id);
      printNewPayments(previousPaymentIds);
    } catch (error) {
      toast.error('Error registrando pago: ' + (error.response?.data?.message || error.message));
    } finally {
      setSavingPayment(false);
    }
  };

  const handlePrint = async () => {
    const printWindow = window.open('', '_blank');
    try {
      const response = await salesApi.generatePDF(id);
      const url = URL.createObjectURL(response.data);
      if (printWindow) {
        printWindow.location.href = url;
        printWindow.onload = function() { printWindow.print(); };
      }
    } catch (error) {
      if (printWindow) printWindow.close();
      toast.error('Error al generar el PDF');
    }
  };

  const handleDownloadPDF = async () => {
    const newWindow = window.open('', '_blank');
    try {
      const response = await salesApi.generatePDF(id);
      const url = URL.createObjectURL(response.data);
      if (newWindow) {
        newWindow.location.href = url;
      }
    } catch (error) {
      if (newWindow) newWindow.close();
      toast.error('Error al generar el PDF');
    }
  };

  // Cotización y venta tienen rutas propias (/quotes/:id vs /sales/:id): si
  // se llega por la "equivocada" (enlaces viejos, cliente, pipeline...), se
  // corrige la URL sin perder a dónde hay que volver.
  const loadedIsQuote = currentSale?.id === id && currentSale.document_type === 'cotizacion';
  useEffect(() => {
    if (!currentSale || currentSale.id !== id) return;
    const onQuotesRoute = location.pathname.startsWith('/quotes/');
    if (loadedIsQuote && !onQuotesRoute) navigate(`/quotes/${id}`, { replace: true, state: location.state });
    else if (!loadedIsQuote && onQuotesRoute) navigate(`/sales/${id}`, { replace: true, state: location.state });
  }, [loadedIsQuote, currentSale?.id, id, location.pathname]);

  // "Confirmar y cobrar" desde Ventas → Por cobrar: abre directo la
  // confirmación con pago. Se limpia el flag para que no reabra al recargar.
  useEffect(() => {
    if (!location.state?.openConfirm || currentSale?.id !== id) return;
    if (currentSale.status === 'draft' && currentSale.document_type !== 'cotizacion') setShowConfirmWithPayment(true);
    navigate(location.pathname, { replace: true, state: { ...location.state, openConfirm: false } });
  }, [currentSale?.id, id]);

  // Cliente aprobó/rechazó por fuera del link público (teléfono, en persona).
  const handleSetQuoteStatus = async (status) => {
    setConfirmDialog({ show: false, action: null });
    setQuoteStatusBusy(true);
    try {
      const res = await salesApi.setQuoteStatus(id, { status });
      toast.success(res.data?.message || 'Cotización actualizada');
      await fetchSaleById(id);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error actualizando la cotización');
    } finally {
      setQuoteStatusBusy(false);
    }
  };

  if (loading || !currentSale) return <Loading />;

  const sale = currentSale;

  // Una venta nace con document_type=null y solo se define al "Confirmar"
  // (ver ConfirmSaleWithPaymentModal) — por eso el badge de arriba ya trata
  // null como "Cotización" por defecto. Se reusa el mismo criterio para el
  // mapa de intervención y la conversión a OT, para que funcionen desde el
  // borrador y no solo después de confirmar.
  const isQuote = sale.document_type === 'cotizacion';
  // Mapa de intervención: también en borradores de venta (document_type
  // null), mismo criterio que findEditableQuote en el backend.
  const canHaveDiagram = !sale.document_type || isQuote;
  const quoteApproved = isQuote && ['aprobada', 'parcial'].includes(sale.quote_status);
  // Totales a la vista calculados desde las líneas que cuentan (lo rechazado
  // por el cliente no suma). sale.tax_amount es IVA + INC: mostrarlo como
  // "IVA" y además la fila INC contaba el impoconsumo dos veces. El subtotal
  // guardado ya es neto de descuentos de línea; se muestra el bruto para que
  // Subtotal − Descuento + impuestos = Total.
  const countedItems = (sale.items || []).filter(i => i.approval_status !== 'rechazado');
  const sumOf = (field) => countedItems.reduce((s, i) => s + (parseFloat(i[field]) || 0), 0);
  const ivaTotal = sale.aiu_enabled ? parseFloat(sale.tax_amount) || 0 : sumOf('tax_amount');
  const incTotal = sumOf('inc_amount');
  const lineDiscounts = sale.aiu_enabled ? parseFloat(sale.discount_amount) || 0 : sumOf('discount_amount');
  const grossSubtotal = sale.aiu_enabled
    ? parseFloat(sale.subtotal) || 0
    : sumOf('total') - sumOf('tax_amount') - incTotal + lineDiscounts;
  // Contrato de un proyecto facturado por cortes: se gestiona desde el proyecto.
  const isContract = isQuote && ['contratada', 'facturada', 'cerrada'].includes(sale.quote_status);
  const quoteOpen = isQuote && sale.status === 'draft' && !isContract;
  // Volver: a donde se vino (lista con su búsqueda, cliente, OT...) o, si se
  // abrió directo, al listado que corresponde.
  const backTo = location.state?.from || (isQuote ? '/quotes' : '/sales');
  const backLabel = location.state?.from ? 'Volver' : isQuote ? 'Volver a Cotizaciones' : 'Volver a Ventas';

  // ── Devoluciones aprobadas ─────────────────────────────────────────────────
  const approvedReturns = (sale.returns || []).filter(r => r.status === 'approved');
  const hasReturns      = approvedReturns.length > 0;
  const returnedTotal   = approvedReturns.reduce((s, r) => s + parseFloat(r.total_amount || 0), 0);
  const isFullyReturned = hasReturns && returnedTotal >= parseFloat(sale.total_amount) * 0.99;
  // ── Facturación de remisiones ──────────────────────────────────────────────
  const isGroupedRemision = !!sale.invoiced_in_sale_id;
  const isConsolidated    = !!sale.is_consolidated_invoice;
  const isInvoicedRemision = sale.document_type === 'factura' && (isConsolidated || !!sale.remision_number);
  const canRevertInvoicing = isInvoicedRemision && ['rejected', 'error'].includes(sale.dian_status) && sale.status !== 'cancelled';
  // Factura agrupada ya aceptada: se anula con nota crédito (solo fiscal)
  const canAnnulConsolidated = isConsolidated && sale.dian_status === 'accepted' && sale.status !== 'cancelled';
  const canConvertToInvoice = sale.document_type === 'remision' && sale.invoicing?.eligible;

  // El botón "Anular" solo aparece si la venta no está completamente devuelta
  // (ni participa en una factura agrupada: se anula la factura, no la remisión)
  const canVoid = isManagement && ['pending', 'completed'].includes(sale.status) && !isFullyReturned
    && !isGroupedRemision && !isConsolidated;

  const REASON_LABELS = {
    customer_request: 'Solicitud del cliente',
    defective:        'Producto defectuoso',
    wrong_product:    'Producto equivocado',
    other:            'Otro motivo',
  };

  const getStatusBadge = (status) => {
    const st = SALE_STATUS_LABELS[status];
    return <Badge variant={st?.variant}>{st?.label || status}</Badge>;
  };

  const getPaymentStatusBadge = (status) => {
    const pt = PAYMENT_STATUS_LABELS[status];
    return <Badge variant={pt?.variant}>{pt?.label || status}</Badge>;
  };

  const getPaymentMethodLabel = (method) => {
    const labels = {
      efectivo: 'Efectivo', cash: 'Efectivo',
      tarjeta: 'Tarjeta', credit_card: 'T. Crédito', debit_card: 'T. Débito',
      transferencia: 'Transferencia', transfer: 'Transferencia',
      credito: 'Crédito', check: 'Cheque',
    };
    return labels[method] || method;
  };

  // Acciones de menos uso agrupadas en el menú "Más acciones" para no saturar
  // la barra superior con botones.
  const moreActionsItems = [
    posEnabled && ['factura', 'remision'].includes(sale.document_type) && sale.status !== 'draft' && {
      label: 'Imprimir tirilla', icon: PrinterIcon, onClick: () => posPrint('sale', id),
    },
    { label: 'Imprimir', icon: PrinterIcon, onClick: handlePrint },
    { label: 'Descargar PDF', icon: DocumentArrowDownIcon, onClick: handleDownloadPDF },
    canVoid && {
      label: 'Anular venta', icon: RotateCcw, onClick: () => setShowVoidModal(true),
      className: 'text-red-700 dark:text-red-400',
    },
    canAnnulConsolidated && {
      label: 'Anular factura agrupada', icon: FileText,
      onClick: () => setConfirmDialog({ show: true, action: 'annulConsolidated' }),
      className: 'text-red-700 dark:text-red-400',
    },
    canRevertInvoicing && {
      label: isConsolidated ? 'Revertir agrupación' : 'Volver a remisión', icon: RotateCcw,
      onClick: () => setConfirmDialog({ show: true, action: 'revertInvoicing' }),
      className: 'text-red-700 dark:text-red-400',
    },
    sale.document_type === 'factura' && sale.dian_status === 'accepted' && !isConsolidated && {
      label: 'Nota crédito', icon: FileText, onClick: () => setShowNoteModal('credit'),
      className: 'text-purple-700 dark:text-purple-400',
    },
    sale.document_type === 'factura' && sale.dian_status === 'accepted' && !isConsolidated && {
      label: 'Nota débito', icon: FileText, onClick: () => setShowNoteModal('debit'),
      className: 'text-orange-700 dark:text-orange-400',
    },
    quoteOpen && sale.quote_status !== 'rechazada' && {
      label: 'Registrar rechazo del cliente', icon: XMarkIcon,
      onClick: () => setConfirmDialog({ show: true, action: 'rejectQuote' }),
      className: 'text-red-700 dark:text-red-400',
    },
    quoteOpen && !sale.converted_to_work_order_id && enabledModules?.includes('workshop') && {
      label: 'Convertir a Orden de Trabajo', icon: Wrench, onClick: () => setShowConvertModal(true),
      className: 'text-blue-700 dark:text-blue-400',
    },
    sale.converted_to_work_order_id && {
      label: 'Ver Orden de Trabajo', icon: Wrench, to: `/workshop/work-orders/${sale.converted_to_work_order_id}`,
    },
  ].filter(Boolean);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="no-print">
          <button
            onClick={() => navigate(backTo)}
            className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeftIcon className="h-5 w-5 mr-2" />
            {backLabel}
          </button>

          <div className="flex justify-between items-start">
            <div>
              {isQuote && <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Cotización</p>}
              <h1 className="text-3xl font-bold text-gray-900">{sale.sale_number}</h1>
              <div className="flex items-center flex-wrap gap-2 mt-2">
                {isQuote ? (
                  <>
                    <Badge variant={QUOTE_STATUS_BADGES[sale.quote_status]?.variant || 'secondary'}>
                      {QUOTE_STATUS_BADGES[sale.quote_status]?.label || 'Borrador'}
                    </Badge>
                    {sale.status === 'cancelled' && getStatusBadge(sale.status)}
                    {sale.quote_valid_until && (
                      <span className="text-sm text-gray-600">Válida hasta {formatDate(dayOnly(sale.quote_valid_until))}</span>
                    )}
                  </>
                ) : (
                  <>
                    {getStatusBadge(sale.status)}
                    {getPaymentStatusBadge(sale.payment_status)}
                  </>
                )}
                {sale.document_type && !isQuote && (
                  <span className="text-sm text-gray-600">
                    {sale.document_type === 'remision' ? 'Remisión' :
                     sale.document_type === 'factura'  ? 'Factura'  : 'Cotización'}
                  </span>
                )}
                {/* Badge de devolución */}
                {isFullyReturned && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold bg-orange-100 text-orange-700 px-2.5 py-1 rounded-full">
                    <RotateCcw className="w-3 h-3" />
                    Devuelta totalmente
                  </span>
                )}
                {hasReturns && !isFullyReturned && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold bg-yellow-100 text-yellow-700 px-2.5 py-1 rounded-full">
                    <RotateCcw className="w-3 h-3" />
                    Devolución parcial
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 justify-end">
              {isContract && sale.project_id && (
                <Button variant="secondary" onClick={() => navigate(`/projects/${sale.project_id}?tab=billing`)}>
                  Ver cortes del proyecto
                </Button>
              )}
              {/* Venta confirmada: el backend dice si se puede corregir
                  (edit_blocker null) y, si no, por qué. */}
              {sale.status === 'completed' && 'edit_blocker' in sale && (
                <Button
                  variant="secondary"
                  icon={PencilIcon}
                  disabled={Boolean(sale.edit_blocker)}
                  title={sale.edit_blocker || 'Corregir ítems, cantidades y precios: se ajustan el inventario y el asiento contable'}
                  onClick={() => navigate(`/sales/${id}/edit`, { state: location.state })}
                >
                  Corregir
                </Button>
              )}
              {sale.status === 'draft' && !isContract && (
                <>
                  <Button variant="secondary" icon={PencilIcon} onClick={() => navigate(isQuote ? `/quotes/${id}/edit` : `/sales/${id}/edit`, { state: location.state })}>
                    Editar
                  </Button>
                  {/* Una cotización solo pasa a venta ya aprobada por el
                      cliente (link público o registrada aquí). */}
                  {isQuote && !quoteApproved && (
                    <Button
                      variant="secondary"
                      icon={CheckIcon}
                      disabled={quoteStatusBusy || sale.quote_status === 'vencida'}
                      title={sale.quote_status === 'vencida' ? 'La cotización está vencida: actualiza su vigencia editándola' : 'El cliente aprobó por teléfono, en persona, etc.'}
                      onClick={() => setConfirmDialog({ show: true, action: 'approveQuote' })}
                    >
                      Registrar aprobación
                    </Button>
                  )}
                  {(!isQuote || quoteApproved) && (
                    <Button variant="primary" icon={CheckIcon} onClick={() => setShowConfirmWithPayment(true)}>
                      {isQuote ? 'Convertir en venta' : 'Confirmar'}
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    icon={XMarkIcon}
                    onClick={() => setConfirmDialog({ show: true, action: 'cancel' })}
                  >
                    {isQuote ? 'Anular' : 'Cancelar'}
                  </Button>
                  <Button
                    variant="danger"
                    icon={TrashIcon}
                    onClick={() => setConfirmDialog({ show: true, action: 'delete' })}
                  >
                    Eliminar
                  </Button>
                </>
              )}

              {!isQuote && ['pending', 'completed'].includes(sale.status) && sale.payment_status !== 'paid' && (
                <Button variant="primary" icon={CheckIcon} onClick={() => setShowConfirmWithPayment(true)}>
                  Registrar Pago
                </Button>
              )}
              {canConvertToInvoice && (
                <Button
                  variant="primary"
                  icon={FileText}
                  disabled={invoicingBusy}
                  onClick={() => setConfirmDialog({ show: true, action: 'convertToInvoice' })}
                >
                  {invoicingBusy ? 'Facturando...' : 'Facturar electrónicamente'}
                </Button>
              )}
              {!isQuote && ['pending', 'completed'].includes(sale.status) && sale.payment_status !== 'paid' && sale.customer_id && (
                <Button variant="secondary" onClick={() => setShowRetentions(true)}>
                  Retenciones
                </Button>
              )}

              {moreActionsItems.length > 0 && (
                <Dropdown
                  trigger={
                    <button
                      title="Más acciones"
                      className="inline-flex items-center justify-center w-9 h-9 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 rounded-lg transition-colors"
                    >
                      <EllipsisVerticalIcon className="w-5 h-5" />
                    </button>
                  }
                  items={moreActionsItems}
                />
              )}

              <button
                onClick={handleCopyLink}
                disabled={copyingLink}
                title="Copiar enlace público"
                className="inline-flex items-center gap-2 px-3 py-2 bg-gray-50 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed border border-gray-200 text-gray-700 text-sm font-semibold rounded-lg transition-colors"
              >
                <Link2 className="w-4 h-4" />
                {copyingLink ? 'Copiando...' : 'Copiar enlace'}
              </button>

              <button
                onClick={handleSendWhatsApp}
                disabled={sendingWA || !(currentSale?.customer?.phone || currentSale?.customer?.mobile)}
                title={!(currentSale?.customer?.phone || currentSale?.customer?.mobile) ? 'El cliente no tiene teléfono registrado' : 'Enviar por WhatsApp'}
                className="inline-flex items-center gap-2 px-3 py-2 bg-green-500 hover:bg-green-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition-colors"
              >
                <WhatsAppSvg />
                {sendingWA ? 'Enviando...' : 'WhatsApp'}
              </button>
            </div>
          </div>
        </div>

        {/* ── Banner de devoluciones ── */}
        {hasReturns && (
          <div className={`no-print rounded-xl border px-5 py-4 flex items-start gap-3 ${
            isFullyReturned
              ? 'bg-orange-50 border-orange-200'
              : 'bg-yellow-50 border-yellow-200'
          }`}>
            <AlertTriangle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isFullyReturned ? 'text-orange-500' : 'text-yellow-500'}`} />
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-semibold ${isFullyReturned ? 'text-orange-800' : 'text-yellow-800'}`}>
                {isFullyReturned ? 'Venta devuelta en su totalidad' : 'Esta venta tiene devoluciones registradas'}
              </p>
              <div className="mt-2 space-y-1">
                {approvedReturns.map(r => (
                  <div key={r.id} className="flex items-center gap-3 text-sm">
                    <span className={`font-mono font-medium ${isFullyReturned ? 'text-orange-700' : 'text-yellow-700'}`}>
                      {r.return_number}
                    </span>
                    <span className="text-gray-500">{formatDate(r.return_date)}</span>
                    <span className="text-gray-500">·</span>
                    <span className="text-gray-600">{REASON_LABELS[r.reason] || r.reason}</span>
                    <span className="ml-auto font-semibold text-gray-800">{formatCurrency(r.total_amount)}</span>
                  </div>
                ))}
              </div>
              {hasReturns && (
                <div className={`mt-2 pt-2 border-t flex justify-between text-sm font-semibold ${
                  isFullyReturned ? 'border-orange-200 text-orange-800' : 'border-yellow-200 text-yellow-800'
                }`}>
                  <span>Total devuelto</span>
                  <span>{formatCurrency(returnedTotal)}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Cotización: respuesta del cliente / venta generada desde una ── */}
        {isQuote && ['aprobada', 'parcial', 'rechazada'].includes(sale.quote_status) && sale.quote_responded_at && (
          <div className={`no-print rounded-xl border px-5 py-3 text-sm ${sale.quote_status === 'rechazada' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800'}`}>
            {sale.quote_status === 'rechazada' ? 'Rechazada' : sale.quote_status === 'parcial' ? 'Aprobada parcialmente' : 'Aprobada'} por{' '}
            <span className="font-semibold">{sale.quote_approved_by_name}</span>
            {sale.quote_approved_by_document ? ` (${sale.quote_approved_by_document})` : ''} el {formatDateTime(sale.quote_responded_at)}.
            {quoteApproved && sale.status === 'draft' && ' Ya puedes convertirla en remisión o factura.'}
          </div>
        )}
        {isQuote && sale.status === 'draft' && sale.quote_status === 'enviada' && (
          <div className="no-print rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm text-blue-900">
            Esperando la respuesta del cliente. Cuando la apruebe desde el enlace (o registres su aprobación), podrás convertirla en venta.
          </div>
        )}
        {!isQuote && sale.quote_number && (
          <div className="no-print rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm text-emerald-900">
            Venta generada desde la cotización <span className="font-mono font-semibold">{sale.quote_number}</span>
            {sale.quote_approved_by_name ? `, aprobada por ${sale.quote_approved_by_name}` : ''}.
          </div>
        )}

        {/* ── Facturación de remisiones: de dónde viene / dónde quedó ── */}
        {(isGroupedRemision || isInvoicedRemision) && (
          <div className="no-print rounded-xl border border-blue-200 bg-blue-50 px-5 py-4 text-sm text-blue-900">
            {isGroupedRemision && (
              <p>
                Esta remisión está incluida en la factura electrónica{' '}
                <Link to={`/sales/${sale.invoiced_in_sale_id}`} className="font-semibold underline">
                  {sale.consolidated_invoice?.sale_number || 'ver factura'}
                </Link>.
                Los pagos se siguen registrando aquí o desde la factura.
              </p>
            )}
            {isInvoicedRemision && !isConsolidated && (
              <p>Factura electrónica emitida desde la remisión <span className="font-mono font-semibold">{sale.remision_number}</span>.</p>
            )}
            {isConsolidated && (
              <>
                <p className="font-semibold">Factura que agrupa {sale.invoiced_remisiones?.length || 0} remisiones</p>
                <p className="text-xs text-blue-800 mt-0.5">
                  Pagos, cartera e inventario se llevan en cada remisión. Lo que registres aquí se reparte entre ellas: pagos y anticipos de la más antigua a la más reciente, retenciones en proporción al saldo de cada una.
                </p>
                <div className="mt-2 space-y-1">
                  {(sale.invoiced_remisiones || []).map((r) => (
                    <div key={r.id} className="flex items-center gap-3">
                      <Link to={`/sales/${r.id}`} className="font-mono font-medium underline">{r.sale_number}</Link>
                      <span className="text-blue-700">{formatDate(r.sale_date)}</span>
                      <span className="ml-auto">{formatCurrency(r.total_amount)}</span>
                      <span className="w-28 text-right">{getPaymentStatusBadge(r.payment_status)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {sale.document_type === 'remision' && sale.invoicing?.enabled && !sale.invoicing.eligible && sale.invoicing.reasons?.length > 0 && !isGroupedRemision && (
          <div className="no-print rounded-xl border border-gray-200 bg-gray-50 px-5 py-3 text-xs text-gray-600">
            No se puede facturar electrónicamente: {sale.invoicing.reasons.join('. ')}.
          </div>
        )}

        {/* ── Panel DIAN (facturas y notas crédito/débito): estado, CUFE, fechas, motivo de rechazo y acciones ──
            Antes solo salía en facturas: una nota rechazada no tenía botón Reenviar en ningún lado. */}
        {['factura', 'nota_credito', 'nota_debito'].includes(sale.document_type) && (
          <div className="no-print">
            <DianDetailPanel
              sale={sale}
              onUpdate={() => fetchSaleById(id)}
              onCustomerIncomplete={(data) =>
                setDianIncompleteModal({ customerId: data.customerId, missingFields: data.missingFields || [], paymentData: null })
              }
            />
          </div>
        )}

        {/* ── Eventos RADIAN (solo facturas con CUFE) ── */}
        {sale.document_type === 'factura' && sale.cufe && (
          <div className="no-print space-y-4">
            <SaleRadianPanel sale={sale} />
            {/* Circulación como título valor (036-046) oculta: exige participante RADIAN
                (SARLAFT + ISO). Pitbox solo ofrece 030-034 (ver backend/src/routes/radian.routes.js). */}
          </div>
        )}

        {/* ── Contenido imprimible ── */}
        <div className="print-content">
          <style>{`
            @media print {
              .print-header-only { display: block !important; margin-bottom: 24px; }
            }
            .print-header-only { display: none; }
          `}</style>
          <div className="print-header-only">
            <h1 className="text-2xl font-bold">{sale.sale_number}</h1>
            <p className="text-sm text-gray-600">
              {sale.document_type === 'remision'   ? 'Remisión · '   :
               sale.document_type === 'factura'    ? 'Factura · '    :
               sale.document_type === 'cotizacion' ? 'Cotización · ' : ''}
              Estado: {SALE_STATUS_LABELS[sale.status]?.label || sale.status}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* ── Columna principal ── */}
            <div className="lg:col-span-2 space-y-6">

              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-lg font-semibold mb-4">{isQuote ? 'Información de la Cotización' : 'Información de la Venta'}</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">{isQuote ? 'Fecha de emisión' : 'Fecha de Venta'}</p>
                    <p className="font-medium">{formatDate(sale.sale_date)}</p>
                  </div>
                  {isQuote ? (
                    <div>
                      <p className="text-sm text-gray-600">Válida hasta</p>
                      <p className="font-medium">{sale.quote_valid_until ? formatDate(dayOnly(sale.quote_valid_until)) : 'Sin vigencia definida'}</p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm text-gray-600">Método de Pago</p>
                      <p className="font-medium">{getPaymentMethodLabel(sale.payment_method)}</p>
                    </div>
                  )}
                  {sale.payment_form && (
                    <div>
                      <p className="text-sm text-gray-600">Forma de Pago</p>
                      <p className="font-medium">
                        {sale.payment_form === 'credito'
                          ? `Crédito${sale.due_date ? ` · vence ${formatDate(sale.due_date)}` : ''}`
                          : 'Contado'}
                      </p>
                    </div>
                  )}
                  {sale.delivery_date && (
                    <div>
                      <p className="text-sm text-gray-600">Fecha de Entrega</p>
                      <p className="font-medium">{formatDate(sale.delivery_date)}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-gray-600">Creado por</p>
                    <p className="font-medium">{sale.created_by_name || 'Sistema'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Vendedor</p>
                    {sellerEdit === null ? (
                      <p className="font-medium flex items-center gap-2">
                        <span>
                          {sale.seller
                            ? `${sale.seller.first_name || ''} ${sale.seller.last_name || ''}`.trim()
                            : (sale.created_by_name || 'Sin vendedor')}
                        </span>
                        {isManagement && !isQuote && sale.status !== 'draft' && (
                          <button
                            type="button"
                            onClick={() => startSellerEdit(sale.seller_id || sale.created_by)}
                            className="text-xs text-blue-600 hover:underline"
                          >
                            Cambiar
                          </button>
                        )}
                      </p>
                    ) : (
                      <div className="flex items-center gap-2 mt-1">
                        <select
                          value={sellerEdit}
                          onChange={(e) => setSellerEdit(e.target.value)}
                          className="border border-gray-300 rounded-lg px-2 py-1 text-sm"
                        >
                          <option value="">Quien registró la venta</option>
                          {sellerOptions.map((u) => (
                            <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>
                          ))}
                        </select>
                        <button type="button" disabled={sellerSaving} onClick={saveSeller}
                          className="text-xs px-2 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">
                          Guardar
                        </button>
                        <button type="button" onClick={() => setSellerEdit(null)} className="text-xs text-gray-600 hover:underline">
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {sale.notes && (
                  <div className="mt-4 pt-4 border-t">
                    <p className="text-sm text-gray-600">Observaciones</p>
                    <p className="mt-1 text-gray-900">{sale.notes}</p>
                  </div>
                )}
              </div>

              {/* Mapa de intervención — mismo componente que en OT, solo para
                  cotizaciones con tipo de vehículo definido y módulo Taller activo */}
              {canHaveDiagram && sale.vehicle_type && enabledModules?.includes('workshop') && (
                <DiagramMapEditor
                  entityType="sale"
                  entityId={sale.id}
                  vehicleType={sale.vehicle_type}
                  disabled={sale.status !== 'draft'}
                />
              )}

              {/* Productos */}
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-lg font-semibold mb-4">{isQuote ? 'Ítems cotizados' : 'Productos'}</h2>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Producto</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Cantidad</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Precio Unit.</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Desc.</th>
                        {!(hideRemisionTax && sale.document_type === 'remision') && (
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">IVA</th>
                        )}
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {groupDocumentItems(sale.items)
                        .flatMap(entry => (entry.type === 'line'
                          ? [entry.item]
                          : [{ comboHeader: entry }, ...entry.rows.map(r => r.item)]))
                        .map((item) => {
                        if (item.comboHeader) {
                          const combo = item.comboHeader;
                          return (
                            <tr key={`combo-${combo.groupId}`} className="bg-emerald-50">
                              <td className="px-4 py-2" colSpan={(hideRemisionTax && sale.document_type === 'remision') ? 4 : 5}>
                                <span className="text-sm font-semibold text-gray-900">Combo: {combo.name}</span>
                                {combo.quantity !== 1 && <span className="text-xs text-gray-500 ml-2">× {combo.quantity}</span>}
                                <span className="text-xs text-gray-500 ml-2">
                                  · En el documento: {combo.showBreakdown ? 'desglosado' : 'solo nombre y total'}
                                </span>
                              </td>
                              <td className="px-4 py-2 text-right text-sm font-semibold">{formatCurrency(combo.total)}</td>
                            </tr>
                          );
                        }
                        const rejected = item.approval_status === 'rechazado';
                        return (
                        <tr key={item.id} className={rejected ? 'opacity-50' : ''}>
                          <td className={`px-4 py-3 ${item.combo_group_id ? 'pl-8 border-l-4 border-emerald-200' : ''}`}>
                            <div className={`text-sm font-medium text-gray-900 ${rejected ? 'line-through' : ''}`}>{item.product_name}</div>
                            {rejected ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full mt-0.5">
                                Rechazado por el cliente
                              </span>
                            ) : item.item_type === 'free_line' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full mt-0.5">
                                <PencilIcon className="w-3 h-3" /> Línea libre · No mueve inventario
                              </span>
                            ) : (
                              <div className="text-xs text-gray-500">{item.product_sku}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right text-sm">{formatQuantity(item.quantity)}</td>
                          <td className="px-4 py-3 text-right text-sm">{formatCurrency(item.unit_price)}</td>
                          <td className="px-4 py-3 text-right text-sm text-red-600">
                            {item.discount_amount > 0 ? `-${formatCurrency(item.discount_amount)}` : '-'}
                          </td>
                          {!(hideRemisionTax && sale.document_type === 'remision') && (
                            <td className="px-4 py-3 text-right text-sm">
                              {parseFloat(item.tax_amount) > 0
                                ? formatCurrency(item.tax_amount)
                                : <span className="text-xs text-gray-500">{item.iva_status === 'excluido' ? 'Excluido' : 'Exento'}</span>}
                              {parseFloat(item.inc_amount) > 0 && (
                                <div className="text-xs text-gray-500">+ INC {Number(item.inc_rate)}%: {formatCurrency(item.inc_amount)}</div>
                              )}
                            </td>
                          )}
                          <td className="px-4 py-3 text-right text-sm font-semibold">{formatCurrency(item.total)}</td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {sale.items?.some(i => i.item_type === 'free_line') && (
                  <div className="no-print flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mt-4">
                    <svg className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                    </svg>
                    <div>
                      <p className="text-sm font-semibold text-amber-800">Esta venta contiene líneas libres</p>
                      <p className="text-xs text-amber-700 mt-0.5">
                        {sale.items.filter(i => i.item_type === 'free_line').length === 1
                          ? 'Una línea libre no descuenta stock del inventario. '
                          : `${sale.items.filter(i => i.item_type === 'free_line').length} líneas libres no descontaron stock del inventario. `}
                        Si se vendió un repuesto físico con línea libre, ajusta el inventario manualmente.
                      </p>
                    </div>
                  </div>
                )}

                {/* Totales */}
                <div className="mt-6 pt-6 border-t">
                  <div className="flex justify-end">
                    <div className="w-80 space-y-2">
                      {sale.aiu_enabled && (
                        <>
                          {[
                            ['Costo directo', sale.aiu_direct_amount],
                            [`Administración (${Number(sale.aiu_admin_pct)}%)`, sale.aiu_admin_amount],
                            [`Imprevistos (${Number(sale.aiu_unforeseen_pct)}%)`, sale.aiu_unforeseen_amount],
                            [`Utilidad (${Number(sale.aiu_profit_pct)}%)`, sale.aiu_profit_amount],
                          ].map(([label, value]) => (
                            <div key={label} className="flex justify-between text-sm">
                              <span className="text-gray-600">{label}:</span>
                              <span className="font-medium">{formatCurrency(value)}</span>
                            </div>
                          ))}
                        </>
                      )}
                      {!(hideRemisionTax && sale.document_type === 'remision') && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Subtotal:</span>
                          <span className="font-medium">{formatCurrency(grossSubtotal)}</span>
                        </div>
                      )}
                      {lineDiscounts > 0 && (
                        <div className="flex justify-between text-sm text-red-600">
                          <span>Descuento:</span>
                          <span>-{formatCurrency(lineDiscounts)}</span>
                        </div>
                      )}
                      {!(hideRemisionTax && sale.document_type === 'remision') && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">{sale.aiu_enabled ? 'IVA sobre la Utilidad:' : 'IVA:'}</span>
                          <span className="font-medium">{formatCurrency(ivaTotal)}</span>
                        </div>
                      )}
                      {/* Impuestos adicionales */}
                      {incTotal > 0 && !(hideRemisionTax && sale.document_type === 'remision') && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">INC (impoconsumo):</span>
                          <span className="font-medium">{formatCurrency(incTotal)}</span>
                        </div>
                      )}
                      {sale.items?.some(i => i.ica_amount > 0) && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">ICA:</span>
                          <span className="font-medium">{formatCurrency(sale.items.reduce((s, i) => s + parseFloat(i.ica_amount || 0), 0))}</span>
                        </div>
                      )}
                      {sale.global_discount_amount > 0 && (
                        <div className="flex justify-between text-sm text-red-600">
                          <span>Descuento global:</span>
                          <span>-{formatCurrency(sale.global_discount_amount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-xl font-bold border-t pt-2">
                        <span>{isQuote ? 'TOTAL COTIZADO:' : 'TOTAL:'}</span>
                        <span className="text-blue-600">{formatCurrency(sale.total_amount)}</span>
                      </div>
                      {/* Estimado con ítems pendientes de aprobación del cliente --
                          el TOTAL de arriba solo cuenta ítems 'aprobado' (ver
                          calcTotals en el backend). */}
                      {(() => {
                        const pendingValue = (sale.items || [])
                          .filter(i => i.approval_status === 'pendiente')
                          .reduce((s, i) => s + parseFloat(i.total || 0), 0);
                        if (pendingValue <= 0) return null;
                        const estimatedTotal = parseFloat(sale.total_amount || 0) + pendingValue;
                        return (
                          <div className="border-t border-dashed border-amber-200 pt-2">
                            <div className="flex justify-between text-sm font-medium text-amber-700">
                              <span>Estimado (con pendientes):</span>
                              <span>{formatCurrency(estimatedTotal)}</span>
                            </div>
                            <p className="text-xs text-amber-600/80 mt-0.5">
                              Incluye {formatCurrency(pendingValue)} en ítems que aún esperan aprobación del cliente — no se facturan hasta que se aprueben.
                            </p>
                          </div>
                        );
                      })()}
                      {/* Retenciones */}
                      {sale.total_retentions > 0 && (
                        <>
                          {sale.retefuente_amount > 0 && (
                            <div className="flex justify-between text-sm text-orange-600">
                              <span>ReteFuente ({sale.retefuente_rate}%):</span>
                              <span>-{formatCurrency(sale.retefuente_amount)}</span>
                            </div>
                          )}
                          {sale.reteiva_amount > 0 && (
                            <div className="flex justify-between text-sm text-orange-600">
                              <span>ReteIVA ({sale.reteiva_rate}%):</span>
                              <span>-{formatCurrency(sale.reteiva_amount)}</span>
                            </div>
                          )}
                          {sale.reteica_amount > 0 && (
                            <div className="flex justify-between text-sm text-orange-600">
                              <span>ReteICA ({sale.reteica_rate}‰):</span>
                              <span>-{formatCurrency(sale.reteica_amount)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-lg font-bold text-green-700 border-t pt-2">
                            <span>Neto a pagar:</span>
                            <span>{formatCurrency(sale.total_amount - sale.total_retentions)}</span>
                          </div>
                        </>
                      )}

                      {/* Devuelto */}
                      {hasReturns && (
                        <div className="flex justify-between text-sm text-orange-600 font-medium">
                          <span>Devuelto:</span>
                          <span>-{formatCurrency(returnedTotal)}</span>
                        </div>
                      )}

                      {!isQuote && (
                      <div className="border-t pt-2 space-y-1.5 mt-1">
                        {sale.paid_amount > 0 && (
                          <div className="flex justify-between text-sm text-green-600">
                            <span>Pagado:</span>
                            <span className="font-medium">{formatCurrency(sale.paid_amount)}</span>
                          </div>
                        )}
                        {parseFloat(sale.returned_amount || 0) > 0 && (
                          <div className="flex justify-between text-sm text-gray-600">
                            <span>Descontado por devoluciones:</span>
                            <span className="font-medium">{formatCurrency(sale.returned_amount)}</span>
                          </div>
                        )}
                        {sale.payment_status !== 'paid' && (
                          <div className="flex justify-between text-sm text-orange-600">
                            <span>Saldo pendiente:</span>
                            <span className="font-medium">{formatCurrency(saleBalance(sale))}</span>
                          </div>
                        )}
                        {sale.payment_status === 'paid' && (
                          <div className="flex justify-between text-sm text-green-600">
                            <span className="font-semibold">Completamente Pagada ✓</span>
                          </div>
                        )}
                        {sale.paid_amount > 0 && (
                          <button
                            onClick={() => openPaymentReceipt(sale.payment_history ? sale.payment_history.length - 1 : -1)}
                            className="mt-1 w-full flex items-center justify-center gap-1.5 text-xs text-blue-600 border border-blue-200 rounded-lg px-3 py-1.5 hover:bg-blue-50 transition"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                            </svg>
                            Imprimir recibo de pago
                          </button>
                        )}
                      </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Historial de Pagos */}
              {sale.payment_history && sale.payment_history.length > 0 && (
                <div className="bg-white rounded-lg shadow p-6">
                  <h2 className="text-lg font-semibold mb-4">Historial de Pagos</h2>
                  <div className="space-y-3">
                    {sale.payment_history.map((payment, index) => (
                      <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <ClockIcon className="h-4 w-4 text-gray-400" />
                            <span className="text-sm font-medium text-gray-900">{formatDateTime(payment.date)}</span>
                          </div>
                          <div className="mt-1 text-xs text-gray-600">
                            Método: {payment.method || 'Efectivo'}
                            {payment.notes && ` • ${payment.notes}`}
                          </div>
                        </div>
                        <div className="text-right flex flex-col items-end gap-1.5">
                          <div className="text-lg font-bold text-green-600">{formatCurrency(payment.amount)}</div>
                          <button
                            onClick={() => openPaymentReceipt(index)}
                            className="no-print flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 border border-blue-200 rounded-md px-2 py-0.5 hover:bg-blue-50 transition"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                            </svg>
                            Recibo
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ── Sidebar ── */}
            <div className="space-y-6">
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-start mb-4">
                  <h2 className="text-lg font-semibold">Cliente</h2>
                  {sale.customer_id && (
                    <button type="button" onClick={() => setViewingCustomer(true)}
                      className="no-print text-sm text-blue-600 hover:text-blue-700" title="Consultar y editar los datos del cliente">
                      Ver ficha
                    </button>
                  )}
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-gray-600">Nombre</p>
                    <p className="font-medium">{sale.customer_name}</p>
                  </div>
                  {sale.customer_tax_id && (
                    <div>
                      <p className="text-sm text-gray-600">NIT / Cédula</p>
                      <p className="font-medium">{sale.customer_tax_id}</p>
                    </div>
                  )}
                  {sale.customer_phone && (
                    <div>
                      <p className="text-sm text-gray-600">Teléfono</p>
                      <p className="font-medium">{sale.customer_phone}</p>
                    </div>
                  )}
                  {sale.customer_email && (
                    <div>
                      <p className="text-sm text-gray-600">Email</p>
                      <p className="font-medium">{sale.customer_email}</p>
                    </div>
                  )}
                  {sale.customer_address && (
                    <div>
                      <p className="text-sm text-gray-600">Dirección</p>
                      <p className="font-medium">{sale.customer_address}</p>
                    </div>
                  )}
                </div>
              </div>

              {(sale.status === 'pending' || sale.status === 'completed') && (
                <div className="no-print bg-white rounded-lg shadow p-6">
                  <h2 className="text-lg font-semibold mb-4">Movimientos de Inventario</h2>
                  {saleMovements.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-4">No hay movimientos registrados</p>
                  ) : (
                    <div className="space-y-3">
                      {saleMovements.map((mov) => (
                        <div key={mov.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                          <div className={`mt-0.5 w-2.5 h-2.5 rounded-full flex-shrink-0 ${mov.movement_type === 'entrada' ? 'bg-green-500' : 'bg-red-500'}`} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-mono text-gray-500">{mov.movement_number}</span>
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${mov.movement_type === 'entrada' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                {mov.movement_type === 'entrada' ? 'Entrada' : 'Salida'}
                              </span>
                            </div>
                            <p className="text-sm text-gray-800 mt-0.5 truncate">{mov.product?.name || mov.notes}</p>
                            <div className="flex items-center justify-between mt-1">
                              <span className="text-xs text-gray-500">Cantidad: {mov.quantity}</span>
                              <span className="text-xs text-gray-500">{mov.previous_stock} → {mov.new_stock}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="no-print bg-white rounded-lg shadow p-6">
                <h2 className="text-lg font-semibold mb-4">Historial</h2>
                <div className="space-y-4">
                  <div className="flex">
                    <div className="flex-shrink-0 w-2 h-2 mt-2 bg-blue-500 rounded-full" />
                    <div className="ml-4">
                      <p className="text-sm font-medium">{isQuote ? 'Cotización creada' : 'Venta creada'}</p>
                      <p className="text-xs text-gray-600">{formatDateTime(sale.created_at)}</p>
                    </div>
                  </div>
                  {(isQuote || sale.quote_number) && sale.quote_responded_at && (
                    <div className="flex">
                      <div className={`flex-shrink-0 w-2 h-2 mt-2 rounded-full ${sale.quote_status === 'rechazada' ? 'bg-red-500' : 'bg-green-500'}`} />
                      <div className="ml-4">
                        <p className="text-sm font-medium">{sale.quote_status === 'rechazada' ? 'Cotización rechazada' : 'Cotización aprobada'}</p>
                        <p className="text-xs text-gray-600">{formatDateTime(sale.quote_responded_at)}</p>
                      </div>
                    </div>
                  )}
                  {sale.status === 'pending' && (
                    <div className="flex">
                      <div className="flex-shrink-0 w-2 h-2 mt-2 bg-green-500 rounded-full" />
                      <div className="ml-4">
                        <p className="text-sm font-medium">Venta confirmada</p>
                        <p className="text-xs text-gray-600">Inventario actualizado</p>
                      </div>
                    </div>
                  )}
                  {sale.status === 'completed' && (
                    <div className="flex">
                      <div className="flex-shrink-0 w-2 h-2 mt-2 bg-purple-500 rounded-full" />
                      <div className="ml-4">
                        <p className="text-sm font-medium">Mercancía entregada</p>
                        <p className="text-xs text-gray-600">{formatDate(sale.delivery_date)}</p>
                      </div>
                    </div>
                  )}
                  {sale.status === 'cancelled' && (
                    <div className="flex">
                      <div className="flex-shrink-0 w-2 h-2 mt-2 bg-red-500 rounded-full" />
                      <div className="ml-4">
                        <p className="text-sm font-medium">Venta cancelada</p>
                        <p className="text-xs text-gray-600">{formatDateTime(sale.updated_at)}</p>
                      </div>
                    </div>
                  )}
                  {/* Devoluciones en el historial */}
                  {approvedReturns.map(r => (
                    <div key={r.id} className="flex">
                      <div className="flex-shrink-0 w-2 h-2 mt-2 bg-orange-400 rounded-full" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-orange-700">Devolución registrada</p>
                        <p className="text-xs text-gray-600">
                          {r.return_number} · {formatCurrency(r.total_amount)}
                        </p>
                        <p className="text-xs text-gray-500">{formatDate(r.return_date)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Errores de stock con alternativas ── */}
        {stockErrors.length > 0 && (
          <div className="no-print bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-amber-800">
                Stock insuficiente en {stockErrors.length} ítem(s)
              </h3>
              <button onClick={() => setStockErrors([])} className="text-amber-600 hover:text-amber-800 text-sm">✕ Cerrar</button>
            </div>
            {stockErrors.map((err, idx) => (
              <div key={idx} className="bg-white border border-amber-200 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{err.name}</p>
                    <p className="text-xs text-gray-500">{err.sku} · Disponible: <span className="text-red-600 font-medium">{err.available_stock}</span> · Solicitado: {err.requested}</p>
                  </div>
                </div>
                {err.alternatives && err.alternatives.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-green-700">Equivalentes disponibles:</p>
                    {err.alternatives.map(alt => (
                      <div key={alt.product_id} className="flex items-center justify-between p-2 bg-green-50 border border-green-200 rounded-lg">
                        <div>
                          <p className="text-sm text-gray-900">{alt.name}</p>
                          <p className="text-xs text-gray-500">{alt.sku} · Stock: <span className="text-green-600 font-medium">{alt.available_stock}</span></p>
                        </div>
                        <span className="text-xs font-medium text-green-700">{formatCurrency(alt.sale_price)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 mt-1">No hay equivalentes con stock disponible</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Modales ── */}
        <div className="no-print">
          {showRetentions && (
            <RegisterRetentionsModal sale={sale} onClose={() => setShowRetentions(false)} onSaved={() => fetchSaleById(id)} />
          )}
          <ConfirmSaleWithPaymentModal
            isOpen={showConfirmWithPayment}
            onClose={() => setShowConfirmWithPayment(false)}
            onConfirm={handleConfirmWithPayment}
            mode={sale.status === 'draft' ? 'confirm' : 'payment'}
            saleTotal={Math.max(0, (sale?.total_amount || 0) - (sale?.paid_amount || 0) - (parseFloat(sale?.returned_amount) || 0))}
            currentDocType={isQuote ? null : sale?.document_type}
            loading={confirmingPayment}
            customerId={enabledModules?.includes('receivables') ? sale?.customer_id : null}
            canCreateAdvance={!!sale?.customer_id && !!enabledModules?.includes('receivables')}
            allowCredit={String(sale?.customer_tax_id || '').trim() !== '222222222222' && !!sale?.customer_id}
          />

          <CustomerQuickViewModal
            isOpen={viewingCustomer && !!sale?.customer_id}
            customerId={sale?.customer_id}
            onClose={() => setViewingCustomer(false)}
            onUpdated={() => fetchSaleById(id)}
          />
          <PendingBillingNotice
            open={!!pendingNotice}
            others={pendingNotice?.others || []}
            openOrders={pendingNotice?.open || []}
            customerName={sale?.customer_name}
            onClose={() => setPendingNotice(null)}
            choices={[
              pendingNotice?.others?.length > 0 && { key: 'group', primary: true, label: 'Facturar junto con las demás', description: 'Se confirma como remisión y eliges qué va en una sola factura.' },
              pendingNotice?.open?.length > 0 && { key: 'hold', primary: !pendingNotice?.others?.length, label: 'Esperar y facturar después', description: 'La venta queda en borrador, sin confirmar, hasta que las OT estén listas.' },
              pendingNotice?.paymentData?.document_type === 'factura'
                ? { key: 'single', label: 'Facturar solo esta venta', description: 'Emite la factura de esta venta ahora.' }
                : { key: 'single', label: 'Confirmar solo la remisión', description: 'Podrás agruparla después con las demás (solo dentro de este mes).' },
              pendingNotice?.paymentData?.document_type === 'factura' && { key: 'wait', label: 'Confirmar como remisión y facturar después', description: 'Queda pendiente para agruparla luego (solo dentro de este mes).' },
            ].filter(Boolean)}
            onChoose={handlePendingChoice}
          />
          <PendingBillingModal
            open={groupBilling}
            customerId={sale?.customer_id}
            preselect={{ saleIds: [id] }}
            selectAllEligible
            onClose={() => setGroupBilling(false)}
            onBilled={(result) => { setGroupBilling(false); navigate(`/sales/${result.sale_id}`); }}
          />

          <ConfirmDialog
            open={confirmDialog.show && confirmDialog.action === 'cancel'}
            onCancel={() => setConfirmDialog({ show: false, action: null })}
            onConfirm={handleCancel}
            title={isQuote ? 'Anular cotización' : 'Cancelar borrador'}
            message={isQuote ? '¿Anular esta cotización? Quedará en el listado como cancelada y no se podrá convertir en venta.' : '¿Cancelar este borrador? Quedará en el historial como venta cancelada.'}
            confirmText={isQuote ? 'Anular cotización' : 'Cancelar borrador'}
            confirmVariant="danger"
          />

          <ConfirmDialog
            open={confirmDialog.show && confirmDialog.action === 'delete'}
            onCancel={() => setConfirmDialog({ show: false, action: null })}
            onConfirm={handleDelete}
            title={isQuote ? 'Eliminar cotización' : 'Eliminar borrador'}
            message={`¿Eliminar ${isQuote ? 'la cotización' : 'el borrador'} ${sale.sale_number}? Se borrará definitivamente y no se puede recuperar.`}
            confirmText="Eliminar"
            confirmVariant="danger"
          />

          <ConfirmDialog
            open={confirmDialog.show && confirmDialog.action === 'approveQuote'}
            onCancel={() => setConfirmDialog({ show: false, action: null })}
            onConfirm={() => handleSetQuoteStatus('aprobada')}
            title="Registrar aprobación"
            message={`¿El cliente aprobó la cotización ${sale.sale_number}? Se aprueban todos los ítems que no haya rechazado y quedará lista para convertirla en venta.`}
            confirmText="Sí, la aprobó"
          />

          <ConfirmDialog
            open={confirmDialog.show && confirmDialog.action === 'rejectQuote'}
            onCancel={() => setConfirmDialog({ show: false, action: null })}
            onConfirm={() => handleSetQuoteStatus('rechazada')}
            title="Registrar rechazo"
            message={`¿El cliente rechazó la cotización ${sale.sale_number}? Ya no se podrá convertir en venta.`}
            confirmText="Sí, la rechazó"
            confirmVariant="danger"
          />

          <ConfirmDialog
            open={confirmDialog.show && confirmDialog.action === 'convertToInvoice'}
            onCancel={() => setConfirmDialog({ show: false, action: null })}
            onConfirm={handleConvertToInvoice}
            title="Facturar electrónicamente"
            message={`La remisión ${sale.sale_number} se convertirá en factura electrónica con un nuevo consecutivo y se enviará a la DIAN. Los pagos, el inventario y la contabilidad no cambian.`}
            confirmText="Facturar"
          />

          <ConfirmDialog
            open={confirmDialog.show && confirmDialog.action === 'annulConsolidated'}
            onCancel={() => setConfirmDialog({ show: false, action: null })}
            onConfirm={handleAnnulConsolidated}
            title="Anular factura agrupada"
            message={`Se enviará a la DIAN una nota crédito que anula la factura ${sale.sale_number}. Cuando la acepte, las remisiones quedarán libres para facturarlas de nuevo. Pagos, inventario y contabilidad de las remisiones no cambian; si hubo una devolución real, anula después cada remisión.`}
            confirmText="Anular factura"
            confirmVariant="danger"
          />

          <ConfirmDialog
            open={confirmDialog.show && confirmDialog.action === 'revertInvoicing'}
            onCancel={() => setConfirmDialog({ show: false, action: null })}
            onConfirm={handleRevertInvoicing}
            title={isConsolidated ? 'Revertir agrupación' : 'Volver a remisión'}
            message={isConsolidated
              ? 'La factura (rechazada por la DIAN) se cancelará y sus remisiones quedarán libres para facturarlas de nuevo.'
              : `La factura (rechazada por la DIAN) volverá a ser la remisión ${sale.remision_number}.`}
            confirmText="Revertir"
            confirmVariant="danger"
          />

          <VoidSaleModal
            isOpen={showVoidModal}
            onClose={() => setShowVoidModal(false)}
            sale={sale}
            onSuccess={() => {
              setShowVoidModal(false);
              fetchSaleById(id);
            }}
          />

          <CreditDebitNoteModal
            isOpen={showNoteModal !== null}
            onClose={() => setShowNoteModal(null)}
            sale={sale}
            type={showNoteModal || 'credit'}
            onSuccess={() => {
              setShowNoteModal(null);
              fetchSaleById(id);
            }}
          />

          <ConvertQuoteToWorkOrderModal
            isOpen={showConvertModal}
            onClose={() => setShowConvertModal(false)}
            sale={sale}
            onSuccess={(workOrder) => {
              setShowConvertModal(false);
              navigate(`/workshop/work-orders/${workOrder.id}`);
            }}
          />

          <CompleteCustomerDianModal
            open={!!dianIncompleteModal}
            customerId={dianIncompleteModal?.customerId}
            missingFields={dianIncompleteModal?.missingFields || []}
            onClose={() => setDianIncompleteModal(null)}
            onCompleted={() => {
              const { paymentData, retryInvoicing } = dianIncompleteModal || {};
              setDianIncompleteModal(null);
              if (paymentData) handleConfirmWithPayment(paymentData, { skipPendingCheck: true });
              else if (retryInvoicing) handleConvertToInvoice();
            }}
          />
          <AttachmentsPanel entityType="sale" entityId={currentSale.id} title="Adjuntos de la venta" />
        </div>
      </div>
    </Layout>
  );
}

function WhatsAppSvg() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
    </svg>
  );
}