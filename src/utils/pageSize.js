// utils/pageSize.js
//
// Filas por página: una sola preferencia por usuario (en este navegador) para
// todos los listados. Al cambiarla en el selector de cualquier listado
// (components/common/Pagination) queda como predeterminada en los demás.
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
export const DEFAULT_PAGE_SIZE = 25;
const KEY = 'pitbox:pageSize';

export function getPreferredPageSize() {
  try {
    const n = parseInt(localStorage.getItem(KEY), 10);
    return PAGE_SIZE_OPTIONS.includes(n) ? n : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
}

export function savePreferredPageSize(n) {
  if (!PAGE_SIZE_OPTIONS.includes(Number(n))) return;
  try { localStorage.setItem(KEY, String(n)); } catch { /* almacenamiento bloqueado: solo esta vez */ }
}
