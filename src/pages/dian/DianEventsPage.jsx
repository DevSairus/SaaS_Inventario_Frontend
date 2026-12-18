// frontend/src/pages/dian/DianEventsPage.jsx
import { useState, useEffect } from 'react';
import { getDianEvents } from '../../api/dian';
import Layout from '../../components/layout/Layout';
import toast from 'react-hot-toast';
import {
  ArrowUpTrayIcon,
  BeakerIcon,
  MagnifyingGlassIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  InboxIcon,
} from '@heroicons/react/24/outline';
import Pagination from '../../components/common/Pagination';
import useUrlPageSync from '../../hooks/useUrlPageSync';
import { getPreferredPageSize } from '../../utils/pageSize';
import { localeDateTime } from '../../utils/formatters';

const STATUS_COLORS = {
  accepted: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  error:    'bg-red-100 text-red-800',
  pending:  'bg-yellow-100 text-yellow-800',
};

const EVENT_ICON_COMPONENTS = {
  SendBillSync:       <ArrowUpTrayIcon className="w-4 h-4" />,
  SendTestSetAsync:   <BeakerIcon className="w-4 h-4" />,
  GetStatusZip:       <MagnifyingGlassIcon className="w-4 h-4" />,
  GetStatus:          <MagnifyingGlassIcon className="w-4 h-4" />,
  GetNumberingRange:  <ClipboardDocumentListIcon className="w-4 h-4" />,
};

export default function DianEventsPage() {
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pageSize, setPageSize] = useState(getPreferredPageSize);

  useEffect(() => { load(); }, [offset, pageSize]);
  useUrlPageSync(Math.floor(offset / pageSize) + 1, (p) => setOffset((p - 1) * pageSize));

  async function load() {
    setLoading(true);
    try {
      const r = await getDianEvents({ limit: pageSize, offset });
      setEvents(r.data.data || []);
      setTotal(r.data.pagination?.total || 0);
    } catch (e) {
      toast.error('Error al cargar los eventos DIAN');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout>
      <div className="space-y-5">
        {/* Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Auditoría DIAN</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Registro de todos los eventos de comunicación con la DIAN
          </p>
        </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {total > 0 && (
          <Pagination
            variant="top"
            className="px-4 py-2 border-b border-gray-100 dark:border-white/10"
            currentPage={Math.floor(offset / pageSize) + 1}
            totalPages={Math.ceil(total / pageSize)}
            totalItems={total}
            pageSize={pageSize}
            onPageChange={(p) => setOffset((p - 1) * pageSize)}
            onPageSizeChange={(n) => { setPageSize(n); setOffset(0); }}
          />
        )}
        {loading ? (
          <div className="p-12 text-center text-gray-400">Cargando...</div>
        ) : events.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <InboxIcon className="w-10 h-10 mx-auto mb-2 text-gray-300" />
            <p>No hay eventos registrados</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Fecha</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Evento</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Nro. Factura</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Estado</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Entorno</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {events.map(ev => (
                <tr key={ev.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {localeDateTime(ev.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="text-gray-500">{EVENT_ICON_COMPONENTS[ev.event_type] || <DocumentTextIcon className="w-4 h-4" />}</span>
                      <span className="font-medium text-gray-900">{ev.event_type}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-gray-700">
                    {ev.invoice_number || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium
                      ${STATUS_COLORS[ev.status] || 'bg-gray-100 text-gray-600'}`}>
                      {ev.status || '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs
                      ${ev.is_test ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                      {ev.is_test ? 'Pruebas' : 'Producción'}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    {ev.error_message ? (
                      <span className="text-red-600 text-xs truncate block" title={ev.error_message}>
                        {ev.error_message}
                      </span>
                    ) : ev.cufe ? (
                      <span className="text-gray-400 font-mono text-xs truncate block" title={ev.cufe}>
                        CUFE: {ev.cufe?.substring(0, 16)}...
                      </span>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Paginación */}
      <Pagination
        currentPage={Math.floor(offset / pageSize) + 1}
        totalPages={Math.ceil(total / pageSize)}
        totalItems={total}
        pageSize={pageSize}
        onPageChange={(p) => setOffset((p - 1) * pageSize)}
        onPageSizeChange={(n) => { setPageSize(n); setOffset(0); }}
      />
    </div>
    </Layout>
  );
}