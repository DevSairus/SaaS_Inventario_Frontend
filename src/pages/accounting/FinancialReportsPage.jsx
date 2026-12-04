// frontend/src/pages/accounting/FinancialReportsPage.jsx
import React, { useState, useEffect, useRef } from 'react';
import { financialReportsAPI, SOURCE_TYPE_LABELS } from '../../api/accounting';
import useBranchStore from '../../store/branchStore';
import useTenantStore from '../../store/tenantStore';
import Layout from '../../components/layout/Layout';
import toast from 'react-hot-toast';
import { DocumentArrowDownIcon, TableCellsIcon, InformationCircleIcon } from '@heroicons/react/24/outline';
import { formatCurrency } from '../../utils/formatters';
import ThirdPartyPicker from '../../components/accounting/ThirdPartyPicker';
import LibroAuxiliarModal from '../../components/accounting/LibroAuxiliarModal';
import AccountThirdPartyModal from '../../components/accounting/AccountThirdPartyModal';
import EntryDetailModal from '../../components/accounting/EntryDetailModal';

// Niveles del PUC para el balance de comprobación (largo del código).
const TB_LEVELS = [
  { value: 1, label: 'Clase' },
  { value: 2, label: 'Grupo' },
  { value: 3, label: 'Cuenta' },
  { value: 4, label: 'Subcuenta' },
  { value: 5, label: 'Auxiliar (todas)' },
];

const toLocalDateString = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const TABS = [
  { id: 'trial-balance', label: 'Balance de Comprobación' },
  { id: 'comparativo', label: 'Comparativo' },
  { id: 'balance-general', label: 'Balance General' },
  { id: 'income-statement', label: 'Estado de Resultados (P&G)' },
  { id: 'cashflow-indirecto', label: 'Flujo de Efectivo' },
  { id: 'aging', label: 'Antigüedad de Saldos' },
  { id: 'retenciones', label: 'Retenciones recibidas' },
  { id: 'retenciones-practicadas', label: 'Retenciones practicadas' },
  { id: 'libro-diario', label: 'Libro Diario' },
  { id: 'libro-iva', label: 'Libro de IVA' },
  { id: 'cuadre-terceros', label: 'Cuadre con cartera / CxP' },
];

const REC_STATUS = {
  difference: { label: 'Diferencia', className: 'bg-rose-100 text-rose-800' },
  drafts: { label: 'Falta contabilizar', className: 'bg-amber-100 text-amber-800' },
  ok: { label: 'Cuadra', className: 'bg-green-100 text-green-800' },
};

