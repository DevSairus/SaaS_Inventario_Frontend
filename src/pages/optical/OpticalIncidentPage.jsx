// frontend/src/pages/optical/OpticalIncidentPage.jsx
// Óptica, Fase 5 — un caso de posventa: datos, garantía, aviso al
// laboratorio, tecnovigilancia (reporte al INVIMA), bitácora, evidencia,
// solución y cierre. Ver opticalAftersales.service.js.
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowLeft, CheckCircle2, LifeBuoy } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import AttachmentsPanel from '../../components/attachments/AttachmentsPanel';
import { usePermissions } from '../../store/tenantPermissionsStore';
import { confirmDialog } from '../../utils/dialogs';
import { formatDate, formatDateTime } from '../../utils/formatters';
import { opticalApi, INCIDENT_STATUS, RESOLUTION_KINDS } from '../../api/optical';

const input = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800';
const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const primary = 'inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60';
const secondary = 'inline-flex items-center gap-2 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60';
const today = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const d = (v) => (v ? formatDate(`${v}T12:00:00`) : '—');
const apiMsg = (e, f) => e?.response?.data?.message || f;

function Card({ title, children, tone }) {
  const tones = { red: 'border-red-200 dark:border-red-900', default: 'border-gray-200 dark:border-gray-700' };
  return (
    <section className={`bg-white dark:bg-gray-800 rounded-xl border ${tones[tone] || tones.default} p-4 space-y-3`}>
      <h2 className="font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
      {children}
    </section>
  );
}

