import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import { vehiclesApi } from '../../api/workshop';
import axios from '../../api/axios';
import {
  ArrowLeft, Car, Wrench, User, Save, X, PencilLine,
  ChevronRight, AlertTriangle, CheckCircle, Clock,
  FileText, Hash, Fuel, Gauge, Palette,
  QrCode, Link2, MessageCircle, CalendarClock, Bell, Mail, ClipboardCheck, ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import NumericInput from '../../components/inputs/NumericInput';
import VehicleLabelPrintModal from '../../components/workshop/VehicleLabelPrintModal';
import VehicleBrandLineInputs from '../../components/workshop/VehicleBrandLineInputs';
import RuntConsultaModal from '../../components/workshop/RuntConsultaModal';
import {
  TABS_360, Vehicle360Kpis, Vehicle360Timeline, Vehicle360Odometer, Vehicle360Inspections,
  Vehicle360Gallery, Vehicle360Owners, Vehicle360Runt,
} from '../../components/workshop/Vehicle360';
import { usePermissions } from '../../store/tenantPermissionsStore';
import useTenantStore from '../../store/tenantStore';
import { vehicleTypeOptionsFor, meterUnitOf, defaultMeterUnit, meterName, METER_UNIT_OPTIONS } from '../../constants/vehicleTypes';
import useRemoteOptions from '../../hooks/useRemoteOptions';
import useWhatsAppPitbox from '../../hooks/useWhatsAppPitbox';
import {
  MAINTENANCE_STATUS, VEHICLE_TYPE_LABELS, fmtKm, fmtDateOnly, describeRemaining, fmtKmPerDay,
} from '../../components/workshop/maintenanceStatus';

// ── helpers ──────────────────────────────────────────────────────────
const COP = n => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n || 0);
const fmtDate = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : null;
const inputCls = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white";

const FUEL_LABELS = {
  gasolina: 'Gasolina', diesel: 'Diésel', gas: 'Gas',
  hibrido: 'Híbrido', electrico: 'Eléctrico', otro: 'Otro'
};

const OT_STATUS = {
  recibido:   { label: 'Recibido',   cls: 'bg-blue-100 text-blue-700' },
  en_proceso: { label: 'En Proceso', cls: 'bg-yellow-100 text-yellow-700' },
  en_espera:  { label: 'En Espera',  cls: 'bg-orange-100 text-orange-700' },
  listo:      { label: 'Listo',      cls: 'bg-green-100 text-green-700' },
  por_retirar: { label: 'Por retirar', cls: 'bg-violet-100 text-violet-700' },
  entregado:  { label: 'Entregado',  cls: 'bg-gray-100 text-gray-600' },
  cancelado:  { label: 'Cancelado',  cls: 'bg-red-100 text-red-600' },
};

// Evalúa vencimiento de un documento
function docStatus(expiryDate) {
  if (!expiryDate) return null;
  const today  = new Date(); today.setHours(0,0,0,0);
  const expiry = new Date(expiryDate + 'T12:00:00');
  const days   = Math.round((expiry - today) / 86400000);
  if (days < 0)  return { icon: AlertTriangle, cls: 'text-red-600 bg-red-50 border-red-200', label: `Venció hace ${Math.abs(days)} días` };
  if (days <= 30) return { icon: Clock,         cls: 'text-orange-600 bg-orange-50 border-orange-200', label: `Vence en ${days} días` };
  return           { icon: CheckCircle,         cls: 'text-green-600 bg-green-50 border-green-200', label: `Vigente (${days} días)` };
}

