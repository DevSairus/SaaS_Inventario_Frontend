// frontend/src/components/ophthalmic/ChargeModal.jsx
// Cobro de una cita (Fase 3): particular → factura al paciente pagada en el
// momento; con pagador → factura al pagador a crédito y el paciente paga el
// copago o la cuota moderadora. La factura la emite Ventas (DIAN, asiento,
// caja, cartera). Ver backend/src/services/ophthalmic/charges.service.js.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Receipt } from 'lucide-react';
import Modal from '../common/Modal';
import CustomerSearchInput from '../common/CustomerSearchInput';
import { bankAccountsAPI } from '../../api/accounting';
import { ophthalmicApi, COP } from '../../api/ophthalmic';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const METHODS = ['Efectivo', 'Tarjeta', 'Transferencia'];

export default function ChargeModal({ appointment, onClose, onDone }) {
  const [pv, setPv] = useState(null);
  const [form, setForm] = useState(null);
  const [banks, setBanks] = useState([]);
  const [saving, setSaving] = useState(false);
  const [contracts, setContracts] = useState([]);

  useEffect(() => {
    ophthalmicApi.chargePreview(appointment.id)
      .then((r) => {
        const d = r.data.data;
        setPv(d);
        setForm({
          amount: d.product?.price || '',
          customer_id: d.patient_customer?.id || '',
          payer_customer_id: '',
          copay_concept: d.billed_to === 'payer' ? '02' : '05',
          copay_amount: '',
          payment_method: 'Efectivo',
          bank_account_id: '',
          credit_days: 30,
          // Fase 6: factura en salud
          contract_id: '',
          no_contract_reason: '',
          payment_modality: '04',
          coverage: '16',
          authorization_number: '',
        });
      })
      .catch((e) => { toast.error(e.response?.data?.message || 'No se pudo preparar el cobro'); onClose(); });
    bankAccountsAPI.getAll({ is_active: true }).then((r) => setBanks(r.data || [])).catch(() => setBanks([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointment.id]);

  // Contratos vigentes del pagador elegido (Fase 6).
  useEffect(() => {
    if (!form?.payer_customer_id) { setContracts([]); return; }
    ophthalmicApi.listContracts({ customer_id: form.payer_customer_id, active: 'true' })
      .then((r) => {
        const list = r.data.data || [];
        setContracts(list);
        setForm((f) => ({ ...f, contract_id: list.length === 1 ? list[0].id : '', credit_days: list.length === 1 ? list[0].credit_days : f.credit_days }));
      })
      .catch(() => setContracts([]));
  }, [form?.payer_customer_id]);

  if (!pv || !form) return null;
  const payer = pv.billed_to === 'payer';
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const amount = Number(form.amount) || 0;
  const copay = form.copay_concept === '05' ? 0 : Number(form.copay_amount) || 0;
  const collect = payer ? copay : amount;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        amount,
        payment_method: form.payment_method,
        bank_account_id: form.payment_method !== 'Efectivo' && form.bank_account_id ? form.bank_account_id : undefined,
        ...(payer
          ? {
            payer_customer_id: form.payer_customer_id, copay_concept: form.copay_concept, copay_amount: copay, credit_days: Number(form.credit_days),
            contract_id: form.contract_id || undefined,
            ...(form.contract_id ? {} : { no_contract_reason: form.no_contract_reason, payment_modality: form.payment_modality, coverage: form.coverage }),
            authorization_number: form.authorization_number || undefined,
          }
          : { customer_id: form.customer_id || undefined }),
      };
      const r = await ophthalmicApi.chargeAppointment(appointment.id, body);
      toast.success(r.data.message);
      onDone(r.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo cobrar', { duration: 8000 });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`Cobrar — ${appointment.patient_name}`}>
      <form onSubmit={save} className="space-y-4 p-1">
        {pv.charge?.status === 'fallido' && (
          <p className="p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm dark:bg-red-900/20 dark:border-red-800 dark:text-red-200">
            El intento anterior falló: {pv.charge.message}. Corrige y vuelve a cobrar.
          </p>
        )}
        {!pv.product ? (
          <p className="text-sm text-amber-700">
            No hay tarifa para «{pv.appointment.type_label}». Configúrala en <Link to="/ophthalmic/settings" className="underline">Consultorio → Configuración</Link>.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <span className={label}>{pv.product.name}</span>
              <input type="number" min={0} step={100} value={form.amount} onChange={set('amount')} required className={input} />
              <p className="text-xs text-gray-500 mt-1">Excluido de IVA. Tarifa: {COP(pv.product.price)}</p>
            </div>
            <div>
              <span className={label}>Se factura a</span>
              {payer ? (
                <>
                  <CustomerSearchInput value={form.payer_customer_id} onChange={set('payer_customer_id')} placeholder={`Pagador: ${pv.appointment.payer_name || 'buscar EPS / aseguradora'}`} />
                  <p className="text-xs text-gray-500 mt-1">{pv.appointment.payer_name ? `Pagador de la admisión: ${pv.appointment.payer_name}. ` : ''}A crédito: entra a cartera.</p>
                </>
              ) : (
                <>
                  <CustomerSearchInput
                    customers={pv.patient_customer ? [{ id: pv.patient_customer.id, full_name: pv.patient_customer.name, tax_id: pv.patient_customer.tax_id }] : []}
                    value={form.customer_id}
                    onChange={set('customer_id')}
                    placeholder="Cliente (el paciente)"
                  />
                  <p className="text-xs text-gray-500 mt-1">{pv.patient_customer ? `Paciente: ${pv.patient_customer.name}` : 'El paciente no tiene cliente: elige a quién facturar (p. ej., el acudiente).'}</p>
                </>
              )}
            </div>
            {payer && (
              <>
                <div>
                  <span className={label}>Pago moderador</span>
                  <select value={form.copay_concept} onChange={set('copay_concept')} className={input}>
                    {pv.copay_concepts.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <span className={label}>Valor que paga el paciente</span>
                  <input type="number" min={0} step={100} value={form.copay_amount} onChange={set('copay_amount')} disabled={form.copay_concept === '05'} className={input} />
                </div>
                <div>
                  <span className={label}>Plazo al pagador (días)</span>
                  <input type="number" min={0} max={365} value={form.credit_days} onChange={set('credit_days')} className={input} />
                </div>
                {pv.health_billing && (
                  <>
                    <div>
                      <span className={label}>Contrato con el pagador</span>
                      <select value={form.contract_id} onChange={(e) => {
                        const k = contracts.find((x) => x.id === e.target.value);
                        setForm((f) => ({ ...f, contract_id: e.target.value, credit_days: k ? k.credit_days : f.credit_days }));
                      }} disabled={!form.payer_customer_id} className={input}>
                        <option value="">{form.payer_customer_id ? (contracts.length ? 'Sin contrato' : 'Sin contratos vigentes') : 'Elige primero el pagador'}</option>
                        {contracts.map((k) => <option key={k.id} value={k.id}>{k.name} · {k.coverage_label}</option>)}
                      </select>
                      <p className="text-xs text-gray-500 mt-1">Los contratos y su CUCON se registran en <Link to="/ophthalmic/payers" className="underline">Pagadores y contratos</Link>.</p>
                    </div>
                    <div>
                      <span className={label}>N.º de autorización (si aplica)</span>
                      <input value={form.authorization_number} onChange={set('authorization_number')} maxLength={30} className={input} />
                    </div>
                    {!form.contract_id && form.payer_customer_id && (
                      <>
                        <div className="sm:col-span-2">
                          <span className={label}>Motivo de la factura sin contrato *</span>
                          <select value={form.no_contract_reason} onChange={set('no_contract_reason')} className={input}>
                            <option value="">Elegir…</option>
                            {pv.health_catalogs.no_contract_reasons.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
                          </select>
                        </div>
                        <div>
                          <span className={label}>Modalidad de pago</span>
                          <select value={form.payment_modality} onChange={set('payment_modality')} className={input}>
                            {pv.health_catalogs.payment_modalities.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
                          </select>
                        </div>
                        <div>
                          <span className={label}>Cobertura o plan de beneficios</span>
                          <select value={form.coverage} onChange={set('coverage')} className={input}>
                            {pv.health_catalogs.coverages.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
                          </select>
                        </div>
                      </>
                    )}
                  </>
                )}
              </>
            )}
            {collect > 0 && (
              <>
                <div>
                  <span className={label}>Medio de pago</span>
                  <select value={form.payment_method} onChange={set('payment_method')} className={input}>
                    {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                {form.payment_method !== 'Efectivo' && banks.length > 0 && (
                  <div>
                    <span className={label}>Cuenta bancaria</span>
                    <select value={form.bank_account_id} onChange={set('bank_account_id')} className={input}>
                      <option value="">Sin especificar</option>
                      {banks.map((b) => <option key={b.id} value={b.id}>{b.name || b.bank_name} {b.account_number ? `· ${b.account_number}` : ''}</option>)}
                    </select>
                  </div>
                )}
              </>
            )}
          </div>
        )}
        {pv.product && (
          <div className="rounded-lg bg-gray-50 dark:bg-gray-900/40 p-3 text-sm space-y-1">
            <div className="flex justify-between"><span>Factura {payer ? 'al pagador (factura en salud)' : 'al paciente'}</span><span className="font-medium">{COP(amount)}</span></div>
            {payer && copay > 0 && (
              <div className="flex justify-between"><span>Factura al paciente por el {pv.copay_concepts.find((c) => c.code === form.copay_concept)?.label?.toLowerCase() || 'pago moderador'}</span><span className="font-medium">{COP(copay)}</span></div>
            )}
            <div className="flex justify-between"><span>Recibir ahora del paciente</span><span className="font-semibold text-gray-900 dark:text-gray-100">{COP(collect)}</span></div>
            {payer && <div className="flex justify-between text-gray-500"><span>Por cobrar al pagador</span><span>{COP(Math.max(amount - copay, 0))}</span></div>}
            {payer && copay > 0 && (
              <p className="text-xs text-gray-500 pt-1">El pago moderador sale en su propia factura (SS-Recaudo) como dinero recibido para la EPS, no como ingreso, y se acredita a la factura del pagador (Res. 948 de 2026).</p>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600">Cancelar</button>
          <button type="submit" disabled={saving || !pv.product || (payer && !form.payer_customer_id) || (payer && pv.health_billing && !form.contract_id && !form.no_contract_reason)} className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60">
            <Receipt className="w-4 h-4" /> {saving ? 'Facturando…' : 'Facturar y cobrar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
