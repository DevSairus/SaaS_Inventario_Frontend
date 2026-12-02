// frontend/src/pages/ophthalmic/OphthalmicRipsInvoicePage.jsx
// Consultorio, Fase 6 — una factura en salud: datos del sector salud, RIPS
// (validación local, envío al MUV, CUV, descarga), radicación, glosas y
// notas de ajuste.
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Download, FileCheck2, Send } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import { confirmDialog } from '../../utils/dialogs';
import { formatDate, formatDateTime } from '../../utils/formatters';
import { ophthalmicApi, RIPS_STATUS, COP } from '../../api/ophthalmic';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const primary = 'inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60';
const secondary = 'inline-flex items-center gap-2 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60';
const today = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const apiMsg = (e, f) => e?.response?.data?.message || f;
const GLOSA_STATUS = { recibida: 'Recibida', respondida: 'Respondida', aceptada: 'Aceptada', levantada: 'Levantada', parcial: 'Aceptada en parte' };

function Card({ title, actions, children }) {
  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{title}</h2>{actions}</div>
      {children}
    </section>
  );
}

function Problems({ doc }) {
  const items = [
    ...(doc.local_errors || []).map((e) => ({ k: e.level === 'error' ? 'Error' : 'Aviso', cls: e.level === 'error' ? 'text-red-600' : 'text-amber-700', text: e.message, path: e.path, src: 'Validación local' })),
    ...(doc.muv_errors || []).map((e) => ({ k: e.clase === 'RECHAZADO' ? 'Rechazo' : 'Notificación', cls: e.clase === 'RECHAZADO' ? 'text-red-600' : 'text-amber-700', text: `${e.codigo ? `${e.codigo}: ` : ''}${e.descripcion || ''}${e.observaciones ? ` (${e.observaciones})` : ''}`, path: e.path, src: 'MUV' })),
  ];
  if (!items.length) return <p className="text-sm text-green-700">Sin errores.</p>;
  return (
    <ul className="space-y-1 text-sm">
      {items.map((x, i) => <li key={i}><span className={`font-medium ${x.cls}`}>{x.k}</span> · {x.text}{x.path && <span className="block text-xs text-gray-500 font-mono">{x.src} · {x.path}</span>}</li>)}
    </ul>
  );
}

