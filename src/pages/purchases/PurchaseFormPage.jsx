import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { usePurchasesStore } from '../../store/purchasesStore';
import { suppliersAPI } from '../../api/suppliers';
import useProductsStore from '../../store/productsStore';
import ProductSearchInput from '../../components/common/ProductSearchInput';
import Layout from '../../components/layout/Layout';
import NumericInput from '../../components/inputs/NumericInput';
import Combobox, { HighlightMatch } from '../../components/common/Combobox';
import mergeById from '../../utils/mergeById';
import { retentionsAPI } from '../../api/retentions';
import { linkOrderListPurchase } from '../../api/orderLists';
import {
  formatCurrency,
  toInteger,
  toNumber,
  calculateItemTotals,
  INPUT_CONFIG
} from '../../utils/formatters';
import toast from 'react-hot-toast';
import { flagMissing, flagServerErrors } from '../../utils/formErrors';
import { purchasesAPI } from '../../api/purchases';
import useTenantStore from '../../store/tenantStore';
import { maxMarginFor, suggestedSalePrice, impliedMargin } from '../../utils/salePricing';
import { downloadPurchaseLinesTemplate, parsePurchaseLinesFile } from '../../utils/excelExport';
import ProjectSelect from '../../components/projects/ProjectSelect';
import { confirmDialog } from '../../utils/dialogs';

// Margen opcional de una línea: vacío = el producto conserva el suyo. Al
// recibir la compra pasa al producto (backend: purchaseCost.service.js).
const marginOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
// Precio de venta opcional de una línea: vacío = se calcula con el margen.
const priceOrNull = (v) => (Number(v) > 0 ? Number(v) : null);
// Costos de compra con centavos: la factura del proveedor suele traerlos y
// redondear el unitario a pesos descuadra el IVA contra la factura.
const round2 = (v) => Math.round(Number(v) * 100) / 100;
// Panel "Agregar Productos": misma etiqueta y alto para todos los campos.
const itemLabelCls = 'block text-sm font-medium text-gray-700 mb-1 whitespace-nowrap';
const itemInputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent';
// Costo con IVA (e INC) incluido → costo antes de impuestos.
const netOfTaxes = (gross, taxRate, incRate) =>
  round2(toNumber(gross, 0) / (1 + (toNumber(taxRate, 0) + toNumber(incRate, 0)) / 100));
// IVA y precio actual del producto, para estimar su precio de venta.
const pricingOf = (p) => (p ? {
  price_includes_tax: !!p.price_includes_tax,
  has_tax: p.has_tax,
  tax_percentage: p.tax_percentage,
  tax_config: p.tax_config,
  base_price: Number(p.base_price) || 0,
} : null);

const PurchaseFormPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  
  const { createPurchase, updatePurchase, getPurchaseById, isLoading } = usePurchasesStore();
  // Lista completa de proveedores activos para el autocompletar. No se usa el
  // store de proveedores porque está paginado (10 por página) para el listado.
  const [suppliers, setSuppliers] = useState([]);
  const { searchProducts } = useProductsStore();
  const marginMethod = useTenantStore((s) => s.marginMethod);
  // Configuración "No discriminar IVA en compras": el costo se digita con IVA.
  const ivaToCost = useTenantStore((s) => s.features?.purchase_iva_to_cost === true);
  const maxMargin = maxMarginFor(marginMethod);
  const excelInputRef = useRef(null);
  const [importingExcel, setImportingExcel] = useState(false);
  // Resultado de la última importación de Excel: filas que no se pudieron cargar.
  const [excelReport, setExcelReport] = useState(null);

  const [formData, setFormData] = useState({
    supplier_id: '',
    purchase_date: new Date().toISOString().split('T')[0],
    expected_delivery_date: '',
    payment_method: '',
    payment_terms: '',
    due_date: '',
    invoice_number: '',
    reference: '',
    notes: '',
    internal_notes: '',
    discount_amount: 0,
    shipping_cost: 0,
    project_id: null,
    // 'order' = orden de compra sin factura del proveedor (se convierte en
    // factura al registrar el número); 'invoice' = compra facturada.
    purchase_kind: new URLSearchParams(location.search).get('kind') === 'order' ? 'order' : 'invoice',
    invoice_date: '',
    // Flete cobrado por otra empresa: gasto aparte que igual va al costo.
    freight_supplier_id: '',
  });
  // Proyecto de la compra que se edita (para mostrarlo aunque ya esté cerrado)
  const [currentProject, setCurrentProject] = useState(null);
  // Compra ya confirmada o recibida que se está corrigiendo: { status,
  // purchase_number }. Proveedor, fecha, tipo, factura y proyecto quedan
  // fijos; el backend reversa y vuelve a registrar inventario y asiento.
  const [confirmedEdit, setConfirmedEdit] = useState(null);

  const [items, setItems] = useState([]);
  const [currentItem, setCurrentItem] = useState({
    product_id: '',
    quantity: 1,
    unit_cost: 0,
    tax_rate: 19,
    inc_rate: 0,
    discount_percentage: 0
  });
  // El costo que se digita en "Agregar" trae IVA incluido: al agregar la línea
  // se convierte a costo antes de impuestos (lo que guarda la compra).
  const [costIncludesTax, setCostIncludesTax] = useState(ivaToCost);
  useEffect(() => { useTenantStore.getState().fetchFeatures?.(); }, []);
  useEffect(() => { if (ivaToCost) setCostIncludesTax(true); }, [ivaToCost]);

  // Retenciones: las calcula el motor del backend (perfil del tenant + del
  // proveedor + concepto de cada producto) vía /retentions/preview.
  // `retentionLines` en null = usar el cálculo automático (no se envía nada
  // y el backend recalcula igual al guardar); en cuanto el usuario edita una
  // base o quita una línea, queda materializado y se envía como manual.
  const [retentionPreview, setRetentionPreview] = useState({ lines: [], notes: [] });
  const [retentionLines, setRetentionLines] = useState(null);

  // Estados para búsqueda de productos
  const [productSearch, setProductSearch] = useState('');

  // Lista de pedido de la que sale esta compra (se enlaza al crearla)
  const [orderListLink, setOrderListLink] = useState(null);

  useEffect(() => {
    // Solo para hojear; el resto lo encuentra el remoteSearch del Combobox.
    suppliersAPI.getAll({ is_active: true, limit: 100, sort_by: 'name', sort_order: 'ASC' })
      .then(res => setSuppliers(prev => mergeById(res.data || [], prev)))
      .catch(() => toast.error('Error al cargar proveedores'));
  }, []);

  // El proveedor elegido (o el de la compra que se edita) puede no estar en
  // la precarga: se agrega a la lista para mostrarlo y leer sus datos.
  const rememberSupplier = (s) => s && setSuppliers(prev => mergeById(prev, [s]));
  useEffect(() => {
    const id = formData.supplier_id;
    if (!id || suppliers.some(s => String(s.id) === String(id))) return;
    suppliersAPI.getById(id).then(res => rememberSupplier(res.data?.data || res.data)).catch(() => {});
  }, [formData.supplier_id]);

  const supplierLabel = (s) => s ? `${s.name}${s.tax_id ? ` - ${s.tax_id}` : ''}` : '';
  const selectedSupplier = suppliers.find(s => String(s.id) === String(formData.supplier_id));
  // Número de factura obligatorio al crear una compra tipo "Factura". No aplica
  // a la orden de compra (llega después) ni al proveedor que no factura
  // (documento soporte), ni al editar compras viejas que quedaron sin número.
  const invoiceRequired = !isEditMode && formData.purchase_kind !== 'order'
    && selectedSupplier?.is_obligated_to_invoice !== false;

  // Vista previa de retenciones (con debounce) cada vez que cambian el
  // proveedor o los ítems.
  const itemsKey = JSON.stringify([items.map(i => [i.product_id, i.quantity, i.unit_cost, i.discount_percentage, i.tax_rate]), formData.discount_amount]);
  useEffect(() => {
    if (!formData.supplier_id || items.length === 0) { setRetentionPreview({ lines: [], notes: [] }); return; }
    let cancelled = false;
    const timer = setTimeout(() => {
      retentionsAPI.preview({
        supplier_id: formData.supplier_id,
        items: items.map(i => ({ product_id: i.product_id, quantity: i.quantity, unit_cost: i.unit_cost, discount_percentage: i.discount_percentage, tax_rate: i.tax_rate })),
        // El descuento general baja la base de las retenciones (igual que al guardar).
        discount_amount: toInteger(formData.discount_amount, 0),
      })
        .then((res) => { if (!cancelled) setRetentionPreview({ lines: res.data?.lines || [], notes: res.data?.notes || [] }); })
        .catch(() => { if (!cancelled) setRetentionPreview({ lines: [], notes: ['No se pudo calcular la vista previa de retenciones.'] }); });
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.supplier_id, itemsKey]);

  // Cargar datos prellenados desde Stock Alerts
  useEffect(() => {
    if (!isEditMode && location.state?.prefilledData) {
      const { prefilledData } = location.state;
      
      // Prellenar proveedor
      if (prefilledData.supplier_id) {
        setFormData(prev => ({
          ...prev,
          supplier_id: prefilledData.supplier_id
        }));
      }

      // Desde una lista de pedido: varias líneas (ya con IVA del producto) y
      // la lista a enlazar al guardar.
      if (Array.isArray(prefilledData.items) && prefilledData.items.length) {
        setItems(prefilledData.items.map((it) => {
          const quantity = toInteger(it.quantity, 1);
          const unit_cost = toNumber(it.last_price, 0);
          const tax_rate = toNumber(it.tax_rate, 0);
          return {
            product_id: it.product_id,
            quantity,
            unit_cost,
            tax_rate,
            discount_percentage: 0,
            product_name: it.name,
            product_sku: it.sku,
            ...calculateItemTotals({ quantity, unit_cost, tax_rate, discount_percentage: 0 })
          };
        }));
        if (prefilledData.order_list_id) {
          setOrderListLink({ id: prefilledData.order_list_id, number: prefilledData.list_number });
        }
        // Pedido de una obra: la compra queda del proyecto (se recibe en su bodega).
        if (prefilledData.project_id) {
          setFormData(prev => ({ ...prev, project_id: prefilledData.project_id }));
          if (prefilledData.project) setCurrentProject(prefilledData.project);
        }
        if (prefilledData.notes) {
          setFormData(prev => ({ ...prev, internal_notes: `Pedido ${prefilledData.list_number}: ${prefilledData.notes}` }));
        }
      }

      // Prellenar producto como primer item (ya viene con name/sku en prefilledData)
      if (prefilledData.product && prefilledData.product.id) {
        const product = prefilledData.product;
        const quantity = toInteger(prefilledData.suggested_quantity, 1);
        const unit_cost = toNumber(product.last_price, 0);
        
        const totals = calculateItemTotals({
          quantity,
          unit_cost,
          tax_rate: 19,
          discount_percentage: 0
        });

        const prefilledItem = {
          product_id: product.id,
          quantity,
          unit_cost,
          tax_rate: 19,
          discount_percentage: 0,
          product_name: product.name,
          product_sku: product.sku,
          ...totals
        };

        setItems([prefilledItem]);
      }

      // Limpiar el state para evitar que se vuelva a cargar
      window.history.replaceState({}, document.title);
    }
  }, [location.state, isEditMode]);

  // Cargar datos de la compra en modo edición
  useEffect(() => {
    if (isEditMode && id) {
      loadPurchaseData();
    }
  }, [isEditMode, id]);

  const loadPurchaseData = async () => {
    if (!id) return;
    try {
      const purchase = await getPurchaseById(id);
      
      if (purchase.status !== 'draft') {
        if (purchase.edit_blocker !== null) {
          toast(purchase.edit_blocker || 'Esta compra no se puede editar');
          navigate(`/purchases/${id}`);
          return;
        }
        setConfirmedEdit({ status: purchase.status, purchase_number: purchase.purchase_number });
      } else {
        setConfirmedEdit(null);
      }

      setFormData({
        supplier_id: purchase.supplier_id || '',
        purchase_date: purchase.purchase_date || '',
        expected_delivery_date: purchase.expected_delivery_date || '',
        // 'credit' ya no es un medio de pago (INV-3): el crédito lo define el plazo
        payment_method: purchase.payment_method === 'credit' ? '' : (purchase.payment_method || ''),
        payment_terms: purchase.payment_terms ?? '',
        due_date: purchase.due_date || '',
        invoice_number: purchase.invoice_number || '',
        reference: purchase.reference || '',
        notes: purchase.notes || '',
        internal_notes: purchase.internal_notes || '',
        discount_amount: toNumber(purchase.discount_amount, 0),
        shipping_cost: toNumber(purchase.shipping_cost, 0),
        project_id: purchase.project_id || null,
        purchase_kind: purchase.purchase_kind || 'invoice',
        invoice_date: purchase.invoice_date || '',
        freight_supplier_id: purchase.freight_supplier_id || '',
      });
      setCurrentProject(purchase.project || null);

      // Retenciones: si se habían ajustado a mano se restauran tal cual; si
      // no, se deja el cálculo automático (sigue a los ítems).
      if (Array.isArray(purchase.applied_retentions) && purchase.applied_retentions.some(l => l.manual)) {
        setRetentionLines(purchase.applied_retentions.map((l, idx) => ({
          key: `saved-${idx}`,
          retention_id: l.retention_id || null,
          concept_id: l.concept_id || null,
          code: l.code,
          concept: l.concept,
          rate: toNumber(l.rate, 0),
          account_id: l.account_id || null,
          base: toNumber(l.base, 0),
        })));
      }

      if (purchase.items && purchase.items.length > 0) {
        const loadedItems = purchase.items.map(item => {
          const totals = calculateItemTotals({
            quantity: item.quantity,
            unit_cost: item.unit_cost,
            tax_rate: item.tax_rate ?? 19,
            inc_rate: item.inc_rate ?? 0,
            discount_percentage: item.discount_percentage || 0
          });

          return {
            product_id: item.product_id,
            quantity: toInteger(item.quantity, 1),
            unit_cost: toNumber(item.unit_cost, 0),
            tax_rate: toNumber(item.tax_rate ?? 19, 19),
            inc_rate: toNumber(item.inc_rate, 0),
            discount_percentage: toNumber(item.discount_percentage, 0),
            profit_margin_pct: item.profit_margin_pct ?? '',
            sale_price: item.sale_price ?? '',
            current_margin: item.product?.profit_margin_percentage ?? null,
            pricing: pricingOf(item.product),
            product_name: item.product?.name || 'Producto desconocido',
            product_sku: item.product?.sku || '',
            ...totals
          };
        });
        setItems(loadedItems);
      }
    } catch (error) {
      toast.error('Error al cargar los datos de la compra');
      navigate('/purchases');
    }
  };


  const handleFormChange = (e) => {
    const { name, value } = e.target;

    // Usar toInteger para campos numéricos
    if (name === 'discount_amount' || name === 'shipping_cost') {
      const numValue = toInteger(value, 0);
      setFormData(prev => ({ ...prev, [name]: numValue }));
    } else if (name === 'supplier_id') {
      // Autocompletar el plazo de pago con el que tenga configurado el proveedor
      // por defecto (el usuario lo puede cambiar libremente después).
      const selectedSupplier = e.supplier || suppliers.find(s => s.id === value);
      setRetentionLines(null);
      setFormData(prev => ({
        ...prev,
        supplier_id: value,
        payment_terms: selectedSupplier?.payment_terms ?? prev.payment_terms,
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleItemChange = (e) => {
    const { name, value } = e.target;
    
    // Convertir a número según el campo
    let numValue = value;
    if (name === 'quantity') {
      numValue = toInteger(value, 1);
    } else if (name === 'unit_cost') {
      numValue = round2(toNumber(value, 0));
    } else if (name === 'tax_rate' || name === 'inc_rate' || name === 'discount_percentage') {
      numValue = toInteger(value, 0);
    }
    
    setCurrentItem(prev => ({ ...prev, [name]: numValue }));
  };

  const selectProduct = (product) => {
    setCurrentItem(prev => ({ 
      ...prev, 
      product_id: product.id,
      _product_name: product.name,
      _product_sku: product.sku,
      _current_margin: product.profit_margin_percentage ?? null,
      _pricing: pricingOf(product),
      // IVA por defecto: el del producto (0 si es exento o excluido); el de
      // la factura del proveedor manda y se puede cambiar.
      tax_rate: product.tax_config?.iva_status === 'excluido' || product.has_tax === false
        ? 0 : (Number(product.tax_percentage) || 0),
    }));
    setProductSearch(`${product.sku} - ${product.name}`);
  };

  const clearProductSelection = () => {
    setCurrentItem(prev => ({ ...prev, product_id: '', _product_name: '', _product_sku: '' }));
    setProductSearch('');
  };

  const addItem = () => {
    if (flagMissing([
      !currentItem.product_id && { field: 'item_product', label: 'Producto' },
      !currentItem.quantity && { field: 'item_quantity', label: 'Cantidad' },
      !currentItem.unit_cost && { field: 'item_unit_cost', label: 'Costo unitario' },
    ], { title: 'Para agregar la línea falta' })) return;

    const existingItemIndex = items.findIndex(item => item.product_id === currentItem.product_id);
    
    if (existingItemIndex >= 0) {
      toast('Este producto ya está en la lista');
      return;
    }

    // Costo con IVA incluido → antes de impuestos (IVA + INC de la línea).
    const line = costIncludesTax
      ? { ...currentItem, unit_cost: netOfTaxes(currentItem.unit_cost, currentItem.tax_rate, currentItem.inc_rate) }
      : currentItem;
    const totals = calculateItemTotals(line);

    const newItem = {
      ...line,
      product_name: currentItem._product_name || '',
      product_sku: currentItem._product_sku || '',
      current_margin: currentItem._current_margin ?? null,
      pricing: currentItem._pricing ?? null,
      profit_margin_pct: '',
      sale_price: '',
      ...totals
    };

    setItems([...items, newItem]);
    
    setCurrentItem({
      product_id: '',
      quantity: 1,
      unit_cost: 0,
      tax_rate: 19,
      inc_rate: 0,
      discount_percentage: 0
    });
    setProductSearch('');
  };

  // Importar líneas desde Excel: se buscan los códigos (SKU, código de barras o
  // código del proveedor elegido) y se agregan a la tabla; un producto que ya
  // estaba en la compra se actualiza con los datos del archivo.
  const handleExcelFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportingExcel(true);
    setExcelReport(null);
    try {
      const { rows, errors } = await parsePurchaseLinesFile(file);
      if (!rows.length && !errors.length) {
        toast('El archivo no tiene líneas');
        return;
      }
      const res = rows.length
        ? await purchasesAPI.resolveProductCodes(rows.map((r) => r.code), formData.supplier_id)
        : { data: { products: {} } };
      const found = res.data.products || {};
      const problems = [...errors];
      const byProduct = new Map();
      for (const r of rows) {
        const p = found[r.code];
        if (!p) { problems.push({ row: r.row, code: r.code, message: 'no se encontró el producto' }); continue; }
        if (r.profit_margin_pct !== null && r.profit_margin_pct > maxMargin) {
          problems.push({ row: r.row, code: r.code, message: `el margen debe ser menor o igual a ${maxMargin} %` });
          continue;
        }
        byProduct.set(p.id, { r, p }); // código repetido: gana la última fila
      }
      const next = [...items];
      let added = 0;
      let updated = 0;
      for (const { r, p } of byProduct.values()) {
        const taxDefault = p.tax_config?.iva_status === 'excluido' || p.has_tax === false ? 0 : (Number(p.tax_percentage) || 0);
        const base = {
          product_id: p.id,
          product_name: p.name,
          product_sku: p.sku,
          current_margin: p.profit_margin_percentage ?? null,
          pricing: pricingOf(p),
          quantity: r.quantity,
          unit_cost: r.unit_cost,
          tax_rate: r.tax_rate ?? taxDefault,
          discount_percentage: r.discount_percentage,
          profit_margin_pct: r.profit_margin_pct ?? '',
        };
        const idx = next.findIndex((it) => it.product_id === p.id);
        const merged = idx >= 0 ? { ...next[idx], ...base } : { inc_rate: 0, ...base };
        const line = { ...merged, ...calculateItemTotals(merged) };
        if (idx >= 0) { next[idx] = line; updated += 1; } else { next.push(line); added += 1; }
      }
      setItems(next);
      if (added || updated) toast.success(`Excel: ${added} línea(s) agregada(s)${updated ? `, ${updated} actualizada(s)` : ''}`);
      if (problems.length) setExcelReport(problems.sort((a, b) => a.row - b.row));
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'No se pudo leer el archivo');
    } finally {
      setImportingExcel(false);
    }
  };

  const removeItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index, field, value) => {
    const updatedItems = [...items];
    updatedItems[index] = {
      ...updatedItems[index],
      [field]: value
    };
    
    const totals = calculateItemTotals(updatedItems[index]);
    updatedItems[index] = {
      ...updatedItems[index],
      ...totals
    };

    setItems(updatedItems);
  };

  const calculateTotals = () => {
    const subtotal = items.reduce((sum, item) => sum + toNumber(item.subtotal, 0), 0);
    const taxAmount = items.reduce((sum, item) => sum + toNumber(item.taxAmount, 0), 0);
    const incAmount = items.reduce((sum, item) => sum + toNumber(item.incAmount, 0), 0);
    const discountAmount = toInteger(formData.discount_amount, 0);
    const shippingCost = toInteger(formData.shipping_cost, 0);
    // Flete de una transportadora: no se le debe al proveedor de la compra.
    const total = subtotal + taxAmount + incAmount - discountAmount + (formData.freight_supplier_id ? 0 : shippingCost);

    return {
      subtotal,
      taxAmount,
      incAmount,
      total
    };
  };

  const RET_NAMES = { '07': 'ReteFuente', '05': 'ReteIVA', '06': 'ReteICA' };
  const currentTotals = calculateTotals();

  const autoLines = useMemo(() => (retentionPreview.lines || []).map((l, idx) => ({
    key: `auto-${idx}-${l.code}-${l.concept_id || l.retention_id || ''}`,
    retention_id: l.retention_id || null,
    concept_id: l.concept_id || null,
    code: l.code,
    concept: l.concept,
    rate: toNumber(l.rate, 0),
    account_id: l.account_id || null,
    base: toNumber(l.base, 0),
  })), [retentionPreview]);
  const effectiveRetentionLines = retentionLines ?? autoLines;
  const isManualRetentions = retentionLines !== null;

  const retentionAmount = (l) => Math.round(toNumber(l.base, 0) * toNumber(l.rate, 0) / (l.code === '06' ? 1000 : 100) * 100) / 100;
  const totalRetentions = effectiveRetentionLines.reduce((sum, l) => sum + retentionAmount(l), 0);

  const updateRetentionLine = (key, field, value) => {
    setRetentionLines(effectiveRetentionLines.map(l => (l.key === key ? { ...l, [field]: value } : l)));
  };
  const removeRetentionLine = (key) => setRetentionLines(effectiveRetentionLines.filter(l => l.key !== key));

  // Precio de venta con el margen de la línea (o el del producto): mismo
  // cálculo que al recibir la compra, sobre el costo con INC y el descuento
  // global / envío prorrateados. null si no hay margen o datos del producto.
  const estimateSale = (item) => {
    const qty = toNumber(item.quantity, 0);
    const subtotal = toNumber(item.subtotal, 0);
    if (!item.pricing || qty <= 0 || subtotal <= 0) return null;
    const share = currentTotals.subtotal > 0 ? subtotal / currentTotals.subtotal : 0;
    const cost = (subtotal + toNumber(item.incAmount, 0)
      - toInteger(formData.discount_amount, 0) * share + toInteger(formData.shipping_cost, 0) * share) / qty;
    const margin = marginOrNull(item.profit_margin_pct) ?? marginOrNull(item.current_margin);
    const price = margin > 0 ? suggestedSalePrice(cost, margin, item.pricing, marginMethod) : null;
    return { cost, price, current: item.pricing.base_price };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const badMargin = (it) => marginOrNull(it.profit_margin_pct) !== null
      && !(marginOrNull(it.profit_margin_pct) >= 0 && marginOrNull(it.profit_margin_pct) <= maxMargin);
    // Las líneas precargadas desde un pedido pueden llegar en 0 (producto sin
    // compras previas): pedir el costo, igual que al agregar un producto. Solo
    // en ese caso, para no bloquear compras existentes con ítems bonificados.
    const sinCosto = (it) => orderListLink && !(toNumber(it.unit_cost, 0) > 0);
    // Al crear como "Factura" se pide el número (sin él, es una "Orden").
    const missingInvoice = invoiceRequired && !String(formData.invoice_number || '').trim();
    // Todo lo que falta de una vez, marcado en pantalla (no uno por uno).
    if (flagMissing([
      !formData.supplier_id && { field: 'supplier_id', label: 'Proveedor' },
      missingInvoice && { field: 'invoice_number', label: 'Número de factura (o elige «Orden» si aún no llega)' },
      formData.freightThirdParty && !formData.freight_supplier_id && toInteger(formData.shipping_cost, 0) > 0
        && { field: 'freight_supplier_id', label: 'Transportadora que cobra el flete' },
      items.length === 0 && { field: 'item_product', label: 'Al menos un producto' },
      ...items.map((it, i) => sinCosto(it) && { field: `items.${i}.unit_cost`, label: `Costo unitario de ${it.product_name}` }),
      ...items.map((it, i) => badMargin(it) && { field: `items.${i}.profit_margin_pct`, label: `Margen de ${it.product_name} (0 a ${maxMargin} %)` }),
    ])) return;

    const purchaseData = {
      ...formData,
      discount_amount: toInteger(formData.discount_amount, 0),
      shipping_cost: toInteger(formData.shipping_cost, 0),
      freight_supplier_id: formData.freight_supplier_id || null,
      purchase_kind: formData.invoice_number ? 'invoice' : formData.purchase_kind,
      invoice_date: formData.invoice_number ? (formData.invoice_date || null) : null,
      payment_terms: formData.payment_terms === '' ? null : parseInt(formData.payment_terms),
      due_date: formData.due_date === '' ? null : formData.due_date,
      items: items.map(item => ({
        product_id: item.product_id,
        quantity: toInteger(item.quantity),
        unit_cost: round2(toNumber(item.unit_cost, 0)),
        tax_rate: toInteger(item.tax_rate),
        inc_rate: toNumber(item.inc_rate, 0),
        discount_percentage: toInteger(item.discount_percentage),
        profit_margin_pct: marginOrNull(item.profit_margin_pct),
        sale_price: priceOrNull(item.sale_price),
      }))
    };

    // Solo se envían las retenciones si se ajustaron a mano; si no, el
    // backend las recalcula con el motor (mismo resultado que la vista previa).
    if (isManualRetentions) {
      purchaseData.applied_retentions = effectiveRetentionLines.map(l => ({
        retention_id: l.retention_id,
        concept_id: l.concept_id,
        code: l.code,
        concept: l.concept,
        rate: toNumber(l.rate, 0),
        account_id: l.account_id,
        base: toNumber(l.base, 0),
      }));
    }

    if (confirmedEdit) {
      const ok = await confirmDialog(
        confirmedEdit.status === 'received'
          ? 'Lo que entró al inventario con los ítems anteriores sale al costo con que entró, entran los ítems nuevos, se corrige el costo promedio y se reversa el asiento de la compra para generar uno nuevo. Los pagos al proveedor se conservan.'
          : 'Se reemplazan los ítems de la compra confirmada. Los pagos al proveedor se conservan.',
        { title: `Corregir la compra ${confirmedEdit.purchase_number || ''}`.trim(), confirmText: 'Guardar corrección' },
      );
      if (!ok) return;
    }

    try {
      if (isEditMode) {
        await updatePurchase(id, purchaseData);
        toast.success(confirmedEdit ? 'Compra corregida' : 'Compra actualizada exitosamente');
        navigate(`/purchases/${id}`);
      } else {
        const result = await createPurchase(purchaseData);
        if (orderListLink?.id && result?.id) {
          try {
            await linkOrderListPurchase(orderListLink.id, result.id);
          } catch (e) {
            toast.error(e.response?.data?.message || `No se pudo enlazar el pedido ${orderListLink.number || ''}`);
          }
        }
        toast.success('Compra creada exitosamente');
        navigate(`/purchases/${result.id}`);
      }
    } catch (error) {
      // El backend dice qué falló (y a veces en qué campo): mostrarlo en vez
      // de un "Error al crear" que no ayuda a encontrar el problema.
      if (!flagServerErrors(error)) {
        toast.error(error.response?.data?.message || (isEditMode ? 'Error al actualizar la compra' : 'Error al crear la compra'));
      }
    }
  };

  const totals = currentTotals;

  return (
    <Layout>
      <div className="max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-800 truncate">
            {confirmedEdit ? `Corregir compra ${confirmedEdit.purchase_number || ''}` : isEditMode ? 'Editar Orden de Compra' : 'Nueva Orden de Compra'}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {isEditMode ? 'Modifica los datos de la orden de compra' : 'Crea una nueva orden de compra a proveedor'}
          </p>
          {confirmedEdit && (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-2">
              <strong>Compra {confirmedEdit.status === 'received' ? 'ya recibida' : 'ya confirmada'}.</strong> Puedes corregir productos, cantidades, costos, descuentos e impuestos.
              {confirmedEdit.status === 'received' && ' Al guardar se ajustan el inventario, el costo promedio y el asiento contable.'}
              {' '}El proveedor, la fecha, la factura, el método de pago y el proyecto quedan como se confirmaron.
            </p>
          )}
          {orderListLink && (
            <p className="text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-2 py-1 mt-2 inline-block">
              Desde el pedido {orderListLink.number}: cantidades precargadas, revisa costos e IVA. Al guardar, el pedido queda enlazado a esta compra.
            </p>
          )}
        </div>
        <button
          onClick={() => navigate('/purchases')}
          className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg flex-shrink-0"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Información General */}
        <div className="bg-white rounded-lg shadow mb-6 p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Información General</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2" data-field="supplier_id">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Proveedor <span className="text-red-500">*</span>
              </label>
              <Combobox
                placeholder="Buscar proveedor por nombre o NIT..."
                items={suppliers}
                value={formData.supplier_id || null}
                disabled={Boolean(confirmedEdit)}
                displayValue={supplierLabel(selectedSupplier)}
                onSelect={(s) => { rememberSupplier(s); handleFormChange({ target: { name: 'supplier_id', value: s.id }, supplier: s }); }}
                onClear={() => handleFormChange({ target: { name: 'supplier_id', value: '' } })}
                getSearchText={(s) => [s.name, s.business_name, s.tax_id, s.contact_name].filter(Boolean).join(' ')}
                remoteSearch={(q) => suppliersAPI.search(q, { is_active: true })}
                renderItem={(s, q) => (
                  <div>
                    <p className="font-medium text-gray-800 dark:text-gray-100"><HighlightMatch text={s.name} query={q} /></p>
                    {(s.tax_id || s.business_name) && (
                      <p className="text-xs text-gray-500">
                        {s.tax_id && <>NIT <HighlightMatch text={s.tax_id} query={q} /></>}
                        {s.business_name && s.business_name !== s.name && <> · <HighlightMatch text={s.business_name} query={q} /></>}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha de Compra
              </label>
              <input
                type="date"
                name="purchase_date"
                value={formData.purchase_date}
                onChange={handleFormChange}
                disabled={Boolean(confirmedEdit)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <ProjectSelect
            className="mt-4 max-w-md"
            value={formData.project_id}
            currentProject={currentProject}
            disabled={Boolean(confirmedEdit)}
            onChange={(projectId) => setFormData(prev => ({ ...prev, project_id: projectId }))}
            hint="Compra de una obra: se recibe en la bodega del proyecto y cuenta como material de la obra."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha Esperada de Entrega
              </label>
              <input
                type="date"
                name="expected_delivery_date"
                value={formData.expected_delivery_date}
                onChange={handleFormChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Método de Pago
              </label>
              <select
                name="payment_method"
                value={formData.payment_method}
                onChange={handleFormChange}
                disabled={Boolean(confirmedEdit)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Seleccione método de pago</option>
                <option value="cash">Efectivo</option>
                <option value="transfer">Transferencia</option>
                <option value="check">Cheque</option>
              </select>
            </div>

            <div data-field="invoice_number">
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-sm font-medium text-gray-700">
                  {formData.purchase_kind === 'order' ? 'Orden de compra' : 'Número de Factura'}
                  {invoiceRequired && <span className="text-red-500"> *</span>}
                </label>
                <div className="inline-flex rounded-md border border-gray-300 text-xs overflow-hidden" title="Una orden de compra entra al inventario sin factura; se convierte en factura al registrar el número.">
                  {[['invoice', 'Factura'], ['order', 'Orden']].map(([k, l]) => (
                    <button key={k} type="button" disabled={Boolean(confirmedEdit)}
                      onClick={() => setFormData((f) => ({ ...f, purchase_kind: k, ...(k === 'order' ? { invoice_number: '', invoice_date: '' } : {}) }))}
                      className={`px-2 py-0.5 ${formData.purchase_kind === k ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              {formData.purchase_kind === 'order' ? (
                <p className="px-3 py-2 rounded-lg border border-dashed border-amber-300 bg-amber-50 text-xs text-amber-800">
                  Sin factura del proveedor. Al recibirla entra al inventario con su costo; registra el número de factura después para convertirla.
                </p>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    name="invoice_number"
                    value={formData.invoice_number}
                    onChange={handleFormChange}
                    disabled={Boolean(confirmedEdit)}
                    placeholder="Ej: FAC-001"
                    className="min-w-0 flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <input
                    type="date"
                    name="invoice_date"
                    value={formData.invoice_date}
                    onChange={handleFormChange}
                    disabled={Boolean(confirmedEdit)}
                    title="Fecha de la factura"
                    className="w-36 px-2 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Plazo de Pago (días)
              </label>
              <input
                type="number"
                name="payment_terms"
                min="0"
                value={formData.payment_terms}
                onChange={handleFormChange}
                placeholder="0 = contado"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-xs text-gray-500 mt-1">
                {formData.payment_terms === '' || formData.payment_terms === null
                  ? 'Sin definir: queda pendiente sin fecha de vencimiento'
                  : parseInt(formData.payment_terms) === 0
                    ? 'Se registrará como pagada de contado'
                    : `Vence ${parseInt(formData.payment_terms)} días después de la compra`}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha de Vencimiento
              </label>
              <input
                type="date"
                name="due_date"
                value={formData.due_date}
                onChange={handleFormChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-xs text-gray-500 mt-1">
                Opcional: si la escribes aquí, tiene prioridad sobre el plazo en días.
              </p>
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Referencia
            </label>
            <input
              type="text"
              name="reference"
              value={formData.reference}
              onChange={handleFormChange}
              placeholder="Referencia interna opcional"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Agregar Producto */}
        <div className="bg-white rounded-lg shadow mb-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-xl font-semibold text-gray-800">Agregar Productos</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadPurchaseLinesTemplate()}
                className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Plantilla Excel
              </button>
              <button
                type="button"
                disabled={importingExcel}
                onClick={() => excelInputRef.current?.click()}
                className="px-3 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                title="Código, Cantidad, Costo Unitario, IVA, Descuento y Margen por línea"
              >
                {importingExcel ? 'Importando…' : 'Importar desde Excel'}
              </button>
              <input ref={excelInputRef} type="file" accept=".xlsx" className="hidden" onChange={handleExcelFile} />
            </div>
          </div>
          {!formData.supplier_id && (
            <p className="-mt-2 mb-3 text-xs text-gray-500">Elige primero el proveedor si el Excel trae los códigos del proveedor.</p>
          )}
          {excelReport && (
            <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium text-amber-900">{excelReport.length} fila(s) del Excel no se cargaron:</p>
                <button type="button" onClick={() => setExcelReport(null)} className="text-amber-700 hover:text-amber-900">✕</button>
              </div>
              <ul className="mt-1 max-h-40 overflow-y-auto text-amber-800">
                {excelReport.map((p, i) => (
                  <li key={i}>Fila {p.row}{p.code ? ` (${p.code})` : ''}: {p.message}</li>
                ))}
              </ul>
            </div>
          )}
          
          {/* Una fila en pantallas anchas: producto amplio y campos numéricos
              cortos; "Incluye IVA" va en la línea del título del costo para que
              todos los campos queden alineados. */}
          <div className="grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-12 gap-3 items-end">
            <div className="col-span-2 sm:col-span-6 lg:col-span-4 relative product-search-container" data-field="item_product">
              <label className={itemLabelCls}>Producto</label>
              <ProductSearchInput
                value={productSearch}
                onChange={setProductSearch}
                onSelect={selectProduct}
                onClear={clearProductSelection}
                hasSelection={!!currentItem.product_id}
                show={{ stock: true, cost: true }}
              />
            </div>

            <div className="lg:col-span-1" data-field="item_quantity">
              <label className={itemLabelCls}>Cantidad</label>
              <input
                type="number"
                name="quantity"
                value={currentItem.quantity}
                onChange={handleItemChange}
                {...INPUT_CONFIG.quantity}
                className={itemInputCls}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2" data-field="item_unit_cost">
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-sm font-medium text-gray-700 whitespace-nowrap" title={costIncludesTax ? 'El valor trae IVA: al agregar se guarda antes de impuestos' : 'Costo unitario antes de IVA'}>
                  Costo unit.
                </label>
                <label className="flex items-center gap-1 text-xs text-gray-500 whitespace-nowrap cursor-pointer" title="Si el valor que escribes ya trae el IVA (y el INC), se descuenta para guardar el costo antes de impuestos, igual que el precio con IVA incluido en ventas.">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5"
                    checked={costIncludesTax}
                    onChange={(e) => setCostIncludesTax(e.target.checked)}
                  />
                  Incluye IVA
                </label>
              </div>
              <NumericInput
                name="unit_cost"
                value={currentItem.unit_cost}
                onChange={handleItemChange}
                decimals={2}
                className={`${itemInputCls} text-right ${costIncludesTax ? 'border-blue-400 bg-blue-50' : ''}`}
              />
            </div>

            <div className="lg:col-span-1">
              <label className={itemLabelCls}>IVA %</label>
              <input
                type="number"
                name="tax_rate"
                value={currentItem.tax_rate}
                onChange={handleItemChange}
                {...INPUT_CONFIG.percentage}
                className={itemInputCls}
              />
            </div>

            <div className="lg:col-span-1">
              <label className={itemLabelCls} title="Impoconsumo de la factura del proveedor: no es descontable, va al costo">INC %</label>
              <input
                type="number"
                name="inc_rate"
                value={currentItem.inc_rate}
                onChange={handleItemChange}
                {...INPUT_CONFIG.percentage}
                className={itemInputCls}
              />
            </div>

            <div className="lg:col-span-1">
              <label className={itemLabelCls}>Desc. %</label>
              <input
                type="number"
                name="discount_percentage"
                value={currentItem.discount_percentage}
                onChange={handleItemChange}
                {...INPUT_CONFIG.percentage}
                className={itemInputCls}
              />
            </div>

            <div className="col-span-2 sm:col-span-6 lg:col-span-2">
              <button
                type="button"
                onClick={addItem}
                className="w-full bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Agregar
              </button>
            </div>
          </div>
        </div>

        {/* Lista de Productos */}
        {items.length > 0 && (
          <div className="bg-white rounded-lg shadow mb-6 overflow-hidden">
            <div className="p-4 bg-gray-50 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800">Productos Agregados</h2>
            </div>
            
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Producto</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Cantidad</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase" title="Costo unitario antes de IVA">Costo Unit. (sin IVA)</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">IVA</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Desc.</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase" title="Opcional. Vacío = el producto conserva su margen. Se aplica al recibir la compra.">Margen %</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase" title="Sale del margen; puedes escribir otro. Se aplica al producto al recibir la compra.">P. venta</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Subtotal</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {items.map((item, index) => {
                    const sale = estimateSale(item);
                    const priceOverridden = priceOrNull(item.sale_price) !== null;
                    const typedMargin = priceOverridden && sale ? impliedMargin(sale.cost, item.sale_price, item.pricing, marginMethod) : null;
                    // El precio no baja solo al recibir: se mantiene el actual.
                    const priceHeld = !priceOverridden && sale?.price && sale.current > 0 && sale.price < sale.current - 0.005;
                    return (
                    <tr key={index}>
                      <td className="px-4 py-3">
                        <div className="text-sm font-medium text-gray-900">{item.product_name}</div>
                        <div className="text-sm text-gray-500">{item.product_sku}</div>
                      </td>
                      {/* Editables en la tabla: una compra precargada desde un pedido llega sin costos. */}
                      <td className="px-4 py-3 text-right text-sm text-gray-900">
                        <NumericInput
                          name="quantity"
                          value={item.quantity}
                          onChange={(e) => updateItem(index, 'quantity', toInteger(e.target.value, 1))}
                          className="w-20 px-2 py-1 border border-gray-300 rounded text-right focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-900" data-field={`items.${index}.unit_cost`}>
                        <NumericInput
                          name="unit_cost"
                          value={item.unit_cost}
                          decimals={2}
                          onChange={(e) => updateItem(index, 'unit_cost', round2(toNumber(e.target.value, 0)))}
                          className={`w-28 px-2 py-1 border rounded text-right focus:ring-2 focus:ring-blue-500 focus:border-transparent ${toNumber(item.unit_cost, 0) > 0 ? 'border-gray-300' : 'border-amber-400 bg-amber-50'}`}
                        />
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-900">
                        {item.tax_rate}%
                        {toNumber(item.inc_rate, 0) > 0 && <div className="text-xs text-gray-500">INC {item.inc_rate}%</div>}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-900">{item.discount_percentage}%</td>
                      <td className="px-4 py-3 text-right text-sm text-gray-900" data-field={`items.${index}.profit_margin_pct`}>
                        <input
                          type="number" min="0" max={maxMargin} step="0.01"
                          value={item.profit_margin_pct ?? ''}
                          placeholder={priceOverridden
                            ? (typedMargin !== null ? `≈${typedMargin}` : '—')
                            : item.current_margin !== null && item.current_margin !== undefined ? String(Number(item.current_margin)) : '—'}
                          title="Vacío = el producto conserva su margen. Se aplica al recibir la compra."
                          onWheel={(e) => e.target.blur()}
                          onChange={(e) => setItems(prev => prev.map((it, i) => (i === index
                            ? { ...it, profit_margin_pct: e.target.value, sale_price: '' } : it)))}
                          className={`w-20 px-2 py-1 border rounded text-right focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                            item.profit_margin_pct !== '' && item.profit_margin_pct !== null && item.profit_margin_pct !== undefined
                              ? 'border-amber-400 bg-amber-50' : 'border-gray-300'}`}
                        />
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-900">
                        <div className="flex items-center justify-end gap-1">
                          <NumericInput
                            value={priceOverridden ? item.sale_price : (priceHeld ? Math.round(sale.current) : (sale?.price ? Math.round(sale.price) : ''))}
                            placeholder="—"
                            title={item.pricing?.price_includes_tax ? 'Precio con IVA incluido' : 'Precio antes de IVA'}
                            onChange={(e) => setItems(prev => prev.map((it, i) => (i === index ? { ...it, sale_price: e.target.value, profit_margin_pct: '' } : it)))}
                            className={`w-28 px-2 py-1 border rounded text-right focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                              priceOverridden ? 'border-blue-400 bg-blue-50' : 'border-gray-300'}`}
                          />
                          {priceOverridden && (
                            <button
                              type="button"
                              onClick={() => updateItem(index, 'sale_price', '')}
                              title="Volver al precio calculado con el margen"
                              className="text-blue-400 hover:text-blue-600 text-xs"
                            >↩</button>
                          )}
                        </div>
                        {priceHeld && (
                          <div className="text-[10px] text-amber-600 mt-0.5" title={`Con el margen daría ${formatCurrency(sale.price)}; el precio no baja solo. Escríbelo si quieres bajarlo.`}>
                            se mantiene el actual
                          </div>
                        )}
                        {priceOverridden && sale && typedMargin === null && (
                          <div className="text-[10px] text-red-600 mt-0.5">por debajo del costo</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-medium text-gray-900">
                        {formatCurrency(item.subtotal)}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-gray-900">
                        {formatCurrency(item.total)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(index)}
                          className="text-red-600 hover:text-red-900"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Totales */}
        {items.length > 0 && (
          <div className="bg-white rounded-lg shadow mb-6 p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3">Información Adicional</h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Descuento Global
                    </label>
                    <NumericInput
                      name="discount_amount"
                      value={formData.discount_amount}
                      onChange={handleFormChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Costo de Envío (flete)
                    </label>
                    <NumericInput
                      name="shipping_cost"
                      value={formData.shipping_cost}
                      onChange={handleFormChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  {toInteger(formData.shipping_cost, 0) > 0 && (
                    <div className="col-span-full" data-field="freight_supplier_id">
                      <label className="block text-sm font-medium text-gray-700 mb-1">¿Quién cobra el flete?</label>
                      <div className="flex flex-wrap gap-3 text-sm mb-2">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input type="radio" checked={!formData.freightThirdParty && !formData.freight_supplier_id}
                            onChange={() => setFormData((f) => ({ ...f, freight_supplier_id: '', freightThirdParty: false }))} />
                          El mismo proveedor (en su factura)
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input type="radio" checked={!!(formData.freightThirdParty || formData.freight_supplier_id)}
                            onChange={() => setFormData((f) => ({ ...f, freightThirdParty: true }))} />
                          Otra empresa (transportadora)
                        </label>
                      </div>
                      {(formData.freightThirdParty || formData.freight_supplier_id) && (
                        <>
                          <Combobox
                            placeholder="Buscar transportadora (proveedor)..."
                            items={suppliers}
                            value={formData.freight_supplier_id || null}
                            displayValue={supplierLabel(suppliers.find((s) => String(s.id) === String(formData.freight_supplier_id)))}
                            onSelect={(s) => setFormData((f) => ({ ...f, freight_supplier_id: s.id }))}
                            onClear={() => setFormData((f) => ({ ...f, freight_supplier_id: '' }))}
                            getSearchText={(s) => [s.name, s.business_name, s.tax_id].filter(Boolean).join(' ')}
                            remoteSearch={(q) => suppliersAPI.search(q, { is_active: true })}
                            renderItem={(s) => <p className="font-medium text-gray-800">{s.name}</p>}
                          />
                          <p className="mt-1 text-xs text-gray-500">
                            Se registra como gasto aparte a la transportadora al recibir la compra, pero su valor se reparte en el costo de los productos. No suma a lo que se le debe al proveedor.
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3">Resumen de Totales</h3>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Subtotal:</span>
                    <span className="font-medium">{formatCurrency(totals.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">IVA:</span>
                    <span className="font-medium">{formatCurrency(totals.taxAmount)}</span>
                  </div>
                  {totals.incAmount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600" title="No es descontable: va al costo">INC (impoconsumo):</span>
                      <span className="font-medium">{formatCurrency(totals.incAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Descuento:</span>
                    <span className="font-medium text-red-600">-{formatCurrency(formData.discount_amount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{formData.freight_supplier_id ? 'Envío (lo cobra la transportadora):' : 'Envío:'}</span>
                    <span className={`font-medium ${formData.freight_supplier_id ? 'text-gray-400 line-through' : ''}`}>{formatCurrency(formData.shipping_cost)}</span>
                  </div>
                  {(ivaToCost || costIncludesTax) && totals.taxAmount > 0 && ivaToCost && (
                    <p className="text-xs text-gray-500">El IVA va al costo de los productos (configuración de la empresa).</p>
                  )}
                  <div className="border-t pt-2 mt-2">
                    <div className="flex justify-between">
                      <span className="text-lg font-bold text-gray-900">Total:</span>
                      <span className="text-lg font-bold text-blue-600">{formatCurrency(totals.total)}</span>
                    </div>
                  </div>
                  {totalRetentions > 0 && (
                    <>
                      <div className="flex justify-between text-sm text-orange-600">
                        <span>Retenciones:</span>
                        <span>-{formatCurrency(totalRetentions)}</span>
                      </div>
                      <div className="flex justify-between text-base font-bold text-green-700">
                        <span>Neto a pagar al proveedor:</span>
                        <span>{formatCurrency(totals.total - totalRetentions)}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Retenciones practicadas al proveedor */}
            {formData.supplier_id && (
              <div className="mt-6 pt-4 border-t border-gray-200">
                <h3 className="text-lg font-semibold text-gray-800 mb-1">Retenciones</h3>
                {effectiveRetentionLines.length === 0 ? (
                  <p className="text-sm text-gray-500 mb-2">Sin retenciones para esta compra.</p>
                ) : (
                  <div className="overflow-x-auto mb-2">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="text-xs text-gray-500 uppercase">
                          <th className="text-left py-2 pr-2">Tipo</th>
                          <th className="text-left py-2 pr-2">Concepto</th>
                          <th className="text-right py-2 pr-2">Tarifa</th>
                          <th className="text-right py-2 pr-2">Base</th>
                          <th className="text-right py-2 pr-2">Valor</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {effectiveRetentionLines.map(l => (
                          <tr key={l.key} className="border-t border-gray-100">
                            <td className="py-2 pr-2 whitespace-nowrap">{RET_NAMES[l.code] || l.code}</td>
                            <td className="py-2 pr-2">{l.concept}</td>
                            <td className="py-2 pr-2 text-right whitespace-nowrap">{l.rate}{l.code === '06' ? '‰' : '%'}</td>
                            <td className="py-2 pr-2 text-right">
                              <NumericInput
                                value={l.base}
                                onChange={(e) => updateRetentionLine(l.key, 'base', toInteger(e.target.value, 0))}
                                className="w-36 px-2 py-1 text-right border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              />
                            </td>
                            <td className="py-2 pr-2 text-right font-medium text-orange-600 whitespace-nowrap">-{formatCurrency(retentionAmount(l))}</td>
                            <td className="py-2 text-right">
                              <button type="button" onClick={() => removeRetentionLine(l.key)} className="text-red-500 hover:text-red-700 text-xs px-2 py-1">
                                Quitar
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Por qué aplica o no cada retención (motor del backend) */}
                {retentionPreview.notes?.length > 0 && (
                  <ul className="text-xs text-blue-800 bg-blue-50 border border-blue-100 rounded-lg p-2 space-y-0.5 mb-2">
                    {retentionPreview.notes.map((n, i) => <li key={i}>• {n}</li>)}
                  </ul>
                )}

                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                  <span>
                    {isManualRetentions
                      ? 'Ajustadas a mano: se guardarán tal como están.'
                      : 'Calculadas según tu perfil tributario, el del proveedor y el concepto de cada producto.'}
                  </span>
                  {isManualRetentions && (
                    <button type="button" onClick={() => setRetentionLines(null)} className="text-blue-600 hover:underline">
                      Restablecer cálculo automático
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Notas */}
        <div className="bg-white rounded-lg shadow mb-6 p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Notas</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notas (Visibles)
              </label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleFormChange}
                rows="3"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Notas generales sobre la compra"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notas Internas
              </label>
              <textarea
                name="internal_notes"
                value={formData.internal_notes}
                onChange={handleFormChange}
                rows="3"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Notas internas (no visibles para el proveedor)"
              />
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex justify-end gap-4">
          <button
            type="button"
            onClick={() => navigate('/purchases')}
            className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            disabled={isLoading}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            disabled={isLoading}
          >
            {isLoading && (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
            )}
            {isLoading 
              ? (isEditMode ? 'Actualizando...' : 'Creando...') 
              : (isEditMode ? 'Actualizar Compra' : 'Crear Compra')
            }
          </button>
        </div>
      </form>
      </div>
    </Layout>
  );
};

export default PurchaseFormPage;