// frontend/src/pages/payroll/PayrollOpeningBalancesPage.jsx
// Nómina → Saldos iniciales: lo acumulado en el sistema anterior hasta la
// fecha de corte, por empleado y año (empresas que empiezan a usar Pitbox a
// mitad de año). Lo usan el cierre anual de cesantías, la liquidación de
// retiro (prima ya pagada) y el certificado de ingresos y retenciones.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/common/Modal';
import { employeesAPI, payrollOpeningBalancesAPI } from '../../api/payroll';
import { formatCurrency } from '../../utils/formatters';
import { confirmDialog } from '../../utils/dialogs';
import ImportPayrollOpeningModal from '../../components/payroll/ImportPayrollOpeningModal';

const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm';
const label = 'block text-xs font-medium text-gray-600 mb-1';
const GROUPS = [
  {
    title: 'Cesantías e intereses (cierre anual)',
    fields: [
      ['base_prestacional', 'Base prestacional devengada en el año', 'Salario y demás pagos que son base de cesantías, del 1 de enero (o el ingreso) a la fecha de corte.'],
      ['dias_trabajados', 'Días trabajados en el año', 'Días comerciales hasta la fecha de corte.', 'int'],
      ['cesantias', 'Cesantías ya causadas (pasivo)', 'Lo que el sistema anterior ya provisionó: no se vuelve a causar.'],
      ['intereses_cesantias', 'Intereses ya causados (pasivo)', ''],
    ],
  },
  {
    title: 'Prima de servicios',
    fields: [['prima_pagada_semestre', 'Prima ya pagada en el semestre de la fecha de corte', 'Se descuenta en la liquidación de retiro.']],
  },
  {
    title: 'Certificado de ingresos y retenciones (lo pagado antes de Pitbox)',
    fields: [
      ['ingresos_gravados', 'Ingresos laborales gravados', ''],
      ['auxilio_transporte', 'Auxilio de transporte', ''],
      ['cesantias_pagadas', 'Cesantías e intereses pagados', ''],
      ['aportes_salud', 'Aportes a salud (empleado)', ''],
      ['aportes_pension', 'Aportes a pensión obligatoria (empleado)', ''],
      ['pension_voluntaria', 'Pensión voluntaria', ''],
      ['aportes_afc', 'Aportes AFC', ''],
      ['retencion_fuente', 'Retención en la fuente practicada', ''],
    ],
  },
];
const EMPTY = (year) => ({ employee_id: '', year, cutoff_date: `${year}-01-01`, notes: '', ...Object.fromEntries(GROUPS.flatMap((g) => g.fields.map(([k]) => [k, '']))) });

