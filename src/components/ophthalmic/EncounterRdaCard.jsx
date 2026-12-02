// frontend/src/components/ophthalmic/EncounterRdaCard.jsx
// Atención firmada → sus RDA ante el Ministerio: el de la consulta y, si en
// esta atención se reportaron, los antecedentes del paciente (RDA paciente).
// Validación local, envío y respuesta. Al firmar se generan en segundo plano;
// por eso la tarjeta vuelve a consultar una vez si aún no aparecen.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ChevronDown, FileJson, Send, Share2 } from 'lucide-react';
import { ophthalmicApi, RDA_STATUS } from '../../api/ophthalmic';
import { formatDateTime } from '../../utils/formatters';

const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60';
const KINDS = [
  { kind: 'consulta', label: 'RDA de la consulta' },
  { kind: 'paciente', label: 'RDA de antecedentes del paciente' },
];

export async function downloadRdaJson(docId) {
  const r = await ophthalmicApi.rdaJson(docId);
  const url = URL.createObjectURL(new Blob([r.data], { type: 'application/fhir+json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `RDA-${docId.slice(0, 8)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function DocBlock({ title, doc, enabled, canWrite, busy, onGenerate, onSend, emptyText }) {
  const errors = (doc?.issues || []).filter((i) => i.level === 'error');
  const warnings = (doc?.issues || []).filter((i) => i.level === 'warning');
  const canRegenerate = !doc || ['con_errores', 'rechazado', 'error', 'generado'].includes(doc.status);
  const canSend = doc && ['generado', 'error'].includes(doc.status);
  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-gray-800 dark:text-gray-200">{title}</span>
        {doc
          ? <span className={`text-xs font-medium px-2 py-0.5 rounded ${RDA_STATUS[doc.status]?.cls}`}>{RDA_STATUS[doc.status]?.label}{doc.simulated ? ' · simulación' : ''}</span>
          : <span className="text-xs text-gray-500">{emptyText}</span>}
      </div>
      {doc && (
        <p className="text-gray-600 dark:text-gray-300">
          Generado {formatDateTime(doc.created_at)}
          {doc.kind === 'consulta' ? <> sobre la versión {doc.record_version} de la historia</> : null}
          {doc.sent_at && <> · enviado {formatDateTime(doc.sent_at)} ({doc.environment}, {doc.attempts} intento{doc.attempts === 1 ? '' : 's'})</>}
          {doc.rda_identifier && <> · identificador <span className="font-mono">{doc.rda_identifier}</span></>}
        </p>
      )}
      {doc?.last_error && <p className="text-red-600 whitespace-pre-wrap">{doc.last_error}</p>}
      {errors.length > 0 && <ul className="list-disc pl-5 text-red-600">{errors.map((i) => <li key={i.path + i.message}>{i.message}</li>)}</ul>}
      {warnings.length > 0 && <ul className="list-disc pl-5 text-amber-700">{warnings.map((i) => <li key={i.path + i.message}>{i.message}</li>)}</ul>}
      {canWrite && (enabled || doc) && (
        <div className="flex flex-wrap gap-2 pt-1">
          {canRegenerate && onGenerate && <button type="button" disabled={busy} onClick={onGenerate} className={btn}>{doc ? 'Volver a generar' : 'Generar'}</button>}
          {canSend && <button type="button" disabled={busy || !enabled} onClick={() => onSend(doc)} className={btn}><Send className="w-4 h-4" /> {doc.status === 'error' ? 'Reintentar envío' : 'Enviar al Ministerio'}</button>}
          {doc && <button type="button" onClick={() => downloadRdaJson(doc.id).catch(() => toast.error('No se pudo descargar'))} className={btn}><FileJson className="w-4 h-4" /> JSON</button>}
        </div>
      )}
    </div>
  );
}

export default function EncounterRdaCard({ encounterId, canWrite }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => ophthalmicApi.encounterRda(encounterId).then((r) => { setData(r.data.data); return r.data.data; }).catch(() => setData({ enabled: false, documents: [] })), [encounterId]);
  useEffect(() => {
    let t;
    load().then((d) => { if (d?.enabled && !d.documents.length) t = setTimeout(load, 3000); });
    return () => clearTimeout(t);
  }, [load]);

  const run = async (fn) => {
    setBusy(true);
    try {
      const r = await fn();
      if (r.data.success === false) toast.error(r.data.message, { duration: 9000 }); else toast.success(r.data.message);
    } catch (e) {
      toast.error(e.response?.data?.message || 'No se pudo completar', { duration: 9000 });
    } finally {
      await load();
      setBusy(false);
    }
  };

  if (!data) return null;
  const latest = (kind) => data.documents.find((d) => d.kind === kind) || null;
  const consulta = latest('consulta');
  const summary = !data.enabled && !consulta ? 'No activo en esta sede' : consulta ? RDA_STATUS[consulta.status]?.label : 'Sin generar';

  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full flex items-center gap-2 px-4 py-3 text-left">
        <ChevronDown className={`w-4 h-4 text-gray-500 shrink-0 transition-transform ${open ? '' : '-rotate-90'}`} />
        <h2 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2"><Share2 className="w-4 h-4" /> RDA (Ministerio de Salud)</h2>
        {consulta
          ? <span className={`text-xs font-medium px-2 py-0.5 rounded ${RDA_STATUS[consulta.status]?.cls}`}>{summary}{consulta.simulated ? ' · simulación' : ''}</span>
          : <span className="text-xs text-gray-500">{summary}</span>}
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-3 text-sm">
          {!data.enabled && (
            <p className="text-gray-500">
              El reporte de RDA no está activo en esta sede. Se activa en <Link to="/ophthalmic/settings" className="text-orange-700 hover:underline">Configuración del consultorio → RDA</Link>.
            </p>
          )}
          {KINDS.map(({ kind, label }) => (
            <DocBlock
              key={kind}
              title={label}
              doc={latest(kind)}
              enabled={data.enabled}
              canWrite={canWrite}
              busy={busy}
              emptyText={kind === 'paciente' ? 'Se genera cuando hay antecedentes registrados sin reportar' : 'Sin generar'}
              onGenerate={() => run(() => ophthalmicApi.generateRda(encounterId, kind))}
              onSend={(d) => run(() => ophthalmicApi.sendRda(d.id))}
            />
          ))}
        </div>
      )}
    </section>
  );
}
