export function effectivePrice(product) {
  if (!product) return 0;
  const price = Number(product.price ?? 0);
  const sale = product.discountPrice == null ? null : Number(product.discountPrice);
  if (sale != null && Number.isFinite(sale) && sale > 0 && sale < price) {
    return sale;
  }
  return price;
}

export function isOnSale(product) {
  const price = Number(product?.price ?? 0);
  const sale = product?.discountPrice == null ? null : Number(product.discountPrice);
  return sale != null && Number.isFinite(sale) && sale > 0 && sale < price;
}

export function discountPercent(product) {
  if (!isOnSale(product)) return 0;
  const price = Number(product.price);
  const sale = Number(product.discountPrice);
  return Math.round(((price - sale) / price) * 100);
}

export function productImage(product) {
  return product?.images?.[0] || '/images/products/cove-table-lamp.svg';
}

// Converts a product response back into the full request payload the admin
// update endpoint expects, so partial toggles (relist, feature) never wipe fields.
export function productToRequest(product, overrides = {}) {
  const specs = product?.specs || {};
  return {
    name: product?.name ?? '',
    description: product?.description ?? '',
    brand: product?.brand ?? '',
    price: product?.price ?? 0,
    discountPrice: product?.discountPrice ?? null,
    categoryId: product?.categoryId ?? '',
    images: product?.images?.length ? product.images : ['/images/products/cove-table-lamp.svg'],
    stockQuantity: product?.stockQuantity ?? 0,
    active: product?.active ?? true,
    featured: product?.featured ?? false,
    tags: product?.tags ?? [],
    weight: specs.weight ?? '',
    dimensions: specs.dimensions ?? '',
    color: specs.color ?? '',
    material: specs.material ?? '',
    warranty: specs.warranty ?? '',
    ...overrides,
  };
}

export const PRODUCT_ARTWORK = [
  { label: 'Cove Table Lamp', src: '/images/products/cove-table-lamp.svg' },
  { label: 'Nook Wall Sconce', src: '/images/products/nook-wall-sconce.svg' },
  { label: 'Halo Desk Light', src: '/images/products/halo-desk-light.svg' },
  { label: 'Ridge Stoneware Mug', src: '/images/products/ridge-stoneware-mug.svg' },
  { label: 'Dune Carafe', src: '/images/products/dune-carafe.svg' },
  { label: 'Rim Planter', src: '/images/products/rim-planter.svg' },
  { label: 'Walnut Desk Tray', src: '/images/products/walnut-desk-tray.svg' },
  { label: 'Linen Desk Mat', src: '/images/products/linen-desk-mat.svg' },
  { label: 'Field Notebook Set', src: '/images/products/field-notebook-set.svg' },
  { label: 'Washed Linen Throw', src: '/images/products/washed-linen-throw.svg' },
  { label: 'Boucle Cushion Cover', src: '/images/products/boucle-cushion-cover.svg' },
  { label: 'Cotton Table Runner', src: '/images/products/cotton-table-runner.svg' },
];

export function stockLabel(stock) {
  const quantity = Number(stock ?? 0);
  if (quantity <= 0) return { text: 'Out of stock', tone: 'danger' };
  if (quantity <= 3) return { text: `Only ${quantity} left`, tone: 'warning' };
  if (quantity < 10) return { text: 'Low stock', tone: 'neutral' };
  return { text: 'In stock', tone: 'success' };
}

// Display labels for order + payment status values. Unknown legacy values are
// humanised rather than hidden so historical orders stay readable.
export function humaniseStatus(value) {
  if (!value) return 'Pending';
  const text = String(value).trim();
  const known = {
    PENDING: 'Pending',
    CONFIRMED: 'Confirmed',
    PROCESSING: 'Processing',
    SHIPPED: 'Shipped',
    DELIVERED: 'Delivered',
    CANCELLED: 'Cancelled',
    REFUNDED: 'Refunded',
    COMPLETED: 'Completed',
    FAILED: 'Failed',
    PAID: 'Paid',
  };
  if (known[text.toUpperCase()]) return known[text.toUpperCase()];
  return text
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function humanisePaymentMethod(value) {
  if (!value) return 'Not recorded';
  const known = {
    COD: 'Cash on Delivery',
    CARD: 'Card',
    CREDIT_CARD: 'Credit card',
    DEBIT_CARD: 'Debit card',
    UPI: 'UPI',
    NET_BANKING: 'Net banking',
    PAYPAL: 'PayPal',
    WALLET: 'Wallet',
  };
  const key = String(value).toUpperCase();
  return known[key] || humaniseStatus(value);
}

export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

// Mirrors the transition table enforced on the server so the admin UI only
// offers moves the backend will accept.
export const NEXT_ORDER_STATUS = {
  PENDING: ['CONFIRMED', 'PROCESSING', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
};

export function allowedNextStatuses(current) {
  return NEXT_ORDER_STATUS[String(current || 'PENDING').toUpperCase()] || [];
}

export function canCustomerCancel(order) {
  const status = String(order?.status || 'PENDING').toUpperCase();
  return ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(status);
}