const FinancialReportsPage = () => {
  const [tab, setTab] = useState('trial-balance');
  // Resultado por proyecto: solo con el módulo Proyectos.
  const hasProjects = useTenantStore((s) => s.enabledModules?.includes('projects'));
  const tabs = hasProjects ? [...TABS, { id: 'proyectos', label: 'Por proyecto' }] : TABS;
  const [includeDrafts, setIncludeDrafts] = useState(true);
  const [auxThirdParty, setAuxThirdParty] = useState(null);
  const [tbLevel, setTbLevel] = useState(5);
  const [tbHideZero, setTbHideZero] = useState(false);
  const [drillAccount, setDrillAccount] = useState(null);
  const [tbEntry, setTbEntry] = useState(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const { branches, fetchBranches } = useBranchStore();
  const [branchId, setBranchId] = useState('');
  const [range, setRange] = useState({
    from: toLocalDateString(new Date(new Date().setDate(1))),
    to: toLocalDateString(new Date()),
    as_of: toLocalDateString(new Date()),
  });

  const requestIdRef = useRef(0);
  const [downloading, setDownloading] = useState(null); // 'excel' | 'pdf' | null
  const [agingType, setAgingType] = useState('customer'); // 'customer' | 'supplier'

  useEffect(() => { fetchBranches(); }, []);
  useEffect(() => { load(); }, [tab, agingType, includeDrafts]);

  // Cada tab exporta con su propio endpoint y sus propios filtros —
  // trial-balance/income-statement usan from/to, balance-general usa as_of.
  const EXPORTERS = {
    'trial-balance': { fn: financialReportsAPI.exportTrialBalance, filename: (fmt) => `Balance-Comprobacion-${range.from}_${range.to}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
    'comparativo': { fn: financialReportsAPI.exportTrialBalanceComparativo, filename: (fmt) => `Balance-Comparativo-${range.from}_${range.to}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
    'balance-general': { fn: financialReportsAPI.exportBalanceGeneral, filename: (fmt) => `Balance-General-${range.as_of}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
    'income-statement': { fn: financialReportsAPI.exportIncomeStatement, filename: (fmt) => `Estado-Resultados-${range.from}_${range.to}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
    'cashflow-indirecto': { fn: financialReportsAPI.exportCashflowIndirecto, filename: (fmt) => `Flujo-Efectivo-${range.from}_${range.to}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
    'aging': { fn: (params, fmt) => financialReportsAPI.exportAging({ ...params, type: agingType }, fmt), filename: (fmt) => `Antiguedad-${agingType}-${range.as_of}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
    'retenciones': { fn: financialReportsAPI.exportRetenciones, filename: (fmt) => `Retenciones-${range.from}_${range.to}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
    'retenciones-practicadas': { fn: financialReportsAPI.exportRetencionesPracticadas, filename: (fmt) => `Retenciones-Practicadas-${range.from}_${range.to}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
    'libro-diario': { fn: financialReportsAPI.exportLibroDiario, filename: (fmt) => `Libro-Diario-${range.from}_${range.to}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
    'libro-iva': { fn: financialReportsAPI.exportLibroIva, filename: (fmt) => `Libro-IVA-${range.from}_${range.to}.${fmt === 'pdf' ? 'pdf' : 'xlsx'}` },
  };

  const handleExport = async (format) => {
    const exporter = EXPORTERS[tab];
    const branch_id = branchId || undefined;
    const params = tab === 'balance-general' || tab === 'aging'
      ? { as_of: range.as_of, branch_id }
      : { from: range.from, to: range.to, branch_id };
    // El balance de comprobación sale al mismo nivel y con el mismo filtro de la pantalla.
    if (tab === 'trial-balance') Object.assign(params, { level: tbLevel, hide_zero: tbHideZero ? 'true' : undefined });

    try {
      setDownloading(format);
      const response = await exporter.fn(params, format);
      const url = URL.createObjectURL(response.data);

      if (format === 'pdf') {
        window.open(url, '_blank');
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = exporter.filename(format);
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      toast.error(`Error generando el ${format === 'pdf' ? 'PDF' : 'Excel'} del reporte`);
    } finally {
      setDownloading(null);
    }
  };

  const load = async () => {
    const currentTab = tab;
    const requestId = ++requestIdRef.current;
    try {
      setLoading(true);
      setData(null);
      let res;
      const branch_id = branchId || undefined;
      if (currentTab === 'trial-balance') res = await financialReportsAPI.trialBalanceDetail({ from: range.from, to: range.to, branch_id });
      else if (currentTab === 'comparativo') res = await financialReportsAPI.trialBalanceComparativo({ from: range.from, to: range.to, branch_id });
      else if (currentTab === 'balance-general') res = await financialReportsAPI.balanceGeneral({ as_of: range.as_of, branch_id });
      else if (currentTab === 'cashflow-indirecto') res = await financialReportsAPI.cashflowIndirecto({ from: range.from, to: range.to, branch_id });
      else if (currentTab === 'aging') res = await financialReportsAPI.aging({ as_of: range.as_of, branch_id, type: agingType });
      else if (currentTab === 'retenciones') res = await financialReportsAPI.retenciones({ from: range.from, to: range.to, branch_id });
      else if (currentTab === 'retenciones-practicadas') res = await financialReportsAPI.retencionesPracticadas({ from: range.from, to: range.to, branch_id });
      else if (currentTab === 'libro-diario') res = await financialReportsAPI.libroDiario({ from: range.from, to: range.to, branch_id });
      else if (currentTab === 'libro-iva') res = await financialReportsAPI.libroIva({ from: range.from, to: range.to, branch_id });
      else if (currentTab === 'cuadre-terceros') res = await financialReportsAPI.thirdPartyReconciliation({ type: agingType });
      else if (currentTab === 'proyectos') res = await financialReportsAPI.projects({ from: range.from, to: range.to, include_drafts: includeDrafts });
      else res = await financialReportsAPI.incomeStatement({ from: range.from, to: range.to, branch_id });
      if (requestIdRef.current === requestId) setData(res.data);
    } catch (error) {
      if (requestIdRef.current === requestId) toast.error(error.response?.data?.message || 'Error generando el reporte');
    } finally {
      if (requestIdRef.current === requestId) setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-gray-100">Reportes Financieros</h1>
            <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">Basados solo en asientos contabilizados (posted)</p>
          </div>
          <div className="w-full sm:w-80">
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Libro auxiliar por tercero</label>
            <ThirdPartyPicker value={null} onChange={(tp) => tp && setAuxThirdParty(tp)} placeholder="Buscar cliente, proveedor o empleado..." />
          </div>
        </div>
        {auxThirdParty && <LibroAuxiliarModal thirdParty={auxThirdParty} onClose={() => setAuxThirdParty(null)} />}

        <div className="border-b border-gray-200 dark:border-white/10 flex gap-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => { setData(null); setTab(t.id); }}
              className={`pb-3 text-sm font-medium border-b-2 ${tab === t.id ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 dark:text-gray-500 hover:text-gray-700 hover:dark:text-gray-300'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-4 flex flex-wrap items-center gap-3">
          {tab === 'cuadre-terceros' ? (
            <span className="text-sm text-gray-500 dark:text-gray-500">Saldos al día de hoy, todas las sedes</span>
          ) : tab === 'balance-general' || tab === 'aging' ? (
            <>
              <span className="text-sm text-gray-500 dark:text-gray-500">Corte al:</span>
              <input type="date" value={range.as_of} onChange={(e) => setRange((r) => ({ ...r, as_of: e.target.value }))} className="px-3 py-1.5 border border-gray-300 dark:border-white/10 rounded-lg text-sm" />
            </>
          ) : (
            <>
              <span className="text-sm text-gray-500 dark:text-gray-500">Periodo:</span>
              <input type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className="px-3 py-1.5 border border-gray-300 dark:border-white/10 rounded-lg text-sm" />
              <span className="text-gray-400 dark:text-gray-500 text-sm">a</span>
              <input type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className="px-3 py-1.5 border border-gray-300 dark:border-white/10 rounded-lg text-sm" />
            </>
          )}
          {(tab === 'aging' || tab === 'cuadre-terceros') && (
            <select value={agingType} onChange={(e) => setAgingType(e.target.value)} className="px-3 py-1.5 border border-gray-300 dark:border-white/10 rounded-lg text-sm">
              <option value="customer">Cartera (Clientes)</option>
              <option value="supplier">Cuentas por Pagar (Proveedores)</option>
            </select>
          )}
          <button onClick={load} className="px-3 py-1.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">Generar</button>
          {branches.length > 1 && (
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="px-3 py-1.5 border border-gray-300 dark:border-white/10 rounded-lg text-sm">
              <option value="">Todas las sedes</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}

          {tab === 'proyectos' && (
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <input type="checkbox" checked={includeDrafts} onChange={(e) => setIncludeDrafts(e.target.checked)} />
              Incluir asientos en borrador
            </label>
          )}

          <div className="flex-1" />

          {EXPORTERS[tab] && (<>
          <button
            onClick={() => handleExport('excel')}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 disabled:opacity-50"
          >
            <TableCellsIcon className="w-4 h-4" />
            {downloading === 'excel' ? 'Generando...' : 'Descargar Excel'}
          </button>
          <button
            onClick={() => handleExport('pdf')}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50"
          >
            <DocumentArrowDownIcon className="w-4 h-4" />
            {downloading === 'pdf' ? 'Generando...' : 'Descargar PDF'}
          </button>
          </>)}
        </div>

        {loading && <div className="text-center py-12 text-gray-400 dark:text-gray-500">Generando...</div>}

        {!loading && data && tab === 'trial-balance' && data.rows && (
          <div className="space-y-3">
            {data.checks.balanced ? (
              <div className="text-sm px-4 py-2 rounded-lg border border-green-200 bg-green-50 text-green-800 dark:bg-green-900/20 dark:border-green-800/40 dark:text-green-300">
                Cuadrado: débitos = créditos y los saldos suman cero.
              </div>
            ) : (
              <div className="text-sm px-4 py-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 dark:bg-rose-900/20 dark:border-rose-800/40 dark:text-rose-300 space-y-1">
                <div className="font-semibold">Descuadre</div>
                {Math.abs(data.checks.period_difference) >= 0.01 && <div>Débitos − créditos del período: {formatCurrency(data.checks.period_difference)}</div>}
                {data.checks.opening_difference !== null && Math.abs(data.checks.opening_difference) >= 0.01 && <div>Los saldos anteriores no suman cero: {formatCurrency(data.checks.opening_difference)}</div>}
                {data.checks.closing_difference !== null && Math.abs(data.checks.closing_difference) >= 0.01 && <div>Los nuevos saldos no suman cero: {formatCurrency(data.checks.closing_difference)}</div>}
                {data.checks.unbalanced_entries.length > 0 && (
                  <div>
                    Asientos contabilizados que no cuadran:{' '}
                    {data.checks.unbalanced_entries.map((u, i) => (
                      <span key={u.id}>
                        {i > 0 && ', '}
                        <button type="button" onClick={() => setTbEntry(u.id)} className="font-mono underline">{u.entry_number}</button> ({formatCurrency(u.difference)})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label className="text-gray-500">Nivel:</label>
              <select value={tbLevel} onChange={(e) => setTbLevel(Number(e.target.value))} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm dark:bg-graphite-2 dark:border-white/10 dark:text-gray-100">
                {TB_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
              <label className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                <input type="checkbox" checked={tbHideZero} onChange={(e) => setTbHideZero(e.target.checked)} /> Ocultar cuentas con nuevo saldo en cero
              </label>
              <span className="text-xs text-gray-400">Clic en una cuenta: saldos por tercero, libro mayor y asientos.</span>
            </div>
            <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10">
                <thead className="bg-gray-50 dark:bg-graphite-2">
                  <tr>{['Código', 'Cuenta', 'Saldo anterior', 'Débitos', 'Créditos', 'Nuevo saldo'].map((h, i) => <th key={h} className={`px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-500 uppercase ${i > 1 ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {(() => {
                    const rows = data.rows.filter((a) => a.level <= tbLevel && !(tbHideZero && Math.abs(a.closing) < 0.01));
                    if (!rows.length) return <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">Sin saldos ni movimientos contabilizados</td></tr>;
                    return rows.map((a) => {
                      const strong = a.level <= 2 && tbLevel > a.level;
                      return (
                        <tr key={a.id} onClick={() => setDrillAccount(a)} className={`cursor-pointer hover:bg-indigo-50/60 dark:hover:bg-white/5 ${strong ? 'bg-gray-50/70 dark:bg-graphite-2/60 font-semibold' : ''}`}>
                          <td className="px-4 py-2 text-sm font-mono text-gray-500 dark:text-gray-500" style={{ paddingLeft: `${1 + (a.level - 1) * 0.75}rem` }}>{a.code}</td>
                          <td className="px-4 py-2 text-sm text-gray-900 dark:text-gray-100">{a.name}</td>
                          <td className="px-4 py-2 text-sm text-right">{formatCurrency(a.opening)}</td>
                          <td className="px-4 py-2 text-sm text-right">{formatCurrency(a.debit)}</td>
                          <td className="px-4 py-2 text-sm text-right">{formatCurrency(a.credit)}</td>
                          <td className={`px-4 py-2 text-sm text-right ${a.closing < 0 ? 'text-rose-700 dark:text-rose-300' : ''}`}>{formatCurrency(a.closing)}</td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
                <tfoot>
                  <tr className="font-semibold border-t border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-graphite-2">
                    <td colSpan={2} className="px-4 py-2 text-sm">Total</td>
                    <td className="px-4 py-2 text-sm text-right">{formatCurrency(data.totals.opening)}</td>
                    <td className="px-4 py-2 text-sm text-right">{formatCurrency(data.totals.debit)}</td>
                    <td className="px-4 py-2 text-sm text-right">{formatCurrency(data.totals.credit)}</td>
                    <td className="px-4 py-2 text-sm text-right">{formatCurrency(data.totals.closing)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="text-xs text-gray-400">Saldos en débito − crédito: las cuentas de naturaleza crédito (pasivo, patrimonio, ingresos) salen negativas, así la columna suma cero cuando los libros cuadran.</p>
          </div>
        )}
        {!loading && data && tab === 'cuadre-terceros' && data.rows && (
          <div className="space-y-3">
            <div className="text-sm text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-graphite-2 border border-gray-200 dark:border-white/10 rounded-lg px-4 py-3 space-y-1">
              <div>
                Compara el saldo de {data.accounts.length ? data.accounts.map((a) => `${a.code} ${a.name}`).join(' y ') : 'la cuenta mapeada'} por tercero
                con {data.type === 'customer' ? 'Cuentas por Cobrar (facturas y remisiones con saldo + saldos iniciales)' : 'Cuentas por Pagar (compras con saldo, gastos a crédito y saldos iniciales)'}.
              </div>
              <div className="text-xs text-gray-500">
                "Falta contabilizar": la diferencia se cierra con los asientos en borrador. "Diferencia": hay documentos sin asiento, asientos sin el tercero correcto o movimientos manuales; revise el libro auxiliar del tercero y Contabilidad → Salud contable.
              </div>
              {data.missing_mappings.length > 0 && <div className="text-rose-700">Falta mapear: {data.missing_mappings.join(', ')}</div>}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                ['Contabilizado', data.totals.ledger_posted],
                ['En borrador', data.totals.ledger_draft],
                [data.type === 'customer' ? 'Cartera (módulo)' : 'Por pagar (módulo)', data.totals.module_balance],
                ['Diferencia con borradores', data.totals.difference_with_drafts],
              ].map(([label, v]) => (
                <div key={label} className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-3">
                  <div className="text-xs text-gray-500 uppercase">{label}</div>
                  <div className={`text-lg font-semibold ${label.startsWith('Diferencia') && Math.abs(v) >= 1 ? 'text-rose-700' : 'text-gray-900 dark:text-gray-100'}`}>{formatCurrency(v)}</div>
                </div>
              ))}
            </div>
            <div className="text-xs text-gray-500">
              {data.counts.difference} con diferencia · {data.counts.drafts} por contabilizar · {data.counts.ok} cuadran
            </div>
            <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10 text-sm">
                <thead className="bg-gray-50 dark:bg-graphite-2">
                  <tr>{['Tercero', 'Estado', 'Contabilizado', 'En borrador', data.type === 'customer' ? 'Cartera' : 'Por pagar', 'Diferencia'].map((h, i) => <th key={h} className={`px-4 py-3 text-xs font-medium text-gray-500 uppercase ${i > 1 ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {data.rows.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">Sin saldos</td></tr>}
                  {data.rows.map((r) => (
                    <tr key={r.third_party_id || 'none'}>
                      <td className="px-4 py-2">
                        {r.third_party_id ? (
                          <button type="button" onClick={() => setAuxThirdParty({ id: r.third_party_id, name: r.name, tax_id: r.tax_id, type: r.type })} className="text-left text-indigo-700 hover:underline">{r.name}</button>
                        ) : <span className="italic text-gray-500">Sin tercero en el asiento / documento</span>}
                        {r.tax_id && <div className="text-xs text-gray-400">{r.tax_id}</div>}
                      </td>
                      <td className="px-4 py-2"><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${REC_STATUS[r.status].className}`}>{REC_STATUS[r.status].label}</span></td>
                      <td className="px-4 py-2 text-right">{formatCurrency(r.ledger_posted)}</td>
                      <td className="px-4 py-2 text-right text-gray-500">{formatCurrency(r.ledger_draft)}</td>
                      <td className="px-4 py-2 text-right">{formatCurrency(r.module_balance)}<div className="text-xs text-gray-400">{r.module_documents} doc.</div></td>
                      <td className={`px-4 py-2 text-right font-medium ${r.status === 'difference' ? 'text-rose-700' : ''}`}>
                        {formatCurrency(r.difference)}
                        {r.status === 'difference' && Math.abs(r.ledger_draft) >= 1 && <div className="text-xs font-normal text-gray-500">con borradores: {formatCurrency(r.difference_with_drafts)}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {drillAccount && <AccountThirdPartyModal account={drillAccount} range={{ from: range.from, to: range.to }} branchId={branchId} onClose={() => setDrillAccount(null)} />}
        {tbEntry && <EntryDetailModal entryId={tbEntry} onClose={() => setTbEntry(null)} />}

        {!loading && data && tab === 'balance-general' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-4">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Activo</h3>
              {data.activo.map((a) => (
                <div key={a.id} className="flex justify-between text-sm py-1">
                  <span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">{a.code} - {a.name}</span>
                  <span className="text-gray-900 dark:text-gray-100">{formatCurrency(a.balance)}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm font-semibold border-t border-gray-200 dark:border-white/10 mt-2 pt-2">
                <span>Total Activo</span><span>{formatCurrency(data.totales.total_activo)}</span>
              </div>
            </div>
            <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-4">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Pasivo</h3>
              {data.pasivo.map((a) => (
                <div key={a.id} className="flex justify-between text-sm py-1">
                  <span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">{a.code} - {a.name}</span>
                  <span className="text-gray-900 dark:text-gray-100">{formatCurrency(a.balance)}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm font-semibold border-t border-gray-200 dark:border-white/10 mt-2 pt-2">
                <span>Total Pasivo</span><span>{formatCurrency(data.totales.total_pasivo)}</span>
              </div>

              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 mt-5">Patrimonio</h3>
              {data.patrimonio.map((a) => (
                <div key={a.id} className="flex justify-between text-sm py-1">
                  <span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">{a.code} - {a.name}</span>
                  <span className="text-gray-900 dark:text-gray-100">{formatCurrency(a.balance)}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm py-1 text-gray-500 dark:text-gray-500 italic">
                <span>Resultado del ejercicio (no cerrado)</span><span>{formatCurrency(data.resultado_no_cerrado)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold border-t border-gray-200 dark:border-white/10 mt-2 pt-2">
                <span>Total Patrimonio</span><span>{formatCurrency(data.totales.total_patrimonio)}</span>
              </div>
            </div>
            <div className={`md:col-span-2 rounded-xl border p-4 text-sm font-medium ${data.totales.cuadra ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
              {data.totales.cuadra ? '✓ El balance cuadra (Activo = Pasivo + Patrimonio)' : '✗ El balance no cuadra — revisa los asientos'}
            </div>
          </div>
        )}

        {!loading && data && tab === 'income-statement' && (
          <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-5 max-w-2xl">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Ingresos</h3>
            {data.ingresos.map((a) => (
              <div key={a.id} className="flex justify-between text-sm py-1"><span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">{a.code} - {a.name}</span><span>{formatCurrency(a.total)}</span></div>
            ))}
            <div className="flex justify-between text-sm font-semibold border-t border-gray-200 dark:border-white/10 mt-2 pt-2 mb-4"><span>Total Ingresos</span><span>{formatCurrency(data.totales.total_ingresos)}</span></div>

            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Costo de Ventas</h3>
            {data.costos.map((a) => (
              <div key={a.id} className="flex justify-between text-sm py-1"><span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">{a.code} - {a.name}</span><span>{formatCurrency(a.total)}</span></div>
            ))}
            <div className="flex justify-between text-sm font-semibold border-t border-gray-200 dark:border-white/10 mt-2 pt-2 mb-2"><span>Total Costos</span><span>{formatCurrency(data.totales.total_costos)}</span></div>
            <div className="flex justify-between text-sm font-bold text-indigo-700 mb-4"><span>Utilidad Bruta</span><span>{formatCurrency(data.totales.utilidad_bruta)}</span></div>

            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Gastos Operativos</h3>
            {data.gastos.map((a) => (
              <div key={a.id} className="flex justify-between text-sm py-1"><span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">{a.code} - {a.name}</span><span>{formatCurrency(a.total)}</span></div>
            ))}
            <div className="flex justify-between text-sm font-semibold border-t border-gray-200 dark:border-white/10 mt-2 pt-2 mb-4"><span>Total Gastos</span><span>{formatCurrency(data.totales.total_gastos)}</span></div>

            <div className={`flex justify-between text-base font-bold border-t-2 border-gray-300 dark:border-white/10 pt-3 ${data.totales.utilidad_neta >= 0 ? 'text-green-700' : 'text-red-700'}`}>
              <span>Utilidad Neta</span><span>{formatCurrency(data.totales.utilidad_neta)}</span>
            </div>
          </div>
        )}
        {!loading && data && tab === 'proyectos' && (
          <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
            <p className="px-4 pt-4 text-xs text-gray-500">
              Líneas de ingreso, costo y gasto marcadas con proyecto: ventas, compras, gastos y notas del proyecto, materiales consumidos en la obra (710505) y nómina reclasificada (720505).
              {data.include_drafts ? ' Incluye asientos en borrador.' : ' Solo asientos contabilizados.'}
            </p>
            {data.projects.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-500">No hay movimientos con proyecto en el periodo.</p>
            ) : (
              <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10 text-sm mt-2">
                <thead className="bg-gray-50 dark:bg-white/5">
                  <tr className="text-left text-xs font-medium text-gray-500 uppercase">
                    <th className="px-4 py-2">Proyecto</th>
                    <th className="px-4 py-2 text-right">Ingresos</th>
                    <th className="px-4 py-2 text-right">Costos</th>
                    <th className="px-4 py-2 text-right">Gastos</th>
                    <th className="px-4 py-2 text-right">Utilidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {data.projects.map((p) => (
                    <tr key={p.project_id} className="align-top">
                      <td className="px-4 py-2">
                        <p className="font-medium text-gray-900 dark:text-gray-100">{p.code} · {p.name}</p>
                        <p className="text-xs text-gray-500">{p.accounts.map((a) => `${a.code} ${formatCurrency(a.amount)}`).join(' · ')}</p>
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatCurrency(p.ingresos)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatCurrency(p.costos)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatCurrency(p.gastos)}</td>
                      <td className={`px-4 py-2 text-right tabular-nums font-semibold ${p.utilidad >= 0 ? 'text-green-700' : 'text-red-700'}`}>{formatCurrency(p.utilidad)}</td>
                    </tr>
                  ))}
                  <tr className="bg-gray-50 dark:bg-white/5 font-semibold">
                    <td className="px-4 py-2">Total</td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatCurrency(data.totals.ingresos)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatCurrency(data.totals.costos)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatCurrency(data.totals.gastos)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatCurrency(data.totals.utilidad)}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        )}
        {!loading && data && tab === 'comparativo' && (
          <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
            <div className="px-4 py-2.5 bg-gray-50 dark:bg-graphite-2 border-b border-gray-200 dark:border-white/10 text-xs text-gray-500 dark:text-gray-500">
              Comparando contra {data.compare_from} — {data.compare_to}
            </div>
            <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10">
              <thead className="bg-gray-50 dark:bg-graphite-2">
                <tr>
                  {['Código', 'Cuenta'].map((h) => <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-500 uppercase">{h}</th>)}
                  {['Periodo Actual', 'Periodo Anterior'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-500 uppercase">
                      <span
                        className="inline-flex items-center gap-1 cursor-help"
                        title="Saldo = débito − crédito, sin ajustar por naturaleza contable (balance de comprobación clásico). Por eso las cuentas de ingreso, pasivo y patrimonio -- de naturaleza crédito -- aparecen aquí en negativo aunque su saldo real sea positivo. Para ver el saldo con el signo habitual de negocio, consulta el Estado de Resultados o el Balance General."
                      >
                        {h}
                        <InformationCircleIcon className="h-3.5 w-3.5 text-gray-400" />
                      </span>
                    </th>
                  ))}
                  {['Variación', 'Var %'].map((h) => <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-500 uppercase">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                {data.accounts.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">Sin movimientos en ninguno de los dos periodos</td></tr>}
                {data.accounts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2 text-sm font-mono text-gray-500 dark:text-gray-500">{a.code}</td>
                    <td className="px-4 py-2 text-sm text-gray-900 dark:text-gray-100">{a.name}</td>
                    <td className="px-4 py-2 text-sm text-right">{formatCurrency(a.current_balance)}</td>
                    <td className="px-4 py-2 text-sm text-right text-gray-500 dark:text-gray-500">{formatCurrency(a.prior_balance)}</td>
                    <td className={`px-4 py-2 text-sm text-right font-medium ${a.variance < 0 ? 'text-red-600' : a.variance > 0 ? 'text-green-600' : 'text-gray-500 dark:text-gray-500'}`}>{formatCurrency(a.variance)}</td>
                    <td className="px-4 py-2 text-sm text-right text-gray-500 dark:text-gray-500">{a.variance_pct === null ? '—' : `${a.variance_pct.toFixed(1)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && data && tab === 'cashflow-indirecto' && (
          <div className="space-y-4 max-w-2xl">
            {[
              { title: 'Actividades de Operación', changes: data.operating.changes, total: data.operating.total, extra: [['Utilidad neta del período', data.net_income]] },
              { title: 'Actividades de Inversión', changes: data.investing.changes, total: data.investing.total },
              { title: 'Actividades de Financiación', changes: data.financing.changes, total: data.financing.total },
            ].map((section) => (
              <div key={section.title} className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-4">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">{section.title}</h3>
                {(section.extra || []).map(([label, value]) => (
                  <div key={label} className="flex justify-between text-sm py-1"><span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">{label}</span><span>{formatCurrency(value)}</span></div>
                ))}
                {section.changes.length === 0 && <div className="text-sm text-gray-400 dark:text-gray-500 py-1">Sin movimientos</div>}
                {section.changes.map((c) => (
                  <div key={c.id} className="flex justify-between text-sm py-1"><span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">Δ {c.code} - {c.name}</span><span>{formatCurrency(c.cash_impact)}</span></div>
                ))}
                <div className="flex justify-between text-sm font-semibold border-t border-gray-200 dark:border-white/10 mt-2 pt-2"><span>Efectivo neto</span><span>{formatCurrency(section.total)}</span></div>
              </div>
            ))}

            <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-4">
              <div className="flex justify-between text-base font-bold text-indigo-700 pb-2"><span>Flujo de efectivo neto del período</span><span>{formatCurrency(data.net_cash_flow)}</span></div>
              <div className="flex justify-between text-sm py-1"><span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">Efectivo al inicio</span><span>{formatCurrency(data.cash.opening)}</span></div>
              <div className="flex justify-between text-sm py-1"><span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500">Efectivo al final</span><span>{formatCurrency(data.cash.closing)}</span></div>
            </div>

            <div className={`rounded-xl border p-4 text-sm font-medium ${data.cash.matches ? 'bg-green-50 border-green-200 text-green-700' : 'bg-amber-50 border-amber-200 text-amber-700'}`}>
              {data.cash.matches ? '✓ Cuadra con la variación real de caja' : `Diferencia sin explicar: ${formatCurrency(data.cash.difference)} — revisa cuentas de balance sin clasificar`}
            </div>
            <p className="text-xs text-gray-400 dark:text-gray-500">{data.methodology_note}</p>
          </div>
        )}

        {!loading && data && tab === 'aging' && (
          <div className="space-y-4">
            {data.warning && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">{data.warning}</div>
            )}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {data.buckets.map((b) => (
                <div key={b.key} className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-3">
                  <div className="text-xs text-gray-500 dark:text-gray-500">{b.label}</div>
                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">{formatCurrency(b.total)}</div>
                </div>
              ))}
            </div>
            <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10">
                <thead className="bg-gray-50 dark:bg-graphite-2">
                  <tr>{['Tercero', 'Sin vencer', '1-30', '31-60', '61-90', '+90', 'Total'].map((h) => <th key={h} className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-500 uppercase">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {data.third_parties.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">Sin saldos abiertos a la fecha de corte</td></tr>}
                  {data.third_parties.map((tp) => (
                    <tr key={tp.third_party_id}>
                      <td className="px-4 py-2 text-sm text-gray-900 dark:text-gray-100">{tp.name}</td>
                      <td className="px-4 py-2 text-sm text-right">{formatCurrency(tp.buckets.current)}</td>
                      <td className="px-4 py-2 text-sm text-right">{formatCurrency(tp.buckets.d1_30)}</td>
                      <td className="px-4 py-2 text-sm text-right">{formatCurrency(tp.buckets.d31_60)}</td>
                      <td className="px-4 py-2 text-sm text-right">{formatCurrency(tp.buckets.d61_90)}</td>
                      <td className="px-4 py-2 text-sm text-right text-red-600">{formatCurrency(tp.buckets.d90_plus)}</td>
                      <td className="px-4 py-2 text-sm text-right font-semibold">{formatCurrency(tp.total)}</td>
                    </tr>
                  ))}
                </tbody>
                {data.third_parties.length > 0 && (
                  <tfoot>
                    <tr className="font-semibold border-t border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-graphite-2">
                      <td className="px-4 py-2 text-sm" colSpan={6}>Total General</td>
                      <td className="px-4 py-2 text-sm text-right">{formatCurrency(data.grand_total)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}

        {!loading && data && tab === 'retenciones' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-3"><div className="text-xs text-gray-500 dark:text-gray-500">Base gravable</div><div className="text-lg font-semibold">{formatCurrency(data.totals.base)}</div></div>
              <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-3"><div className="text-xs text-gray-500 dark:text-gray-500">ReteFuente</div><div className="text-lg font-semibold">{formatCurrency(data.totals.retefuente)}</div></div>
              <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-3"><div className="text-xs text-gray-500 dark:text-gray-500">ReteICA</div><div className="text-lg font-semibold">{formatCurrency(data.totals.reteica)}</div></div>
            </div>
            {data.customers.length === 0 && (
              <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-8 text-center text-gray-400 dark:text-gray-500">Ningún cliente practicó retención en el periodo seleccionado</div>
            )}
            {data.customers.map((c) => (
              <div key={c.customer_id} className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
                <div className="px-4 py-2.5 bg-gray-50 dark:bg-graphite-2 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">{c.customer_name}</span>
                    {c.customer_tax_id && <span className="text-xs text-gray-400 dark:text-gray-500 ml-2">NIT/CC {c.customer_tax_id}</span>}
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        const response = await financialReportsAPI.exportRetenciones({ from: range.from, to: range.to, customer_id: c.customer_id }, 'pdf');
                        window.open(URL.createObjectURL(response.data), '_blank');
                      } catch { toast.error('Error generando el certificado'); }
                    }}
                    className="text-xs px-2.5 py-1 rounded-md border border-gray-300 dark:border-white/10 hover:bg-gray-100 hover:dark:bg-white/5"
                  >
                    Generar certificado PDF
                  </button>
                </div>
                <table className="min-w-full divide-y divide-gray-100 dark:divide-white/10">
                  <tbody className="divide-y divide-gray-50">
                    {c.sales.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-1.5 text-xs text-gray-400 dark:text-gray-500 w-24">{s.sale_date}</td>
                        <td className="px-2 py-1.5 text-sm text-gray-700 dark:text-gray-300 font-mono">{s.sale_number}</td>
                        <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(s.subtotal)}</td>
                        <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(s.retefuente_amount)}</td>
                        <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(s.reteica_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 dark:bg-graphite-2/60 font-medium">
                      <td colSpan={2} className="px-4 py-1.5 text-xs text-gray-400 dark:text-gray-500 text-right">Subtotal</td>
                      <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(c.total_base)}</td>
                      <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(c.total_retefuente)}</td>
                      <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(c.total_reteica)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ))}
          </div>
        )}

        {!loading && data && tab === 'retenciones-practicadas' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                ['ReteFuente', data.totals.retefuente],
                ['ReteIVA', data.totals.reteiva],
                ['ReteICA', data.totals.reteica],
                ['Total practicado', data.totals.total],
              ].map(([label, value]) => (
                <div key={label} className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-3">
                  <div className="text-xs text-gray-500 dark:text-gray-500">{label}</div>
                  <div className="text-lg font-semibold">{formatCurrency(value)}</div>
                </div>
              ))}
            </div>

            {data.by_concept.length === 0 ? (
              <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-8 text-center text-gray-400 dark:text-gray-500">
                No se practicaron retenciones a proveedores en el periodo seleccionado
              </div>
            ) : (
              <>
                <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-x-auto">
                  <div className="px-4 py-2.5 bg-gray-50 dark:bg-graphite-2 border-b border-gray-200 dark:border-white/10 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    Resumen por concepto
                  </div>
                  <table className="min-w-full divide-y divide-gray-100 dark:divide-white/10">
                    <thead>
                      <tr className="text-xs text-gray-500 dark:text-gray-400 uppercase">
                        <th className="px-4 py-2 text-left">Tipo</th>
                        <th className="px-4 py-2 text-left">Concepto</th>
                        <th className="px-4 py-2 text-right">Tarifa</th>
                        <th className="px-4 py-2 text-right">Base</th>
                        <th className="px-4 py-2 text-right">Valor retenido</th>
                        <th className="px-4 py-2 text-right">Docs.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-white/5">
                      {data.by_concept.map((c) => (
                        <tr key={`${c.code}-${c.concept}-${c.rate}`}>
                          <td className="px-4 py-1.5 text-sm text-gray-700 dark:text-gray-300">{c.type_name}</td>
                          <td className="px-4 py-1.5 text-sm text-gray-700 dark:text-gray-300">{c.concept}</td>
                          <td className="px-4 py-1.5 text-sm text-right">{c.rate}{c.rate_unit}</td>
                          <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(c.base)}</td>
                          <td className="px-4 py-1.5 text-sm text-right font-medium">{formatCurrency(c.amount)}</td>
                          <td className="px-4 py-1.5 text-xs text-right text-gray-400">{c.documents}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {data.by_supplier.map((s) => (
                  <div key={s.supplier_id} className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
                    <div className="px-4 py-2.5 bg-gray-50 dark:bg-graphite-2 border-b border-gray-200 dark:border-white/10 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">{s.supplier_name}</span>
                        {s.supplier_tax_id && <span className="text-xs text-gray-400 dark:text-gray-500 ml-2">NIT/CC {s.supplier_tax_id}</span>}
                      </div>
                      <button
                        onClick={async () => {
                          try {
                            const response = await financialReportsAPI.exportRetencionesPracticadas({ from: range.from, to: range.to, supplier_id: s.supplier_id, branch_id: branchId || undefined }, 'pdf');
                            window.open(URL.createObjectURL(response.data), '_blank');
                          } catch { toast.error('Error generando el certificado'); }
                        }}
                        className="text-xs px-2.5 py-1 rounded-md border border-gray-300 dark:border-white/10 hover:bg-gray-100 hover:dark:bg-white/5 whitespace-nowrap"
                      >
                        Certificado PDF
                      </button>
                    </div>
                    <table className="min-w-full divide-y divide-gray-100 dark:divide-white/10">
                      <tbody className="divide-y divide-gray-50 dark:divide-white/5">
                        {s.concepts.map((c) => (
                          <tr key={`${c.code}-${c.concept}-${c.rate}`}>
                            <td className="px-4 py-1.5 text-xs text-gray-500 w-28">{c.type_name}</td>
                            <td className="px-2 py-1.5 text-sm text-gray-700 dark:text-gray-300">{c.concept}</td>
                            <td className="px-4 py-1.5 text-sm text-right">{c.rate}{c.rate_unit}</td>
                            <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(c.base)}</td>
                            <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(c.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-gray-50 dark:bg-graphite-2/60 font-medium">
                          <td colSpan={4} className="px-4 py-1.5 text-xs text-gray-400 dark:text-gray-500 text-right">Total retenido</td>
                          <td className="px-4 py-1.5 text-sm text-right">{formatCurrency(s.totals.total)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {!loading && data && tab === 'libro-diario' && (
          <div className="space-y-4">
            <div className="text-sm text-gray-500 dark:text-gray-500">
              {data.entry_count} {data.entry_count === 1 ? 'asiento' : 'asientos'} · {data.line_count} {data.line_count === 1 ? 'línea' : 'líneas'}
            </div>

            {data.entries.length === 0 && (
              <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-8 text-center text-gray-400 dark:text-gray-500">
                Sin asientos contabilizados en el periodo seleccionado
              </div>
            )}

            {data.entries.map((entry) => (
              <div key={entry.id} className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
                <div className="px-4 py-2.5 bg-gray-50 dark:bg-graphite-2 border-b border-gray-200 dark:border-white/10 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span className="font-mono font-semibold text-gray-700 dark:text-gray-300">{entry.entry_number}</span>
                  <span className="text-gray-500 dark:text-gray-500">{entry.entry_date}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600">{SOURCE_TYPE_LABELS[entry.source_type] || entry.source_type}</span>
                  <span className="text-gray-600 dark:text-gray-400 dark:dark:text-gray-500 flex-1">{entry.description || '—'}</span>
                  {entry.third_party && (
                    <span className="text-xs text-gray-700 dark:text-gray-300">
                      <span className="text-gray-400">Tercero:</span> <span className="font-medium">{entry.third_party.name}</span>
                      {entry.third_party.tax_id && <span className="text-gray-400"> · {entry.third_party.tax_id}</span>}
                    </span>
                  )}
                </div>
                <table className="min-w-full divide-y divide-gray-100 dark:divide-white/10">
                  <tbody className="divide-y divide-gray-50">
                    {entry.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-1.5 text-xs font-mono text-gray-400 dark:text-gray-500 w-16">{l.account_code}</td>
                        <td className="px-2 py-1.5 text-sm text-gray-800 dark:text-gray-200">{l.account_name}</td>
                        <td className="px-2 py-1.5 text-xs text-gray-600 dark:text-gray-400 w-56">
                          {l.third_party_name
                            ? <>{l.third_party_name}{l.third_party_tax_id && <span className="text-gray-400"> · {l.third_party_tax_id}</span>}</>
                            : ''}
                        </td>
                        <td className="px-2 py-1.5 text-xs text-gray-400 dark:text-gray-500">{l.description || ''}</td>
                        <td className="px-4 py-1.5 text-sm text-right w-32">{l.debit ? formatCurrency(l.debit) : ''}</td>
                        <td className="px-4 py-1.5 text-sm text-right w-32">{l.credit ? formatCurrency(l.credit) : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 dark:bg-graphite-2/60">
                      <td colSpan={4} className="px-4 py-1.5 text-xs text-gray-400 dark:text-gray-500 text-right">Subtotal</td>
                      <td className="px-4 py-1.5 text-sm text-right font-medium">{formatCurrency(entry.total_debit)}</td>
                      <td className="px-4 py-1.5 text-sm text-right font-medium">{formatCurrency(entry.total_credit)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ))}

            {data.entries.length > 0 && (
              <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 p-4 flex justify-end gap-8 text-sm font-semibold">
                <span>Total Débito: {formatCurrency(data.totals.debit)}</span>
                <span>Total Crédito: {formatCurrency(data.totals.credit)}</span>
              </div>
            )}
          </div>
        )}

        {!loading && data && tab === 'libro-iva' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
              <div className="px-4 py-2.5 bg-gray-50 dark:bg-graphite-2 border-b border-gray-200 dark:border-white/10 text-sm font-semibold text-gray-700 dark:text-gray-300">IVA Generado (Ventas)</div>
              <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10">
                <thead className="bg-gray-50 dark:bg-graphite-2">
                  <tr>{['Fecha', 'N° Asiento', 'Origen', 'Detalle', 'Valor'].map((h) => <th key={h} className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-500 uppercase">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {data.generado.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-400 dark:text-gray-500">Sin movimientos en el periodo</td></tr>}
                  {data.generado.map((r) => (
                    <tr key={r.entry_id}>
                      <td className="px-4 py-2 text-sm text-gray-500 dark:text-gray-500">{r.entry_date}</td>
                      <td className="px-4 py-2 text-sm font-mono text-gray-500 dark:text-gray-500">{r.entry_number}</td>
                      <td className="px-4 py-2"><span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600">{SOURCE_TYPE_LABELS[r.source_type] || r.source_type}</span></td>
                      <td className="px-4 py-2 text-sm text-gray-800 dark:text-gray-200">{r.description || '—'}</td>
                      <td className="px-4 py-2 text-sm text-right">{formatCurrency(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-semibold border-t border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-graphite-2">
                    <td colSpan={4} className="px-4 py-2 text-sm">Total IVA Generado</td>
                    <td className="px-4 py-2 text-sm text-right">{formatCurrency(data.totals.generado)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="bg-white dark:bg-graphite rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
              <div className="px-4 py-2.5 bg-gray-50 dark:bg-graphite-2 border-b border-gray-200 dark:border-white/10 text-sm font-semibold text-gray-700 dark:text-gray-300">IVA Descontable (Compras)</div>
              <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10">
                <thead className="bg-gray-50 dark:bg-graphite-2">
                  <tr>{['Fecha', 'N° Asiento', 'Origen', 'Detalle', 'Valor'].map((h) => <th key={h} className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-500 uppercase">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {data.descontable.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-400 dark:text-gray-500">Sin movimientos en el periodo</td></tr>}
                  {data.descontable.map((r) => (
                    <tr key={r.entry_id}>
                      <td className="px-4 py-2 text-sm text-gray-500 dark:text-gray-500">{r.entry_date}</td>
                      <td className="px-4 py-2 text-sm font-mono text-gray-500 dark:text-gray-500">{r.entry_number}</td>
                      <td className="px-4 py-2"><span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600">{SOURCE_TYPE_LABELS[r.source_type] || r.source_type}</span></td>
                      <td className="px-4 py-2 text-sm text-gray-800 dark:text-gray-200">{r.description || '—'}</td>
                      <td className="px-4 py-2 text-sm text-right">{formatCurrency(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-semibold border-t border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-graphite-2">
                    <td colSpan={4} className="px-4 py-2 text-sm">Total IVA Descontable</td>
                    <td className="px-4 py-2 text-sm text-right">{formatCurrency(data.totals.descontable)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className={`rounded-xl border p-4 flex justify-between items-center text-base font-bold ${data.totals.iva_a_pagar >= 0 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-green-50 border-green-200 text-green-700'}`}>
              <span>{data.totals.iva_a_pagar >= 0 ? 'IVA a pagar' : 'Saldo a favor'}</span>
              <span>{formatCurrency(data.totals.iva_a_pagar)}</span>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default FinancialReportsPage;
