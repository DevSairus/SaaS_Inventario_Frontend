import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart, Area,
  BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import Layout from '../../components/layout/Layout';
import useAuthStore from '../../store/authStore';
import useTenantStore from '../../store/tenantStore';
import useDashboardStore from '../../store/dashboardStore';
import axios from '../../api/axios';
import QuickWorkOrderModal from '../../components/workshop/QuickWorkOrderModal';
import {
  ExclamationTriangleIcon,
  ExclamationCircleIcon,
  CurrencyDollarIcon,
  ArrowTrendingUpIcon,
  BoltIcon,
  CubeIcon,
  ShoppingCartIcon,
  WrenchScrewdriverIcon,
  ChartBarIcon,
  TruckIcon,
  TruckIcon as CarIcon,
} from '@heroicons/react/24/outline';

/* ── Formateadores ──────────────────────────────────────── */
const fmtFull = (v) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency', currency: 'COP',
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(v || 0);

const fmtCompact = (v) => {
  const n = Math.abs(parseFloat(v) || 0);
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000)     return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)         return `$${(n / 1_000).toFixed(0)}K`;
  return fmtFull(v);
};

const fmtNum = (v) => new Intl.NumberFormat('es-CO').format(v || 0);

/* ── Saludo dinámico ─────────────────────────────────────────
   Junta, en un solo lugar, los hechos más urgentes disponibles
   (alertas unificadas de dashboard.controller.js + OTs listas sin
   facturar) y devuelve como máximo 3, ordenados por prioridad.
   Objetivo: que el saludo informe algo real en vez de ser solo
   decorativo ("¡Bienvenido!" sin contenido). */
const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

function buildGreetingFacts(alerts, pendingBilling, canSeeSalesFinance) {
  const facts = [];

  // "Facturar" es una tarea comercial: si el rol no maneja cifras de
  // ventas (técnico, bodeguero), este hecho no le corresponde -- mismo
  // criterio que ya se usa para las tarjetas KPI y para getSuggestions().
  if (pendingBilling > 0 && canSeeSalesFinance) {
    facts.push({
      text: `${pendingBilling} OT${pendingBilling > 1 ? 's' : ''} lista${pendingBilling > 1 ? 's' : ''} para facturar`,
      priority: 'critical',
      url: '/workshop/work-orders?status=listo',
    });
  }

  // Las alertas ya llegan filtradas por rol desde el backend (getAlerts),
  // así que acá no hace falta volver a filtrarlas.
  (alerts || []).forEach((a) => {
    facts.push({ text: a.title, priority: a.priority || 'medium', url: a.action_url });
  });

  return facts
    .sort((a, b) => (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9))
    .slice(0, 3);
}

