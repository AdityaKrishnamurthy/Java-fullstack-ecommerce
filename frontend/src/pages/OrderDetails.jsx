import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  CheckIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import { ordersAPI } from '../services/api';
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  StatusBadge,
} from '../components/ui';
import { formatDateTime, formatPrice, getErrorMessage } from '../utils/format';
import { canCustomerCancel, humanisePaymentMethod, humaniseStatus } from '../utils/product';

const TIMELINE = [
  { key: 'PENDING', label: 'Order placed', note: 'We have your order and are checking stock.' },
  { key: 'CONFIRMED', label: 'Confirmed', note: 'The studio has confirmed your order.' },
  { key: 'PROCESSING', label: 'Packing', note: 'Your pieces are being wrapped by hand.' },
  { key: 'SHIPPED', label: 'Shipped', note: 'On its way to your delivery address.' },
  { key: 'DELIVERED', label: 'Delivered', note: 'Handed over at your door.' },
];

const TIMELINE_INDEX = {
  PENDING: 0,
  CONFIRMED: 1,
  PROCESSING: 2,
  SHIPPED: 3,
  DELIVERED: 4,
};

export default function OrderDetails() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const justPlaced = searchParams.get('placed') === '1';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAccessDenied(false);
    try {
      const response = await ordersAPI.getById(id);
      setOrder(response.data?.data || null);
    } catch (err) {
      if (err.response?.status === 403) setAccessDenied(true);
      else if (err.response?.status === 404) setOrder(null);
      else setError(getErrorMessage(err, 'Could not load this order.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      const response = await ordersAPI.cancel(order.id);
      setOrder(response.data.data);
      setConfirmCancel(false);
      toast.success('Order cancelled — any reserved stock has been released');
    } catch (err) {
      const message = getErrorMessage(err, 'Could not cancel this order.');
      setCancelError(message);
      toast.error(message);
      setConfirmCancel(false);
      load();
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="container-page py-12">
        <div className="skeleton h-8 w-36" />
        <div className="skeleton mt-6 h-20 w-full rounded-2xl" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="skeleton h-80 w-full rounded-2xl" />
          <div className="skeleton h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="This order belongs to someone else"
          description="For privacy, orders can only be viewed by the account that placed them."
          action={
            <Link to="/orders" className="btn-primary">
              View your orders
            </Link>
          }
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container-page py-16">
        <Alert tone="error" title="Could not load this order">
          <p>{error}</p>
          <button type="button" onClick={load} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
            <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
          </button>
        </Alert>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="We could not find that order"
          description="It may have been removed, or the link might be incomplete."
          action={
            <Link to="/orders" className="btn-primary">
              Back to your orders
            </Link>
          }
        />
      </div>
    );
  }

  const status = order.status || 'PENDING';
  const isTerminal = ['CANCELLED', 'REFUNDED'].includes(status);
  const timelineIndex = TIMELINE_INDEX[status] ?? -1;
  const address = order.shippingAddress;

  return (
    <div className="container-page py-8 sm:py-12">
      <Link to="/orders" className="inline-flex items-center gap-2 text-sm text-ink/55 transition-colors hover:text-forest-800">
        <ArrowLeftIcon className="h-4 w-4" /> All orders
      </Link>

      {justPlaced && (
        <Alert tone="success" title="Thank you — your order is placed" className="mt-6">
          <p>
            Order <span className="font-medium">{order.orderNumber || order.id}</span> is confirmed for demo
            cash-on-delivery. No payment has been taken.
          </p>
        </Alert>
      )}

      {cancelError && (
        <Alert tone="error" title="Could not cancel the order" className="mt-6">
          {cancelError}
        </Alert>
      )}

      <header className="mt-6 flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <p className="eyebrow">Order</p>
          <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">
            {order.orderNumber || order.id}
          </h1>
          <p className="mt-2 text-sm text-ink/55">Placed on {formatDateTime(order.createdAt)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            <Badge tone={order.paymentStatus === 'COMPLETED' ? 'success' : order.paymentStatus === 'REFUNDED' ? 'neutral' : 'warning'}>
              Payment: {humaniseStatus(order.paymentStatus)}
            </Badge>
            <Badge tone="neutral">{humanisePaymentMethod(order.paymentMethod)}</Badge>
          </div>
        </div>
        <div className="shrink-0 sm:text-right">
          <p className="text-xs uppercase tracking-[0.14em] text-ink/45">Order total</p>
          <p className="mt-1 font-display text-3xl text-ink">{formatPrice(order.totalAmount)}</p>
        </div>
      </header>

      {isTerminal ? (
        <Alert tone={status === 'CANCELLED' ? 'warning' : 'info'} title={status === 'CANCELLED' ? 'This order was cancelled' : 'This order was refunded'} className="mt-6">
          {status === 'CANCELLED'
            ? 'Reserved stock has been released back to the studio. You can place a new order any time.'
            : 'The payment for this order has been refunded.'}
        </Alert>
      ) : (
        <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-7" aria-label="Order progress">
          <h2 className="font-display text-xl text-ink">Progress</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-5">
            {TIMELINE.map((step, index) => {
              const done = index < timelineIndex;
              const current = index === timelineIndex;
              return (
                <li key={step.key} className="flex gap-3 sm:flex-col sm:gap-2">
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                      done
                        ? 'border-forest-700 bg-forest-700 text-cream'
                        : current
                          ? 'border-forest-700 bg-forest-50 text-forest-800'
                          : 'border-line bg-paper text-ink/35'
                    }`}
                    aria-hidden="true"
                  >
                    {done ? <CheckIcon className="h-4 w-4" /> : index + 1}
                  </span>
                  <div>
                    <p className={`text-sm font-medium ${done || current ? 'text-ink' : 'text-ink/45'}`}>
                      {step.label}
                      {current && <span className="sr-only"> (current step)</span>}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink/50">{step.note}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          {order.trackingNumber && (
            <p className="mt-5 rounded-xl bg-paper px-4 py-3 text-sm text-ink/70">
              Tracking number: <span className="font-medium text-ink">{order.trackingNumber}</span>
            </p>
          )}
        </section>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
        <section className="rounded-2xl border border-line bg-surface">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <h2 className="font-display text-xl text-ink">Items</h2>
          </div>
          <ul className="divide-y divide-line">
            {(order.items || []).map((item) => (
              <li key={`${order.id}-${item.productId}`} className="flex items-center gap-4 p-4 sm:p-5">
                <Link
                  to={`/products/${item.productId}`}
                  className="block h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-line bg-paper-deep/50"
                >
                  <img
                    src={item.productImage || '/images/products/cove-table-lamp.svg'}
                    alt={item.productName}
                    width="800"
                    height="800"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/products/${item.productId}`}
                    className="font-display text-lg text-ink transition-colors hover:text-forest-800"
                  >
                    {item.productName}
                  </Link>
                  <p className="mt-1 text-sm text-ink/55">
                    {formatPrice(item.price)} × {item.quantity}
                  </p>
                </div>
                <p className="text-sm font-medium text-ink">{formatPrice(item.subtotal)}</p>
              </li>
            ))}
          </ul>

          <dl className="space-y-3 border-t border-line px-5 py-5 text-sm sm:px-6">
            <div className="flex items-center justify-between">
              <dt className="text-ink/60">Subtotal</dt>
              <dd className="text-ink">{formatPrice(order.subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-ink/60">Shipping</dt>
              <dd className="text-ink">
                {Number(order.shippingCost) === 0 ? 'Free' : formatPrice(order.shippingCost)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-ink/60">Tax</dt>
              <dd className="text-ink">{formatPrice(order.tax)}</dd>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-3 text-base">
              <dt className="font-medium text-ink">Total</dt>
              <dd className="font-display text-2xl text-ink">{formatPrice(order.totalAmount)}</dd>
            </div>
          </dl>
        </section>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Delivery address</h2>
            {address ? (
              <address className="mt-2 text-sm not-italic leading-relaxed text-ink/65">
                <span className="block font-medium text-ink">{address.fullName}</span>
                <span className="block">{address.street}</span>
                <span className="block">
                  {address.city}, {address.state} {address.zipCode}
                </span>
                <span className="block">{address.country}</span>
                <span className="mt-2 block">{address.phone}</span>
              </address>
            ) : (
              <p className="mt-2 text-sm text-ink/50">No delivery address was recorded for this order.</p>
            )}

            {order.notes && (
              <div className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm">
                <p className="text-xs uppercase tracking-[0.12em] text-ink/45">Delivery notes</p>
                <p className="mt-1 text-ink/70">{order.notes}</p>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Payment</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink/55">Method</dt>
                <dd className="text-right font-medium text-ink">{humanisePaymentMethod(order.paymentMethod)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink/55">Status</dt>
                <dd className="text-right">
                  <StatusBadge status={order.paymentStatus} />
                </dd>
              </div>
            </dl>

            {order.shippedAt && (
              <p className="mt-4 flex items-center gap-2 text-xs text-ink/50">
                <ClockIcon className="h-4 w-4" /> Shipped {formatDateTime(order.shippedAt)}
              </p>
            )}
            {order.deliveredAt && (
              <p className="mt-1.5 flex items-center gap-2 text-xs text-ink/50">
                <CheckIcon className="h-4 w-4" /> Delivered {formatDateTime(order.deliveredAt)}
              </p>
            )}

            {canCustomerCancel(order) && (
              <div className="mt-5 border-t border-line pt-5">
                <Button variant="light" className="w-full" onClick={() => setConfirmCancel(true)}>
                  Cancel this order
                </Button>
                <p className="mt-2 text-xs leading-relaxed text-ink/45">
                  You can cancel until the order has shipped. Reserved stock is released immediately.
                </p>
              </div>
            )}
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={handleCancel}
        title="Cancel this order?"
        description="The order will be marked cancelled and its reserved stock released. This cannot be undone."
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        loading={cancelling}
      />
    </div>
  );
}
