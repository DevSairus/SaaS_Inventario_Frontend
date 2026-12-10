// frontend/src/pages/finance/CashSessionsPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { cashSessionsAPI } from '../../api/cashSessions';
import { usersAPI } from '../../api/users';
import { formatCurrency, toLocalDateString } from '../../utils/formatters';
import NumericInput from '../../components/inputs/NumericInput';
import useBranchStore from '../../store/branchStore';
import Layout from '../../components/layout/Layout';
import Pagination from '../../components/common/Pagination';
import usePaginatedList from '../../hooks/usePaginatedList';
import {
  LockOpenIcon,
  LockClosedIcon,
  ExclamationTriangleIcon,
  PrinterIcon,
  DocumentChartBarIcon,
} from '@heroicons/react/24/outline';
import useAuthStore from '../../store/authStore';
import { getPosSettings, printPosDocument } from '../../utils/posPrinting';
import CashMethodReportModal from '../../components/finance/CashMethodReportModal';

const METHODS = [
  { key: 'efectivo', label: 'Efectivo' },
  { key: 'tarjeta', label: 'Tarjeta' },
  { key: 'transferencia', label: 'Transferencia' },
  { key: 'otro', label: 'Otro' },
];

const emptyAmounts = { efectivo: 0, tarjeta: 0, transferencia: 0, otro: 0 };

const SOURCE_LABELS = {
  sale: 'Venta',
  work_order: 'OT (sin facturar)',
  purchase: 'Compra',
  expense: 'Gasto',
  // Mismas fuentes que buildCashFlow() (cashflow.controller.js), que también
  // alimenta el cuadre de la sesión.
  customer_advance: 'Anticipo recibido',
  customer_advance_refund: 'Devolución de anticipo',
  customer_return_refund: 'Reintegro por devolución',
  supplier_return_refund: 'Reintegro de proveedor',
  customer_return_reversal: 'Reversión de devolución (cliente)',
  supplier_return_reversal: 'Reversión de devolución (proveedor)',
  opening_receivable: 'Abono a saldo inicial',
  opening_payable: 'Pago de saldo inicial',
};

