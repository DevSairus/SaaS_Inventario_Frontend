// frontend/src/components/accounting/EntryDetailModal.jsx
// Detalle de un asiento (solo lectura) para el análisis desde los reportes:
// balance de comprobación → tercero → libro mayor → asiento y su documento.
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { journalEntriesAPI, SOURCE_TYPE_LABELS } from '../../api/accounting';
import { formatCurrency } from '../../utils/formatters';

const STATUS_LABELS = { draft: 'Borrador', posted: 'Contabilizado', voided: 'Anulado' };

const EntryDetailModal = ({ entryId, highlightLineId, onClose }) => {
  const [entry, setEntry] = useState(null);

  useEffect(() => {
    let alive = true;
    journalEntriesAPI.getById(entryId)
      .then((res) => { if (alive) setEntry(res.data); })
      .catch((e) => { toast.error(e.response?.data?.message || 'No se pudo cargar el asiento'); onClose(); });
    return () => { alive = false; };
  }, [entryId]);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[70] p-4">
      <div className="bg-white dark:bg-graphite rounded-xl shadow-xl w-full max-w-4xl max-h-[85vh] flex flex-col">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-white/10 flex items-start justify-between gap-4">
          {entry ? (
            <div className="min-w-0">
              <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                {entry.entry_number}
                <span className="ml-2 text-xs font-normal text-gray-500">{STATUS_LABELS[entry.status] || entry.status}</span>
              </h3>
              <p className="text-xs text-gray-500">{entry.entry_date} — {entry.description}</p>
              <p className="text-xs text-gray-500 mt-1">
                Documento de origen: <span className="font-medium text-gray-700 dark:text-gray-300">{SOURCE_TYPE_LABELS[entry.source_type] || entry.source_type}</span>
                {entry.third_party && <> · {entry.third_party.name}{entry.third_party.tax_id ? ` (${entry.third_party.tax_id})` : ''}</>}
              </p>
            </div>
          ) : <span className="text-sm text-gray-400">Cargando...</span>}
          <button onClick={onClose}><XMarkIcon className="w-5 h-5 text-gray-400" /></button>
        </div>
        {entry && (
          <div className="px-5 py-4 overflow-y-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-500 uppercase">
                  <th className="text-left py-1.5">Cuenta</th>
                  <th className="text-left py-1.5 pl-3">Tercero</th>
                  <th className="text-right py-1.5">Débito</th>
                  <th className="text-right py-1.5">Crédito</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                {(entry.lines || []).map((l) => (
                  <tr key={l.id} className={l.id === highlightLineId ? 'bg-indigo-50 dark:bg-indigo-900/20' : ''}>
                    <td className="py-2">
                      <div className="text-gray-900 dark:text-gray-100">{l.account?.code} - {l.account?.name}</div>
                      {l.description && <div className="text-xs text-gray-400">{l.description}</div>}
                    </td>
                    <td className="py-2 pl-3 text-gray-700 dark:text-gray-300">{l.third_party?.name || '—'}</td>
                    <td className="py-2 text-right">{Number(l.debit) > 0 ? formatCurrency(l.debit) : '—'}</td>
                    <td className="py-2 text-right">{Number(l.credit) > 0 ? formatCurrency(l.credit) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold border-t border-gray-200 dark:border-white/10">
                  <td className="py-2" colSpan={2}>Total</td>
                  <td className="py-2 text-right">{formatCurrency(entry.total_debit)}</td>
                  <td className="py-2 text-right">{formatCurrency(entry.total_credit)}</td>
                </tr>
              </tfoot>
            </table>
            {entry.account_changes?.length > 0 && (
              <div className="mt-4 text-xs text-gray-500">
                <div className="font-semibold uppercase mb-1">Cambios de cuenta</div>
                {entry.account_changes.map((c) => (
                  <div key={c.id}>{c.from_code} → {c.to_code}: {c.reason} ({new Date(c.created_at).toLocaleDateString('es-CO')})</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default EntryDetailModal;
