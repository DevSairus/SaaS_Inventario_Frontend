// frontend/src/pages/accounting/JournalEntriesPage.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { journalEntriesAPI, chartOfAccountsAPI, SOURCE_TYPE_LABELS } from '../../api/accounting';
import useBranchStore from '../../store/branchStore';
import Layout from '../../components/layout/Layout';
import toast from 'react-hot-toast';
import { PlusIcon, XMarkIcon, CheckIcon, TrashIcon } from '@heroicons/react/24/outline';
import { formatCurrency } from '../../utils/formatters';
import NumericInput from '../../components/inputs/NumericInput';
import Combobox, { HighlightMatch } from '../../components/common/Combobox';
import ThirdPartyPicker, { ThirdPartyBadge } from '../../components/accounting/ThirdPartyPicker';
import Pagination from '../../components/common/Pagination';
import usePaginatedList from '../../hooks/usePaginatedList';
import useTenantStore from '../../store/tenantStore';
import { getProjectOptions } from '../../api/projects';
import { promptDialog } from '../../utils/dialogs';

import useIsAccountingAssistant from '../../hooks/useIsAccountingAssistant';
import useAuthStore from '../../store/authStore';
const STATUS_STYLES = {
  draft: 'bg-yellow-100 text-yellow-800',
  posted: 'bg-green-100 text-green-800',
  voided: 'bg-gray-200 text-gray-600',
};
const STATUS_LABELS = { draft: 'Borrador', posted: 'Contabilizado', voided: 'Anulado' };

const toLocalDateString = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const emptyLine = () => ({ account_id: '', debit: '', credit: '', description: '', third_party: null, project_id: '' });

// "Cliente: Juan Pérez · 123" para mostrar el tercero en una celda
const ThirdPartyCell = ({ tp, muted = false, extra = 0 }) => {
  if (!tp) return <span className="text-gray-300">—</span>;
  return (
    <div className={`min-w-0 ${muted ? 'opacity-70' : ''}`}>
      <div className="flex items-center gap-1.5">
        <span className="truncate text-gray-800 dark:text-gray-200">{tp.name}</span>
        <ThirdPartyBadge type={tp.type} />
      </div>
      {(tp.tax_id || extra > 1) && (
        <div className="text-xs text-gray-400">
          {tp.tax_id}{extra > 1 ? `${tp.tax_id ? ' · ' : ''}+${extra - 1} tercero(s) más` : ''}
        </div>
      )}
    </div>
  );
};

