// Informe de una caja discriminado y agrupado por medio de pago: cada
// movimiento bajo su medio, subtotal por medio y gran total. PDF y Excel los
// arma el backend (GET /cash-sessions/:id/method-report).
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { XMarkIcon, DocumentArrowDownIcon, PrinterIcon } from '@heroicons/react/24/outline';
import { cashSessionsAPI } from '../../api/cashSessions';
import { formatCurrency } from '../../utils/formatters';

const money = (v) => (Number(v) ? formatCurrency(v) : '');

export default function CashMethodReportModal({ sessionId, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState('');

  useEffect(() => {
    if (!sessionId) return;
    setLoading(true);
    cashSessionsAPI.getMethodReport(sessionId)
      .then((res) => setData(res.data.data))
      .catch((err) => { toast.error(err.response?.data?.message || 'No se pudo cargar el informe'); onClose?.(); })
      .finally(() => setLoading(false));
  }, [sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const download = async (format) => {
    setDownloading(format);
    try {
      const res = await cashSessionsAPI.downloadMethodReport(sessionId, format);
      const type = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const url = URL.createObjectURL(new Blob([res.data], { type }));
      if (format === 'pdf') {
        window.open(url, '_blank', 'noopener');
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = `caja-medios-${data?.session?.session_date || 'informe'}.xlsx`;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      toast.error('No se pudo generar el archivo');
    } finally {
      setDownloading('');
    }
  };

  if (!sessionId) return null;
  const report = data?.report;
  const th = 'px-2 py-1.5 text-xs font-medium text-gray-500 uppercase whitespace-nowrap';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white dark:bg-graphite-1 rounded-xl shadow-xl w-full max-w-5xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-200 dark:border-white/10">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Caja por medio de pago</h3>
            {data?.session && (
              <p className="text-sm text-gray-500">
                Caja del {String(data.session.session_date).split('-').reverse().join('/')}
                {data.session.branch?.name ? ` · ${data.session.branch.name}` : ''}
                {data.session.status !== 'closed' ? ' · abierta (informe parcial)' : ''}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={!report || !!downloading} onClick={() => download('pdf')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">
              <PrinterIcon className="w-4 h-4" /> {downloading === 'pdf' ? 'Generando…' : 'PDF'}
            </button>
            <button type="button" disabled={!report || !!downloading} onClick={() => download('xlsx')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">
              <DocumentArrowDownIcon className="w-4 h-4" /> {downloading === 'xlsx' ? 'Generando…' : 'Excel'}
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600" aria-label="Cerrar">
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-5">
          {loading && <p className="text-sm text-gray-500">Cargando…</p>}
          {report && report.groups.length === 0 && <p className="text-sm text-gray-500">La caja no tiene movimientos.</p>}

          {report?.groups.map((g) => (
            <section key={g.key}>
              <h4 className="font-semibold text-red-800 dark:text-red-300 mb-1.5">
                {g.label} <span className="text-sm font-normal text-gray-500">({g.count} movimiento{g.count === 1 ? '' : 's'})</span>
              </h4>
              <div className="overflow-x-auto border border-gray-200 dark:border-white/10 rounded-lg">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-white/5">
                    <tr>
                      <th className={`${th} text-left`}>Fecha/hora</th>
                      <th className={`${th} text-left`}>Origen</th>
                      <th className={`${th} text-left`}>Documento</th>
                      <th className={`${th} text-left`}>Detalle</th>
                      <th className={`${th} text-left`}>Medio</th>
                      <th className={`${th} text-right`}>Entrada</th>
                      <th className={`${th} text-right`}>Salida</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {g.rows.map((r, i) => (
                      <tr key={i} className={r.source === 'opening' ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''}>
                        <td className="px-2 py-1.5 whitespace-nowrap text-gray-600">{r.when}</td>
                        <td className="px-2 py-1.5 whitespace-nowrap text-gray-700 dark:text-gray-300">{r.source_label}</td>
                        <td className="px-2 py-1.5 whitespace-nowrap text-gray-700 dark:text-gray-300">{r.reference}</td>
                        <td className="px-2 py-1.5 text-gray-600 dark:text-gray-400">{r.detail}</td>
                        <td className="px-2 py-1.5 text-gray-600 dark:text-gray-400">{r.method_label}</td>
                        <td className="px-2 py-1.5 text-right whitespace-nowrap text-green-700">{money(r.in)}</td>
                        <td className="px-2 py-1.5 text-right whitespace-nowrap text-red-600">{money(r.out)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50 dark:bg-white/5 font-semibold">
                    <tr>
                      <td colSpan={4} className="px-2 py-1.5 text-gray-900 dark:text-gray-100">Total {g.label.toLowerCase()}</td>
                      <td className="px-2 py-1.5 whitespace-nowrap text-gray-900 dark:text-gray-100">Neto {formatCurrency(g.net)}</td>
                      <td className="px-2 py-1.5 text-right whitespace-nowrap text-green-700">{formatCurrency(g.total_in)}</td>
                      <td className="px-2 py-1.5 text-right whitespace-nowrap text-red-600">{g.total_out ? formatCurrency(g.total_out) : '—'}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          ))}

          {report?.groups.length > 0 && (
            <section>
              <h4 className="font-semibold text-red-800 dark:text-red-300 mb-1.5">Resumen por medio de pago</h4>
              <div className="overflow-x-auto border border-gray-200 dark:border-white/10 rounded-lg">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-white/5">
                    <tr>
                      <th className={`${th} text-left`}>Medio</th>
                      <th className={`${th} text-right`}>Movimientos</th>
                      <th className={`${th} text-right`}>Entradas</th>
                      <th className={`${th} text-right`}>Salidas</th>
                      <th className={`${th} text-right`}>Neto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {report.groups.map((g) => (
                      <tr key={g.key}>
                        <td className="px-2 py-1.5 text-gray-800 dark:text-gray-200">{g.label}</td>
                        <td className="px-2 py-1.5 text-right text-gray-600">{g.count}</td>
                        <td className="px-2 py-1.5 text-right text-green-700">{formatCurrency(g.total_in)}</td>
                        <td className="px-2 py-1.5 text-right text-red-600">{g.total_out ? formatCurrency(g.total_out) : '—'}</td>
                        <td className="px-2 py-1.5 text-right font-medium text-gray-900 dark:text-gray-100">{formatCurrency(g.net)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-100 dark:bg-white/10 font-bold text-gray-900 dark:text-gray-100">
                      <td className="px-2 py-2">GRAN TOTAL</td>
                      <td className="px-2 py-2 text-right">{report.count}</td>
                      <td className="px-2 py-2 text-right text-green-700">{formatCurrency(report.total_in)}</td>
                      <td className="px-2 py-2 text-right text-red-600">{report.total_out ? formatCurrency(report.total_out) : '—'}</td>
                      <td className="px-2 py-2 text-right">{formatCurrency(report.net)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {report.opening_amount > 0 && (
                <p className="text-xs text-gray-500 mt-1.5">
                  Las entradas del efectivo incluyen la base de apertura ({formatCurrency(report.opening_amount)}).
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