export default function PayrollOpeningBalancesPage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [rows, setRows] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showImport, setShowImport] = useState(false);

  const load = useCallback(() => {
    setRows(null);
    payrollOpeningBalancesAPI.list(year).then((r) => setRows(r.data || [])).catch(() => setRows([]));
  }, [year]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    employeesAPI.getAll({ limit: 500, sort_by: 'first_name', sort_order: 'ASC' }).then((r) => setEmployees(r.data || [])).catch(() => {});
  }, []);

  const edit = (r) => setForm({ ...EMPTY(year), ...r, notes: r.notes || '' });
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await payrollOpeningBalancesAPI.save({ ...form, year });
      toast.success(r.message);
      setForm(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo guardar');
    } finally {
      setBusy(false);
    }
  };
  const remove = async (r) => {
    if (!(await confirmDialog(`¿Eliminar el saldo inicial de ${r.employee_name}?`))) return;
    try {
      await payrollOpeningBalancesAPI.remove(r.id);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo eliminar');
    }
  };
  const entry = async () => {
    if (!(await confirmDialog('Se crea un asiento en borrador con el pasivo de cesantías e intereses de cada empleado contra la cuenta puente de saldos iniciales. ¿Continuar?'))) return;
    try {
      const r = await payrollOpeningBalancesAPI.generateEntry(year);
      toast.success(r.message);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo generar el asiento');
    }
  };

  const pendingEntry = (rows || []).some((r) => !r.journal_entry_id && (r.cesantias > 0 || r.intereses_cesantias > 0));
  const empName = (e) => [e.first_name, e.other_names, e.first_surname, e.second_surname].filter(Boolean).join(' ');

  return (
    <Layout>
      <div className="p-4 md:p-6 space-y-5 max-w-6xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-gray-900">Saldos iniciales de nómina</h1>
            <p className="text-sm text-gray-500 mt-1 max-w-3xl">
              Lo acumulado en el sistema anterior hasta la fecha de corte, por empleado. Pitbox lo suma en el cierre anual de cesantías e intereses,
              en la liquidación de retiro (prima ya pagada) y en el certificado de ingresos y retenciones.
            </p>
          </div>
          <div className="flex gap-2 items-center">
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
              {[0, 1, 2].map((d) => new Date().getFullYear() - d).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            {pendingEntry && <button type="button" onClick={entry} className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Generar asiento del pasivo</button>}
            <button type="button" onClick={() => setShowImport(true)} className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Importar desde Excel</button>
            <button type="button" onClick={() => setForm(EMPTY(year))} className="px-3 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">Agregar empleado</button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Empleado</th><th className="px-4 py-2">Corte</th><th className="px-4 py-2 text-right">Base prestacional</th>
                <th className="px-4 py-2 text-right">Días</th><th className="px-4 py-2 text-right">Cesantías</th><th className="px-4 py-2 text-right">Intereses</th>
                <th className="px-4 py-2 text-right">Ingresos gravados</th><th className="px-4 py-2">Asiento</th><th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!rows && <tr><td colSpan={9} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
              {rows?.length === 0 && <tr><td colSpan={9} className="px-4 py-6 text-center text-gray-500">Sin saldos iniciales en {year}.</td></tr>}
              {rows?.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2">{r.employee_name}<span className="block text-xs text-gray-500">{r.employee?.document_type} {r.employee?.document_number}</span></td>
                  <td className="px-4 py-2">{r.cutoff_date}</td>
                  <td className="px-4 py-2 text-right">{formatCurrency(r.base_prestacional)}</td>
                  <td className="px-4 py-2 text-right">{r.dias_trabajados}</td>
                  <td className="px-4 py-2 text-right">{formatCurrency(r.cesantias)}</td>
                  <td className="px-4 py-2 text-right">{formatCurrency(r.intereses_cesantias)}</td>
                  <td className="px-4 py-2 text-right">{formatCurrency(r.ingresos_gravados)}</td>
                  <td className="px-4 py-2 text-xs">{r.journal_entry_id ? <span className="text-green-700">Generado</span> : (r.cesantias > 0 || r.intereses_cesantias > 0) ? <span className="text-amber-700">Pendiente</span> : '—'}</td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <button type="button" onClick={() => edit(r)} className="text-indigo-600 hover:underline mr-3">Editar</button>
                    <button type="button" onClick={() => remove(r)} className="text-red-600 hover:underline">Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {form && (
        <Modal isOpen onClose={() => setForm(null)} title={form.id ? `Saldo inicial ${year} — ${form.employee_name}` : `Nuevo saldo inicial ${year}`} size="lg">
          <form onSubmit={save} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <span className={label}>Empleado *</span>
                <select value={form.employee_id} onChange={(e) => setForm((f) => ({ ...f, employee_id: e.target.value }))} disabled={Boolean(form.id)} required className={input}>
                  <option value="">Seleccionar…</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{empName(e)} — {e.document_number}</option>)}
                </select>
              </div>
              <div>
                <span className={label}>Fecha de corte * (último día liquidado en el sistema anterior)</span>
                <input type="date" value={form.cutoff_date} min={`${year}-01-01`} max={`${year}-12-31`} onChange={(e) => setForm((f) => ({ ...f, cutoff_date: e.target.value }))} required className={input} />
              </div>
            </div>
            {GROUPS.map((g) => (
              <fieldset key={g.title} className="border border-gray-200 rounded-lg p-3">
                <legend className="px-1 text-sm font-semibold text-gray-800">{g.title}</legend>
                <div className="grid sm:grid-cols-2 gap-3">
                  {g.fields.map(([k, l, hint, kind]) => (
                    <div key={k}>
                      <span className={label}>{l}</span>
                      <input type="number" min={0} step={kind === 'int' ? 1 : 'any'} max={kind === 'int' ? 360 : undefined} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} className={input} />
                      {hint && <span className="block text-[11px] text-gray-500 mt-0.5">{hint}</span>}
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
            <div>
              <span className={label}>Notas</span>
              <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} maxLength={1000} className={input} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setForm(null)} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
              <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50">{busy ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </form>
        </Modal>
      )}
      <ImportPayrollOpeningModal isOpen={showImport} onClose={() => setShowImport(false)} year={year} onImported={load} />
    </Layout>
  );
}