/* ── Indicador de tendencia (↑/↓ % vs. período anterior) ───── */
function TrendBadge({ pct }) {
  // `null`/`undefined` = sin base de comparación (período anterior en $0);
  // no mostramos nada en vez de un falso "+100%" o un "0%" engañoso.
  if (pct === null || pct === undefined) return null;
  const isUp = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full bg-white/20`}>
      {isUp ? '↑' : '↓'} {Math.abs(pct)}%
    </span>
  );
}

/* ── KPI Card ────────────────────────────────────────────── */
function KpiCard({ icon, from, to, labelCls, label, value, sub, onClick, trendPct }) {
  return (
    <div
      onClick={onClick}
      className={`bg-gradient-to-br ${from} ${to} rounded-xl p-4 sm:p-5 text-white shadow-md flex flex-col gap-2 min-w-0 ${onClick ? 'cursor-pointer hover:shadow-lg transition-shadow' : ''}`}
    >
      <div className="flex items-center justify-between">
        <div className="w-9 h-9 rounded-lg bg-white/20 flex items-center justify-center text-lg flex-shrink-0">
          {icon}
        </div>
        <TrendBadge pct={trendPct} />
      </div>
      <div className="min-w-0">
        <p className={`${labelCls} text-xs font-medium truncate`}>{label}</p>
        <p className="font-bold mt-0.5 text-xl sm:text-2xl leading-tight truncate">{value}</p>
      </div>
      <p className={`${labelCls} text-xs truncate`}>{sub}</p>
    </div>
  );
}

/* ── Definición de accesos directos, con los roles a los que aplica
   cada uno. Solo se usan como respaldo cuando "Para ti ahora" no tiene
   ninguna sugerencia real que mostrar (ver sección PARA_TI_AHORA).
   `module` = módulo que debe estar habilitado (mismo que exige la ruta en
   App.jsx); sin él, el botón llevaría a una pantalla que TenantRoute
   rechaza y devuelve al inicio. ── */
const QUICK_ACCESS = [
  { icon: <ShoppingCartIcon className="w-7 h-7" />, label: 'Nueva Venta',   path: '/sales/new',               module: 'sales', bg: 'bg-blue-50   hover:bg-blue-100',   text: 'text-blue-900',   roles: ['admin', 'manager', 'seller'] },
  // OT rápida abre el modal aquí mismo (quickWorkOrder) en vez de navegar.
  { icon: <BoltIcon className="w-7 h-7" />, label: 'OT rápida', path: '#ot-rapida', quickWorkOrder: true, module: 'workshop', bg: 'bg-indigo-50 hover:bg-indigo-100', text: 'text-indigo-900', roles: ['admin', 'manager', 'seller', 'technician'] },
  { icon: <WrenchScrewdriverIcon className="w-7 h-7" />, label: 'Nueva OT', path: '/workshop/work-orders/new', module: 'workshop', bg: 'bg-sky-50    hover:bg-sky-100',    text: 'text-sky-900',    roles: ['admin', 'manager', 'seller', 'technician'] },
  { icon: <CubeIcon className="w-7 h-7" />, label: 'Productos',             path: '/products',                module: 'inventory', bg: 'bg-purple-50 hover:bg-purple-100', text: 'text-purple-900', roles: ['admin', 'manager', 'warehouse_keeper', 'seller'] },
  { icon: <ChartBarIcon className="w-7 h-7" />, label: 'Reportes',          path: '/reports',                 bg: 'bg-green-50  hover:bg-green-100',  text: 'text-green-900',  roles: ['admin', 'manager', 'accountant', 'accounting_assistant'] },
  { icon: <TruckIcon className="w-7 h-7" />, label: 'Nueva Compra',         path: '/purchases/new',           module: 'inventory', bg: 'bg-orange-50 hover:bg-orange-100', text: 'text-orange-900', roles: ['admin', 'manager', 'warehouse_keeper', 'accountant', 'accounting_assistant'] },
  { icon: <CarIcon className="w-7 h-7" />, label: 'Vehículos',              path: '/workshop/vehicles',       module: 'workshop', bg: 'bg-teal-50   hover:bg-teal-100',   text: 'text-teal-900',   roles: ['admin', 'manager', 'seller', 'technician'] },
];

const SUGGESTION_PRIORITY_STYLE = {
  critical: { bg: 'bg-red-50 hover:bg-red-100 border-red-100 dark:bg-red-900/30 dark:hover:bg-red-900/40 dark:border-red-800/40', text: 'text-red-800 dark:text-red-300', icon: <ExclamationCircleIcon className="w-6 h-6" /> },
  high:     { bg: 'bg-amber-50 hover:bg-amber-100 border-amber-100 dark:bg-amber-900/30 dark:hover:bg-amber-900/40 dark:border-amber-800/40', text: 'text-amber-800 dark:text-amber-300', icon: <ExclamationTriangleIcon className="w-6 h-6" /> },
  medium:   { bg: 'bg-blue-50 hover:bg-blue-100 border-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/40 dark:border-blue-800/40', text: 'text-blue-800 dark:text-blue-300', icon: <BoltIcon className="w-6 h-6" /> },
};

/* ── Personalización por rol ──────────────────────────────────
   Roles que necesitan ver cifras de ventas/ganancia/cartera vs.
   roles cuyo trabajo no pasa por ahí (técnico, bodeguero). Un
   'super_admin' siempre ve todo. */
const SALES_FINANCE_ROLES = ['admin', 'manager', 'seller', 'accountant', 'accounting_assistant'];
const INVENTORY_VALUE_ROLES = ['admin', 'manager', 'seller', 'warehouse_keeper', 'accountant', 'accounting_assistant'];
// Cartera por cobrar (accounts-receivable/summary) NO incluye "seller" en el
// backend (ver accounts-receivable.routes.js) -- a diferencia de las demás
// cifras de venta, que sí. Antes se reutilizaba SALES_FINANCE_ROLES para
// ambas cosas y un vendedor recibía un 403 en cada carga del dashboard.
const RECEIVABLES_ROLES = ['admin', 'manager', 'accountant', 'accounting_assistant'];
const roleCan = (role, allowed) => role === 'super_admin' || allowed.includes(role);

const OT_STATUS = {
  recibido:   { label: 'Recibido',   bg: 'bg-blue-100',   text: 'text-blue-700' },
  en_proceso: { label: 'En Proceso', bg: 'bg-yellow-100', text: 'text-yellow-700' },
  en_espera:  { label: 'En Espera',  bg: 'bg-orange-100', text: 'text-orange-700' },
  listo:      { label: 'Listo',      bg: 'bg-green-100',  text: 'text-green-700' },
  por_retirar: { label: 'Por retirar', bg: 'bg-violet-100', text: 'text-violet-700' },
};

/* ── Página ──────────────────────────────────────────────── */
function DashboardPage() {
  const { user } = useAuthStore();
  const navigate  = useNavigate();
  const [now, setNow] = useState(new Date());

  const { loading, period, kpis, charts, alerts, setPeriod, fetchAll } = useDashboardStore();

  const [workshopStats, setWorkshopStats] = useState(null);
  const [workshopLoading, setWorkshopLoading] = useState(false);
  const [receivableStats, setReceivableStats] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(true);
  const [showQuickOT, setShowQuickOT] = useState(false);

  const canSeeSalesFinance = roleCan(user?.role, SALES_FINANCE_ROLES);
  const canSeeInventoryValue = roleCan(user?.role, INVENTORY_VALUE_ROLES);
  const canSeeReceivables = roleCan(user?.role, RECEIVABLES_ROLES);

  // Módulos habilitados del tenant -- mismo criterio que Sidebar.jsx:
  // enabledModules === null = config aún no cargada, no ocultar nada todavía.
  const enabledModules = useTenantStore((s) => s.enabledModules);
  const hasModule = (module) => !module || enabledModules === null || enabledModules.includes(module);
  const hasWorkshop = hasModule('workshop');

  useEffect(() => {
    fetchAll(period);
    // La cartera por cobrar solo la puede consultar el backend para
    // admin/manager/accountant (accounts-receivable.routes.js) -- pedirla
    // para "seller" devuelve 403.
    if (canSeeReceivables) loadReceivableStats();
    loadSuggestions();
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Estado del taller solo si la empresa tiene el módulo de Taller.
  useEffect(() => {
    if (hasWorkshop) loadWorkshopStats();
  }, [hasWorkshop]);

  const loadSuggestions = async () => {
    setSuggestionsLoading(true);
    try {
      const res = await axios.get('/dashboard/suggestions');
      setSuggestions(res.data?.data?.suggestions || []);
    } catch {
      setSuggestions([]);
    } finally {
      setSuggestionsLoading(false);
    }
  };

  const loadWorkshopStats = async () => {
    setWorkshopLoading(true);
    try {
      const res = await axios.get('/dashboard/workshop');
      const d = res.data.data || {};
      setWorkshopStats({
        active: d.open_ots || 0,
        completedThisMonth: d.completed_this_month || 0,
        laborRevenue: d.labor_revenue_month || 0,
        partsRevenue: d.parts_revenue_month || 0,
        totalRevenue: d.total_revenue_month || 0,
        avgResolutionDays: d.avg_resolution_days || 0,
        byStatus: d.by_status || {},
        pendingBilling: (d.by_status?.listo || 0),
        // Bug fix: antes no se copiaba este campo de la respuesta, así que
        // la sección "Últimas órdenes" nunca tenía datos que mostrar.
        recentOrders: d.recent_orders || [],
      });
    } catch {
      setWorkshopStats(null);
    } finally {
      setWorkshopLoading(false);
    }
  };

  const loadReceivableStats = async () => {
    try {
      const res = await axios.get('/accounts-receivable/summary');
      setReceivableStats(res.data.data || res.data || null);
    } catch {
      setReceivableStats(null);
    }
  };

  const changePeriod = (p) => { setPeriod(p); fetchAll(p); };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-80">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
        </div>
      </Layout>
    );
  }

  const salesKPI     = kpis?.sales     || {};
  const todayKPI     = kpis?.today     || {};
  const inventoryKPI = kpis?.inventory || {};
  const salesByDay   = charts?.salesByDay  || [];
  const topProducts  = charts?.topProducts || [];

  const chartData = salesByDay.map(d => ({
    ...d,
    revenue: parseFloat(d.revenue) || 0,
    profit:  parseFloat(d.profit)  || 0,
    count:   parseInt(d.count)     || 0,
  }));

  const greetingFacts = buildGreetingFacts(alerts, workshopStats?.pendingBilling || 0, canSeeSalesFinance);

  return (
    <Layout>
      <div className="space-y-5">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 truncate dark:text-gray-100">
              ¡Bienvenido, {user?.first_name || user?.name}! 👋
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5 dark:text-gray-500">
              {now.toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              {' · '}
              {now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
            </p>
            <p className="text-xs sm:text-sm mt-1.5">
              {greetingFacts.length === 0 ? (
                <span className="text-gray-400 dark:text-gray-600">Todo al día. Buen momento para revisar reportes.</span>
              ) : (
                greetingFacts.map((f, i) => (
                  <span key={i}>
                    {i > 0 && <span className="mx-1.5 text-gray-300 dark:text-gray-700">·</span>}
                    <button
                      onClick={() => f.url && navigate(f.url)}
                      className={`font-medium hover:underline ${
                        f.priority === 'critical'
                          ? 'text-red-600 dark:text-red-400'
                          : f.priority === 'high'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-gray-500 dark:text-gray-500'
                      }`}
                    >
                      {f.text}
                    </button>
                  </span>
                ))
              )}
            </p>
          </div>
          <div className="flex gap-1.5 flex-shrink-0 self-start sm:self-auto">
            {[7, 30, 90].map((p) => (
              <button
                key={p}
                onClick={() => changePeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  period === p ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 dark:bg-graphite dark:text-gray-400 dark:border-white/10 dark:hover:bg-white/5'
                }`}
              >
                {p}d
              </button>
            ))}
          </div>
        </div>

        {/* Alertas */}
        {alerts?.length > 0 && (
          <div className="space-y-2">
            {alerts.map((alert, i) => (
              <div key={i} className={`p-3 rounded-lg border-l-4 flex items-start gap-3 ${
                alert.type === 'error' ? 'bg-red-50 border-red-500 dark:bg-red-900/30' : 'bg-yellow-50 border-yellow-500 dark:bg-yellow-900/30'
              }`}>
                <span className="flex-shrink-0">{alert.type === 'error' ? <ExclamationCircleIcon className="w-5 h-5 text-red-500 dark:text-red-400" /> : <ExclamationTriangleIcon className="w-5 h-5 text-yellow-500 dark:text-yellow-400" />}</span>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 text-sm dark:text-gray-100">{alert.title}</p>
                  <p className="text-xs text-gray-600 mt-0.5 break-words dark:text-gray-400">{alert.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* KPI Cards — Ventas/Ganancia/Ventas de hoy solo para roles que
            manejan cifras comerciales; Valor inventario también para
            bodeguero. Si el rol no ve ninguna, no se renderiza la fila. */}
        {(canSeeSalesFinance || canSeeInventoryValue) && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {canSeeSalesFinance && (
              <KpiCard
                icon={<CurrencyDollarIcon className="w-5 h-5 text-white" />} from="from-blue-500" to="to-blue-600" labelCls="text-blue-100"
                label={`Ventas (${period}d)`} value={fmtCompact(salesKPI.revenue)}
                sub={`${fmtNum(salesKPI.count)} transacciones`}
                trendPct={salesKPI.trend?.revenue_change_pct}
                onClick={() => navigate('/sales')}
              />
            )}
            {canSeeSalesFinance && (
              <KpiCard
                icon={<ArrowTrendingUpIcon className="w-5 h-5 text-white" />} from="from-green-500" to="to-green-600" labelCls="text-green-100"
                label="Ganancia" value={fmtCompact(salesKPI.profit)}
                sub={`Margen: ${salesKPI.margin ?? 0}%`}
                trendPct={salesKPI.trend?.profit_change_pct}
              />
            )}
            {canSeeSalesFinance && (
              <KpiCard
                icon={<BoltIcon className="w-5 h-5 text-white" />} from="from-purple-500" to="to-purple-600" labelCls="text-purple-100"
                label="Ventas de hoy" value={fmtCompact(todayKPI.revenue)}
                sub={`${fmtNum(todayKPI.count)} ventas`}
                onClick={() => navigate('/sales')}
              />
            )}
            {canSeeInventoryValue && (
              <KpiCard
                icon={<CubeIcon className="w-5 h-5 text-white" />} from="from-orange-500" to="to-orange-600" labelCls="text-orange-100"
                label="Valor inventario" value={fmtCompact(inventoryKPI.total_value)}
                sub={`${fmtNum(inventoryKPI.total_products)} productos`}
                onClick={() => navigate('/products')}
              />
            )}
          </div>
        )}

        {/* Gráficas — ambas están construidas sobre ingresos/ganancia de
            ventas, así que se ocultan para los roles que no manejan esa
            información (técnico, bodeguero). */}
        {canSeeSalesFinance && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm border border-gray-100 dark:bg-graphite dark:border-white/10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm sm:text-base font-semibold text-gray-800 flex items-center gap-2 dark:text-gray-100"><ChartBarIcon className="w-4 h-4 text-gray-500 dark:text-gray-500" /> Ingresos vs Ganancia</h3>
              <span className="text-xs text-gray-400 dark:text-gray-600">Últimos {period}d</span>
            </div>
            {chartData.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-gray-400 text-sm dark:text-gray-600">Sin datos</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="gProfit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0"/>
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={d => d?.slice(5)}/>
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `$${(v/1000).toFixed(0)}K`} width={44}/>
                  <Tooltip
                    formatter={(v, name) => [fmtFull(v), name]}
                    labelFormatter={l => `Fecha: ${l}`}
                  />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }}/>
                  <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#gRev)" name="Ingresos"/>
                  <Area type="monotone" dataKey="profit" stroke="#22c55e" strokeWidth={2} fill="url(#gProfit)" name="Ganancia"/>
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm border border-gray-100 dark:bg-graphite dark:border-white/10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm sm:text-base font-semibold text-gray-800 dark:text-gray-100">🏆 Top 5 Productos</h3>
              <button onClick={() => navigate('/reports')} className="text-xs text-indigo-600 hover:underline dark:text-indigo-400">Reportes →</button>
            </div>
            {topProducts.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-gray-400 text-sm dark:text-gray-600">Sin ventas</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={topProducts} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0"/>
                  <XAxis type="number" tick={{ fontSize: 10 }}/>
                  <YAxis type="category" dataKey="product.name" tick={{ fontSize: 10 }} width={85}
                    tickFormatter={v => v?.length > 12 ? v.slice(0, 12) + '…' : v}/>
                  <Tooltip formatter={v => [fmtNum(v), 'Cantidad']} labelFormatter={l => `Producto: ${l}`}/>
                  <Bar dataKey="quantity" fill="#6366f1" radius={[0, 4, 4, 0]} name="Cantidad"/>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
        )}

        {/* ── Taller ── (solo con el módulo de Taller habilitado) */}
        {hasWorkshop && (
        <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm border border-gray-100 dark:bg-graphite dark:border-white/10">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm sm:text-base font-semibold text-gray-800 flex items-center gap-2 dark:text-gray-100"><WrenchScrewdriverIcon className="w-4 h-4 text-gray-500 dark:text-gray-500" /> Taller — Estado actual</h3>
            <div className="flex items-center gap-3">
              {/* Acceso a OT rápida siempre visible (los accesos directos de
                  abajo solo aparecen cuando "Para ti ahora" está vacío). */}
              <button onClick={() => setShowQuickOT(true)} className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                <BoltIcon className="w-3.5 h-3.5" /> OT rápida
              </button>
              <button onClick={() => navigate('/workshop/work-orders')} className="text-xs text-indigo-600 hover:underline dark:text-indigo-400">
                Ver todas →
              </button>
            </div>
          </div>

          {workshopLoading ? (
            <div className="h-20 flex items-center justify-center">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-400"/>
            </div>
          ) : workshopStats ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div onClick={() => navigate('/workshop/work-orders')}
                  className="bg-blue-50 border border-blue-100 rounded-xl p-3 cursor-pointer hover:shadow-sm transition dark:bg-blue-900/30 dark:border-blue-800/40">
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{workshopStats.active}</p>
                  <p className="text-xs text-blue-500 mt-0.5 dark:text-blue-400">OT activas</p>
                </div>
                <div onClick={() => navigate('/workshop/work-orders?status=listo')}
                  className={`rounded-xl p-3 border cursor-pointer hover:shadow-sm transition ${
                    workshopStats.pendingBilling > 0 ? 'bg-amber-50 border-amber-200 dark:bg-amber-900/30 dark:border-amber-800/40' : 'bg-gray-50 border-gray-100 dark:bg-graphite-2 dark:border-white/10'
                  }`}>
                  <p className={`text-2xl font-bold ${workshopStats.pendingBilling > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-gray-500 dark:text-gray-500'}`}>
                    {workshopStats.pendingBilling}
                  </p>
                  <p className={`text-xs mt-0.5 ${workshopStats.pendingBilling > 0 ? 'text-amber-500 dark:text-amber-400' : 'text-gray-400 dark:text-gray-600'}`}>
                    Listas sin facturar
                  </p>
                </div>
                <div className="bg-green-50 border border-green-100 rounded-xl p-3 dark:bg-green-900/30 dark:border-green-800/40">
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">{workshopStats.completedThisMonth}</p>
                  <p className="text-xs text-green-500 mt-0.5 dark:text-green-400">Entregadas este mes</p>
                </div>
                <div className="bg-purple-50 border border-purple-100 rounded-xl p-3 dark:bg-purple-900/30 dark:border-purple-800/40">
                  <p className="text-lg font-bold text-purple-700 dark:text-purple-300">{fmtCompact(workshopStats.laborRevenue)}</p>
                  <p className="text-xs text-purple-500 mt-0.5 dark:text-purple-400">Mano de obra (mes)</p>
                </div>
                <div className="bg-teal-50 border border-teal-100 rounded-xl p-3 dark:bg-teal-900/30 dark:border-teal-800/40">
                  <p className="text-lg font-bold text-teal-700 dark:text-teal-300">{fmtCompact(workshopStats.partsRevenue)}</p>
                  <p className="text-xs text-teal-500 mt-0.5 dark:text-teal-400">Repuestos (mes)</p>
                </div>
                <div className="bg-gray-50 border border-gray-100 rounded-xl p-3 dark:bg-graphite-2 dark:border-white/10">
                  <p className="text-2xl font-bold text-gray-700 dark:text-gray-300">{workshopStats.avgResolutionDays}<span className="text-sm font-normal text-gray-400 ml-1 dark:text-gray-600">días</span></p>
                  <p className="text-xs text-gray-500 mt-0.5 dark:text-gray-500">Tiempo prom. resolución</p>
                </div>
              </div>

              {workshopStats.recentOrders?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide dark:text-gray-500">Últimas órdenes</p>
                  <div className="divide-y divide-gray-50 dark:divide-white/10">
                    {workshopStats.recentOrders.slice(0, 4).map(order => {
                      const sc = OT_STATUS[order.status];
                      return (
                        <div
                          key={order.id}
                          onClick={() => navigate(`/workshop/work-orders/${order.id}`)}
                          className="flex items-center justify-between py-2 px-1 hover:bg-gray-50 rounded-lg cursor-pointer transition dark:hover:bg-white/5"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono text-xs font-bold text-gray-700 bg-gray-100 px-2 py-0.5 rounded flex-shrink-0 dark:text-gray-300 dark:bg-white/10">
                              {order.vehicle?.plate || '—'}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-gray-800 truncate dark:text-gray-200">{order.order_number}</p>
                              <p className="text-xs text-gray-400 truncate dark:text-gray-600">
                                {order.customer ? (order.customer.business_name || `${order.customer.first_name} ${order.customer.last_name}`) : 'Sin cliente'}
                                {order.technician && ` · ${order.technician.first_name}`}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {sc && <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${sc.bg} ${sc.text}`}>{sc.label}</span>}
                            <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{fmtCompact(order.total_amount)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400 dark:text-gray-600">
              <p className="text-sm">Sin datos del taller</p>
              <button onClick={() => navigate('/workshop/work-orders/new')} className="mt-2 text-xs text-blue-600 hover:underline dark:text-blue-400">
                Crear primera OT →
              </button>
            </div>
          )}
        </div>
        )}

        {/* ── Cartera ── (financiera/ventas, mismo criterio de rol que arriba) */}
        {canSeeReceivables && receivableStats && (
          <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm border border-gray-100 dark:bg-graphite dark:border-white/10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm sm:text-base font-semibold text-gray-800 dark:text-gray-100">Cartera por cobrar</h3>
              <button onClick={() => navigate('/accounts-receivable')} className="text-xs text-indigo-600 hover:underline dark:text-indigo-400">
                Ver cartera →
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Total pendiente', value: fmtCompact(receivableStats.total_receivable || receivableStats.total_pending || receivableStats.totalPending || 0), color: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 border-red-100 dark:bg-red-900/30 dark:border-red-800/40' },
                { label: 'Facturas abiertas', value: fmtNum(receivableStats.total_invoices || receivableStats.pending_count || receivableStats.pendingCount || 0), color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 border-orange-100 dark:bg-orange-900/30 dark:border-orange-800/40' },
                { label: 'Clientes con saldo', value: fmtNum(receivableStats.total_customers || 0), color: 'text-green-600 dark:text-green-400', bg: 'bg-green-50 border-green-100 dark:bg-green-900/30 dark:border-green-800/40' },
                { label: 'Vencido', value: fmtCompact(receivableStats.total_overdue || receivableStats.overdue || receivableStats.totalOverdue || 0), color: 'text-rose-700 dark:text-rose-400', bg: 'bg-rose-50 border-rose-100 dark:bg-rose-900/30 dark:border-rose-800/40' },
              ].map(({ label, value, color, bg }) => (
                <div key={label} className={`rounded-xl p-3 border ${bg}`}>
                  <p className={`text-xl font-bold ${color}`}>{value}</p>
                  <p className="text-xs text-gray-500 mt-0.5 dark:text-gray-500">{label}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Para ti ahora — reemplaza los Accesos Rápidos estáticos por
            sugerencias reales (o, si no hay ninguna pendiente, cae de
            vuelta a los accesos directos ya filtrados por rol) */}
        <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm border border-gray-100 dark:bg-graphite dark:border-white/10">
          <h3 className="text-sm sm:text-base font-semibold text-gray-800 mb-4 flex items-center gap-2 dark:text-gray-100">
            <BoltIcon className="w-4 h-4 text-gray-500 dark:text-gray-500" /> Para ti ahora
          </h3>

          {suggestionsLoading ? (
            <div className="h-20 flex items-center justify-center">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-400" />
            </div>
          ) : suggestions.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {suggestions.map((s) => {
                const style = SUGGESTION_PRIORITY_STYLE[s.priority] || SUGGESTION_PRIORITY_STYLE.medium;
                return (
                  <button
                    key={s.id}
                    onClick={() => navigate(s.action_url)}
                    className={`flex items-center gap-3 p-3 sm:p-4 border rounded-xl text-left transition-all hover:shadow-md ${style.bg}`}
                  >
                    <span className={`flex-shrink-0 ${style.text}`}>{style.icon}</span>
                    <span className={`text-sm font-semibold ${style.text}`}>{s.title}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
              {QUICK_ACCESS
                .filter(q => (!q.roles || q.roles.includes(user?.role) || user?.role === 'super_admin') && hasModule(q.module))
                .map(({ icon, label, path, bg, text, quickWorkOrder }) => (
                  <button
                    key={path}
                    onClick={() => (quickWorkOrder ? setShowQuickOT(true) : navigate(path))}
                    className={`p-3 sm:p-4 ${bg} border border-gray-100 dark:border-white/10 rounded-xl hover:shadow-md transition-all text-center group`}
                  >
                    <div className={`flex justify-center mb-1.5 group-hover:scale-110 transition-transform ${text}`}>{icon}</div>
                    <div className={`text-xs sm:text-sm font-semibold ${text}`}>{label}</div>
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* Stock bajo — inventario, mismo criterio de rol que la tarjeta
            "Valor inventario" (incluye bodeguero, excluye técnico) */}
        {canSeeInventoryValue && inventoryKPI.low_stock_count > 0 && (
          <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm border border-yellow-200 dark:bg-graphite dark:border-yellow-800/40">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm sm:text-base font-semibold text-gray-800 flex items-center gap-2 dark:text-gray-100"><ExclamationTriangleIcon className="w-4 h-4 text-yellow-500 dark:text-yellow-400" /> Productos con Stock Bajo</h3>
              <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-semibold dark:bg-yellow-900/30 dark:text-yellow-300">
                {inventoryKPI.low_stock_count} productos
              </span>
            </div>
            <button onClick={() => navigate('/products?filter=low_stock')} className="mt-2 text-indigo-600 hover:text-indigo-700 text-sm font-medium dark:text-indigo-400 dark:hover:text-indigo-300">
              Ver productos →
            </button>
          </div>
        )}

      </div>
      <QuickWorkOrderModal isOpen={showQuickOT} onClose={() => setShowQuickOT(false)} />
    </Layout>
  );
}

export default DashboardPage;