import { confirmDialog } from '../../utils/dialogs';
import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Users,
  Calendar,
  Mail,
  Phone,
  MapPin,
  Building,
  FileText,
  ToggleLeft,
  ToggleRight,
  Edit,
  Settings,
} from 'lucide-react';
import api from '@api/axios';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import Badge from '@components/common/Badge';
import Loading from '@components/common/Loading';
import { localeDate } from '../../utils/formatters';

const TenantDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [tenant, setTenant] = useState(null);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [modulesCatalog, setModulesCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [togglingRemisiones, setTogglingRemisiones] = useState(false);

  useEffect(() => {
    if (id) {
      fetchData();
    }
    api.get('/superadmin/modules-catalog')
      .then(({ data }) => setModulesCatalog(data.modules || []))
      .catch(() => {});
  }, [id]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Obtener tenant
      const tenantResponse = await api.get(`/superadmin/tenants/${id}`);

      // IMPORTANTE: El backend devuelve { tenant: {...}, stats: {...} }
      if (tenantResponse.data && tenantResponse.data.tenant) {
        setTenant(tenantResponse.data.tenant);
        setStats(tenantResponse.data.stats);
      } else {
        throw new Error('Respuesta del servidor mal formateada');
      }

      // Obtener usuarios
      const usersResponse = await api.get(
        `/superadmin/tenants/${id}/users?limit=5`
      );
      setUsers(usersResponse.data.users || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo cargar la información del tenant.');
      setError(err.response?.data?.error || 'Error al cargar información');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async () => {
    try {
      setToggling(true);
      await api.post(`/superadmin/tenants/${id}/toggle-status`);
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo cambiar el estado del tenant.');
    } finally {
      setToggling(false);
    }
  };

  // Solo el superadmin puede desactivar el ocultamiento de remisiones una
  // vez que el admin del tenant lo activó (ver tenant.controller.js).
  const handleToggleRemisionHiding = async () => {
    const enabled = !tenant.hide_remisiones_for_non_admin;
    if (enabled && !(await confirmDialog(
      'Ningún usuario de la empresa (tampoco los admin) verá las remisiones ni sus valores en ventas, ' +
      'dashboard, informes, cartera y taller. Se cerrarán todas sus sesiones abiertas.',
      { title: '¿Ocultar las remisiones?', confirmText: 'Ocultar', tone: 'danger' },
    ))) return;
    if (!enabled && !(await confirmDialog(
      'Al desactivarlo, todos los usuarios volverán a ver las remisiones y sus valores en ventas, ' +
      'dashboard, informes, cartera y taller. Se cerrarán todas sus sesiones abiertas.',
      { title: '¿Mostrar de nuevo las remisiones?', confirmText: 'Mostrar', tone: 'primary' },
    ))) return;
    try {
      setTogglingRemisiones(true);
      await api.post(`/superadmin/tenants/${id}/remision-visibility`, { enabled });
      setTenant(prev => ({ ...prev, hide_remisiones_for_non_admin: enabled }));
      toast.success(enabled ? 'Remisiones ocultas. Sesiones de la empresa cerradas.' : 'Remisiones visibles. Sesiones de la empresa cerradas.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo cambiar la visibilidad de remisiones.');
    } finally {
      setTogglingRemisiones(false);
    }
  };

  if (loading) {
    return <Loading text="Cargando información del tenant..." />;
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800/40 rounded-lg p-6 max-w-md mx-auto">
          <h3 className="text-lg font-semibold text-red-900 dark:text-red-300 mb-2">Error</h3>
          <p className="text-red-700 dark:text-red-300 mb-4">{error}</p>
          <Button
            onClick={() => navigate('/superadmin/tenants')}
            variant="outline"
          >
            Volver a la lista
          </Button>
        </div>
      </div>
    );
  }

  if (!tenant) {
    return (
      <div className="text-center py-12">
        <div className="bg-orange-50 dark:bg-orange-900/30 border border-orange-200 dark:border-orange-800/40 rounded-lg p-6 max-w-md mx-auto">
          <h3 className="text-lg font-semibold text-orange-900 dark:text-orange-300 mb-2">
            Empresa no encontrada
          </h3>
          <p className="text-orange-700 dark:text-orange-300 mb-4">ID: {id}</p>
          <Button
            onClick={() => navigate('/superadmin/tenants')}
            variant="outline"
          >
            Volver a la lista
          </Button>
        </div>
      </div>
    );
  }

  const getStatusColor = (status) => {
    const colors = {
      active: 'green',
      trial: 'blue',
      suspended: 'red',
      cancelled: 'gray',
      past_due: 'orange',
    };
    return colors[status] || 'gray';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => navigate('/superadmin/tenants')}
          className="mb-4"
        >
          Volver
        </Button>

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              {tenant.company_name}
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">{tenant.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge color={tenant.is_active ? 'green' : 'red'}>
              {tenant.is_active ? 'Activo' : 'Inactivo'}
            </Badge>
            <Badge color={getStatusColor(tenant.subscription_status)}>
              {tenant.subscription_status?.toUpperCase() || 'N/A'}
            </Badge>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Button
          variant="outline"
          icon={Edit}
          onClick={() => navigate(`/superadmin/tenants/${id}/edit`)}
        >
          Editar Empresa
        </Button>
        <Button
          variant="outline"
          icon={Settings}
          onClick={() => navigate(`/superadmin/tenants/${id}/subscription`)}
        >
          Gestionar Suscripción
        </Button>
        <Button
          variant={tenant.is_active ? 'danger' : 'success'}
          icon={tenant.is_active ? ToggleRight : ToggleLeft}
          onClick={handleToggleStatus}
          loading={toggling}
        >
          {tenant.is_active ? 'Desactivar' : 'Activar'}
        </Button>
      </div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Información General */}
        <Card title="Información General">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Building className="w-5 h-5 text-gray-400 dark:text-gray-500" />
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Razón Social</p>
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {tenant.business_name || 'N/A'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-gray-400 dark:text-gray-500" />
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">NIT</p>
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {tenant.tax_id || 'N/A'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-gray-400 dark:text-gray-500" />
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Email</p>
                <p className="font-medium text-gray-900 dark:text-gray-100">{tenant.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-gray-400 dark:text-gray-500" />
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Teléfono</p>
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {tenant.phone || 'N/A'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-gray-400 dark:text-gray-500" />
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Dirección</p>
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {tenant.address || 'N/A'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-gray-400 dark:text-gray-500" />
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Creado</p>
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {localeDate(tenant.created_at, undefined, 'es-ES')}
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Plan y Suscripción */}
        <Card title="Plan y Suscripción">
          <div className="space-y-4">
            {/* Información del Plan */}
            <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg border border-blue-200 dark:border-blue-800/40">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Plan Actual</span>
                <Badge color="blue" size="lg">
                  {tenant.subscription_plan?.name || tenant.plan?.toUpperCase() || 'FREE'}
                </Badge>
              </div>

              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Estado Suscripción</span>
                <Badge color={getStatusColor(tenant.subscription_status)}>
                  {tenant.subscription_status?.toUpperCase() || 'TRIAL'}
                </Badge>
              </div>

              <div className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-800/40">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-2">Módulos habilitados</span>
                <div className="flex flex-wrap gap-1">
                  {(tenant.effective_modules || []).length === 0 && (
                    <span className="text-sm text-gray-400 dark:text-gray-500">Sin módulos habilitados</span>
                  )}
                  {(tenant.effective_modules || []).map((key) => (
                    <Badge key={key} color="green">
                      {modulesCatalog.find((m) => m.key === key)?.label || key}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Mostrar información de la suscripción si existe */}
              {tenant.subscription && (
                <div className="mt-4 pt-4 border-t border-blue-200 dark:border-blue-800/40">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-gray-600 dark:text-gray-400">Ciclo de Facturación</p>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {tenant.subscription.billing_cycle === 'monthly' ? 'Mensual' : 'Anual'}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600 dark:text-gray-400">Monto</p>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        ${Number(tenant.subscription.amount).toLocaleString('es-CO')} COP
                      </p>
                    </div>
                    {tenant.subscription.next_billing_date && (
                      <>
                        <div>
                          <p className="text-gray-600 dark:text-gray-400">Próximo Cobro</p>
                          <p className="font-medium text-gray-900 dark:text-gray-100">
                            {localeDate(tenant.subscription.next_billing_date, undefined, 'es-ES')}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Trial Info */}
            {tenant.trial_ends_at && (
              <div className="p-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800/40 rounded-lg">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <p className="text-sm text-amber-800 dark:text-amber-300">
                    <strong>Trial termina:</strong>{' '}
                    {localeDate(tenant.trial_ends_at, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    }, 'es-ES')}
                  </p>
                </div>
              </div>
            )}

            {/* Límites del Plan */}
            <div className="pt-4 border-t dark:border-white/10 space-y-3">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Límites del Plan</p>

              <div className="space-y-2">
                {/* Usuarios */}
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Usuarios</span>
                  <div className="flex items-center gap-2">
                    <div className="w-32 bg-gray-200 dark:bg-white/10 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, ((stats?.totalUsers || 0) / (tenant.max_users || 1)) * 100)}%`
                        }}
                      ></div>
                    </div>
                    <span className="font-medium text-gray-900 dark:text-gray-100 text-sm w-20 text-right">
                      {stats?.totalUsers || 0} / {tenant.max_users || 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Facturas */}
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Facturas/Mes</span>
                  <div className="flex items-center gap-2">
                    <div className="w-32 bg-gray-200 dark:bg-white/10 rounded-full h-2">
                      <div
                        className="bg-green-600 h-2 rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, ((stats?.totalInvoices || 0) / (tenant.max_invoices_per_month || 1)) * 100)}%`
                        }}
                      ></div>
                    </div>
                    <span className="font-medium text-gray-900 dark:text-gray-100 text-sm w-20 text-right">
                      {stats?.totalInvoices || 0} / {tenant.max_invoices_per_month || 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Sedes */}
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Sedes</span>
                  <div className="flex items-center gap-2">
                    <div className="w-32 bg-gray-200 dark:bg-white/10 rounded-full h-2">
                      <div
                        className="bg-purple-600 h-2 rounded-full transition-all"
                        style={{
                          width: tenant.max_branches === -1
                            ? '100%'
                            : `${Math.min(100, ((stats?.totalBranches || 0) / (tenant.max_branches || 1)) * 100)}%`
                        }}
                      ></div>
                    </div>
                    <span className="font-medium text-gray-900 dark:text-gray-100 text-sm w-20 text-right">
                      {stats?.totalBranches || 0} / {tenant.max_branches === -1 ? '∞' : (tenant.max_branches ?? 'N/A')}
                    </span>
                  </div>
                </div>

                {tenant.allow_extra_branches && tenant.max_branches !== -1 && (stats?.totalBranches || 0) > tenant.max_branches && (
                  <div className="p-2.5 bg-purple-50 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-800/40 rounded-lg text-xs text-purple-800 dark:text-purple-300">
                    {(stats.totalBranches - tenant.max_branches)} sede(s) adicional(es) ×{' '}
                    ${Number(tenant.extra_branch_price || 0).toLocaleString('es-CO')} ={' '}
                    <strong>${((stats.totalBranches - tenant.max_branches) * (tenant.extra_branch_price || 0)).toLocaleString('es-CO')} sugerido este período</strong>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Visibilidad de remisiones */}
      <Card title="Visibilidad de remisiones">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1">
            <p className="font-medium text-gray-900 dark:text-gray-100 text-sm">
              Ocultar remisiones a usuarios no administradores
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
              Oculta las remisiones a todos los usuarios de la empresa, incluidos los admin (solo tú las ves al
              impersonar). El admin puede activarlo, pero no desactivarlo: eso solo se hace desde aquí.
              Cada cambio cierra todas las sesiones abiertas de la empresa y queda en el registro de auditoría.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge color={tenant.hide_remisiones_for_non_admin ? 'yellow' : 'gray'}>
              {tenant.hide_remisiones_for_non_admin ? 'Activo' : 'Inactivo'}
            </Badge>
            <Button variant="outline" onClick={handleToggleRemisionHiding} disabled={togglingRemisiones}>
              {tenant.hide_remisiones_for_non_admin ? 'Desactivar' : 'Activar'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Usuarios */}
      <Card title="Usuarios Recientes">
        {users.length === 0 ? (
          <p className="text-gray-600 dark:text-gray-400 text-center py-8">No hay usuarios</p>
        ) : (
          <>
            <div className="space-y-3">
              {users.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                      <Users className="w-5 h-5 text-primary-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {user.first_name} {user.last_name}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-500">{user.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge color="blue">{user.role}</Badge>
                    <Badge color={user.is_active ? 'green' : 'red'}>
                      {user.is_active ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
            <Link
              to={`/superadmin/tenants/${id}/users`}
              className="block mt-4 text-center text-primary-600 hover:text-primary-700 font-medium"
            >
              Ver todos los usuarios →
            </Link>
          </>
        )}
      </Card>
    </div>
  );
};

export default TenantDetail;