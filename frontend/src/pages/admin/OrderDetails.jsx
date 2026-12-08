import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  CheckIcon,
  ClockIcon,
  TruckIcon,
} from '@heroicons/react/24/outline';
import { adminAPI } from '../../services/api';
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Skeleton,
  StatusBadge,
} from '../../components/ui';
import { formatDateTime, formatPrice, getErrorMessage } from '../../utils/format';
import {
  allowedNextStatuses,
  humanisePaymentMethod,
  humaniseStatus,
} from '../../utils/product';

const STATUS_NOTES = {
  CONFIRMED: 'Confirm the order so the customer knows it is accepted.',
  PROCESSING: 'Mark as processing while the pieces are being packed.',
  SHIPPED: 'Mark as shipped once it has left the studio.',
  DELIVERED: 'Mark as delivered and complete the cash-on-delivery payment.',
  CANCELLED: 'Cancel the order and return reserved stock to the catalogue.',
  REFUNDED: 'Mark the payment as refunded. This closes the order.',
};

const DANGER_TARGETS = ['CANCELLED', 'REFUNDED'];

export default function AdminOrderDetails() {
  const { id } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);

  const [pendingStatus, setPendingStatus] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState('');

  const [tracking, setTracking] = useState('');
  const [trackingError, setTrackingError] = useState('');
  const [savingTracking, setSavingTracking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const response = await adminAPI.getOrder(id);
      const found = response.data?.data || null;
      setOrder(found);
      setTracking(found?.trackingNumber || '');
    } catch (err) {
      if (err.response?.status === 404) setNotFound(true);
      else setError(getErrorMessage(err, 'Could not load this order.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const nextStatuses = useMemo(() => allowedNextStatuses(order?.status), [order?.status]);

  const runStatusChange = async () => {
    if (!pendingStatus || !order) return;
    setUpdating(true);
    setActionError('');
    try {
      const response = await adminAPI.updateOrderStatus(order.id, pendingStatus);
      setOrder(response.data.data);
      toast.success(`Order marked ${humaniseStatus(pendingStatus).toLowerCase()}`);
      setPendingStatus(null);
    } catch (err) {
      const message = getErrorMessage(err, 'Could not update the order status.');
      setActionError(message);
      toast.error(message);
      setPendingStatus(null);
      load();
    } finally {
      setUpdating(false);
    }
  };

  const handleTrackingSubmit = async (event) => {
    event.preventDefault();
    if (!order) return;
    const value = tracking.trim();
    if (value.length > 80) {
      setTrackingError('Keep the tracking number under 80 characters');
      return;
    }
    setTrackingError('');
    setSavingTracking(true);
    try {
      const response = await adminAPI.updateTracking(order.id, value);
      const updated = response.data.data;
      setOrder(updated);
      setTracking(updated.trackingNumber || '');
      toast.success(value ? 'Tracking number saved' : 'Tracking number cleared');
    } catch (err) {
      const message = getErrorMessage(err, 'Could not save the tracking number.');
      setTrackingError(message);
      toast.error(message);
    } finally {
      setSavingTracking(false);
    }
  };

  if (loading) {
    return (
      <div>
        <Skeleton className="h-6 w-32" />
        <Skeleton className="mt-5 h-32 w-full rounded-2xl" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Skeleton className="h-96 w-full rounded-2xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <EmptyState
        title="Order not found"
        description="This order may have been removed, or the link is incomplete."
        action={
          <Link to="/admin/orders" className="btn-primary">
            Back to orders
          </Link>
        }
      />
    );
  }

  if (error || !order) {
    return (
      <Alert tone="error" title="Could not load this order">
        <p>{error || 'The order could not be found.'}</p>
        <button type="button" onClick={load} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
          <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
        </button>
      </Alert>
    );
  }

  const address = order.shippingAddress;
  const isTerminal = nextStatuses.length === 0;
  const paymentTone =
    order.paymentStatus === 'COMPLETED'
      ? 'success'
      : order.paymentStatus === 'REFUNDED'
        ? 'neutral'
        : order.paymentStatus === 'FAILED'
          ? 'danger'
          : 'warning';

  return (
    <div>
      <Link
        to="/admin/orders"
        className="inline-flex items-center gap-2 text-sm text-ink/55 transition-colors hover:text-forest-800"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to orders
      </Link>

      <header className="mt-4 flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="eyebrow">Order</p>
          <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">
            {order.orderNumber || order.id}
          </h1>
          <p className="mt-2 text-sm text-ink/55">Placed {formatDateTime(order.createdAt)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            <Badge tone={paymentTone}>Payment: {humaniseStatus(order.paymentStatus)}</Badge>
            <Badge tone="neutral">{humanisePaymentMethod(order.paymentMethod)}</Badge>
          </div>
        </div>
        <div className="shrink-0 sm:text-right">
          <p className="text-xs uppercase tracking-[0.14em] text-ink/45">Order total</p>
          <p className="mt-1 font-display text-3xl text-ink">{formatPrice(order.totalAmount)}</p>
        </div>
      </header>

      {actionError && (
        <Alert tone="error" title="Status update failed" className="mt-6">
          {actionError}
        </Alert>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {/* Fulfilment actions */}
          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Fulfilment</h2>
            {isTerminal ? (
              <p className="mt-2 text-sm leading-relaxed text-ink/60">
                This order is <span className="font-medium text-ink">{humaniseStatus(order.status).toLowerCase()}</span>{' '}
                and is closed. No further status changes are available.
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-ink/55">
                  Move the order to its next stage. Only sensible transitions are offered.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {nextStatuses.map((value) => {
                    const danger = DANGER_TARGETS.includes(value);
                    return (
                      <Button
                        key={value}
                        variant={value === 'DELIVERED' ? 'primary' : danger ? 'light' : 'secondary'}
                        size="sm"
                        onClick={() => setPendingStatus(value)}
                      >
                        {value === 'DELIVERED' && <CheckIcon className="h-4 w-4" />}
                        Mark as {humaniseStatus(value).toLowerCase()}
                      </Button>
                    );
                  })}
                </div>
              </>
            )}

            <div className="mt-5 border-t border-line pt-5">
              <form onSubmit={handleTrackingSubmit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <Input
                  name="tracking"
                  label="Tracking number"
                  value={tracking}
                  onChange={(event) => {
                    setTracking(event.target.value);
                    if (trackingError) setTrackingError('');
                  }}
                  error={trackingError}
                  placeholder="e.g. SR-4821-0093"
                  hint="Optional. Customers see this on their order page."
                  className="flex-1"
                />
                <Button type="submit" variant="light" loading={savingTracking} className="mt-1 sm:mt-[26px]">
                  <TruckIcon className="h-4 w-4" /> Save tracking
                </Button>
              </form>
            </div>
          </section>

          {/* Items */}
          <section className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <h2 className="font-display text-xl text-ink">Items</h2>
            </div>
            <ul className="divide-y divide-line">
              {(order.items || []).map((item) => (
                <li key={`${order.id}-${item.productId}`} className="flex items-center gap-4 p-4 sm:p-5">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-line bg-paper-deep/50">
                    <img
                      src={item.productImage || '/images/products/cove-table-lamp.svg'}
                      alt={item.productName}
                      width="800"
                      height="800"
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg text-ink">{item.productName}</p>
                    <p className="mt-0.5 text-sm text-ink/55">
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
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Customer</h2>
            <div className="mt-3 space-y-1 text-sm">
              <p className="font-medium text-ink">{order.userName || 'Customer'}</p>
              {order.userEmail && <p className="break-all text-ink/60">{order.userEmail}</p>}
            </div>

            <h3 className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">
              Delivery address
            </h3>
            {address ? (
              <address className="mt-2 space-y-0.5 text-sm not-italic leading-relaxed text-ink/70">
                <span className="block font-medium text-ink">{address.fullName}</span>
                <span className="block">{address.street}</span>
                <span className="block">
                  {address.city}, {address.state} {address.zipCode}
                </span>
                <span className="block">{address.country}</span>
                <span className="block pt-1">{address.phone}</span>
              </address>
            ) : (
              <p className="mt-2 text-sm text-ink/50">No delivery address was recorded.</p>
            )}

            {order.notes && (
              <div className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm">
                <p className="text-xs uppercase tracking-[0.12em] text-ink/45">Customer notes</p>
                <p className="mt-1 text-ink/70">{order.notes}</p>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Payment &amp; timestamps</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink/55">Method</dt>
                <dd className="text-right font-medium text-ink">
                  {humanisePaymentMethod(order.paymentMethod)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink/55">Payment status</dt>
                <dd className="text-right">
                  <StatusBadge status={order.paymentStatus} />
                </dd>
              </div>
            </dl>
            <div className="mt-4 space-y-2 border-t border-line pt-4 text-xs text-ink/55">
              <p className="flex items-center gap-2">
                <ClockIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                Placed {formatDateTime(order.createdAt)}
              </p>
              {order.shippedAt && (
                <p className="flex items-center gap-2">
                  <TruckIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Shipped {formatDateTime(order.shippedAt)}
                </p>
              )}
              {order.deliveredAt && (
                <p className="flex items-center gap-2">
                  <CheckIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Delivered {formatDateTime(order.deliveredAt)}
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(pendingStatus)}
        onClose={() => setPendingStatus(null)}
        onConfirm={runStatusChange}
        loading={updating}
        tone={DANGER_TARGETS.includes(pendingStatus) ? 'danger' : 'primary'}
        title={`Mark order as ${humaniseStatus(pendingStatus || '').toLowerCase()}?`}
        description={
          pendingStatus
            ? `${STATUS_NOTES[pendingStatus] || ''} The customer will see this change immediately${
                pendingStatus === 'CANCELLED'
                  ? ', and reserved stock will be released. This cannot be undone.'
                  : pendingStatus === 'REFUNDED'
                    ? '. This cannot be undone.'
                    : '.'
              }`
            : ''
        }
        confirmLabel={`Yes, mark as ${humaniseStatus(pendingStatus || '').toLowerCase()}`}
        cancelLabel="Not yet"
      />
    </div>
  );
}
