// frontend/src/components/accounting/LibroMayorModal.jsx
import React, { useState, useEffect, useRef } from 'react';
import { financialReportsAPI, SOURCE_TYPE_LABELS } from '../../api/accounting';
import EntryDetailModal from './EntryDetailModal';
import useBranchStore from '../../store/branchStore';
import toast from 'react-hot-toast';
import { XMarkIcon, DocumentArrowDownIcon, TableCellsIcon } from '@heroicons/react/24/outline';
import { formatCurrency } from '../../utils/formatters';

const toLocalDateString = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Modal de Libro Mayor — se dispara desde el Plan de Cuentas (clic en una
 * cuenta de detalle). Muestra saldo inicial + movimientos con saldo corrido
 * y permite exportar a Excel/PDF con los mismos filtros.
 */
const LibroMayorModal = ({ account, onClose, initialRange, initialBranchId }) => {
  const { branches, fetchBranches } = useBranchStore();
  const [branchId, setBranchId] = useState(initialBranchId || '');
  const [range, setRange] = useState({
    from: initialRange?.from || toLocalDateString(new Date(new Date().setDate(1))),
    to: initialRange?.to || toLocalDateString(new Date()),
  });
  const [openEntry, setOpenEntry] = useState(null); // { id, lineId }
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [downloading, setDownloading] = useState(null); // 'excel' | 'pdf' | null
  const requestIdRef = useRef(0);

  useEffect(() => { fetchBranches(); }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [account?.id]);

  const load = async () => {
    if (!account) return;
    const requestId = ++requestIdRef.current;
    try {
      setLoading(true);
      setData(null);
      const branch_id = branchId || undefined;
      const res = await financialReportsAPI.libroMayor(account.id, { from: range.from, to: range.to, branch_id });
      if (requestIdRef.current === requestId) setData(res.data);
    } catch (error) {
      if (requestIdRef.current === requestId) toast.error(error.response?.data?.message || 'Error generando el libro mayor');
    } finally {
      if (requestIdRef.current === requestId) setLoading(false);
    }
  };

  const handleExport = async (format) => {
    const branch_id = branchId || undefined;
    try {
      setDownloading(format);
      const response = await financialReportsAPI.exportLibroMayor(account.id, { from: range.from, to: range.to, branch_id }, format);
      const url = URL.createObjectURL(response.data);
      const ext = format === 'pdf' ? 'pdf' : 'xlsx';
      const filename = `Libro-Mayor-${account.code}-${range.from}_${range.to}.${ext}`;

      if (format === 'pdf') {
        window.open(url, '_blank');
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      toast.error(`Error generando el ${format === 'pdf' ? 'PDF' : 'Excel'} del libro mayor`);
    } finally {
      setDownloading(null);
    }
  };

  if (!account) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-graphite rounded-xl shadow-xl w-full max-w-5xl max-h-[85vh] flex flex-col">
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between dark:border-white/10">
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-gray-100">Libro Mayor</h3>
            <p className="text-sm text-gray-500 font-mono dark:text-gray-500">{account.code} — {account.name}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-gray-200 flex flex-wrap items-center gap-3 dark:border-white/10">
          <span className="text-sm text-gray-500 dark:text-gray-400">Periodo:</span>
          <input type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm dark:bg-graphite-2 dark:border-white/10 dark:text-gray-100" />
          <span className="text-gray-400 text-sm dark:text-gray-500">a</span>
          <input type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm dark:bg-graphite-2 dark:border-white/10 dark:text-gray-100" />
          <button onClick={load} className="px-3 py-1.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">Generar</button>
          {branches.length > 1 && (
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm dark:bg-graphite-2 dark:border-white/10 dark:text-gray-100">
              <option value="">Todas las sedes</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}

          <div className="flex-1" />

          <button
            onClick={() => handleExport('excel')}
            disabled={downloading !== null || !data}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 disabled:opacity-50 dark:text-green-300 dark:bg-green-900/30 dark:border-green-800/40 dark:hover:bg-green-900/50"
          >
            <TableCellsIcon className="w-4 h-4" />
            {downloading === 'excel' ? 'Generando...' : 'Excel'}
          </button>
          <button
            onClick={() => handleExport('pdf')}
            disabled={downloading !== null || !data}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 dark:text-red-300 dark:bg-red-900/30 dark:border-red-800/40 dark:hover:bg-red-900/50"
          >
            <DocumentArrowDownIcon className="w-4 h-4" />
            {downloading === 'pdf' ? 'Generando...' : 'PDF'}
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          {loading && <div className="text-center py-12 text-gray-400 dark:text-gray-500">Generando...</div>}

          {!loading && data && (
            <div className="p-5">
              <div className="flex justify-between text-sm text-gray-500 mb-3 dark:text-gray-400">
                <span>Saldo inicial: <span className="font-semibold text-gray-800 dark:text-gray-200">{formatCurrency(data.opening_balance)}</span></span>
                <span>{data.movement_count} {data.movement_count === 1 ? 'movimiento' : 'movimientos'}</span>
              </div>

              <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10">
                <thead className="bg-gray-50 dark:bg-graphite-2">
                  <tr>
                    {['Fecha', 'N° Asiento', 'Tercero', 'Detalle', 'Débito', 'Crédito', 'Saldo'].map((h) => (
                      <th key={h} className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase dark:text-gray-400">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {data.movements.length === 0 && (
                    <tr><td colSpan={7} className="px-3 py-8 text-center text-gray-400 dark:text-gray-500">Sin movimientos en el periodo seleccionado</td></tr>
                  )}
                  {data.movements.map((m) => (
                    <tr key={m.line_id}>
                      <td className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">{m.entry_date}</td>
                      <td className="px-3 py-2 text-sm">
                        <button type="button" onClick={() => setOpenEntry({ id: m.entry_id, lineId: m.line_id })} className="font-mono text-indigo-700 hover:underline dark:text-indigo-300">{m.entry_number}</button>
                        <div className="text-xs text-gray-400">{SOURCE_TYPE_LABELS[m.source_type] || m.source_type}</div>
                      </td>
                      <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300 max-w-[14rem]">
                        {m.third_party_name ? (
                          <div className="min-w-0" title={m.third_party_inherited ? 'Tercero del asiento (la línea no tiene tercero propio)' : undefined}>
                            <div className={`truncate ${m.third_party_inherited ? 'italic text-gray-500 dark:text-gray-400' : ''}`}>{m.third_party_name}</div>
                            {m.third_party_tax_id && <div className="text-xs text-gray-400">{m.third_party_tax_id}</div>}
                          </div>
                        ) : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-3 py-2 text-sm text-gray-800 dark:text-gray-200">{m.description || '—'}</td>
                      <td className="px-3 py-2 text-sm text-right dark:text-gray-300">{m.debit ? formatCurrency(m.debit) : ''}</td>
                      <td className="px-3 py-2 text-sm text-right dark:text-gray-300">{m.credit ? formatCurrency(m.credit) : ''}</td>
                      <td className="px-3 py-2 text-sm text-right font-medium dark:text-gray-100">{formatCurrency(m.running_balance)}</td>
                    </tr>
                  ))}
                </tbody>
                {data.movements.length > 0 && (
                  <tfoot>
                    <tr className="font-semibold border-t border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-graphite-2">
                      <td colSpan={4} className="px-3 py-2 text-sm dark:text-gray-200">Total periodo / Saldo final</td>
                      <td className="px-3 py-2 text-sm text-right dark:text-gray-200">{formatCurrency(data.totals.debit)}</td>
                      <td className="px-3 py-2 text-sm text-right dark:text-gray-200">{formatCurrency(data.totals.credit)}</td>
                      <td className="px-3 py-2 text-sm text-right dark:text-gray-200">{formatCurrency(data.closing_balance)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>
      </div>
      {openEntry && <EntryDetailModal entryId={openEntry.id} highlightLineId={openEntry.lineId} onClose={() => setOpenEntry(null)} />}
    </div>
  );
};

export default LibroMayorModal;