export default function OpticalIncidentPage() {
  const { id } = useParams();
  const can = usePermissions();
  const canEdit = can('optical.warranty');
  const [x, setX] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [report, setReport] = useState({ invima_reported_at: today(), invima_report_reference: '' });
  const [resolution, setResolution] = useState({ resolution_kind: '', resolution: '' });

  const load = useCallback(() => {
    opticalApi.getIncident(id).then((r) => setX(r.data.data)).catch((e) => toast.error(apiMsg(e, 'No se pudo cargar el caso')));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, ok) => {
    setBusy(true);
    try {
      const r = await fn();
      toast.success(r?.data?.message || ok);
      await load();
      return true;
    } catch (e) {
      toast.error(apiMsg(e, 'No se pudo completar'), { duration: 7000 });
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!x) return <Layout><p className="text-sm text-gray-500">Cargando…</p></Layout>;
  const open = !['cerrado'].includes(x.status);
  const editable = canEdit && open;

  return (
    <Layout>
      <div className="space-y-5 max-w-5xl">
        <div>
          <Link to="/optical/incidents" className="text-sm text-gray-500 hover:underline inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Posventa</Link>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 flex flex-wrap items-center gap-2 mt-1">
            <LifeBuoy className="w-6 h-6" /> <span className="font-mono">{x.number}</span> {x.kind_label}
            <span className={`text-xs font-medium px-2 py-0.5 rounded ${INCIDENT_STATUS[x.status]?.cls}`}>{x.status_label}</span>
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {x.patient ? <Link to={`/ophthalmic/patients/${x.patient.id}`} className="hover:underline">{x.patient.full_name}</Link> : 'Sin paciente'}
            {x.patient && <> · <span className="font-mono">{x.patient.document}</span></>}
            {x.order && <> · pedido <Link to={`/optical/orders/${x.order.id}`} className="font-mono text-orange-700 hover:underline">{x.order.number}</Link></>}
            {x.responsible && <> · responsable {x.responsible.name}</>}
          </p>
        </div>

        <Card title="Lo reportado">
          <p className="text-sm whitespace-pre-wrap">{x.description}</p>
          <dl className="grid sm:grid-cols-3 gap-3 text-sm">
            <div><dt className="text-gray-500">Ocurrió</dt><dd>{d(x.occurred_at)}</dd></div>
            <div><dt className="text-gray-500">Se detectó</dt><dd>{d(x.detected_at)}</dd></div>
            {x.device_description && <div><dt className="text-gray-500">Dispositivo</dt><dd>{x.device_description}</dd></div>}
            {x.order && <div><dt className="text-gray-500">Entregado</dt><dd>{x.order.delivered_at ? formatDateTime(x.order.delivered_at) : '—'}</dd></div>}
            {x.lab && <div><dt className="text-gray-500">Laboratorio</dt><dd>{x.lab.name}{x.lab.phone && <span className="block text-xs text-gray-500">{x.lab.phone}</span>}</dd></div>}
          </dl>
        </Card>

        {(x.kind === 'garantia' || x.lab || x.invima_reportable) && <div className="grid md:grid-cols-2 gap-5">
          {x.kind === 'garantia' && (
            <Card title="Garantía">
              <p className="text-sm">Cubre hasta el <strong>{d(x.warranty_until)}</strong>. Detectado el {d(x.detected_at)}.</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={Boolean(x.warranty_applies)} disabled={!editable || busy}
                  onChange={(e) => run(() => opticalApi.updateIncident(id, { warranty_applies: e.target.checked }), 'Actualizado')} />
                La garantía aplica (defecto de fabricación o montaje, dentro del plazo)
              </label>
            </Card>
          )}
          {x.lab && (
            <Card title="Laboratorio">
              {x.lab_notified_at
                ? <p className="text-sm">Avisado el {d(x.lab_notified_at)}.</p>
                : <p className="text-sm text-gray-500">Aún no se le ha avisado.</p>}
              {editable && !x.lab_notified_at && (
                <button type="button" disabled={busy} className={secondary} onClick={() => run(() => opticalApi.updateIncident(id, { lab_notified_at: today() }), 'Anotado')}>Avisé hoy al laboratorio</button>
              )}
            </Card>
          )}
          {x.invima_reportable && (
            <Card title="Tecnovigilancia (INVIMA)" tone="red">
              <div className="text-sm space-y-1">
                <p className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  {editable && !x.invima_reported_at ? (
                    <select value={x.severity || ''} disabled={busy} onChange={(e) => run(() => opticalApi.updateIncident(id, { severity: e.target.value }), 'Clasificación actualizada')} className="px-2 py-1 border border-gray-300 dark:border-gray-600 rounded text-sm bg-white dark:bg-gray-800">
                      <option value="serio">Serio (reporte en 72 horas)</option>
                      <option value="no_serio">No serio (reporte trimestral)</option>
                    </select>
                  ) : <span>{x.severity_label}</span>}
                </p>
                {x.invima_reported_at
                  ? <p className="text-green-700">Reportado el {d(x.invima_reported_at)}{x.invima_report_reference && ` · ${x.invima_report_reference}`}</p>
                  : <p className={x.invima_overdue ? 'text-red-600 font-medium' : 'text-amber-700'}>Reportar a más tardar el {d(x.invima_deadline)}{x.invima_overdue && ' (vencido)'}</p>}
                <p className="text-xs text-gray-500">Plazos: {x.tecnovigilancia_version}. Adjunta el reporte enviado como evidencia.</p>
              </div>
              {editable && !x.invima_reported_at && (
                <div className="grid sm:grid-cols-[10rem_1fr_auto] gap-2 items-end">
                  <div><span className={label}>Fecha de reporte</span><input type="date" max={today()} value={report.invima_reported_at} onChange={(e) => setReport((r) => ({ ...r, invima_reported_at: e.target.value }))} className={input} /></div>
                  <div><span className={label}>Radicado o referencia</span><input value={report.invima_report_reference} onChange={(e) => setReport((r) => ({ ...r, invima_report_reference: e.target.value }))} maxLength={80} className={input} /></div>
                  <button type="button" disabled={busy || !report.invima_reported_at} className={secondary} onClick={() => run(() => opticalApi.updateIncident(id, report), 'Reporte registrado')}>Registrar</button>
                </div>
              )}
            </Card>
          )}
        </div>}

        <Card title="Gestión">
          <ol className="space-y-2">
            {(x.actions || []).map((a, i) => (
              <li key={i} className="text-sm border-l-2 border-orange-300 pl-3">
                <p className="text-xs text-gray-500">{formatDateTime(a.at)}{a.by_name && ` · ${a.by_name}`}</p>
                <p className="whitespace-pre-wrap">{a.text}</p>
              </li>
            ))}
          </ol>
          {editable && (
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="Llamada al paciente, envío al laboratorio, cita de revisión…" className={input} />
              <button type="button" disabled={busy || !note.trim()} className={`${secondary} self-start`} onClick={async () => { if (await run(() => opticalApi.addIncidentAction(id, note.trim()), 'Gestión registrada')) setNote(''); }}>Registrar</button>
            </div>
          )}
        </Card>

        <AttachmentsPanel entityType="oo_incident" entityId={x.id} title="Evidencia" kinds={['photo', 'other']} compact emptyHint="Fotos del producto, reporte enviado al INVIMA, respuesta del laboratorio" />

        {(x.status === 'resuelto' || x.status === 'cerrado') && (
          <Card title="Solución">
            <p className="text-sm"><strong>{x.resolution_label}.</strong> {x.resolution}</p>
            {x.status === 'resuelto' && editable && (
              <button type="button" disabled={busy} className={primary} onClick={async () => {
                if (await confirmDialog('Al cerrar el caso ya no se registran más gestiones. ¿Cerrar?')) run(() => opticalApi.closeIncident(id), 'Caso cerrado');
              }}><CheckCircle2 className="w-4 h-4" /> Cerrar caso</button>
            )}
            {x.status === 'cerrado' && <p className="text-xs text-gray-500">Cerrado el {formatDateTime(x.closed_at)}.</p>}
          </Card>
        )}

        {editable && ['abierto', 'en_gestion'].includes(x.status) && (
          <Card title="Resolver">
            <div className="grid sm:grid-cols-[14rem_1fr] gap-3">
              <div>
                <span className={label}>Cómo se resolvió</span>
                <select value={resolution.resolution_kind} onChange={(e) => setResolution((r) => ({ ...r, resolution_kind: e.target.value }))} className={input}>
                  <option value="">Elegir…</option>
                  {RESOLUTION_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                </select>
              </div>
              <div><span className={label}>Solución dada al paciente</span><textarea rows={2} value={resolution.resolution} onChange={(e) => setResolution((r) => ({ ...r, resolution: e.target.value }))} maxLength={4000} className={input} /></div>
            </div>
            <p className="text-xs text-gray-500">Si hay que devolver dinero, hazlo en Ventas (nota crédito) o en Cartera → Anticipos; aquí queda el registro del caso.</p>
            <button type="button" disabled={busy || !resolution.resolution_kind || !resolution.resolution.trim()} className={primary} onClick={() => run(() => opticalApi.resolveIncident(id, resolution), 'Caso resuelto')}>Marcar resuelto</button>
          </Card>
        )}
      </div>
    </Layout>
  );
}