export default function OphthalmicRipsInvoicePage() {
  const { saleId } = useParams();
  const [x, setX] = useState(null);
  const [cat, setCat] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filing, setFiling] = useState({ filed_at: today(), filing_reference: '' });
  const [glosa, setGlosa] = useState(null);
  const [answer, setAnswer] = useState(null);

  const load = useCallback(() => {
    ophthalmicApi.getRipsInvoice(saleId).then((r) => setX(r.data.data)).catch((e) => toast.error(apiMsg(e, 'No se pudo cargar la factura')));
  }, [saleId]);
  useEffect(() => { load(); ophthalmicApi.ripsCatalogs().then((r) => setCat(r.data.data)).catch(() => {}); }, [load]);

  const run = async (fn, ok) => {
    setBusy(true);
    try {
      const r = await fn();
      toast.success(r?.data?.message || ok, { duration: 6000 });
      await load();
      return true;
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo completar'), { duration: 8000 });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const download = async (doc) => {
    try {
      const r = await ophthalmicApi.ripsJson(doc.id);
      const url = URL.createObjectURL(new Blob([r.data], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `RIPS_${doc.invoice_number}${doc.kind === 'nota_ajuste' ? `_NA${doc.revision}` : ''}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo descargar'));
    }
  };

  if (!x) return <Layout><p className="text-sm text-gray-500">Cargando…</p></Layout>;
  const docs = x.documents.filter((d) => d.status !== 'reemplazado');
  const inv = docs.find((d) => d.kind === 'factura');
  const notes = docs.filter((d) => d.kind === 'nota_ajuste');
  const h = x.health;
  const payer = x.charge?.billed_to === 'payer';

  const docCard = (doc, title) => (
    <Card key={doc.id} title={title} actions={(
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => download(doc)} className={secondary}><Download className="w-4 h-4" /> JSON</button>
        {doc.status === 'validado' && (
          <button type="button" disabled={busy} onClick={() => run(() => ophthalmicApi.sendRips(doc.id), 'Enviado')} className={primary}><Send className="w-4 h-4" /> Enviar al MUV</button>
        )}
      </div>
    )}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`text-xs font-medium px-2 py-0.5 rounded ${RIPS_STATUS[doc.status]?.cls}`}>{RIPS_STATUS[doc.status]?.label}</span>
        <span className="text-gray-500">Revisión {doc.revision} · {formatDateTime(doc.created_at)}</span>
        {doc.note_number && <span className="font-mono text-xs">{doc.note_number}</span>}
      </div>
      {doc.cuv && (
        <p className="text-sm">CUV <span className="font-mono text-xs break-all">{doc.cuv}</span>{doc.simulated && <span className="block text-xs text-amber-700">Simulación: este CUV no es real.</span>}</p>
      )}
      <Problems doc={doc} />
      {doc.status === 'con_errores' && <p className="text-xs text-gray-500">Corrige el dato en la ficha del paciente, la atención (corrección con versión nueva) o el perfil profesional, y vuelve a generar.</p>}
      {doc.status === 'rechazado' && <p className="text-xs text-gray-500">Corrige lo que indica el MUV y genera de nuevo el RIPS.</p>}
    </Card>
  );

  return (
    <Layout>
      <div className="space-y-5 max-w-5xl">
        <div>
          <Link to="/ophthalmic/rips" className="text-sm text-gray-500 hover:underline inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> RIPS y radicación</Link>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex flex-wrap items-center gap-2 mt-1">
            <FileCheck2 className="w-6 h-6" /> Factura en salud <span className="font-mono">{x.sale.dian_invoice_number || x.sale.sale_number}</span>
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Total {COP(x.sale.total_amount)} · DIAN {x.sale.dian_status === 'accepted' ? 'aceptada' : x.sale.dian_status}
            {' · '}<Link to={`/sales/${x.sale.id}`} className="text-orange-700 hover:underline">ver en Ventas</Link>
          </p>
        </div>

        {h && (
          <Card title="Datos del sector salud en la factura">
            <dl className="grid sm:grid-cols-3 gap-3 text-sm">
              <div><dt className="text-gray-500">Prestador (REPS)</dt><dd className="font-mono">{h.provider_code}</dd></div>
              <div><dt className="text-gray-500">Modalidad de pago</dt><dd>{h.payment_modality_label}</dd></div>
              <div><dt className="text-gray-500">Cobertura</dt><dd>{h.coverage_label}</dd></div>
              <div><dt className="text-gray-500">Contrato (CUCON)</dt><dd className="font-mono text-xs break-all">{h.cucon || '—'}</dd></div>
              {h.no_contract_label && <div><dt className="text-gray-500">Factura sin contrato</dt><dd>{h.no_contract_label}</dd></div>}
              <div><dt className="text-gray-500">Pago moderador</dt><dd>{h.concept_label}{Number(h.copay_amount) > 0 && ` · ${COP(h.copay_amount)}`}</dd></div>
              {h.authorization_number && <div><dt className="text-gray-500">Autorización</dt><dd>{h.authorization_number}</dd></div>}
              <div><dt className="text-gray-500">Tipo de operación</dt><dd className="font-mono">{h.operation}</dd></div>
            </dl>
          </Card>
        )}

        {!inv && (
          <Card title="RIPS">
            <p className="text-sm text-gray-500">El RIPS se genera cuando la DIAN acepta la factura.</p>
            <button type="button" disabled={busy} className={primary} onClick={() => run(() => ophthalmicApi.generateRips(saleId), 'RIPS generado')}>Generar RIPS</button>
          </Card>
        )}
        {inv && docCard(inv, 'RIPS de la factura')}
        {inv && ['con_errores', 'rechazado'].includes(inv.status) && (
          <button type="button" disabled={busy} className={secondary} onClick={() => run(() => ophthalmicApi.generateRips(saleId), 'RIPS generado')}>Volver a generar el RIPS</button>
        )}

        {inv?.status === 'aceptado' && payer && (
          <Card title="Radicación ante el pagador">
            {inv.filed_at
              ? <p className="text-sm text-green-700">Radicada el {formatDate(`${inv.filed_at}T12:00:00`)} · radicado {inv.filing_reference}</p>
              : (
                <>
                  <p className={`text-sm ${inv.filing_deadline && new Date(inv.filing_deadline) < new Date() ? 'text-red-600' : 'text-amber-700'}`}>Radicar a más tardar el {formatDate(inv.filing_deadline)} (22 días hábiles desde la expedición) con la factura, el RIPS con CUV y los soportes acordados.</p>
                  <div className="grid sm:grid-cols-[10rem_1fr_auto] gap-2 items-end">
                    <div><span className={label}>Fecha</span><input type="date" max={today()} value={filing.filed_at} onChange={(e) => setFiling((f) => ({ ...f, filed_at: e.target.value }))} className={input} /></div>
                    <div><span className={label}>N.º de radicado del pagador</span><input value={filing.filing_reference} onChange={(e) => setFiling((f) => ({ ...f, filing_reference: e.target.value }))} maxLength={80} className={input} /></div>
                    <button type="button" disabled={busy || !filing.filing_reference.trim()} className={secondary} onClick={() => run(() => ophthalmicApi.ripsFiling(inv.id, filing), 'Radicación registrada')}>Registrar</button>
                  </div>
                </>
              )}
          </Card>
        )}

        {inv?.status === 'aceptado' && (
          <Card title="Notas de ajuste del RIPS" actions={(
            <button type="button" disabled={busy} className={secondary} onClick={async () => {
              if (await confirmDialog('La nota de ajuste corrige datos del RIPS sin cambiar valores (p. ej., para responder una glosa de calidad del dato). Toma la última versión de la atención y la ficha del paciente. ¿Generarla?')) run(() => ophthalmicApi.ripsAdjustment(saleId), 'Nota de ajuste generada');
            }}>Nueva nota de ajuste</button>
          )}>
            {notes.length === 0 && <p className="text-sm text-gray-500">Sin notas de ajuste.</p>}
          </Card>
        )}
        {notes.map((n) => docCard(n, `Nota de ajuste ${n.note_number}`))}

        {payer && inv?.status === 'aceptado' && (
          <Card title="Glosas y devoluciones" actions={<button type="button" onClick={() => setGlosa({ causal_code: '', description: '', amount: '', reference: '', received_at: today() })} className={secondary}>Registrar glosa</button>}>
            {x.glosas.length === 0 && <p className="text-sm text-gray-500">Sin glosas.</p>}
            {x.glosas.map((g) => (
              <div key={g.id} className="text-sm border-t first:border-0 border-gray-100 dark:border-gray-700 pt-2 space-y-1">
                <p><span className="font-mono">{g.causal_code}</span> · {COP(g.amount)} · <span className="text-gray-500">{GLOSA_STATUS[g.status]}</span>{g.reference && <span className="text-gray-500"> · {g.reference}</span>}</p>
                <p className="text-gray-600 dark:text-gray-300">{g.description}</p>
                {g.response_code
                  ? <p className="text-xs text-gray-500">Respuesta <span className="font-mono">{g.response_code}</span> ({formatDate(`${g.responded_at}T12:00:00`)}): {g.response_text}{Number(g.accepted_amount) > 0 && ` · aceptado ${COP(g.accepted_amount)} (haz la nota crédito en Ventas)`}</p>
                  : (
                    <p className={`text-xs ${new Date(g.response_deadline) < new Date() ? 'text-red-600' : 'text-amber-700'}`}>
                      Responder antes del {formatDate(g.response_deadline)} ·{' '}
                      <button type="button" className="text-orange-700 hover:underline" onClick={() => setAnswer({ id: g.id, response_code: '', response_text: '', accepted_amount: '0', adjustment_rips_id: notes[0]?.id || '' })}>Responder</button>
                    </p>
                  )}
              </div>
            ))}
            {glosa && (
              <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 space-y-3">
                <div className="grid sm:grid-cols-4 gap-2">
                  <div><span className={label}>Código</span><input value={glosa.causal_code} onChange={(e) => setGlosa((g) => ({ ...g, causal_code: e.target.value.toUpperCase() }))} maxLength={6} placeholder="FA0101" className={`${input} font-mono`} /></div>
                  <div><span className={label}>Valor glosado</span><input type="number" min={0} value={glosa.amount} onChange={(e) => setGlosa((g) => ({ ...g, amount: e.target.value }))} className={input} /></div>
                  <div><span className={label}>Recibida</span><input type="date" max={today()} value={glosa.received_at} onChange={(e) => setGlosa((g) => ({ ...g, received_at: e.target.value }))} className={input} /></div>
                  <div><span className={label}>Referencia</span><input value={glosa.reference} onChange={(e) => setGlosa((g) => ({ ...g, reference: e.target.value }))} className={input} /></div>
                </div>
                <div><span className={label}>Descripción</span><textarea rows={2} value={glosa.description} onChange={(e) => setGlosa((g) => ({ ...g, description: e.target.value }))} className={input} /></div>
                {cat && <p className="text-xs text-gray-500">Conceptos: {cat.glosa_concepts.map((c) => `${c.code} ${c.label}`).join(' · ')} (Res. 2284 de 2023, anexo 3).</p>}
                <div className="flex gap-2">
                  <button type="button" disabled={busy} className={primary} onClick={async () => { if (await run(() => ophthalmicApi.createGlosa(saleId, glosa), 'Glosa registrada')) setGlosa(null); }}>Guardar</button>
                  <button type="button" onClick={() => setGlosa(null)} className="px-3 py-2 text-sm text-gray-600">Cancelar</button>
                </div>
              </div>
            )}
            {answer && (
              <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 space-y-3">
                <div className="grid sm:grid-cols-3 gap-2">
                  <div><span className={label}>Código de respuesta</span><input value={answer.response_code} onChange={(e) => setAnswer((a) => ({ ...a, response_code: e.target.value.toUpperCase() }))} maxLength={6} placeholder="RE9701" className={`${input} font-mono`} /></div>
                  <div><span className={label}>Valor aceptado</span><input type="number" min={0} value={answer.accepted_amount} onChange={(e) => setAnswer((a) => ({ ...a, accepted_amount: e.target.value }))} className={input} /></div>
                  {notes.length > 0 && (
                    <div><span className={label}>Nota de ajuste</span>
                      <select value={answer.adjustment_rips_id} onChange={(e) => setAnswer((a) => ({ ...a, adjustment_rips_id: e.target.value }))} className={input}>
                        <option value="">Ninguna</option>
                        {notes.map((n) => <option key={n.id} value={n.id}>{n.note_number}</option>)}
                      </select>
                    </div>
                  )}
                </div>
                <div><span className={label}>Respuesta</span><textarea rows={2} value={answer.response_text} onChange={(e) => setAnswer((a) => ({ ...a, response_text: e.target.value }))} className={input} /></div>
                {cat && <p className="text-xs text-gray-500">{cat.response_codes.map((c) => `${c.code} ${c.label}`).join(' · ')}</p>}
                <div className="flex gap-2">
                  <button type="button" disabled={busy} className={primary} onClick={async () => { if (await run(() => ophthalmicApi.respondGlosa(answer.id, answer), 'Respuesta registrada')) setAnswer(null); }}>Guardar respuesta</button>
                  <button type="button" onClick={() => setAnswer(null)} className="px-3 py-2 text-sm text-gray-600">Cancelar</button>
                </div>
              </div>
            )}
          </Card>
        )}
      </div>
    </Layout>
  );
}