const JournalEntriesPage = () => {
  const isAssistant = useIsAccountingAssistant();
  // Cambiar la cuenta de una línea: admin y contador (no el auxiliar ni el gerente).
  const userRole = useAuthStore((s) => s.user?.role);
  const canChangeAccount = ['admin', 'super_admin', 'accountant'].includes(userRole);
  const [accountChange, setAccountChange] = useState(null); // { line, account_id, reason, saving }
  const [filters, setFilters] = useState({ status: '', source_type: '', from: '', to: '', branch_id: '' });
  const [thirdPartyFilter, setThirdPartyFilter] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const { branches, fetchBranches } = useBranchStore();
  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [accounts, setAccounts] = useState([]);
  // Dimensión de proyecto por línea (solo con el módulo Proyectos).
  const hasProjects = useTenantStore((s) => s.enabledModules?.includes('projects'));
  const [projectOptions, setProjectOptions] = useState([]);
  useEffect(() => {
    if (hasProjects) getProjectOptions().then((r) => setProjectOptions(r.data || [])).catch(() => {});
  }, [hasProjects]);
  const [entryForm, setEntryForm] = useState({ entry_date: toLocalDateString(new Date()), description: '', lines: [emptyLine(), emptyLine()] });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchText.trim()), 350);
    return () => clearTimeout(t);
  }, [searchText]);
  useEffect(() => { fetchBranches(); }, []);

  const list = usePaginatedList(
    (params, opts) => journalEntriesAPI.getAll(params, opts),
    {
      filters: { ...filters, third_party_id: thirdPartyFilter?.id, q: debouncedSearch },
      onError: () => toast.error('Error cargando los asientos'),
    },
  );
  const entries = list.rows;
  const loading = list.loading;
  const load = list.reload;

  const openDetail = async (id) => {
    try {
      const res = await journalEntriesAPI.getById(id);
      setSelected(res.data);
    } catch {
      toast.error('Error cargando el asiento');
    }
  };

  const handlePost = async (id) => {
    try {
      await journalEntriesAPI.post(id);
      toast.success('Asiento contabilizado');
      setSelected(null);
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al contabilizar');
    }
  };

  const handleVoid = async (id) => {
    const reason = await promptDialog('Motivo de la anulación', { multiline: true, confirmText: 'Anular', tone: 'danger' });
    if (reason === null) return;
    try {
      await journalEntriesAPI.void(id, reason);
      toast.success('Asiento anulado');
      setSelected(null);
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al anular');
    }
  };

  const openAccountChange = async (line) => {
    try {
      if (!accounts.length) {
        const res = await chartOfAccountsAPI.getAll();
        setAccounts((res.data || []).filter((a) => a.accepts_entries));
      }
      setAccountChange({ line, account_id: '', reason: '', saving: false });
    } catch (error) {
      toast.error(error.response?.data?.message || 'No se pudo cargar el plan de cuentas');
    }
  };

  const saveAccountChange = async () => {
    const ch = accountChange;
    if (!ch?.account_id) return toast.error('Elija la cuenta nueva');
    if ((ch.reason || '').trim().length < 10) return toast.error('Escriba el motivo del cambio (mínimo 10 caracteres)');
    setAccountChange((c) => ({ ...c, saving: true }));
    try {
      const res = await journalEntriesAPI.changeLineAccount(selected.id, ch.line.id, { account_id: ch.account_id, reason: ch.reason.trim() });
      toast.success(res.message || 'Cuenta cambiada');
      setAccountChange(null);
      openDetail(selected.id);
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al cambiar la cuenta');
      setAccountChange((c) => (c ? { ...c, saving: false } : c));
    }
  };

  const handleReverse = async (id) => {
    const reason = await promptDialog('Motivo de la reversión', { multiline: true, confirmText: 'Reversar', tone: 'danger' });
    if (reason === null) return;
    try {
      await journalEntriesAPI.reverse(id, reason);
      toast.success('Asiento reversado: se creó un asiento contrario');
      setSelected(null);
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al reversar');
    }
  };

  const openCreate = async () => {
    try {
      const res = await chartOfAccountsAPI.getAll();
      setAccounts((res.data || []).filter((a) => a.accepts_entries));
      setEditingId(null);
      setEntryForm({ entry_date: toLocalDateString(new Date()), description: '', lines: [emptyLine(), emptyLine()] });
      setShowCreate(true);
    } catch {
      toast.error('Error cargando el plan de cuentas');
    }
  };

  const openEdit = async (entry) => {
    try {
      const res = await chartOfAccountsAPI.getAll();
      setAccounts((res.data || []).filter((a) => a.accepts_entries));
      setEditingId(entry.id);
      setEntryForm({
        entry_date: entry.entry_date,
        description: entry.description || '',
        lines: (entry.lines || []).map((l) => ({
          account_id: l.account_id,
          debit: Number(l.debit) > 0 ? l.debit : '',
          credit: Number(l.credit) > 0 ? l.credit : '',
          description: l.description || '',
          third_party: l.third_party || (l.third_party_id ? { id: l.third_party_id, name: 'Tercero', tax_id: '' } : null),
          project_id: l.project_id || '',
        })),
      });
      setSelected(null);
      setShowCreate(true);
    } catch {
      toast.error('Error cargando el plan de cuentas');
    }
  };

  const updateLine = (idx, field, value) => {
    setEntryForm((f) => {
      const lines = [...f.lines];
      lines[idx] = { ...lines[idx], [field]: value };
      return { ...f, lines };
    });
  };

  const addLine = () => setEntryForm((f) => ({ ...f, lines: [...f.lines, emptyLine()] }));
  const removeLine = (idx) => setEntryForm((f) => ({ ...f, lines: f.lines.filter((_, i) => i !== idx) }));

  const { totalDebit, totalCredit } = useMemo(() => {
    return entryForm.lines.reduce(
      (acc, l) => ({ totalDebit: acc.totalDebit + Number(l.debit || 0), totalCredit: acc.totalCredit + Number(l.credit || 0) }),
      { totalDebit: 0, totalCredit: 0 }
    );
  }, [entryForm.lines]);
  const balanced = Math.abs(totalDebit - totalCredit) < 0.01 && totalDebit > 0;

  const handleCreateEntry = async (e) => {
    e.preventDefault();
    if (!balanced) { toast.error('El asiento no cuadra: débito debe ser igual a crédito'); return; }
    try {
      setSaving(true);
      const payload = {
        entry_date: entryForm.entry_date,
        description: entryForm.description,
        lines: entryForm.lines
          .filter((l) => l.account_id && (Number(l.debit) > 0 || Number(l.credit) > 0))
          .map((l) => ({
            account_id: l.account_id,
            debit: Number(l.debit || 0),
            credit: Number(l.credit || 0),
            description: l.description,
            third_party_id: l.third_party?.id || null,
            project_id: l.project_id || null,
          })),
      };
      if (editingId) {
        await journalEntriesAPI.update(editingId, payload);
        toast.success('Asiento actualizado');
      } else {
        await journalEntriesAPI.create(payload);
        toast.success('Asiento manual creado en borrador');
      }
      setShowCreate(false);
      setEditingId(null);
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || (editingId ? 'Error al actualizar el asiento' : 'Error al crear el asiento'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout>
      <div className="p-4 md:p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-gray-900">Asientos Contables</h1>
            <p className="text-sm text-gray-500 mt-1">Ventas, compras y gastos generan asientos automáticos en borrador para tu revisión</p>
          </div>
          <button onClick={openCreate} className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">
            <PlusIcon className="w-4 h-4" /> Asiento Manual
          </button>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center gap-3">
          <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm">
            <option value="">Todos los estados</option>
            <option value="draft">Borrador</option>
            <option value="posted">Contabilizado</option>
            <option value="voided">Anulado</option>
          </select>
          <select value={filters.source_type} onChange={(e) => setFilters((f) => ({ ...f, source_type: e.target.value }))} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm">
            <option value="">Todos los orígenes</option>
            {Object.entries(SOURCE_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input type="date" value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm" />
          <span className="text-gray-400 text-sm">a</span>
          <input type="date" value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm" />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="N° o descripción..."
            className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm w-44"
          />
          <ThirdPartyPicker
            value={thirdPartyFilter}
            onChange={setThirdPartyFilter}
            placeholder="Filtrar por tercero..."
            className="w-64"
          />
          {branches.length > 1 && (
            <select value={filters.branch_id} onChange={(e) => setFilters((f) => ({ ...f, branch_id: e.target.value }))} className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm">
              <option value="">Todas las sedes</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {list.total > 0 && (
            <Pagination {...list.paginationProps} variant="top" className="px-4 py-2 border-b border-gray-100 dark:border-white/10" />
          )}
          <div className={`overflow-x-auto transition-opacity ${loading && entries.length ? 'opacity-60' : ''}`}>
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {['N°', 'Fecha', 'Origen', 'Tercero', 'Descripción', 'Débito', 'Crédito', 'Estado', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading && entries.length === 0 && <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-400">Cargando...</td></tr>}
                {!loading && entries.length === 0 && <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-400">Sin asientos</td></tr>}
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => openDetail(entry.id)}>
                    <td className="px-4 py-2.5 text-sm font-mono text-gray-600 whitespace-nowrap">{entry.entry_number}</td>
                    <td className="px-4 py-2.5 text-sm text-gray-600 whitespace-nowrap">{entry.entry_date}</td>
                    <td className="px-4 py-2.5 text-sm text-gray-600">{SOURCE_TYPE_LABELS[entry.source_type] || entry.source_type}</td>
                    <td className="px-4 py-2.5 text-sm max-w-[16rem]"><ThirdPartyCell tp={entry.third_party} extra={entry.third_party?.count} /></td>
                    <td className="px-4 py-2.5 text-sm text-gray-600 max-w-xs truncate" title={entry.description}>{entry.description}</td>
                    <td className="px-4 py-2.5 text-sm text-gray-900 whitespace-nowrap">{formatCurrency(entry.total_debit)}</td>
                    <td className="px-4 py-2.5 text-sm text-gray-900 whitespace-nowrap">{formatCurrency(entry.total_credit)}</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_STYLES[entry.status]}`}>{STATUS_LABELS[entry.status]}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {entry.status === 'draft' && !isAssistant && (
                        <button onClick={(e) => { e.stopPropagation(); handlePost(entry.id); }} className="text-xs text-indigo-600 hover:underline font-medium">
                          Contabilizar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-gray-200">
            <Pagination {...list.paginationProps} />
          </div>
        </div>
      </div>

      {/* Detalle */}
      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-gray-200 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-semibold text-gray-900">
                  {selected.entry_number}
                  <span className="ml-2 text-xs font-normal text-gray-500">{SOURCE_TYPE_LABELS[selected.source_type] || selected.source_type}</span>
                </h3>
                <p className="text-xs text-gray-500">{selected.entry_date} — {selected.description}</p>
                {selected.third_party && (
                  <div className="mt-1.5 inline-flex items-center gap-2 text-sm bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1">
                    <span className="text-xs text-gray-500">Tercero:</span>
                    <span className="font-medium text-gray-900">{selected.third_party.name}</span>
                    {selected.third_party.tax_id && <span className="text-xs text-gray-500">{selected.third_party.tax_id}</span>}
                    <ThirdPartyBadge type={selected.third_party.type} />
                  </div>
                )}
              </div>
              <button onClick={() => setSelected(null)}><XMarkIcon className="w-5 h-5 text-gray-400" /></button>
            </div>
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
                <tbody className="divide-y divide-gray-100">
                  {selected.lines?.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2">
                        <div className="text-gray-900">{l.account?.code} - {l.account?.name}</div>
                        {l.description && <div className="text-xs text-gray-400">{l.description}</div>}
                        {l.project && <div className="text-xs text-orange-700">Proyecto {l.project.code} · {l.project.name}</div>}
                        {canChangeAccount && selected.status !== 'voided' && (
                          <button type="button" onClick={() => openAccountChange(l)} className="mt-0.5 text-xs text-indigo-600 hover:underline">
                            Cambiar cuenta
                          </button>
                        )}
                      </td>
                      <td className="py-2 pl-3 max-w-[14rem]"><ThirdPartyCell tp={l.third_party} /></td>
                      <td className="py-2 text-right">{Number(l.debit) > 0 ? formatCurrency(l.debit) : '—'}</td>
                      <td className="py-2 text-right">{Number(l.credit) > 0 ? formatCurrency(l.credit) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-semibold border-t border-gray-200">
                    <td className="py-2" colSpan={2}>Total</td>
                    <td className="py-2 text-right">{formatCurrency(selected.total_debit)}</td>
                    <td className="py-2 text-right">{formatCurrency(selected.total_credit)}</td>
                  </tr>
                </tfoot>
              </table>
              {selected.account_changes?.length > 0 && (
                <div className="mt-4 border-t border-gray-100 pt-3">
                  <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Cambios de cuenta</h4>
                  <ul className="space-y-2">
                    {selected.account_changes.map((c) => (
                      <li key={c.id} className="text-sm bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                        <div className="text-gray-900">
                          <span className="font-mono">{c.from_code}</span> {c.from_name} → <span className="font-mono">{c.to_code}</span> {c.to_name}
                        </div>
                        <div className="text-xs text-gray-600 mt-0.5">Motivo: {c.reason}</div>
                        <div className="text-xs text-gray-400 mt-0.5">
                          {new Date(c.created_at).toLocaleString('es-CO')} · {[c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || 'Usuario'}
                          {c.entry_status === 'posted' ? ' · asiento contabilizado' : ' · asiento en borrador'}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="px-5 py-4 border-t border-gray-200 flex items-center justify-between">
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_STYLES[selected.status]}`}>{STATUS_LABELS[selected.status]}</span>
              <div className="flex gap-2">
                {selected.status === 'draft' && selected.source_type === 'manual' && (
                  <button onClick={() => openEdit(selected)} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-indigo-600 border border-indigo-200 rounded-lg hover:bg-indigo-50">
                    Editar
                  </button>
                )}
                {selected.status === 'draft' && !isAssistant && (
                  <button onClick={() => handlePost(selected.id)} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-white bg-green-600 rounded-lg hover:bg-green-700">
                    <CheckIcon className="w-4 h-4" /> Contabilizar
                  </button>
                )}
                {selected.status === 'posted' && !selected.reversed_by_entry_id && !isAssistant && (
                  <button onClick={() => handleReverse(selected.id)} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-amber-700 border border-amber-200 rounded-lg hover:bg-amber-50">
                    Reversar
                  </button>
                )}
                {selected.status !== 'voided' && !isAssistant && (
                  <button onClick={() => handleVoid(selected.id)} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50">
                    <TrashIcon className="w-4 h-4" /> Anular
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cambiar la cuenta de una línea (solo la cuenta, con motivo) */}
      {accountChange && selected && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Cambiar cuenta de la línea</h3>
              <button type="button" onClick={() => setAccountChange(null)}><XMarkIcon className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="px-5 py-4 space-y-3 text-sm">
              <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                <div className="text-xs text-gray-500">Cuenta actual</div>
                <div className="text-gray-900">{accountChange.line.account?.code} - {accountChange.line.account?.name}</div>
                <div className="text-xs text-gray-500 mt-1">
                  {Number(accountChange.line.debit) > 0 ? `Débito ${formatCurrency(accountChange.line.debit)}` : `Crédito ${formatCurrency(accountChange.line.credit)}`}
                  {accountChange.line.third_party ? ` · ${accountChange.line.third_party.name}` : ''}
                </div>
              </div>
              <p className="text-xs text-gray-500">
                Solo se cambia la cuenta. El valor, el tercero, la fecha y el documento de origen
                ({SOURCE_TYPE_LABELS[selected.source_type] || selected.source_type}) no cambian. El cambio queda registrado con su motivo.
              </p>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Cuenta nueva</label>
                <Combobox
                  placeholder="Buscar cuenta por código o nombre..."
                  items={accounts.filter((a) => a.id !== accountChange.line.account_id)}
                  value={accountChange.account_id || null}
                  displayValue={(() => { const a = accounts.find((x) => x.id === accountChange.account_id); return a ? `${a.code} - ${a.name}` : ''; })()}
                  onSelect={(a) => setAccountChange((c) => ({ ...c, account_id: a.id }))}
                  onClear={() => setAccountChange((c) => ({ ...c, account_id: '' }))}
                  getSearchText={(a) => `${a.code} ${a.name}`}
                  filterFn={(a, q) => String(a.code).startsWith(q.trim())}
                  panelMinWidth={360}
                  renderItem={(a, q) => (
                    <div className="flex gap-2">
                      <span className="font-mono text-gray-500 w-20 flex-shrink-0"><HighlightMatch text={a.code} query={q} /></span>
                      <span className="text-gray-800"><HighlightMatch text={a.name} query={q} /></span>
                    </div>
                  )}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Motivo del cambio</label>
                <textarea
                  rows={3}
                  value={accountChange.reason}
                  onChange={(e) => setAccountChange((c) => ({ ...c, reason: e.target.value }))}
                  placeholder="Ej.: la compra se registró en la cuenta de gastos y corresponde a inventario"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-4 border-t border-gray-200 flex justify-end gap-2">
              <button type="button" onClick={() => setAccountChange(null)} className="px-3 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">Cancelar</button>
              <button type="button" disabled={accountChange.saving} onClick={saveAccountChange} className="px-3 py-2 text-sm text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                {accountChange.saving ? 'Guardando...' : 'Cambiar cuenta'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Crear asiento manual */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleCreateEntry}>
              <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">{editingId ? 'Editar Asiento Manual' : 'Nuevo Asiento Manual'}</h3>
                <button type="button" onClick={() => { setShowCreate(false); setEditingId(null); }}><XMarkIcon className="w-5 h-5 text-gray-400" /></button>
              </div>
              <div className="px-5 py-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Fecha</label>
                    <input type="date" required value={entryForm.entry_date} onChange={(e) => setEntryForm((f) => ({ ...f, entry_date: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Descripción</label>
                    <input type="text" value={entryForm.description} onChange={(e) => setEntryForm((f) => ({ ...f, description: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="hidden md:grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_7rem_7rem_1.5rem] gap-2 text-[11px] font-medium text-gray-500 uppercase px-0.5">
                    <span>Cuenta</span><span>Tercero</span><span>Débito</span><span>Crédito</span><span />
                  </div>
                  {entryForm.lines.map((line, idx) => {
                    const acc = accounts.find((a) => a.id === line.account_id);
                    return (
                      <div key={idx} className="grid grid-cols-1 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_7rem_7rem_1.5rem] gap-2 items-center pb-2 md:pb-0 border-b md:border-0 border-gray-100">
                        <div className="space-y-1 min-w-0">
                        <Combobox
                          placeholder="Buscar cuenta por código o nombre..."
                          items={accounts}
                          value={line.account_id || null}
                          displayValue={acc ? `${acc.code} - ${acc.name}` : ''}
                          onSelect={(a) => updateLine(idx, 'account_id', a.id)}
                          onClear={() => updateLine(idx, 'account_id', '')}
                          getSearchText={(a) => `${a.code} ${a.name}`}
                          filterFn={(a, q) => String(a.code).startsWith(q.trim())}
                          panelMinWidth={360}
                          renderItem={(a, q) => (
                            <div className="flex gap-2">
                              <span className="font-mono text-gray-500 w-20 flex-shrink-0"><HighlightMatch text={a.code} query={q} /></span>
                              <span className="text-gray-800 dark:text-gray-200"><HighlightMatch text={a.name} query={q} /></span>
                            </div>
                          )}
                        />
                        {hasProjects && (
                          <select value={line.project_id || ''} onChange={(e) => updateLine(idx, 'project_id', e.target.value)} className="w-full px-2 py-1 border border-gray-200 rounded-lg text-xs text-gray-600 bg-white">
                            <option value="">Sin proyecto</option>
                            {line.project_id && !projectOptions.some((p) => p.id === line.project_id) && <option value={line.project_id}>Proyecto actual</option>}
                            {projectOptions.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
                          </select>
                        )}
                        </div>
                        <ThirdPartyPicker value={line.third_party} onChange={(tp) => updateLine(idx, 'third_party', tp)} />
                        <NumericInput placeholder="Débito" value={line.debit} onChange={(e) => updateLine(idx, 'debit', e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm" />
                        <NumericInput placeholder="Crédito" value={line.credit} onChange={(e) => updateLine(idx, 'credit', e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm" />
                        <button type="button" onClick={() => removeLine(idx)} className="text-gray-400 hover:text-red-600 justify-self-end md:justify-self-center"><TrashIcon className="w-4 h-4" /></button>
                      </div>
                    );
                  })}
                  <button type="button" onClick={addLine} className="text-sm text-indigo-600 hover:underline">+ Agregar línea</button>
                </div>

                <div className={`text-sm px-3 py-2 rounded-lg ${balanced ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                  Débito: {formatCurrency(totalDebit)} — Crédito: {formatCurrency(totalCredit)} {balanced ? '✓ Cuadra' : '✗ No cuadra'}
                </div>
              </div>
              <div className="px-5 py-4 border-t border-gray-200 flex justify-end gap-2">
                <button type="button" onClick={() => { setShowCreate(false); setEditingId(null); }} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancelar</button>
                <button type="submit" disabled={saving || !balanced} className="px-4 py-2 text-sm text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                  {saving ? 'Guardando...' : (editingId ? 'Guardar Cambios' : 'Crear en Borrador')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default JournalEntriesPage;