// ── componente principal ──────────────────────────────────────────────
export default function VehicleDetailPage() {
  const { id }   = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [vehicle,  setVehicle]  = useState(null);
  const [history,  setHistory]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [editing,  setEditing]  = useState(false);
  const [saving,   setSaving]   = useState(false);
  const [form,     setForm]     = useState({});
  const [custSearch, setCustSearch] = useState('');
  const [showCustDrop, setShowCustDrop] = useState(false);
  const [maintenance, setMaintenance] = useState(null); // { upcoming, records, portal_url }
  const [portalBusy, setPortalBusy] = useState(null);   // 'copy' | 'wa'
  const [showLabelModal, setShowLabelModal] = useState(false);
  const [reminders, setReminders] = useState([]); // recordatorios de vencimiento enviados
  const { sendFromBackend } = useWhatsAppPitbox();
  // Hoja de vida 360 (GET /workshop/vehicles/:id/360). La pestaña va en la URL
  // (?tab=) para volver a la misma al regresar de una OT o un peritaje.
  const [data360, setData360] = useState(null);
  const [showRunt, setShowRunt] = useState(false);
  const can = usePermissions();
  const tab = searchParams.get('tab') || 'resumen';
  const setTab = (t) => {
    const next = new URLSearchParams(searchParams);
    if (t === 'resumen') next.delete('tab'); else next.set('tab', t);
    setSearchParams(next, { replace: true });
  };
  const load360 = () => vehiclesApi.get360(id).then(r => setData360(r.data.data)).catch(() => setData360(null));

  useEffect(() => { load(); }, [id]);
  // Búsqueda en el servidor: precargar un tope fijo dejaba clientes por fuera.
  // Solo consulta con el desplegable abierto (tras elegir, custSearch es el nombre).
  const { options: custFiltered, loading: custLoading } = useRemoteOptions(
    (q) => axios.get('/customers', { params: { search: q, limit: 8 } }).then(r => r.data.data || []),
    showCustDrop ? custSearch : '',
  );

  const load = async () => {
    setLoading(true);
    try {
      const res = await vehiclesApi.getHistory(id);
      setVehicle(res.data.data.vehicle);
      setHistory(res.data.data.history || []);
      loadMaintenance();
      load360();
      vehiclesApi.getReminders(id).then(r => setReminders(r.data.data || [])).catch(() => setReminders([]));
    } catch {
      toast.error('Error cargando vehículo');
      navigate('/workshop/vehicles');
    } finally {
      setLoading(false);
    }
  };

  // No bloquea la ficha: si falla, la sección de mantenimientos simplemente no se pinta.
  const loadMaintenance = () =>
    vehiclesApi.getMaintenance(id)
      .then(r => setMaintenance(r.data.data))
      .catch(() => setMaintenance(null));

  // ── Portal del cliente / sticker QR ─────────────────────────────────
  const handleCopyPortal = async () => {
    setPortalBusy('copy');
    try {
      const res = await vehiclesApi.getPortalLink(id);
      await navigator.clipboard.writeText(res.data.data.portal_url);
      setMaintenance(m => (m ? { ...m, portal_url: res.data.data.portal_url } : m));
      toast.success('Enlace del portal copiado');
    } catch {
      toast.error('No se pudo generar el enlace del portal');
    } finally {
      setPortalBusy(null);
    }
  };

  const handleSendPortalWhatsApp = async () => {
    setPortalBusy('wa');
    await sendFromBackend(async () => (await vehiclesApi.sendPortalWhatsApp(id)).data, {
      sentText: 'Portal enviado por WhatsApp Pitbox.',
      errorText: 'Error al enviar el portal por WhatsApp',
    });
    setPortalBusy(null);
  };

  const handlePrintLabel = () => setShowLabelModal(true);
  const handleCloseLabel = () => {
    setShowLabelModal(false);
    loadMaintenance(); // el primer sticker genera el portal_token
  };

  const startEdit = () => {
    const v = vehicle;
    setForm({
      plate:                  v.plate || '',
      brand:                  v.brand || '',
      model:                  v.model || '',
      year:                   v.year || '',
      color:                  v.color || '',
      vehicle_type:           v.vehicle_type || 'automovil',
      meter_unit:             meterUnitOf(v),
      fuel_type:              v.fuel_type || 'gasolina',
      current_mileage:        v.current_mileage || '',
      // Identificación técnica
      vin:                    v.vin || '',
      engine:                 v.engine || '',
      engine_number:          v.engine_number || '',
      ownership_card:         v.ownership_card || '',
      // Documentos
      soat_number:            v.soat_number || '',
      soat_expiry:            v.soat_expiry || '',
      tecnomecanica_number:   v.tecnomecanica_number || '',
      tecnomecanica_expiry:   v.tecnomecanica_expiry || '',
      // Propietario
      customer_id:            v.customer_id || '',
      notes:                  v.notes || '',
    });
    setCustSearch(v.customer
      ? (v.customer.business_name || `${v.customer.first_name} ${v.customer.last_name}`)
      : '');
    setEditing(true);
  };

  const handleSave = async () => {
    if (!form.plate) return toast.error('La placa es requerida');
    setSaving(true);
    try {
      const res = await vehiclesApi.update(id, {
        ...form,
        soat_expiry:          form.soat_expiry          || null,
        tecnomecanica_expiry: form.tecnomecanica_expiry  || null,
        customer_id:          form.customer_id           || null,
      });
      // Recargar para tener customer incluido
      const reloaded = await vehiclesApi.getHistory(id);
      setVehicle(reloaded.data.data.vehicle);
      setHistory(reloaded.data.data.history || []);
      setEditing(false);
      load360(); // el propietario pudo cambiar
      toast.success('Vehículo actualizado');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const setF = useCallback((k, v) => setForm(f => ({ ...f, [k]: v })), []);
  const configuredTypes = useTenantStore(s => s.vehicleTypes);

  // ?edit=1 abre la ficha directo en modo edición -- lo usa el aviso
  // "Completar datos del vehículo" de la OT (vehículos creados solo con la
  // placa desde la OT rápida). Se quita el parámetro para que recargar la
  // página no vuelva a abrir la edición.
  useEffect(() => {
    if (!vehicle || searchParams.get('edit') !== '1') return;
    startEdit();
    const next = new URLSearchParams(searchParams);
    next.delete('edit');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle]);

  if (loading) return (
    <Layout>
      <div className="flex items-center justify-center h-80">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    </Layout>
  );
  if (!vehicle) return null;

  const owner     = vehicle.customer
    ? (vehicle.customer.business_name || `${vehicle.customer.first_name} ${vehicle.customer.last_name}`)
    : null;
  const soatSt    = docStatus(vehicle.soat_expiry);
  const tecnomSt  = docStatus(vehicle.tecnomecanica_expiry);
  const activeOTs = history.filter(o => !['entregado','cancelado'].includes(o.status));

  // ── RENDER ──────────────────────────────────────────────────────────
  return (
    <Layout>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5">

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/workshop/vehicles')} className="p-2 hover:bg-gray-100 rounded-lg">
              <ArrowLeft size={18} />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-2xl font-extrabold text-gray-900 tracking-wide">{vehicle.plate}</span>
                {activeOTs.length > 0 && (
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                    {activeOTs.length} OT activa{activeOTs.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500">{vehicle.brand} {vehicle.model} {vehicle.year}</p>
            </div>
          </div>
          {!editing ? (
            <div className="flex flex-wrap justify-end gap-2">
              <button onClick={() => setShowRunt(true)}
                className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-50">
                <ShieldCheck size={15} /> RUNT
              </button>
              {can('workshop.inspections.write') && (
                <button onClick={() => navigate(`/workshop/inspections?new=1&vehicle_id=${id}`)}
                  className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-50">
                  <ClipboardCheck size={15} /> Peritaje
                </button>
              )}
              <button onClick={startEdit}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition">
                <PencilLine size={15} /> Editar
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button onClick={() => setEditing(false)} disabled={saving}
                className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm hover:bg-gray-50">
                <X size={15}/> Cancelar
              </button>
              <button onClick={handleSave} disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-60">
                <Save size={15}/> {saving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          )}
        </div>

        {/* ── VISTA / EDICIÓN ── */}
        {!editing && (
          <div className="flex gap-1 overflow-x-auto border-b border-gray-200 -mt-1">
            {TABS_360.map(t => (
              <button key={t.key} onClick={() => setTab(t.key)}
                className={`px-3 py-2 text-sm whitespace-nowrap border-b-2 -mb-px transition ${tab === t.key ? 'border-blue-600 text-blue-700 font-medium' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
                {t.label}
                {t.key === 'inspections' && data360?.inspections?.length ? <span className="ml-1 text-[11px] text-gray-400">{data360.inspections.length}</span> : null}
                {t.key === 'km' && data360?.odometer?.anomalies?.length ? <span className="ml-1 text-[11px] text-red-600">⚠</span> : null}
              </button>
            ))}
          </div>
        )}

        {!editing && tab === 'timeline' && <Vehicle360Timeline data={data360} unit={meterUnitOf(vehicle)} />}
        {!editing && tab === 'km' && <Vehicle360Odometer data={data360} />}
        {!editing && tab === 'inspections' && <Vehicle360Inspections data={data360} vehicleId={id} unit={meterUnitOf(vehicle)} />}
        {!editing && tab === 'gallery' && <Vehicle360Gallery data={data360} />}
        {!editing && tab === 'owners' && <Vehicle360Owners data={data360} vehicleId={id} onChanged={load} />}
        {!editing && tab === 'runt' && <Vehicle360Runt data={data360} onConsult={() => setShowRunt(true)} />}
        {!editing && tab === 'resumen' && <Vehicle360Kpis data={data360} unit={meterUnitOf(vehicle)} />}

        {editing || tab === 'resumen' ? (!editing ? (
          /* ─── MODO VISTA ─────────────────────────────── */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

            {/* Datos básicos */}
            <div className="bg-white border border-gray-100 rounded-xl p-4 space-y-3">
              <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <Car size={14} className="text-blue-500"/> Información del vehículo
              </h2>
              {[
                { icon: Car,      label: 'Tipo',         val: VEHICLE_TYPE_LABELS[vehicle.vehicle_type] },
                { icon: Palette,  label: 'Color',       val: vehicle.color },
                { icon: Fuel,     label: 'Combustible', val: FUEL_LABELS[vehicle.fuel_type] },
                { icon: Gauge,    label: meterName(meterUnitOf(vehicle)), val: vehicle.current_mileage ? fmtKm(vehicle.current_mileage, meterUnitOf(vehicle)) : null },
              ].filter(x => x.val).map(({ icon: Icon, label, val }) => (
                <div key={label} className="flex items-center gap-2 text-sm">
                  <Icon size={13} className="text-gray-400 flex-shrink-0"/>
                  <span className="text-gray-500 text-xs w-24">{label}</span>
                  <span className="text-gray-800 font-medium">{val}</span>
                </div>
              ))}

              {/* Separador técnico */}
              <div className="pt-2 border-t border-gray-100 space-y-2">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Identificación técnica</p>
                {[
                  { label: 'VIN / Chasis', val: vehicle.vin },
                  { label: 'Motor',        val: vehicle.engine },
                  { label: 'N° motor',     val: vehicle.engine_number },
                  { label: 'T. propiedad', val: vehicle.ownership_card },
                ].filter(x => x.val).map(({ label, val }) => (
                  <div key={label} className="flex items-start gap-2 text-sm">
                    <Hash size={12} className="text-gray-300 mt-0.5 flex-shrink-0"/>
                    <span className="text-gray-500 text-xs w-24">{label}</span>
                    <span className="font-mono text-gray-800 text-xs break-all">{val}</span>
                  </div>
                ))}
                {!vehicle.vin && !vehicle.engine && !vehicle.engine_number && !vehicle.ownership_card && (
                  <p className="text-xs text-gray-400 italic">Sin datos técnicos registrados</p>
                )}
              </div>

              {/* Propietario */}
              <div className="pt-2 border-t border-gray-100">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Propietario</p>
                {owner ? (
                  <button onClick={() => navigate(`/customers/${vehicle.customer_id}`)}
                    className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                    <User size={13}/> {owner}
                  </button>
                ) : (
                  <p className="text-xs text-gray-400 italic">Sin propietario — <button onClick={startEdit} className="text-blue-500 hover:underline">asignar</button></p>
                )}
              </div>

              {vehicle.notes && (
                <div className="pt-2 border-t border-gray-100">
                  <p className="text-xs text-gray-400 mb-1">Notas</p>
                  <p className="text-sm text-gray-600">{vehicle.notes}</p>
                </div>
              )}
            </div>

            {/* Documentos */}
            <div className="bg-white border border-gray-100 rounded-xl p-4 space-y-3">
              <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <FileText size={14} className="text-purple-500"/> Documentos
              </h2>

              {/* SOAT */}
              <div className="space-y-1">
                <p className="text-xs font-semibold text-gray-500">SOAT</p>
                {vehicle.soat_number || vehicle.soat_expiry ? (
                  <div className="space-y-1">
                    {vehicle.soat_number && (
                      <p className="text-sm font-mono text-gray-800">{vehicle.soat_number}</p>
                    )}
                    {vehicle.soat_expiry && soatSt && (
                      <div className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg border ${soatSt.cls}`}>
                        <soatSt.icon size={12}/>
                        <span>{fmtDate(vehicle.soat_expiry)}</span>
                        <span className="ml-auto">{soatSt.label}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic">No registrado</p>
                )}
              </div>

              {/* Tecno-mecánica */}
              <div className="space-y-1 pt-3 border-t border-gray-100">
                <p className="text-xs font-semibold text-gray-500">Técnico-mecánica</p>
                {vehicle.tecnomecanica_number || vehicle.tecnomecanica_expiry ? (
                  <div className="space-y-1">
                    {vehicle.tecnomecanica_number && (
                      <p className="text-sm font-mono text-gray-800">{vehicle.tecnomecanica_number}</p>
                    )}
                    {vehicle.tecnomecanica_expiry && tecnomSt && (
                      <div className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg border ${tecnomSt.cls}`}>
                        <tecnomSt.icon size={12}/>
                        <span>{fmtDate(vehicle.tecnomecanica_expiry)}</span>
                        <span className="ml-auto">{tecnomSt.label}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic">No registrada</p>
                )}
              </div>

              {/* Alertas si hay vencimientos próximos */}
              {(soatSt?.cls.includes('red') || soatSt?.cls.includes('orange') ||
                tecnomSt?.cls.includes('red') || tecnomSt?.cls.includes('orange')) && (
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-xs font-semibold text-amber-700 mb-1">Atención documentos</p>
                  {soatSt?.cls.includes('red') && <p className="text-xs text-amber-700">SOAT vencido</p>}
                  {soatSt?.cls.includes('orange') && <p className="text-xs text-amber-700">SOAT por vencer</p>}
                  {tecnomSt?.cls.includes('red') && <p className="text-xs text-amber-700">Tecno-mecánica vencida</p>}
                  {tecnomSt?.cls.includes('orange') && <p className="text-xs text-amber-700">Tecno-mecánica por vencer</p>}
                </div>
              )}
            </div>

            {/* Recordatorios de vencimiento enviados (vehicleReminderService) */}
            <RemindersSection reminders={reminders} />

            {/* OTs recientes */}
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <Wrench size={14} className="text-orange-500"/> Historial OTs
                </h2>
                <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{history.length}</span>
              </div>
              {history.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <Wrench size={24} className="mx-auto mb-2 opacity-20"/>
                  <p className="text-xs">Sin historial</p>
                  <button onClick={() => navigate('/workshop/work-orders/new')}
                    className="mt-2 text-xs text-blue-500 hover:underline">+ Nueva OT</button>
                </div>
              ) : (
                <div className="divide-y divide-gray-50 -mx-1">
                  {history.map(ot => {
                    const sc = OT_STATUS[ot.status] || OT_STATUS.recibido;
                    return (
                      <div key={ot.id} onClick={() => navigate(`/workshop/work-orders/${ot.id}`)}
                        className="flex items-center justify-between px-1 py-2.5 hover:bg-gray-50 rounded-lg cursor-pointer transition">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-gray-800">{ot.order_number}</span>
                            <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${sc.cls}`}>{sc.label}</span>
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {new Date(ot.received_at).toLocaleDateString('es-CO', { day:'2-digit', month:'short', year:'numeric' })}
                            {ot.warehouse?.branch?.name && <span className="text-indigo-500"> · {ot.warehouse.branch.name}</span>}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <p className="text-sm font-semibold text-gray-700">{ot.total_amount ? COP(ot.total_amount) : '—'}</p>
                          <ChevronRight size={13} className="text-gray-300"/>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <button onClick={() => navigate('/workshop/work-orders/new')}
                className="mt-3 w-full border border-dashed border-orange-200 text-orange-600 text-xs py-2 rounded-lg hover:bg-orange-50 transition">
                + Nueva OT para esta moto
              </button>
            </div>

            {/* Mantenimientos + portal del cliente */}
            {maintenance && (
              <MaintenanceSection
                vehicle={vehicle}
                maintenance={maintenance}
                busy={portalBusy}
                onCopy={handleCopyPortal}
                onWhatsApp={handleSendPortalWhatsApp}
                onLabel={handlePrintLabel}
                onOpenOrder={woId => navigate(`/workshop/work-orders/${woId}`)}
              />
            )}
          </div>

        ) : (
          /* ─── MODO EDICIÓN ───────────────────────────── */
          <div className="space-y-4">

            {/* Datos básicos */}
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <Car size={14} className="text-blue-500"/> Datos básicos
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Placa *</label>
                  <input value={form.plate} placeholder="Placa" className={inputCls}
                    onChange={e => setF('plate', e.target.value.toUpperCase())} />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Tipo de vehículo</label>
                  <select value={form.vehicle_type} onChange={e => { setF('vehicle_type', e.target.value); setF('meter_unit', defaultMeterUnit(e.target.value)); }} className={inputCls}>
                    {vehicleTypeOptionsFor(configuredTypes, form.vehicle_type).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <VehicleBrandLineInputs
                  vehicleType={form.vehicle_type}
                  brand={form.brand}
                  line={form.model}
                  onBrandChange={v => setF('brand', v)}
                  onLineChange={v => setF('model', v)}
                  inputClassName={inputCls}
                  labelClassName="block text-xs text-gray-500 mb-1"
                />
                {[['Año','year','number'],['Color','color','text']].map(([lbl, k, type]) => (
                  <div key={k}>
                    <label className="block text-xs text-gray-500 mb-1">{lbl}</label>
                    <input type={type} value={form[k]} placeholder={lbl} className={inputCls}
                      onChange={e => setF(k, e.target.value)} />
                  </div>
                ))}
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Combustible</label>
                  <select value={form.fuel_type} onChange={e => setF('fuel_type', e.target.value)} className={inputCls}>
                    {Object.entries(FUEL_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">{form.meter_unit === 'h' ? 'Horómetro actual (h)' : 'Kilometraje actual'}</label>
                  <NumericInput value={form.current_mileage} placeholder={form.meter_unit === 'h' ? '350' : '85000'} className={inputCls}
                    onChange={e => setF('current_mileage', e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1" title="Las cuatrimotos y los UTV suelen medir el uso en horas">Medidor de uso</label>
                  <select value={form.meter_unit} onChange={e => setF('meter_unit', e.target.value)} className={inputCls}>
                    {METER_UNIT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Identificación técnica */}
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <Hash size={14} className="text-gray-500"/> Identificación técnica
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ['VIN / Chasis', 'vin',           'Ej: 3GNBABCX0AB123456'],
                  ['Cilindraje / Tipo motor', 'engine', 'Ej: 150cc, 1.6L'],
                  ['N° serie motor', 'engine_number', 'Número grabado en el motor'],
                  ['N° tarjeta de propiedad', 'ownership_card', 'Número del documento'],
                ].map(([lbl, k, ph]) => (
                  <div key={k}>
                    <label className="block text-xs text-gray-500 mb-1">{lbl}</label>
                    <input value={form[k]} placeholder={ph} className={inputCls}
                      onChange={e => setF(k, e.target.value)} />
                  </div>
                ))}
              </div>
            </div>

            {/* Documentos */}
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <FileText size={14} className="text-purple-500"/> Documentos
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* SOAT */}
                <div className="space-y-3 pb-4 sm:pb-0 sm:pr-4 sm:border-r border-gray-100">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">SOAT</p>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Número de póliza</label>
                    <input value={form.soat_number} placeholder="N° de póliza" className={inputCls}
                      onChange={e => setF('soat_number', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Fecha de vencimiento</label>
                    <input type="date" value={form.soat_expiry} className={inputCls}
                      onChange={e => setF('soat_expiry', e.target.value)} />
                  </div>
                  {form.soat_expiry && docStatus(form.soat_expiry) && (() => {
                    const s = docStatus(form.soat_expiry);
                    return (
                      <div className={`flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg border ${s.cls}`}>
                        <s.icon size={12}/> {s.label}
                      </div>
                    );
                  })()}
                </div>

                {/* Tecno-mecánica */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Técnico-mecánica</p>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Número de certificado</label>
                    <input value={form.tecnomecanica_number} placeholder="N° de certificado" className={inputCls}
                      onChange={e => setF('tecnomecanica_number', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Fecha de vencimiento</label>
                    <input type="date" value={form.tecnomecanica_expiry} className={inputCls}
                      onChange={e => setF('tecnomecanica_expiry', e.target.value)} />
                  </div>
                  {form.tecnomecanica_expiry && docStatus(form.tecnomecanica_expiry) && (() => {
                    const s = docStatus(form.tecnomecanica_expiry);
                    return (
                      <div className={`flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg border ${s.cls}`}>
                        <s.icon size={12}/> {s.label}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Propietario & Notas */}
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <User size={14} className="text-green-500"/> Propietario y notas
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Propietario</label>
                  <div className="relative">
                    <input value={custSearch} placeholder="Buscar cliente..."
                      className={inputCls}
                      onChange={e => { setCustSearch(e.target.value); setShowCustDrop(true); }}
                      onFocus={() => setShowCustDrop(true)}
                    />
                    {showCustDrop && custSearch && (
                      <div className="absolute z-30 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto"
                        onMouseDown={e => e.preventDefault()}>
                        {custFiltered.length === 0
                          ? <p className="text-xs text-gray-400 text-center py-3">{custSearch.trim().length < 2 ? 'Escribe al menos 2 letras…' : custLoading ? 'Buscando…' : 'Sin resultados'}</p>
                          : custFiltered.map(c => {
                            const name = c.business_name || c.full_name || `${c.first_name} ${c.last_name}`;
                            return (
                              <button key={c.id} type="button"
                                onClick={() => { setF('customer_id', c.id); setCustSearch(name); setShowCustDrop(false); }}
                                className="w-full text-left px-3 py-2.5 hover:bg-blue-50 text-sm border-b border-gray-50 last:border-0">
                                {name}{c.phone && <span className="text-xs text-gray-400 ml-2">{c.phone}</span>}
                              </button>
                            );
                          })
                        }
                        <button type="button" onClick={() => { setF('customer_id', ''); setCustSearch(''); setShowCustDrop(false); }}
                          className="w-full text-left px-3 py-2 text-xs text-red-500 hover:bg-red-50 border-t border-gray-100">
                          × Quitar propietario
                        </button>
                      </div>
                    )}
                  </div>
                  {form.customer_id && (
                    <p className="text-xs text-green-600 mt-1">✓ Propietario seleccionado</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-gray-500 mb-1">Notas internas</label>
                  <textarea value={form.notes} placeholder="Notas sobre el vehículo..."
                    className={`${inputCls} h-24 resize-none`}
                    onChange={e => setF('notes', e.target.value)} />
                </div>
              </div>
            </div>
          </div>
        )) : null}
      </div>

      {showRunt && (
        <RuntConsultaModal
          placa={vehicle.plate || ''}
          onClose={() => setShowRunt(false)}
          onConfirm={async (runtData) => {
            setShowRunt(false);
            try {
              await vehiclesApi.saveRuntSnapshot(id, runtData);
              toast.success('Consulta RUNT guardada en la hoja de vida');
              load360();
              setTab('runt');
            } catch (e) {
              toast.error(e.response?.data?.message || 'No se pudo guardar la consulta RUNT');
            }
          }}
        />
      )}

      <VehicleLabelPrintModal isOpen={showLabelModal} onClose={handleCloseLabel} vehicleId={id} />
    </Layout>
  );
}
// ── Mantenimientos (próximos + portal/sticker) ─────────────────────────
function MaintenanceSection({ vehicle, maintenance, busy, onCopy, onWhatsApp, onLabel, onOpenOrder }) {
  const { upcoming = [], portal_url, usage } = maintenance;
  const btnCls = 'flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60';

  return (
    <div className="lg:col-span-3 bg-white border border-gray-100 rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <CalendarClock size={14} className="text-emerald-500"/> Mantenimientos
          {usage && (
            <span className="text-xs font-normal text-gray-500"
              title={`Promedio con ${usage.readings} lecturas en ${usage.span_days} días. Última: ${fmtKm(usage.last_reading.km, meterUnitOf(vehicle))} el ${fmtDateOnly(usage.last_reading.date)}`}>
              · Uso {fmtKmPerDay(usage, meterUnitOf(vehicle))} · {meterUnitOf(vehicle) === 'h' ? 'horas estimadas' : 'km estimado'} hoy ≈ {fmtKm(usage.estimated_km, meterUnitOf(vehicle))}
            </span>
          )}
        </h2>
        <div className="flex flex-wrap gap-2">
          <button onClick={onCopy} disabled={!!busy} className={btnCls} title={portal_url || 'Genera el enlace permanente del portal'}>
            <Link2 size={13}/> {busy === 'copy' ? 'Generando...' : 'Copiar enlace del portal'}
          </button>
          <button onClick={onWhatsApp} disabled={!!busy} className={btnCls}>
            <MessageCircle size={13} className="text-green-600"/> {busy === 'wa' ? 'Enviando...' : 'Enviar por WhatsApp'}
          </button>
          <button onClick={onLabel} disabled={!!busy}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 text-white rounded-lg text-xs font-medium hover:bg-gray-800 disabled:opacity-60">
            <QrCode size={13}/> Imprimir sticker QR
          </button>
        </div>
      </div>

      {upcoming.length === 0 ? (
        <div className="text-center py-6 text-gray-400">
          <p className="text-xs">
            No hay mantenimientos configurados para {VEHICLE_TYPE_LABELS[vehicle.vehicle_type]?.toLowerCase() || 'este tipo de vehículo'}.
          </p>
          <Link to="/workshop/maintenance-types" className="mt-1 inline-block text-xs text-blue-500 hover:underline">
            Configurar intervalos de mantenimiento
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                <th className="px-1 py-2 font-medium">Servicio</th>
                <th className="px-1 py-2 font-medium">Último</th>
                <th className="px-1 py-2 font-medium">Próximo</th>
                <th className="px-1 py-2 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {upcoming.map(u => {
                const st = MAINTENANCE_STATUS[u.status] || MAINTENANCE_STATUS.sin_historial;
                const next = [fmtKm(u.next_due_mileage, u.interval_unit), fmtDateOnly(u.next_due_date)].filter(Boolean).join(' o ');
                const every = [fmtKm(u.interval_km, u.interval_unit), u.interval_months ? `${u.interval_months} mes${u.interval_months === 1 ? '' : 'es'}` : null].filter(Boolean).join(' o ');
                return (
                  <tr key={u.maintenance_type_id}>
                    <td className="px-1 py-2.5">
                      <p className="font-medium text-gray-800">{u.name}</p>
                      <p className="text-xs text-gray-400">Cada {every}</p>
                    </td>
                    <td className="px-1 py-2.5 text-xs text-gray-600">
                      {u.last ? (
                        <>
                          <p>{fmtDateOnly(u.last.performed_at)}{u.last.mileage_at_service ? ` · ${fmtKm(u.last.mileage_at_service, u.interval_unit)}` : ''}</p>
                          {u.last.work_order_id && (
                            <button onClick={() => onOpenOrder(u.last.work_order_id)} className="font-mono text-blue-500 hover:underline">
                              {u.last.order_number}
                            </button>
                          )}
                        </>
                      ) : <span className="text-gray-400">—</span>}
                    </td>
                    <td className="px-1 py-2.5 text-xs text-gray-700 font-medium">{next || '—'}</td>
                    <td className="px-1 py-2.5">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${st.cls}`}>{st.label}</span>
                      <p className="text-[11px] text-gray-400 mt-0.5">{describeRemaining(u)}</p>
                      {u.estimated_km_due_date && (
                        <p className="text-[11px] text-gray-400">Llega {u.interval_unit === 'h' ? 'a esas horas' : 'al km'} ≈ {fmtDateOnly(u.estimated_km_due_date)}</p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const REMINDER_DOC = { soat: 'SOAT', tecnomecanica: 'Técnico-mecánica' };
const REMINDER_STATUS = {
  sent:    { label: 'Enviado',  cls: 'bg-green-50 text-green-700' },
  failed:  { label: 'Falló',    cls: 'bg-red-50 text-red-700' },
  skipped: { label: 'No se envió', cls: 'bg-gray-100 text-gray-600' },
};

function RemindersSection({ reminders }) {
  return (
    <div className="bg-white border border-gray-100 rounded-xl p-4">
      <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2 mb-3">
        <Bell size={14} className="text-blue-500"/> Recordatorios enviados
      </h2>
      {reminders.length === 0 ? (
        <p className="text-xs text-gray-400 italic">
          Aún no se han enviado recordatorios de vencimiento. Se configuran en Ajustes → Configuración → Taller.
        </p>
      ) : (
        <div className="divide-y divide-gray-50 -mx-1 max-h-72 overflow-y-auto">
          {reminders.map(r => {
            const st = REMINDER_STATUS[r.status] || REMINDER_STATUS.skipped;
            const ChannelIcon = r.channel === 'whatsapp' ? MessageCircle : Mail;
            return (
              <div key={r.id} className="px-1 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <ChannelIcon size={12} className={r.channel === 'whatsapp' ? 'text-green-600' : 'text-blue-500'}/>
                  <span className="font-medium text-gray-800">{REMINDER_DOC[r.document_type] || r.document_type}</span>
                  <span className="text-gray-400">· {r.days_before} día{r.days_before === 1 ? '' : 's'} antes</span>
                  <span className={`ml-auto px-1.5 py-0.5 rounded font-medium ${st.cls}`}>{st.label}</span>
                </div>
                <p className="text-gray-400 mt-0.5">
                  {new Date(r.created_at).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  {' · vence '}{fmtDateOnly(r.expiry_date)}
                  {r.destination && <> · {r.destination}</>}
                </p>
                {r.detail && <p className="text-gray-500 mt-0.5">{r.detail}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