// Lista de movimientos que componen el cuadre de una sesión — drill-down
// reutilizado tanto en el modal de cierre como en el detalle del historial.
const PaymentsList = ({ transactions, loading }) => {
  if (loading) {
    return <div className="text-center py-6 text-gray-400 text-sm">Cargando movimientos...</div>;
  }
  if (!transactions || transactions.length === 0) {
    return <div className="text-center py-6 text-gray-400 text-sm">Sin movimientos registrados</div>;
  }
  // Entradas primero y salidas después, cada grupo de mayor a menor.
  const sorted = [...transactions].sort((a, b) => (a.direction === b.direction
    ? Number(b.amount || 0) - Number(a.amount || 0)
    : a.direction === 'in' ? -1 : 1));
  const totalIn = transactions.filter(t => t.direction === 'in').reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalOut = transactions.filter(t => t.direction !== 'in').reduce((s, t) => s + Number(t.amount || 0), 0);
  const outCount = transactions.filter(t => t.direction !== 'in').length;
  return (
    <div className="space-y-2">
    <div className="grid grid-cols-3 gap-2 text-sm">
      <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2">
        <div className="text-xs text-green-700">Entradas ({transactions.length - outCount})</div>
        <div className="font-semibold text-green-800">+{formatCurrency(totalIn)}</div>
      </div>
      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
        <div className="text-xs text-red-700">Salidas ({outCount})</div>
        <div className="font-semibold text-red-700">-{formatCurrency(totalOut)}</div>
      </div>
      <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
        <div className="text-xs text-gray-600">Neto</div>
        <div className="font-semibold text-gray-800">{totalIn - totalOut < 0 ? '-' : ''}{formatCurrency(Math.abs(totalIn - totalOut))}</div>
      </div>
    </div>
    <div className="overflow-x-auto border border-gray-200 rounded-lg">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50">
          <tr>
            {['Origen', 'Referencia', 'Detalle', 'Método', 'Monto'].map(h => (
              <th key={h} className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {sorted.map((t, idx) => (
            <tr key={idx}>
              <td className="px-3 py-2 text-gray-600 whitespace-nowrap">{SOURCE_LABELS[t.source] || t.source}</td>
              <td className="px-3 py-2 text-gray-600 whitespace-nowrap">{t.reference}</td>
              <td className="px-3 py-2 text-gray-600">{t.detail}</td>
              <td className="px-3 py-2 text-gray-600 whitespace-nowrap capitalize">{t.bucket || t.method}</td>
              <td className={`px-3 py-2 font-medium whitespace-nowrap ${t.direction === 'in' ? 'text-green-700' : 'text-red-600'}`}>
                {t.direction === 'in' ? '+' : '-'}{formatCurrency(t.amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </div>
  );
};

// Cuadre por medio de pago (entradas, salidas, esperado) y resumen de
// documentos del turno: ventas y compras por medio y lo que quedó a crédito.
const METHOD_COLS = [['efectivo', 'Efectivo'], ['tarjeta', 'Tarjeta'], ['transferencia', 'Transf.'], ['otro', 'Otros']];
const DOC_ROWS = [
  ['sales', 'Ventas del turno', 'A crédito'],
  ['collections', 'Abonos de cartera', null],
  ['purchases', 'Compras del turno', 'Por pagar'],
  ['supplier_payments', 'Pagos de compras anteriores', null],
  ['expenses', 'Gastos del turno', 'Por pagar'],
  ['expense_payments', 'Pagos de gastos anteriores', null],
];
const SessionReport = ({ byMethod, report }) => {
  if (!byMethod && !report) return null;
  const th = 'px-2 py-1.5 text-right text-xs font-medium text-gray-500 uppercase whitespace-nowrap';
  const td = 'px-2 py-1.5 text-right whitespace-nowrap';
  const money = (v) => (Math.abs(Number(v || 0)) >= 0.5 ? formatCurrency(v) : '—');
  const rows = report ? DOC_ROWS.filter(([key]) => report[key]?.count > 0) : [];
  return (
    <div className="space-y-3">
      {byMethod && (
        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase">Medio</th>
                <th className={th}>Entradas</th><th className={th}>Salidas</th><th className={th}>Esperado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {METHOD_COLS.map(([key, label]) => {
                const m = byMethod[key] || {};
                if (!m.in && !m.out && !m.expected) return null;
                return (
                  <tr key={key}>
                    <td className="px-2 py-1.5 text-gray-700">{label === 'Transf.' ? 'Transferencia' : label}</td>
                    <td className={`${td} text-green-700`}>{money(m.in)}</td>
                    <td
                      className={`${td} ${key === 'efectivo' ? 'text-red-600' : 'text-gray-400'}`}
                      title={key === 'efectivo' ? '' : 'Pagos por este medio: se registran pero no restan del cuadre de caja'}
                    >
                      {Number(m.out) ? (key === 'efectivo' ? `-${formatCurrency(m.out)}` : `${formatCurrency(m.out)}*`) : '—'}
                    </td>
                    <td className={`${td} font-semibold text-gray-900`}>{formatCurrency(m.expected)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {METHOD_COLS.some(([k]) => k !== 'efectivo' && Number(byMethod[k]?.out)) && (
            <p className="px-2 py-1.5 text-xs text-gray-500 border-t border-gray-100">
              * Pagos por tarjeta o transferencia: quedan registrados, pero solo las salidas en efectivo restan del esperado.
            </p>
          )}
        </div>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase">Documentos</th>
                <th className={th}>Total</th>
                {METHOD_COLS.map(([k, l]) => <th key={k} className={th}>{l}</th>)}
                <th className={th} title="Anticipos aplicados, retenciones y saldos a favor: no mueven dinero de la caja">Otros conceptos</th>
                <th className={th}>Crédito</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map(([key, label, creditLabel]) => {
                const b = report[key];
                const bm = b.by_method || {};
                const other = Number(bm.anticipo || 0) + Number(bm.retenciones || 0) + Number(bm.saldo_a_favor || 0) + Number(b.retentions || 0);
                return (
                  <tr key={key}>
                    <td className="px-2 py-1.5 text-gray-700 whitespace-nowrap">{label} <span className="text-gray-400">({b.count})</span></td>
                    <td className={`${td} font-medium`}>{formatCurrency(b.total)}</td>
                    {METHOD_COLS.map(([k]) => <td key={k} className={td}>{money(bm[k])}</td>)}
                    <td className={td}>{money(other)}</td>
                    <td className={`${td} ${b.credit ? 'text-amber-700 font-medium' : ''}`} title={creditLabel || ''}>{creditLabel ? money(b.credit) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="px-2 py-1.5 text-xs text-gray-500 border-t border-gray-100">
            Por medio: lo recibido o pagado en esta caja. Crédito: lo que quedó por cobrar (ventas) o por pagar (compras y gastos, neto de retenciones).
          </p>
        </div>
      )}
    </div>
  );
};

const CashSessionsPage = () => {
  const { branches, activeBranchId, fetchBranches, loaded: branchesLoaded } = useBranchStore();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [currentSession, setCurrentSession] = useState(null);

  // Modal de apertura
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingNotes, setOpeningNotes] = useState('');
  const [savingOpen, setSavingOpen] = useState(false);

  // Modal de cierre
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [summary, setSummary] = useState(null);
  const [closePayments, setClosePayments] = useState([]);
  const [closeReport, setCloseReport] = useState(null);
  const [counted, setCounted] = useState(emptyAmounts);
  const [closingNotes, setClosingNotes] = useState('');
  const [savingClose, setSavingClose] = useState(false);
  // Faltante al cerrar: pérdida del negocio o a cargo de un empleado.
  const [shortageTreatment, setShortageTreatment] = useState('loss');
  const [shortageUserId, setShortageUserId] = useState('');
  const [staff, setStaff] = useState([]);
  // Corrección posterior del faltante (dinero encontrado / empleado repone).
  const [adjustModal, setAdjustModal] = useState(null);
  const [savingAdjust, setSavingAdjust] = useState(false);

  // Modal de detalle de pagos (historial de cajas ya cerradas)
  const [detailModal, setDetailModal] = useState({ open: false, loading: false, transactions: [] });
  // Informe por medio de pago (id de la caja)
  const [methodReportId, setMethodReportId] = useState(null);

  const activeBranch = branches.find(b => b.id === activeBranchId);

  useEffect(() => {
    if (!branchesLoaded) fetchBranches();
  }, [branchesLoaded, fetchBranches]);

  // Historial paginado en servidor (una sesión por día y sede: crece sin fin).
  const historyList = usePaginatedList(
    (params, opts) => cashSessionsAPI.list(params, opts),
    {
      filters: { branch_id: activeBranchId },
      enabled: !!activeBranchId,
      onError: () => toast.error('Error cargando el historial de cajas'),
    },
  );
  const history = historyList.rows;
  const reloadHistory = historyList.reload;

  const loadData = useCallback(async () => {
    if (!activeBranchId) return;
    try {
      setLoading(true);
      setLoadError(null);
      const currentRes = await cashSessionsAPI.getCurrent(activeBranchId);
      setCurrentSession(currentRes.data.data);
      reloadHistory();
    } catch (error) {
      setLoadError(error.response?.data?.message || 'Error cargando la información de caja');
    } finally {
      setLoading(false);
    }
  }, [activeBranchId]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleOpen = async () => {
    if (openingAmount === '' || isNaN(parseFloat(openingAmount)) || parseFloat(openingAmount) < 0) {
      toast.error('Ingresa una base de apertura válida');
      return;
    }
    try {
      setSavingOpen(true);
      await cashSessionsAPI.open({
        branch_id: activeBranchId,
        session_date: toLocalDateString(),
        opening_amount: parseFloat(openingAmount),
        notes: openingNotes || null,
      });
      toast.success('Caja abierta');
      setShowOpenModal(false);
      setOpeningAmount('');
      setOpeningNotes('');
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error abriendo la caja');
    } finally {
      setSavingOpen(false);
    }
  };

  const openCloseModal = async () => {
    if (!currentSession) return;
    setShowCloseModal(true);
    setCounted(emptyAmounts);
    setClosingNotes('');
    setClosePayments([]);
    setCloseReport(null);
    try {
      const [summaryRes, paymentsRes] = await Promise.all([
        cashSessionsAPI.getSummary(currentSession.id),
        cashSessionsAPI.getPayments(currentSession.id),
      ]);
      setSummary(summaryRes.data.data);
      setClosePayments(paymentsRes.data.data?.transactions || []);
      setCloseReport({ byMethod: paymentsRes.data.data?.by_method, report: paymentsRes.data.data?.report });
    } catch (error) {
      toast.error('Error calculando el cuadre esperado');
      setShowCloseModal(false);
    }
  };

  const openDetailModal = async (sessionId) => {
    setDetailModal({ open: true, loading: true, transactions: [] });
    try {
      const res = await cashSessionsAPI.getPayments(sessionId);
      setDetailModal({ open: true, loading: false, transactions: res.data.data?.transactions || [], byMethod: res.data.data?.by_method, report: res.data.data?.report });
    } catch (error) {
      toast.error('Error cargando el detalle de la caja');
      setDetailModal({ open: false, loading: false, transactions: [] });
    }
  };

  // Tirilla POS: arqueo (caja abierta) o cierre (caja cerrada).
  const tenantId = useAuthStore((s) => s.user?.tenant_id);
  // Corregir un faltante: mismo permiso que la ruta del backend.
  const canAdjust = ['admin', 'manager', 'accountant', 'accounting_assistant', 'super_admin'].includes(useAuthStore.getState().user?.role);
  const posEnabled = getPosSettings(tenantId).enabled;
  const printSessionTicket = async (sessionId, opts = {}) => {
    try {
      await printPosDocument('cash_session', sessionId, { tenantId, ...opts });
    } catch {
      toast.error('No se pudo imprimir la tirilla de la caja');
    }
  };

  const handleClose = async () => {
    try {
      setSavingClose(true);
      const sessionId = currentSession.id;
      await cashSessionsAPI.close(sessionId, {
        counted_amounts: counted,
        notes: closingNotes || null,
        ...(totalShortageNow > 0 ? {
          shortage_treatment: shortageTreatment,
          shortage_user_id: shortageTreatment === 'employee' ? (shortageUserId || currentSession.opener?.id || null) : null,
        } : {}),
      });
      toast.success('Caja cerrada');
      setShowCloseModal(false);
      loadData();
      printSessionTicket(sessionId, { auto: true });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error cerrando la caja');
    } finally {
      setSavingClose(false);
    }
  };

  const totalCounted = METHODS.reduce((sum, m) => sum + (parseFloat(counted[m.key]) || 0), 0);
  const totalExpected = summary
    ? METHODS.reduce((sum, m) => sum + (summary.expected_amounts?.[m.key] || 0), 0)
    : 0;
  const totalDiff = totalCounted - totalExpected;
  // Faltante del cierre en curso (suma de los métodos que quedan cortos).
  const totalShortageNow = summary
    ? METHODS.reduce((sum, m) => {
      const d = (parseFloat(counted[m.key]) || 0) - (summary.expected_amounts?.[m.key] || 0);
      return sum + (d < -0.009 ? -d : 0);
    }, 0)
    : 0;

  // Empleados para cargar el faltante (si el rol no puede listar usuarios,
  // queda solo quien abrió la caja).
  useEffect(() => {
    if (!showCloseModal || staff.length) return;
    usersAPI.getAll({ limit: 200, is_active: true })
      .then((r) => {
        const list = r?.data?.users || r?.data || r?.users || [];
        setStaff(Array.isArray(list) ? list : []);
      })
      .catch(() => setStaff([]));
  }, [showCloseModal]); // eslint-disable-line react-hooks/exhaustive-deps

  const sessionShortage = (s) => METHODS.reduce((sum, m) => sum + (Number(s.differences?.[m.key]) < 0 ? -Number(s.differences[m.key]) : 0), 0);
  const sessionOutstanding = (s) => Math.max(sessionShortage(s) - (s.adjustments || []).reduce((a, x) => a + Number(x.amount || 0), 0), 0);

  const handleAdjust = async () => {
    const amount = parseFloat(adjustModal.amount);
    if (!(amount > 0)) { toast.error('Indica el valor'); return; }
    try {
      setSavingAdjust(true);
      const res = await cashSessionsAPI.addAdjustment(adjustModal.session.id, {
        type: adjustModal.type, amount, method: adjustModal.method, notes: adjustModal.notes || null,
      });
      toast.success(res.data?.message || 'Corrección registrada');
      setAdjustModal(null);
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'No se pudo registrar la corrección');
    } finally {
      setSavingAdjust(false);
    }
  };

  return (
    <Layout>
      <div className="p-4 md:p-6 space-y-6">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Cajas</h1>
          <p className="text-sm text-gray-500 mt-1">
            Apertura y cierre diario de caja, por sede
            {activeBranch ? ` — ${activeBranch.name}` : ''}
          </p>
        </div>

        {loadError && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
            {loadError}
          </div>
        )}

        {!activeBranchId && (
          <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded-lg px-4 py-3">
            Selecciona una sede activa (arriba a la derecha) para ver o abrir su caja.
          </div>
        )}

        {loading ? (
          <div className="text-center py-12 text-gray-400">Cargando...</div>
        ) : (
          activeBranchId && (
            <>
              {/* Estado actual */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                {currentSession ? (
                  <div className="flex items-start justify-between flex-wrap gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                        <LockOpenIcon className="w-5 h-5 text-green-700" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-green-700">Caja abierta</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Abierta por {currentSession.opener?.first_name} {currentSession.opener?.last_name} ·{' '}
                          {new Date(currentSession.opened_at).toLocaleString('es-CO')}
                        </p>
                        <p className="text-sm text-gray-700 mt-2">
                          Base de apertura: <span className="font-semibold">{formatCurrency(currentSession.opening_amount)}</span>
                        </p>
                        {currentSession.live_expected_amounts && (
                          <p className="text-xs text-gray-500 mt-1">
                            Esperado hasta ahora (efectivo): {formatCurrency(currentSession.live_expected_amounts.efectivo)}
                            {' · '}{currentSession.transaction_count} movimiento{currentSession.transaction_count === 1 ? '' : 's'} hoy
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => setMethodReportId(currentSession.id)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                        title="Movimientos de la caja agrupados por medio de pago, con total por medio y gran total"
                      >
                        <DocumentChartBarIcon className="w-4 h-4" /> Por medio de pago
                      </button>
                      {posEnabled && (
                        <button
                          onClick={() => printSessionTicket(currentSession.id)}
                          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                          title="Imprime en tirilla lo que debería haber en caja en este momento"
                        >
                          <PrinterIcon className="w-4 h-4" /> Imprimir arqueo
                        </button>
                      )}
                      <button
                        onClick={openCloseModal}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-800 rounded-lg hover:bg-red-900"
                      >
                        <LockClosedIcon className="w-4 h-4" /> Cerrar caja
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                        <LockClosedIcon className="w-5 h-5 text-gray-500" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-700">Caja cerrada</p>
                        <p className="text-xs text-gray-500 mt-0.5">No hay una caja abierta en esta sede</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowOpenModal(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-green-700 rounded-lg hover:bg-green-800"
                    >
                      <LockOpenIcon className="w-4 h-4" /> Abrir caja
                    </button>
                  </div>
                )}
              </div>

              {/* Historial */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-200">
                  <h3 className="text-sm font-semibold text-gray-700">Historial de cajas</h3>
                </div>
                {historyList.total > 0 && (
                  <Pagination {...historyList.paginationProps} variant="top" className="px-4 py-2 border-b border-gray-100 dark:border-white/10" />
                )}
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        {['Fecha', 'Estado', 'Apertura', 'Abierta por', 'Cerrada por', 'Diferencia total', ''].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {history.length === 0 && (
                        <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">Sin cajas registradas</td></tr>
                      )}
                      {history.map(s => {
                        const diffTotal = s.differences
                          ? METHODS.reduce((sum, m) => sum + (s.differences[m.key] || 0), 0)
                          : null;
                        return (
                          <tr key={s.id} className="hover:bg-gray-50">
                            <td className="px-4 py-3 text-sm text-gray-600">{s.session_date}</td>
                            <td className="px-4 py-3">
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.status === 'open' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>
                                {s.status === 'open' ? 'Abierta' : 'Cerrada'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600">{formatCurrency(s.opening_amount)}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">
                              {s.opener ? `${s.opener.first_name} ${s.opener.last_name}` : '—'}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600">
                              {s.closer ? `${s.closer.first_name} ${s.closer.last_name}` : '—'}
                            </td>
                            <td className={`px-4 py-3 text-sm font-semibold ${
                              diffTotal === null ? 'text-gray-400' : diffTotal === 0 ? 'text-gray-600' : diffTotal > 0 ? 'text-blue-600' : 'text-red-600'
                            }`}>
                              {diffTotal === null ? '—' : `${diffTotal > 0 ? '+' : ''}${formatCurrency(diffTotal)}`}
                              {s.status === 'closed' && sessionShortage(s) > 0 && (
                                <span className="block text-[11px] font-normal text-gray-500">
                                  {s.shortage_treatment === 'employee' ? 'A cargo del cajero' : 'Pérdida'}
                                  {(s.adjustments || []).length > 0 && ` · corregido ${formatCurrency(sessionShortage(s) - sessionOutstanding(s))}`}
                                  {sessionOutstanding(s) <= 0.009 && ' · saldado'}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                onClick={() => setMethodReportId(s.id)}
                                className="inline-flex items-center gap-1 mr-3 text-xs font-medium text-blue-600 hover:text-blue-800"
                                title="Movimientos agrupados por medio de pago, con total por medio y gran total"
                              >
                                <DocumentChartBarIcon className="w-4 h-4" /> Por medio
                              </button>
                              {posEnabled && (
                                <button
                                  onClick={() => printSessionTicket(s.id)}
                                  className="inline-flex items-center gap-1 mr-3 text-xs font-medium text-blue-600 hover:text-blue-800"
                                >
                                  <PrinterIcon className="w-4 h-4" /> Tirilla
                                </button>
                              )}
                              {canAdjust && s.status === 'closed' && sessionOutstanding(s) > 0.009 && (
                                <button
                                  onClick={() => setAdjustModal({ session: s, type: 'found', amount: String(Math.round(sessionOutstanding(s) * 100) / 100), method: 'efectivo', notes: '' })}
                                  className="mr-3 text-xs font-medium text-amber-700 hover:text-amber-900"
                                >
                                  Corregir faltante
                                </button>
                              )}
                              <button
                                onClick={() => openDetailModal(s.id)}
                                className="text-xs font-medium text-blue-600 hover:text-blue-800"
                              >
                                Ver detalle
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="px-4 py-3 border-t border-gray-200">
                  <Pagination {...historyList.paginationProps} />
                </div>
              </div>
            </>
          )
        )}

        {/* ── Modal: Abrir caja ─────────────────────────────── */}
        {showOpenModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-5">
              <h3 className="text-base font-semibold text-gray-900 mb-1">Abrir caja</h3>
              <p className="text-xs text-gray-500 mb-4">{activeBranch?.name} · {toLocalDateString()}</p>

              <label className="block text-sm font-medium text-gray-700 mb-1">Base de apertura (efectivo)</label>
              <NumericInput
                autoFocus
                value={openingAmount}
                onChange={e => setOpeningAmount(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-3"
              />

              <label className="block text-sm font-medium text-gray-700 mb-1">Notas (opcional)</label>
              <textarea
                value={openingNotes}
                onChange={e => setOpeningNotes(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-4"
              />

              <div className="flex justify-end gap-2">
                <button onClick={() => setShowOpenModal(false)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 rounded-lg">
                  Cancelar
                </button>
                <button
                  onClick={handleOpen}
                  disabled={savingOpen}
                  className="px-4 py-2 text-sm font-medium text-white bg-green-700 rounded-lg hover:bg-green-800 disabled:opacity-50"
                >
                  {savingOpen ? 'Abriendo...' : 'Abrir caja'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal: Cerrar caja ────────────────────────────── */}
        {showCloseModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full p-5 max-h-[90vh] overflow-y-auto">
              <h3 className="text-base font-semibold text-gray-900 mb-1">Cerrar caja</h3>
              <p className="text-xs text-gray-500 mb-4">{activeBranch?.name} · {currentSession?.session_date}</p>

              {!summary ? (
                <div className="text-center py-8 text-gray-400 text-sm">Calculando cuadre esperado...</div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2 text-xs font-medium text-gray-500 uppercase tracking-wide px-1 mb-1">
                    <span>Método</span>
                    <span className="text-right">Esperado</span>
                    <span className="text-right">Contado</span>
                  </div>
                  <div className="space-y-2 mb-4">
                    {METHODS.map(m => {
                      const expected = summary.expected_amounts?.[m.key] || 0;
                      const countedVal = counted[m.key];
                      const diff = (parseFloat(countedVal) || 0) - expected;
                      return (
                        <div key={m.key} className="grid grid-cols-3 gap-2 items-center bg-gray-50 rounded-lg px-3 py-2">
                          <span className="text-sm font-medium text-gray-700">{m.label}</span>
                          <span className="text-sm text-gray-600 text-right">{formatCurrency(expected)}</span>
                          <NumericInput
                            value={countedVal}
                            onChange={e => setCounted(c => ({ ...c, [m.key]: e.target.value }))}
                            className="w-full px-2 py-1 border border-gray-300 rounded text-sm text-right"
                          />
                          {diff !== 0 && (
                            <span className={`col-span-3 text-xs text-right -mt-1 ${diff > 0 ? 'text-blue-600' : 'text-red-600'}`}>
                              {diff > 0 ? `Sobrante: +${formatCurrency(diff)}` : `Faltante: ${formatCurrency(diff)}`}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className={`rounded-lg px-3 py-2.5 mb-4 flex items-center justify-between ${
                    totalDiff === 0 ? 'bg-gray-50' : 'bg-yellow-50 border border-yellow-200'
                  }`}>
                    <span className="text-sm font-semibold text-gray-700 flex items-center gap-1.5">
                      {totalDiff !== 0 && <ExclamationTriangleIcon className="w-4 h-4 text-yellow-600" />}
                      Diferencia total
                    </span>
                    <span className={`text-sm font-bold ${totalDiff === 0 ? 'text-gray-700' : totalDiff > 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      {totalDiff > 0 ? '+' : ''}{formatCurrency(totalDiff)}
                    </span>
                  </div>

                  {totalShortageNow > 0 && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 mb-4 space-y-2">
                      <p className="text-sm font-semibold text-red-800">Faltante de {formatCurrency(totalShortageNow)}: ¿cómo se registra?</p>
                      <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
                        <input type="radio" className="mt-1" checked={shortageTreatment === 'loss'} onChange={() => setShortageTreatment('loss')} />
                        <span><span className="font-medium">Pérdida del negocio</span><span className="block text-xs text-gray-500">Gasto diverso (519599).</span></span>
                      </label>
                      <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
                        <input type="radio" className="mt-1" checked={shortageTreatment === 'employee'} onChange={() => setShortageTreatment('employee')} />
                        <span><span className="font-medium">A cargo del empleado</span><span className="block text-xs text-gray-500">Cuenta por cobrar al trabajador (136595) hasta que lo reponga.</span></span>
                      </label>
                      {shortageTreatment === 'employee' && (
                        <select
                          value={shortageUserId || currentSession?.opener?.id || ''}
                          onChange={(e) => setShortageUserId(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                        >
                          {currentSession?.opener && !staff.some((u) => u.id === currentSession.opener.id) && (
                            <option value={currentSession.opener.id}>{currentSession.opener.first_name} {currentSession.opener.last_name} (abrió la caja)</option>
                          )}
                          {staff.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.first_name} {u.last_name}{u.id === currentSession?.opener?.id ? ' (abrió la caja)' : ''}
                            </option>
                          ))}
                        </select>
                      )}
                      <p className="text-xs text-gray-500">Si después aparece el dinero o el empleado lo repone, usa “Corregir faltante” en el historial.</p>
                    </div>
                  )}

                  {closeReport && (
                    <>
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Cuadre por medio de pago y documentos del turno</p>
                      <div className="mb-4"><SessionReport byMethod={closeReport.byMethod} report={closeReport.report} /></div>
                    </>
                  )}
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Movimientos de esta sesión</p>
                  <div className="mb-4">
                    <PaymentsList transactions={closePayments} />
                  </div>

                  <label className="block text-sm font-medium text-gray-700 mb-1">Notas (opcional)</label>
                  <textarea
                    value={closingNotes}
                    onChange={e => setClosingNotes(e.target.value)}
                    rows={2}
                    placeholder="Ej: faltante por vueltas mal dadas, etc."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-4"
                  />

                  <div className="flex justify-end gap-2">
                    <button onClick={() => setShowCloseModal(false)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 rounded-lg">
                      Cancelar
                    </button>
                    <button
                      onClick={handleClose}
                      disabled={savingClose}
                      className="px-4 py-2 text-sm font-medium text-white bg-red-800 rounded-lg hover:bg-red-900 disabled:opacity-50"
                    >
                      {savingClose ? 'Cerrando...' : 'Confirmar cierre'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {/* ── Modal: Corregir faltante de una caja cerrada ───── */}
        {adjustModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-3">
              <h3 className="text-base font-semibold text-gray-900">Corregir faltante — caja {adjustModal.session.session_date}</h3>
              <p className="text-sm text-gray-600">
                Faltante pendiente: <span className="font-semibold text-red-600">{formatCurrency(sessionOutstanding(adjustModal.session))}</span>
                {' · '}{adjustModal.session.shortage_treatment === 'employee' ? 'a cargo del cajero' : 'registrado como pérdida'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setAdjustModal((m) => ({ ...m, type: 'found' }))}
                  className={`px-3 py-2 rounded-lg border-2 text-sm font-medium ${adjustModal.type === 'found' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-700'}`}>
                  Dinero encontrado
                </button>
                <button type="button" disabled={adjustModal.session.shortage_treatment !== 'employee'}
                  onClick={() => setAdjustModal((m) => ({ ...m, type: 'repaid' }))}
                  className={`px-3 py-2 rounded-lg border-2 text-sm font-medium disabled:opacity-40 ${adjustModal.type === 'repaid' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-700'}`}>
                  Empleado repone
                </button>
              </div>
              <label className="block text-sm font-medium text-gray-700">Valor
                <NumericInput value={adjustModal.amount} onChange={(e) => setAdjustModal((m) => ({ ...m, amount: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-right" />
              </label>
              <label className="block text-sm font-medium text-gray-700">Entra a
                <select value={adjustModal.method} onChange={(e) => setAdjustModal((m) => ({ ...m, method: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                  <option value="efectivo">Caja (efectivo)</option>
                  <option value="transferencia">Bancos (transferencia)</option>
                </select>
              </label>
              <textarea rows={2} value={adjustModal.notes} onChange={(e) => setAdjustModal((m) => ({ ...m, notes: e.target.value }))}
                placeholder="Ej: estaba en el sobre del cambio" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
              <p className="text-xs text-gray-500">La caja sigue cerrada; queda registrado quién hizo la corrección. No sumes este dinero a la caja abierta de hoy.</p>
              {(adjustModal.session.adjustments || []).length > 0 && (
                <ul className="text-xs text-gray-600 border-t pt-2 space-y-0.5">
                  {adjustModal.session.adjustments.map((a) => (
                    <li key={a.id}>{String(a.date).slice(0, 10)} · {a.type === 'repaid' ? 'Repuesto' : 'Encontrado'} {formatCurrency(a.amount)}{a.notes ? ` — ${a.notes}` : ''}</li>
                  ))}
                </ul>
              )}
              <div className="flex justify-end gap-2">
                <button onClick={() => setAdjustModal(null)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 rounded-lg">Cancelar</button>
                <button onClick={handleAdjust} disabled={savingAdjust}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50">
                  {savingAdjust ? 'Guardando...' : 'Registrar corrección'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal: Detalle de pagos (historial) ───────────── */}
        {detailModal.open && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full p-5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-gray-900">Detalle de movimientos</h3>
                <button
                  onClick={() => setDetailModal({ open: false, loading: false, transactions: [] })}
                  className="text-gray-400 hover:text-gray-600 text-sm font-medium"
                >
                  Cerrar
                </button>
              </div>
              {!detailModal.loading && (
                <div className="mb-4"><SessionReport byMethod={detailModal.byMethod} report={detailModal.report} /></div>
              )}
              <PaymentsList transactions={detailModal.transactions} loading={detailModal.loading} />
            </div>
          </div>
        )}
        {methodReportId && <CashMethodReportModal sessionId={methodReportId} onClose={() => setMethodReportId(null)} />}
      </div>
    </Layout>
  );
};

export default CashSessionsPage;