import { alertDialog } from '../../utils/dialogs';
import { useEffect, useState } from 'react';
import { workOrderTypesApi } from '../../api/workOrderTypes';
import Layout from '../../components/layout/Layout';
import axios from '../../api/axios';
import ExcelJS from 'exceljs';
import { toLocalDateString } from '../../utils/formatters';

const STATUS_LABELS = {
  recibido: 'Recibido', en_proceso: 'En proceso',
  en_espera: 'En espera', listo: 'Listo', por_retirar: 'Por retirar', entregado: 'Entregado', cancelado: 'Cancelado'
};

const fmt = (n) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(n || 0);

export default function WorkshopReportPage() {
  const today = toLocalDateString();
  const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];

  const [filters, setFilters] = useState({ date_from: firstOfMonth, date_to: today });
  const [includePending, setIncludePending] = useState(false);
  // Tipos de orden (segmentación): el filtro solo aparece si la empresa los usa.
  const [orderTypes, setOrderTypes] = useState([]);
  useEffect(() => {
    workOrderTypesApi.list().then((r) => setOrderTypes(r.data.data || [])).catch(() => setOrderTypes([]));
  }, []);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/workshop/work-orders/report', {
        params: { ...filters, include_pending: includePending },
      });
      setData(res.data);
    } catch (e) {
      alertDialog('Error al cargar reporte');
    } finally {
      setLoading(false);
    }
  };

  const exportExcel = async () => {
    if (!data?.data?.length) return;
    const rows = data.data.map(r => ({
      'N° Orden':          r.order_number,
      'Estado':            STATUS_LABELS[r.status] || r.status,
      ...(orderTypes.length ? { 'Tipo de orden': r.order_type || 'Sin tipo' } : {}),
      'Cliente':           r.customer,
      'Vehículo':          r.vehicle,
      'Técnico':           r.technician,
      'Fecha creación':    r.created_at,
      'Fecha entrega':     r.delivered_at,
      'Días resolución':   r.resolution_days ?? '',
      'Mano de obra':      r.labor_total,
      'Repuestos':         r.parts_total,
      'Total':             r.total_amount,
      'Pendiente aprobar': r.pending_amount,
      'Costo repuestos':   r.parts_cost,
      'Costo M. obra':     r.labor_cost,
      'Origen costo M.O.': r.labor_cost_is_real ? 'Real' : 'Estimado',
      'Margen neto':       r.net_margin,
      'Margen %':          (r.margin_percentage || 0).toFixed(1),
      'Trabajo realizado': r.work_performed,
    }));

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Reporte Taller');
    ws.columns = Object.keys(rows[0]).map(header => ({ header, key: header }));
    rows.forEach(row => ws.addRow(row));

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reporte-taller-${filters.date_from}-${filters.date_to}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const s = data?.summary;

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reporte de Taller</h1>
          <p className="text-sm text-gray-500 mt-0.5">Análisis de órdenes de trabajo por período</p>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-xl shadow p-4 flex flex-wrap gap-3 items-end">
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Desde</label>
            <input type="date" value={filters.date_from}
              onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Hasta</label>
            <input type="date" value={filters.date_to}
              onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          {orderTypes.length > 0 && (
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Tipo de orden</label>
              <select value={filters.order_type_id || ''}
                onChange={e => setFilters(f => ({ ...f, order_type_id: e.target.value || undefined }))}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white">
                <option value="">Todos</option>
                {orderTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                <option value="none">Sin tipo</option>
              </select>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm text-gray-700 pb-2 cursor-pointer select-none">
            <input type="checkbox" checked={includePending}
              onChange={e => setIncludePending(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500" />
            Incluir cotizaciones pendientes de aprobación
          </label>
          <button onClick={load} disabled={loading}
            className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
            {loading ? 'Cargando...' : 'Generar reporte'}
          </button>
          {data && (
            <button onClick={exportExcel}
              className="px-5 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Exportar Excel
            </button>
          )}
        </div>

        {/* KPI cards */}
        {s && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total OTs', value: s.total_orders, color: 'border-indigo-500', text: 'text-indigo-700' },
              { label: 'Completadas', value: s.completed, color: 'border-green-500', text: 'text-green-700' },
              { label: 'Mano de obra', value: fmt(s.total_labor), color: 'border-purple-500', text: 'text-purple-700' },
              { label: 'Repuestos', value: fmt(s.total_parts), color: 'border-teal-500', text: 'text-teal-700' },
              { label: data.include_pending ? 'Ingresos totales (con pendientes)' : 'Ingresos totales', value: fmt(s.total_revenue), color: 'border-emerald-500', text: 'text-emerald-700' },
              { label: 'Costo total', value: fmt(s.total_parts_cost + s.total_labor_cost), color: 'border-orange-500', text: 'text-orange-700' },
              { label: 'Margen neto', value: fmt(s.total_net_margin), color: 'border-green-600', text: 'text-green-700' },
              { label: 'Margen %', value: `${s.avg_margin_percentage.toFixed(1)}%`, color: 'border-green-400', text: 'text-green-700' },
              { label: 'Cotizaciones pendientes', value: `${fmt(s.total_pending)} (${s.orders_with_pending} OT)`, color: 'border-amber-500', text: 'text-amber-700' },
              { label: 'OTs con costo estimado', value: s.orders_with_estimated_cost, color: 'border-amber-500', text: 'text-amber-700' },
              { label: 'En proceso', value: s.in_progress, color: 'border-amber-500', text: 'text-amber-700' },
              { label: 'Canceladas', value: s.cancelled, color: 'border-red-400', text: 'text-red-600' },
              { label: 'Días prom. resolución', value: `${s.avg_resolution_days} días`, color: 'border-blue-400', text: 'text-blue-700' },
            ].map((k, i) => (
              <div key={i} className={`bg-white rounded-xl shadow p-4 border-l-4 ${k.color}`}>
                <p className="text-xs text-gray-500 uppercase font-medium">{k.label}</p>
                <p className={`text-xl font-bold mt-1 ${k.text}`}>{k.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Por tipo de orden */}
        {s?.by_order_type?.length > 0 && orderTypes.length > 0 && (
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="p-4 border-b"><h3 className="font-bold text-gray-800">Por tipo de orden</h3></div>
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {['Tipo', 'OT', 'Total', 'Costo repuestos', 'Margen neto'].map(h => (
                    <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {s.by_order_type.map(t => (
                  <tr key={t.order_type}>
                    <td className="px-3 py-2 text-sm font-medium text-gray-800">{t.order_type}</td>
                    <td className="px-3 py-2 text-sm text-gray-600">{t.orders}</td>
                    <td className="px-3 py-2 text-sm text-gray-900">{fmt(t.revenue)}</td>
                    <td className="px-3 py-2 text-sm text-gray-600">{fmt(t.parts_cost)}</td>
                    <td className="px-3 py-2 text-sm text-gray-900">{fmt(t.net_margin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tabla */}
        {data && (
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="p-4 border-b">
              <h3 className="font-bold text-gray-800">Detalle de órdenes ({data.data.length})</h3>
            </div>
            {data.data.length === 0 ? (
              <p className="p-8 text-center text-gray-500">No hay órdenes en el período seleccionado</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {['N° Orden','Estado', ...(orderTypes.length ? ['Tipo'] : []),'Cliente','Vehículo','Técnico','Creación','Entrega','Días','M. Obra','Repuestos','Total','Pendiente','Costo Repuestos','Costo M. Obra','Margen Neto','Margen %'].map(h => (
                        <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.data.map((r, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="px-3 py-2 text-sm font-mono font-semibold text-gray-800">{r.order_number}</td>
                        <td className="px-3 py-2">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            ['por_retirar', 'entregado'].includes(r.status) ? 'bg-green-100 text-green-700' :
                            r.status === 'cancelado' ? 'bg-red-100 text-red-700' :
                            r.status === 'listo'     ? 'bg-blue-100 text-blue-700' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>{STATUS_LABELS[r.status] || r.status}</span>
                        </td>
                        {orderTypes.length > 0 && <td className="px-3 py-2 text-sm text-gray-600 whitespace-nowrap">{r.order_type || '—'}</td>}
                        <td className="px-3 py-2 text-sm text-gray-700 max-w-32 truncate">{r.customer}</td>
                        <td className="px-3 py-2 text-sm text-gray-600 whitespace-nowrap">{r.vehicle}</td>
                        <td className="px-3 py-2 text-sm text-gray-600 whitespace-nowrap">{r.technician}</td>
                        <td className="px-3 py-2 text-sm text-gray-500 whitespace-nowrap">{r.created_at}</td>
                        <td className="px-3 py-2 text-sm text-gray-500 whitespace-nowrap">{r.delivered_at || '-'}</td>
                        <td className="px-3 py-2 text-sm text-center text-gray-600">{r.resolution_days ?? '-'}</td>
                        <td className="px-3 py-2 text-sm text-right text-purple-700 font-medium">{fmt(r.labor_total)}</td>
                        <td className="px-3 py-2 text-sm text-right text-teal-700 font-medium">{fmt(r.parts_total)}</td>
                        <td className="px-3 py-2 text-sm text-right font-bold text-gray-900">{fmt(r.total_amount)}</td>
                        <td className="px-3 py-2 text-sm text-right text-amber-600 font-medium">{r.pending_amount > 0 ? fmt(r.pending_amount) : '—'}</td>
                        <td className="px-3 py-2 text-sm text-right text-gray-500">{fmt(r.parts_cost)}</td>
                        <td className="px-3 py-2 text-sm text-right text-gray-500">
                          {fmt(r.labor_cost)}
                          {r.labor_total > 0 && (
                            <span className={`ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${r.labor_cost_is_real ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                              {r.labor_cost_is_real ? 'Real' : 'Est.'}
                            </span>
                          )}
                        </td>
                        <td className={`px-3 py-2 text-sm text-right font-semibold ${r.net_margin >= 0 ? 'text-green-700' : 'text-red-600'}`}>{fmt(r.net_margin)}</td>
                        <td className="px-3 py-2 text-sm text-right">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${r.margin_percentage >= 30 ? 'bg-green-100 text-green-700' : r.margin_percentage >= 15 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                            {r.margin_percentage.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}