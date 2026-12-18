import { format, parseISO, formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

// ---------------------------------------------------------------------------
// Moneda y números (es-CO: punto de miles, coma decimal)
//
// Antes vivían repartidos en tres archivos (formatters.js, numberFormat.js,
// numberUtils.js) con implementaciones distintas de "formatCurrency" -- acá
// quedan unificados. `formatCurrency` SIEMPRE incluye el símbolo "$" (estilo
// Intl currency); si un componente necesita el número sin símbolo (para
// anteponer su propio "$" en el JSX), usar `formatNumber`.
// ---------------------------------------------------------------------------

export const formatCurrency = (amount, { decimals = 0 } = {}) => {
  if (!amount && amount !== 0) return '$0';

  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
};

// Número con separador de miles, sin símbolo de moneda. `decimals` es
// opcional -- sin especificarlo conserva los decimales que ya traiga el
// valor (mismo comportamiento histórico de esta función).
export const formatNumber = (number, decimals) => {
  if (!number && number !== 0) return '0';
  const opciones = decimals === undefined ? {} : { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  return new Intl.NumberFormat('es-CO', opciones).format(number);
};

// Cantidad de una línea: sin ceros sobrantes ("1", "1,5", "0,25").
export const formatQuantity = (value) => {
  const n = Number(value);
  if (value === null || value === undefined || value === '' || Number.isNaN(n)) return '0';
  return n.toLocaleString('es-CO', { maximumFractionDigits: 3 });
};

export const formatInteger = (value) => {
  if (value === null || value === undefined || value === '') return '0';
  const num = parseInt(value, 10);
  if (Number.isNaN(num)) return '0';
  return num.toLocaleString('es-CO');
};

// Inverso de formatCurrency/formatNumber -- limpia separadores de miles y
// coma decimal para mandar el valor crudo al backend.
export const parseFormattedNumber = (formattedValue) => {
  if (!formattedValue && formattedValue !== 0) return 0;
  const cleaned = String(formattedValue)
    .replace(/[^0-9,.-]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const num = parseFloat(cleaned);
  return Number.isNaN(num) ? 0 : num;
};

export const formatStock = (value, unit = 'unit') => {
  const formatted = formatNumber(value, 0);
  const unitLabels = {
    unit: 'Unid.',
    kg: 'kg',
    g: 'g',
    l: 'L',
    ml: 'ml',
    m: 'm',
    cm: 'cm',
    pack: 'Paq.',
    box: 'Caja',
  };
  return `${formatted} ${unitLabels[unit] || unit}`;
};

export const formatConsumption = (m3) => {
  if (!m3 && m3 !== 0) return '0 m³';
  return `${formatNumber(m3)} m³`;
};

export const formatPercentage = (value, decimals = 2) => {
  if (!value && value !== 0) return '0%';
  return `${Number(value).toFixed(decimals)}%`;
};

// ---------------------------------------------------------------------------
// Enteros seguros para cálculos (compras, ajustes, ventas) -- ex numberUtils.js.
// COP no maneja centavos: todo cálculo de dinero se redondea a entero para
// evitar el clásico "30 se convierte en 29.99" de punto flotante.
// ---------------------------------------------------------------------------

export const toInteger = (value, defaultValue = 0) => {
  if (value === null || value === undefined || value === '') return defaultValue;
  const num = Number(value);
  return Number.isNaN(num) ? defaultValue : Math.round(num);
};

export const toNumber = (value, defaultValue = 0) => {
  if (value === null || value === undefined || value === '') return defaultValue;
  const num = Number(value);
  return Number.isNaN(num) ? defaultValue : num;
};

export const calculatePercentage = (value, percentage) => Math.round((toNumber(value, 0) * toNumber(percentage, 0)) / 100);

export const calculateSubtotal = (quantity, unitPrice) => Math.round(toInteger(quantity, 0) * toNumber(unitPrice, 0));

export const calculateTax = (value, taxRate) => calculatePercentage(value, taxRate);

export const calculateDiscount = (value, discountPercentage) => calculatePercentage(value, discountPercentage);

export const calculateItemTotals = (item) => {
  const quantity = toInteger(item.quantity, 0);
  const unitCost = toNumber(item.unit_cost || item.unit_price, 0);
  const taxRate = toNumber(item.tax_rate, 0);
  const discountPercentage = toNumber(item.discount_percentage, 0);

  const subtotal = calculateSubtotal(quantity, unitCost);
  const discountAmount = calculateDiscount(subtotal, discountPercentage);
  const subtotalAfterDiscount = subtotal - discountAmount;
  const taxAmount = calculateTax(subtotalAfterDiscount, taxRate);
  // INC (impoconsumo) de la factura del proveedor: suma al total, aparte del IVA.
  const incAmount = calculateTax(subtotalAfterDiscount, toNumber(item.inc_rate, 0));
  const total = subtotalAfterDiscount + taxAmount + incAmount;

  return { subtotal: subtotalAfterDiscount, discountAmount, taxAmount, incAmount, total };
};

export const isValidNumber = (value) => toNumber(value) >= 0;

export const isValidQuantity = (value) => toInteger(value) > 0;

export const clamp = (value, min, max) => Math.max(min, Math.min(max, toNumber(value, min)));

/** Maneja el cambio de un `<input>` numérico controlado (name/value en el evento). */
export const handleNumberInput = (e, setter, options = {}) => {
  const { isInteger = true, min = 0, max = Infinity } = options;
  const { name, value } = e.target;

  if (value === '') {
    setter((prev) => ({ ...prev, [name]: '' }));
    return;
  }

  let numValue = isInteger ? toInteger(value, min) : toNumber(value, min);
  numValue = clamp(numValue, min, max);
  setter((prev) => ({ ...prev, [name]: numValue }));
};

/** Configuración recomendada para inputs numéricos nativos. */
export const INPUT_CONFIG = {
  quantity: { type: 'number', min: '1', step: '1', pattern: '[0-9]*', inputMode: 'numeric' },
  // Ventas y OT: cantidades con decimales (litros, metros, kilos, horas).
  decimalQuantity: { type: 'number', min: '0.01', step: 'any', inputMode: 'decimal' },
  price: { type: 'number', min: '0', step: '1', pattern: '[0-9]*', inputMode: 'numeric' },
  percentage: { type: 'number', min: '0', max: '100', step: '1', pattern: '[0-9]*', inputMode: 'numeric' },
};

// ---------------------------------------------------------------------------
// Fechas (sin cambios frente a la versión anterior de este archivo)
// ---------------------------------------------------------------------------

// Fecha LOCAL de hoy en formato YYYY-MM-DD, para inicializar inputs type="date".
// NUNCA usar new Date().toISOString().split('T')[0] para esto: toISOString()
// convierte a UTC primero, y en Bogotá (UTC-5) eso corre la fecha un día
// hacia adelante después de las 7pm.
export const toLocalDateString = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// ── Fecha "sola" vs instante ──────────────────────────────────────────────
// Campos "solo fecha" (sale_date, due_date, purchase_date...) llegan como
// 'YYYY-MM-DD' o como medianoche UTC: son días de calendario y se muestran
// tal cual (componentes UTC). Leídos en hora local de Bogotá (UTC-5) caerían
// en el día anterior. Todo lo demás (created_at, received_at, delivered_at...)
// es un instante y se muestra en hora local: leído en UTC, después de las
// 7 p. m. caería en el día siguiente.
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

const toDateValue = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : (DATE_ONLY_RE.test(value) ? parseISO(`${value}T00:00:00Z`) : new Date(value));
  return Number.isNaN(d.getTime()) ? null : d;
};

/** ¿Es un día de calendario (YYYY-MM-DD o medianoche UTC exacta)? */
export const isCalendarDay = (value) => {
  if (typeof value === 'string' && DATE_ONLY_RE.test(value)) return true;
  const d = toDateValue(value);
  return !!d && d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0;
};

// Date "de pared": día de calendario -> sus componentes UTC como hora local;
// instante -> tal cual (hora local del navegador).
const wallDate = (value) => {
  const d = toDateValue(value);
  if (!d) return null;
  return isCalendarDay(value) ? new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) : d;
};

/**
 * Reemplazo de new Date(x).toLocaleDateString(locale, options) que no corre
 * el día. Mismas opciones que Intl.
 */
export const localeDate = (value, options, locale = 'es-CO', empty = '') => {
  const d = wallDate(value);
  return d ? d.toLocaleDateString(locale, options) : empty;
};

/**
 * Reemplazo de new Date(x).toLocaleString(locale, options). Un día de
 * calendario sale sin hora (no tiene).
 */
export const localeDateTime = (value, options, locale = 'es-CO', empty = '') => {
  const d = wallDate(value);
  if (!d) return empty;
  if (isCalendarDay(value)) {
    const { hour, minute, second, timeStyle, hour12, hourCycle, ...dateOnly } = options || {};
    return d.toLocaleDateString(locale, dateOnly);
  }
  return d.toLocaleString(locale, options);
};

// Formatear fecha (dd/MM/yyyy) -- ver "Fecha sola vs instante" arriba.
export const formatDate = (date) => {
  if (!date) return '';
  try {
    const d = wallDate(typeof date === 'string' && !DATE_ONLY_RE.test(date) ? parseISO(date) : date);
    return d ? format(d, 'dd/MM/yyyy', { locale: es }) : '';
  } catch (error) {
    return '';
  }
};

export const formatDateTime = (date) => {
  if (!date) return '';
  try {
    if (isCalendarDay(date)) return formatDate(date);
    const parsedDate = typeof date === 'string' ? parseISO(date) : date;
    return format(parsedDate, 'dd/MM/yyyy HH:mm', { locale: es });
  } catch (error) {
    return '';
  }
};

export const formatDateLong = (date) => {
  if (!date) return '';
  try {
    const d = wallDate(typeof date === 'string' && !DATE_ONLY_RE.test(date) ? parseISO(date) : date);
    return d ? format(d, "d 'de' MMMM 'de' yyyy", { locale: es }) : '';
  } catch (error) {
    return '';
  }
};

export const formatRelativeTime = (date) => {
  if (!date) return '';
  try {
    const parsedDate = typeof date === 'string' ? parseISO(date) : date;
    return formatDistanceToNow(parsedDate, { addSuffix: true, locale: es });
  } catch (error) {
    return '';
  }
};

export const formatMonthYear = (month, year) => {
  const date = new Date(year, month - 1);
  return format(date, 'MMMM yyyy', { locale: es });
};
