// frontend/src/pages/optical/OpticalTrackingPage.jsx
// Pública (sin sesión): seguimiento del pedido de gafas por el enlace que
// recibe el paciente. Solo estado, fechas y sede: nunca la fórmula ni datos
// clínicos. Backend: GET /api/public/optical/:token.
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from '../../api/axios';
import { localeDate } from '../../utils/formatters';

const fmt = (ymd) => localeDate(`${ymd}T12:00:00`, { day: 'numeric', month: 'long' });

export default function OpticalTrackingPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    axios.get(`/public/optical/${token}`)
      .then((r) => setData(r.data.data))
      .catch((e) => setError(e.response?.status === 404 ? 'No encontramos este pedido. Revisa el enlace.' : 'No pudimos consultar el pedido. Intenta más tarde.'));
  }, [token]);

  const color = data?.company?.primary_color || '#ea580c';

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 px-4 py-8">
      <div className="max-w-md mx-auto space-y-5">
        {error && <p className="text-center text-sm text-gray-600 dark:text-gray-300 mt-20">{error}</p>}
        {!data && !error && <p className="text-center text-sm text-gray-500 mt-20">Cargando…</p>}
        {data && (
          <>
            <header className="text-center space-y-2">
              {data.company?.logo_url && <img src={data.company.logo_url} alt="" className="h-14 mx-auto object-contain" />}
              <p className="font-semibold">{data.company?.name}</p>
            </header>
            <section className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-4 shadow-sm">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Pedido de gafas <span className="font-mono">{data.number}</span></p>
                <h1 className="text-xl font-bold mt-1" style={data.ready ? { color } : undefined}>
                  {data.patient_first_name && data.ready ? `${data.patient_first_name}, ` : ''}{data.status_label}
                </h1>
                {data.promised_date && !data.ready && <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">Fecha estimada de entrega: {fmt(data.promised_date)}</p>}
              </div>
              {data.status !== 'cancelado' && (
                <ol className="space-y-3">
                  {data.steps.map((s) => (
                    <li key={s.key} className="flex items-start gap-3">
                      <span className="mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0"
                        style={s.done ? { backgroundColor: color, borderColor: color } : { borderColor: '#d1d5db' }}>
                        {s.done && <svg viewBox="0 0 20 20" className="w-3 h-3" fill="white" aria-hidden="true"><path d="M7.7 13.3 4.4 10l-1.1 1.1 4.4 4.4 9-9-1.1-1.1z" /></svg>}
                      </span>
                      <span className={`text-sm ${s.done ? 'font-medium' : 'text-gray-500 dark:text-gray-400'}`}>
                        {s.label}{s.date && <span className="block text-xs text-gray-500 dark:text-gray-400 font-normal">{fmt(s.date)}</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            {data.branch && (
              <section className="text-sm text-gray-600 dark:text-gray-300 text-center space-y-0.5">
                <p className="font-medium">{data.ready ? 'Recógelas en' : 'Sede'}: {data.branch.name}</p>
                {data.branch.address && <p>{[data.branch.address, data.branch.city].filter(Boolean).join(', ')}</p>}
                {(data.branch.phone || data.company?.phone) && <p>Tel. {data.branch.phone || data.company.phone}</p>}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
