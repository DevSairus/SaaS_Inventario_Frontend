// frontend/src/components/settings/ServiceOrderPrintSettings.jsx
// Configuración → Taller: formato impreso de "Orden de servicio" (recepción
// del vehículo con condiciones, documentos recibidos, firmas y desprendible
// con QR para reclamarlo) y "Autorización de retiro". Se guarda en
// business_config.service_order_print con el botón "Guardar Cambios" de la
// página. Backend: services/workshop/serviceOrderPrint.service.js.
import { useEffect, useState } from 'react';
import { Plus, Trash2, RotateCcw } from 'lucide-react';
import Card from '../common/Card';
import axios from '../../api/axios';
import { confirmDialog } from '../../utils/dialogs';

const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent';

function Toggle({ checked, onChange, title, description }) {
  return (
    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
      <div className="flex-1 mr-4">
        <p className="font-medium text-gray-900 text-sm">{title}</p>
        {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${checked ? 'bg-blue-600' : 'bg-gray-300'}`}
      >
        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}

export default function ServiceOrderPrintSettings({ businessConfig, onChange }) {
  const [defaults, setDefaults] = useState(null);
  const [newDoc, setNewDoc] = useState('');

  useEffect(() => {
    axios.get('/workshop/work-orders/service-order-print/defaults')
      .then((r) => setDefaults(r.data.data))
      .catch(() => setDefaults({ settings: {}, conditions: '', variables: [] }));
  }, []);

  const base = defaults?.settings || {};
  const settings = { ...base, ...(businessConfig?.service_order_print || {}) };
  const set = (key, value) => onChange({ ...(businessConfig?.service_order_print || {}), [key]: value });
  const docs = Array.isArray(settings.received_documents) ? settings.received_documents : [];

  const addDoc = () => {
    const label = newDoc.trim();
    if (!label || docs.includes(label)) return;
    set('received_documents', [...docs, label]);
    setNewDoc('');
  };

  const restoreConditions = async () => {
    if (!(await confirmDialog('Se reemplaza el texto actual por las condiciones base de Pitbox.', { title: '¿Restaurar condiciones?', confirmText: 'Restaurar' }))) return;
    set('conditions', '');
  };

  return (
    <Card>
      <div className="p-6">
        <h2 className="text-xl font-semibold mb-1">Orden de servicio impresa</h2>
        <p className="text-sm text-gray-500 mb-5">
          Un formato para entregarle al cliente cuando deja el vehículo: datos de la empresa, del cliente y del vehículo,
          los trabajos, las condiciones del servicio, los documentos recibidos, las firmas y un desprendible con QR que el
          cliente presenta para reclamar el vehículo. También una autorización de retiro para otra persona.
          Se imprimen desde la OT con los botones <strong>Orden de servicio</strong> y <strong>Retiro</strong>.
        </p>
        <div className="space-y-4">
          <Toggle
            checked={!!settings.enabled}
            onChange={(v) => set('enabled', v)}
            title="Usar la orden de servicio impresa"
            description="Apagado: la OT imprime los formatos de siempre (Ingreso, OT, Hoja técnico)."
          />

          {settings.enabled && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Título del documento">
                  <input value={settings.title || ''} onChange={(e) => set('title', e.target.value)} className={inputCls} placeholder="ORDEN DE SERVICIO" maxLength={60} />
                </Field>
                <div className="flex flex-col gap-2 pt-6">
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input type="checkbox" checked={settings.show_prices !== false} onChange={(e) => set('show_prices', e.target.checked)} className="w-4 h-4 rounded" />
                    Mostrar valores de los ítems y el total
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input type="checkbox" checked={settings.claim_stub !== false} onChange={(e) => set('claim_stub', e.target.checked)} className="w-4 h-4 rounded" />
                    Desprendible con QR para reclamar el vehículo
                  </label>
                </div>
              </div>

              <Field
                label="Condiciones del servicio"
                hint="Vacío = las condiciones base de Pitbox. Un tipo de orden (ej. garantía) puede tener sus propias condiciones en Tipos de orden."
              >
                <textarea
                  rows={10}
                  value={settings.conditions || defaults?.conditions || ''}
                  onChange={(e) => set('conditions', e.target.value)}
                  className={`${inputCls} font-mono text-xs`}
                />
                <button type="button" onClick={restoreConditions} className="mt-1 inline-flex items-center gap-1 text-xs text-blue-600 hover:underline">
                  <RotateCcw size={12} /> Restaurar condiciones base
                </button>
              </Field>

              {defaults?.variables?.length > 0 && (
                <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg">
                  <p className="text-xs font-medium text-blue-900 mb-1">Datos que se llenan solos al imprimir (escríbelos tal cual en los textos):</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {defaults.variables.map((v) => (
                      <span key={v.key} className="text-xs text-blue-800"><code className="bg-white px-1 rounded">{`{{${v.key}}}`}</code> {v.label}</span>
                    ))}
                  </div>
                  <p className="text-xs text-blue-700 mt-1">Los días y la tarifa de bodegaje se toman de Datos personales → Ingreso de vehículos.</p>
                </div>
              )}

              <Field label="Texto de aceptación (antes de las firmas)">
                <textarea rows={2} value={settings.acceptance_text || ''} onChange={(e) => set('acceptance_text', e.target.value)} className={inputCls} maxLength={1000} />
              </Field>

              <Field label="Documentos que se reciben" hint="Se marcan en el inventario de ingreso de la OT; los no marcados salen en blanco para marcar a mano.">
                <div className="flex flex-wrap gap-2 mb-2">
                  {docs.map((d) => (
                    <span key={d} className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 rounded text-sm">
                      {d}
                      <button type="button" onClick={() => set('received_documents', docs.filter((x) => x !== d))} className="text-gray-400 hover:text-red-600" title="Quitar">
                        <Trash2 size={12} />
                      </button>
                    </span>
                  ))}
                  {docs.length === 0 && <span className="text-xs text-gray-400">Sin documentos: no se imprime la línea.</span>}
                </div>
                <div className="flex gap-2 max-w-sm">
                  <input value={newDoc} onChange={(e) => setNewDoc(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDoc(); } }} className={inputCls} placeholder="Ej. Llaves de repuesto" maxLength={60} />
                  <button type="button" onClick={addDoc} className="px-3 py-2 text-sm bg-gray-100 rounded-lg hover:bg-gray-200 inline-flex items-center gap-1"><Plus size={14} /> Agregar</button>
                </div>
              </Field>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Firma del cliente">
                  <input value={settings.customer_signature_label || ''} onChange={(e) => set('customer_signature_label', e.target.value)} className={inputCls} maxLength={80} />
                </Field>
                <Field label="Firma del taller">
                  <input value={settings.staff_signature_label || ''} onChange={(e) => set('staff_signature_label', e.target.value)} className={inputCls} maxLength={80} />
                </Field>
              </div>

              {settings.claim_stub !== false && (
                <Field label="Nota del desprendible">
                  <input value={settings.claim_note || ''} onChange={(e) => set('claim_note', e.target.value)} className={inputCls} maxLength={300} />
                </Field>
              )}

              <Toggle
                checked={settings.pickup_enabled !== false}
                onChange={(v) => set('pickup_enabled', v)}
                title="Autorización de retiro"
                description="Documento para que el cliente autorice a otra persona a retirar el vehículo. Por defecto sale el conductor de la OT o el cliente; al imprimir se puede escribir otro nombre."
              />
              {settings.pickup_enabled !== false && (
                <>
                  <Field label="Texto de la autorización">
                    <textarea rows={3} value={settings.pickup_text || ''} onChange={(e) => set('pickup_text', e.target.value)} className={inputCls} maxLength={1500} />
                  </Field>
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input type="checkbox" checked={settings.pickup_include_conditions !== false} onChange={(e) => set('pickup_include_conditions', e.target.checked)} className="w-4 h-4 rounded" />
                    Incluir las condiciones del servicio en la autorización
                  </label>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
