// frontend/src/components/accounting/AccountThirdPartyModal.jsx
// Detalle de una cuenta del balance de comprobación por tercero: saldo
// anterior, débitos, créditos y nuevo saldo de cada tercero (incluye las
// subcuentas si la cuenta es de agrupación). Desde aquí se abre el libro
// mayor de la cuenta y el libro auxiliar del tercero.
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { financialReportsAPI } from '../../api/accounting';
import { formatCurrency } from '../../utils/formatters';
import LibroMayorModal from './LibroMayorModal';
import LibroAuxiliarModal from './LibroAuxiliarModal';

const AccountThirdPartyModal = ({ account, range, branchId, onClose }) => {
  const [data, setData] = useState(null);
  const [showLedger, setShowLedger] = useState(false);
  const [auxThirdParty, setAuxThirdParty] = useState(null);

  useEffect(() => {
    let alive = true;
    financialReportsAPI.trialBalanceThirdParties({ account_id: account.id, from: range.from, to: range.to, branch_id: branchId || undefined })
      .then((res) => { if (alive) setData(res.data); })
      .catch((e) => toast.error(e.response?.data?.message || 'Error cargando el detalle por tercero'));
    return () => { alive = false; };
  }, [account.id, range.from, range.to, branchId]);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-graphite rounded-xl shadow-xl w-full max-w-5xl max-h-[85vh] flex flex-col">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-white/10 flex items-start justify-between gap-4">
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-gray-100">Saldos por tercero</h3>
            <p className="text-sm text-gray-500 font-mono">{account.code} — {account.name}</p>
            <p className="text-xs text-gray-400">{range.from} a {range.to}{account.is_detail ? '' : ' · incluye sus subcuentas'}</p>
          </div>
          <div className="flex items-center gap-2">
            {account.is_detail && (
              <button onClick={() => setShowLedger(true)} className="px-3 py-1.5 text-sm font-medium text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-50">
                Ver libro mayor
              </button>
            )}
            <button onClick={onClose}><XMarkIcon className="w-5 h-5 text-gray-400" /></button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1 p-5">
          {!data && <div className="text-center py-10 text-gray-400">Cargando...</div>}
          {data && (
            <table className="min-w-full text-sm divide-y divide-gray-200 dark:divide-white/10">
              <thead className="bg-gray-50 dark:bg-graphite-2">
                <tr>
                  {['Tercero', 'Saldo anterior', 'Débitos', 'Créditos', 'Nuevo saldo'].map((h, i) => (
                    <th key={h} className={`px-3 py-2 text-xs font-medium text-gray-500 uppercase ${i ? 'text-right' : 'text-left'}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                {data.rows.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-gray-400">Sin saldos ni movimientos</td></tr>}
                {data.rows.map((r) => (
                  <tr key={r.third_party_id || 'none'}>
                    <td className="px-3 py-2">
                      {r.third_party_id ? (
                        <button type="button" onClick={() => setAuxThirdParty({ id: r.third_party_id, name: r.name, tax_id: r.tax_id, type: r.type })} className="text-left text-indigo-700 hover:underline">
                          {r.name}
                        </button>
                      ) : <span className="italic text-gray-500">{r.name}</span>}
                      {r.tax_id && <div className="text-xs text-gray-400">{r.tax_id}</div>}
                    </td>
                    <td className="px-3 py-2 text-right">{formatCurrency(r.opening)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(r.debit)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(r.credit)}</td>
                    <td className={`px-3 py-2 text-right font-medium ${r.closing < 0 ? 'text-rose-700' : ''}`}>{formatCurrency(r.closing)}</td>
                  </tr>
                ))}
              </tbody>
              {data.rows.length > 0 && (
                <tfoot>
                  <tr className="font-semibold border-t border-gray-200 bg-gray-50 dark:bg-graphite-2">
                    <td className="px-3 py-2">Total</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(data.totals.opening)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(data.totals.debit)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(data.totals.credit)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(data.totals.closing)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}
          <p className="text-xs text-gray-400 mt-3">Saldos en débito − crédito (los de naturaleza crédito salen negativos). Clic en un tercero abre su libro auxiliar.</p>
        </div>
      </div>
      {showLedger && <LibroMayorModal account={account} initialRange={range} initialBranchId={branchId} onClose={() => setShowLedger(false)} />}
      {auxThirdParty && <LibroAuxiliarModal thirdParty={auxThirdParty} onClose={() => setAuxThirdParty(null)} />}
    </div>
  );
};

export default AccountThirdPartyModal;
