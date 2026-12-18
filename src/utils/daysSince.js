// Días completos desde una fecha. daysSinceText: "desde hoy", "hace 1 día"...
// Se usa para el bodegaje: OT facturadas cuyo vehículo no han retirado.
export const daysSince = (iso, now = Date.now()) => (iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86400000)) : 0);

export function daysSinceText(iso, now = Date.now()) {
  const d = daysSince(iso, now);
  if (d === 0) return 'desde hoy';
  return `hace ${d} día${d === 1 ? '' : 's'}`;
}
