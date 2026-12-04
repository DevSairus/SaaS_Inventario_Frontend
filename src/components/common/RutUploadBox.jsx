// frontend/src/components/common/RutUploadBox.jsx
// "Llenar desde el RUT": sube el PDF de la DIAN (o una foto), lo lee el
// servicio OCR propio (backend: services/suppliers/rutReader.service.js) y
// entrega los datos al formulario con onData. Se usa en proveedores y
// clientes; cada formulario decide qué campos toma. No guarda nada.
import React, { useState } from 'react';
import toast from 'react-hot-toast';

/**
 * @param {(file: File) => Promise<{ data: object }>} read - llamada a la API (/read-rut)
 * @param {(data: object) => void} onData - recibe { supplier | customer, rut, warnings, existing }
 * @param {string} entityLabel - "proveedor" | "cliente" (para el aviso de NIT repetido)
 * @param {string} hint - qué datos se llenan
 */
export default function RutUploadBox({ read, onData, entityLabel = 'proveedor', hint, className = '' }) {
  const [state, setState] = useState(null); // { loading, warnings, existing, filled, profile }

  const handleFile = async (file) => {
    if (!file) return;
    setState({ loading: true });
    try {
      const res = await read(file);
      const data = res.data || {};
      onData(data);
      setState({ loading: false, warnings: data.warnings || [], existing: data.existing || null, filled: true, profile: data.rut?.profile || [] });
      toast.success('RUT leído: revise los datos antes de guardar');
    } catch (error) {
      setState(null);
      toast.error(error.response?.data?.message || 'No se pudo leer el RUT');
    }
  };

  return (
    <div className={`rounded-lg border border-dashed border-indigo-300 bg-indigo-50/60 dark:bg-indigo-900/10 dark:border-indigo-800/50 px-4 py-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[14rem]">
          <div className="text-sm font-medium text-indigo-900 dark:text-indigo-200">Llenar desde el RUT</div>
          <div className="text-xs text-indigo-700/80 dark:text-indigo-300/80">
            {hint || 'Suba el PDF del RUT que se descarga de la DIAN (o una foto legible).'}
          </div>
        </div>
        <label className={`inline-flex items-center px-3 py-2 text-sm font-medium rounded-lg cursor-pointer ${state?.loading ? 'bg-indigo-300 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}>
          {state?.loading ? 'Leyendo RUT...' : 'Subir RUT'}
          <input
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={state?.loading}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; handleFile(f); }}
          />
        </label>
      </div>
      {state?.profile?.length > 0 && (
        <div className="mt-2">
          <div className="text-xs text-indigo-800 dark:text-indigo-200 mb-1">Perfil tributario según el RUT (ya marcado en el formulario):</div>
          <div className="flex flex-wrap gap-1.5">
            {state.profile.map((p) => (
              <span key={p} className="text-xs px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-800 dark:bg-graphite dark:border-indigo-800/50 dark:text-indigo-200">{p}</span>
            ))}
          </div>
        </div>
      )}
      {state?.existing && (
        <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
          Ya existe un {entityLabel} con este número: <b>{state.existing.name}</b>{state.existing.is_active === false ? ' (inactivo)' : ''}.
        </p>
      )}
      {state?.warnings?.length > 0 && (
        <ul className="mt-2 text-sm text-amber-800 dark:text-amber-300 list-disc pl-5">
          {state.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
      {state?.filled && !state.warnings?.length && !state.existing && (
        <p className="mt-2 text-xs text-green-700 dark:text-green-400">Datos cargados desde el RUT. Revíselos antes de guardar.</p>
      )}
    </div>
  );
}
