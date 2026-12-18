import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ShieldAlert, Loader2, RefreshCw, ChevronRight, Filter } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import { ensambladoraGarantiasApi } from '../../api/ensambladora';
import Pagination from '../../components/common/Pagination';
import usePaginatedList from '../../hooks/usePaginatedList';
import { GARANTIA_ESTADO_CONFIG } from '../../utils/garantiaEstados';
import { localeDate } from '../../utils/formatters';

const fmtDate = (d) => {
  if (!d) return null;
  try {
    return localeDate(d, { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return d;
  }
};

const FILTROS = [
  { value: 'todas', label: 'Todas' },
  ...Object.entries(GARANTIA_ESTADO_CONFIG).map(([value, cfg]) => ({ value, label: cfg.label })),
];

// Listado global de garantías radicadas por este CSA, con el estado real
// que asigna la Ensambladora (aprobada/rechazada/devuelta/etc.) -- consulta
// en vivo al Core, sin tabla local propia (ver ensambladoraGarantiasApi.listAll /
// GET /ensambladora/garantias/todas, pass-through puro, mismo criterio que
// LiquidacionesPage.jsx).
export default function GarantiasPage() {
  const [filtro, setFiltro] = useState('todas');

  // El Core devuelve todo; el backend filtra por estado y pagina.
  const list = usePaginatedList(
    (params, opts) => ensambladoraGarantiasApi.listAll(params, opts),
    {
      filters: { estado: filtro !== 'todas' ? filtro : '' },
      onError: () => toast.error('No se pudieron cargar las garantías'),
    },
  );
  const visibles = list.rows;
  const garantiasTotal = list.meta?.total_sin_filtro ?? list.total;
  // Primera carga = spinner; las siguientes conservan la lista (botón girando).
  const loading = list.loading && visibles.length === 0;
  const refreshing = list.loading && visibles.length > 0;

  return (
    <Layout>
      <div className="max-w-2xl mx-auto py-6 px-4">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-primary-600" />
            <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Garantías</h1>
          </div>
          <button
            onClick={list.reload}
            disabled={refreshing}
            title="Actualizar"
            className="p-2 rounded-lg border border-gray-200 dark:border-white/10 text-gray-500 hover:text-primary-600 disabled:opacity-40"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Garantías radicadas por este centro y su estado ante la Ensambladora.
        </p>

        <div className="flex items-center gap-1.5 mb-5 overflow-x-auto">
          <Filter className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          {FILTROS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFiltro(f.value)}
              className={`text-xs font-medium px-2.5 py-1 rounded-full border shrink-0 ${
                filtro === f.value
                  ? 'bg-primary-600 border-primary-600 text-white'
                  : 'border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-primary-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {list.total > 0 && (
          <Pagination {...list.paginationProps} variant="top" className="mb-2" />
        )}

        {loading && (
          <div className="flex items-center justify-center py-20 text-gray-400">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        )}

        {!loading && visibles.length === 0 && (
          <div className="text-center py-16 border border-dashed border-gray-300 dark:border-white/10 rounded-xl">
            <ShieldAlert className="w-10 h-10 mx-auto text-gray-300 mb-3" />
            <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
              {garantiasTotal === 0 ? 'Todavía no hay garantías radicadas' : 'No hay garantías con ese estado'}
            </p>
          </div>
        )}

        {!loading && visibles.length > 0 && (
          <ul className="space-y-2">
            {visibles.map((g) => {
              const cfg = GARANTIA_ESTADO_CONFIG[g.estado];
              const vin = g.Vehiculo?.vin;
              return (
                <li key={g.id}>
                  <Link
                    to={vin ? `/ensambladora/vehiculos/${encodeURIComponent(vin)}` : '#'}
                    className="flex items-center justify-between gap-3 bg-white dark:bg-graphite-2 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 hover:border-primary-400"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                        {g.Vehiculo?.placa || vin || 'Vehículo sin identificar'}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        {fmtDate(g.fecha_reporte)}
                        {g.OrdenGarantiaItems?.length ? ` · ${g.OrdenGarantiaItems.length} pieza(s)` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${cfg?.badgeCls || 'bg-gray-100 text-gray-600'}`}>
                        {cfg?.label || g.estado}
                      </span>
                      <ChevronRight className="w-4 h-4 text-gray-300" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <Pagination {...list.paginationProps} className="mt-4" />
      </div>
    </Layout>
  );
}
