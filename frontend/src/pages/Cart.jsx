import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowPathIcon,
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useCartStore } from '../store/cartStore';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Skeleton,
} from '../components/ui';
import { formatPrice } from '../utils/format';

export default function Cart() {
  const cart = useCartStore((state) => state.cart);
  const loading = useCartStore((state) => state.isLoading);
  const error = useCartStore((state) => state.error);
  const fetchCart = useCartStore((state) => state.fetchCart);
  const updateItemQuantity = useCartStore((state) => state.updateItemQuantity);
  const removeFromCart = useCartStore((state) => state.removeFromCart);
  const clearCart = useCartStore((state) => state.clearCart);

  const [busyId, setBusyId] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const items = cart?.items || [];
  const unavailable = items.filter((item) => item.available === false);
  const totalItems = cart?.totalItems || 0;
  const freeShippingGap = 500 - Number(cart?.totalPrice || 0);
  const checkoutBlocked = items.length === 0 || unavailable.length > 0;

  const handleQuantity = async (item, quantity) => {
    if (quantity < 1 || quantity === item.quantity) return;
    setBusyId(item.productId);
    await updateItemQuantity(item.productId, quantity);
    setBusyId(null);
  };

  const handleRemove = async (item) => {
    setBusyId(item.productId);
    await removeFromCart(item.productId);
    setBusyId(null);
  };

  const handleClear = async () => {
    await clearCart();
    setConfirmClear(false);
  };

  if (!cart && loading) {
    return (
      <div className="container-page py-12">
        <Skeleton className="h-10 w-48" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {Array.from({ length: 2 }).map((_, index) => (
              <Skeleton key={index} className="h-36 w-full rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your selection</p>
          <h1 className="mt-3 font-display text-4xl text-ink sm:text-5xl">Shopping bag</h1>
          <p className="mt-3 text-sm text-ink/55">
            {totalItems > 0
              ? `${totalItems} ${totalItems === 1 ? 'item' : 'items'} reserved for the next 24 hours`
              : 'Nothing here yet — your bag is waiting.'}
          </p>
        </div>
        {items.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
            <TrashIcon className="h-4 w-4" /> Clear bag
          </Button>
        )}
      </div>

      {error && !cart && (
        <Alert tone="error" title="Could not load your bag" className="mt-8">
          <p>{error}</p>
          <button type="button" onClick={fetchCart} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
            <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
          </button>
        </Alert>
      )}

      {cart && items.length === 0 && (
        <div className="mt-10">
          <EmptyState
            icon={ShoppingBagIcon}
            title="Your bag is empty"
            description="Browse the collection and add a piece or two — they will show up here."
            action={
              <Link to="/products" className="btn-primary">
                Browse the collection
              </Link>
            }
          />
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
          <div>
            {unavailable.length > 0 && (
              <Alert tone="error" title="Some items are no longer available" className="mb-5">
                Remove the highlighted {unavailable.length === 1 ? 'item' : 'items'} before checking out. Nothing
                will be charged for them.
              </Alert>
            )}

            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
              {items.map((item) => {
                const isUnavailable = item.available === false;
                const busy = busyId === item.productId;
                const atMax = item.quantity >= (item.stockQuantity ?? 0);
                return (
                  <li key={item.productId} className={`flex gap-4 p-4 sm:gap-5 sm:p-5 ${isUnavailable ? 'opacity-80' : ''}`}>
                    <Link
                      to={`/products/${item.productId}`}
                      className="block h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-line bg-paper-deep/50 sm:h-28 sm:w-28"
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

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/products/${item.productId}`}
                            className="font-display text-lg leading-snug text-ink transition-colors hover:text-forest-800"
                          >
                            {item.productName}
                          </Link>
                          <p className="mt-1 text-sm text-ink/55">{formatPrice(item.price)} each</p>
                          {isUnavailable ? (
                            <p className="mt-1.5 text-xs font-medium text-error-600">
                              No longer available — please remove it
                            </p>
                          ) : item.quantity > (item.stockQuantity ?? 0) ? (
                            <p className="mt-1.5 text-xs font-medium text-warning-700">
                              Only {item.stockQuantity} in stock
                            </p>
                          ) : (item.stockQuantity ?? 0) <= 3 ? (
                            <p className="mt-1.5 text-xs text-warning-700">
                              Only {item.stockQuantity} left in stock
                            </p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemove(item)}
                          disabled={busy}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink/45 transition-colors hover:bg-error-50 hover:text-error-600 disabled:opacity-40"
                          aria-label={`Remove ${item.productName} from bag`}
                        >
                          <TrashIcon className="h-[18px] w-[18px]" />
                        </button>
                      </div>

                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                        {!isUnavailable ? (
                          <div className="inline-flex h-9 items-center rounded-full border border-line bg-paper/60">
                            <button
                              type="button"
                              onClick={() => handleQuantity(item, item.quantity - 1)}
                              disabled={busy || item.quantity <= 1}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-l-full text-ink/65 hover:bg-surface disabled:opacity-35"
                              aria-label={`Decrease quantity of ${item.productName}`}
                            >
                              <MinusIcon className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center text-sm font-medium" aria-live="polite">
                              {busy ? '…' : item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQuantity(item, item.quantity + 1)}
                              disabled={busy || atMax}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-r-full text-ink/65 hover:bg-surface disabled:opacity-35"
                              aria-label={`Increase quantity of ${item.productName}`}
                              title={atMax ? 'No more stock available' : undefined}
                            >
                              <PlusIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="badge border-error-200 bg-error-50 text-error-700">Unavailable</span>
                        )}
                        <p className="text-sm font-medium text-ink">{formatPrice(item.subtotal)}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="mt-5 flex items-center justify-between gap-4">
              <Link to="/products" className="link text-sm">
                ← Continue shopping
              </Link>
            </div>
          </div>

          <aside className="rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-32">
            <h2 className="font-display text-2xl text-ink">Order summary</h2>

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-ink/60">Subtotal</dt>
                <dd className="font-medium text-ink">{formatPrice(cart.totalPrice)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink/60">Shipping</dt>
                <dd className="font-medium text-ink">
                  {Number(cart.shippingEstimate) === 0 ? 'Free' : formatPrice(cart.shippingEstimate)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink/60">Tax (18% GST)</dt>
                <dd className="font-medium text-ink">{formatPrice(cart.taxEstimate)}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-3 text-base">
                <dt className="font-medium text-ink">Total</dt>
                <dd className="font-display text-2xl text-ink">{formatPrice(cart.totalEstimate)}</dd>
              </div>
            </dl>

            {freeShippingGap > 0 && unavailable.length === 0 && (
              <div className="mt-5 rounded-xl bg-paper px-4 py-3 text-xs leading-relaxed text-ink/65">
                Add {formatPrice(freeShippingGap)} more to unlock free shipping.
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-forest-600"
                    style={{ width: `${Math.min(100, (Number(cart.totalPrice) / 500) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {checkoutBlocked ? (
              <>
                <Button className="mt-6 w-full" size="lg" disabled>
                  Proceed to checkout
                </Button>
                <p className="mt-3 text-center text-xs text-ink/50">
                  {unavailable.length > 0
                    ? 'Remove unavailable items to continue.'
                    : 'Add something to your bag to continue.'}
                </p>
              </>
            ) : (
              <Link to="/checkout" className="btn-primary btn-lg mt-6 w-full">
                Proceed to checkout
              </Link>
            )}

            <p className="mt-4 text-center text-xs leading-relaxed text-ink/45">
              Demo checkout · Cash on delivery only. No payment is collected.
            </p>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={handleClear}
        title="Clear your bag?"
        description="Every item will be removed. You can always add them back from the collection."
        confirmLabel="Clear bag"
        loading={loading}
      />
    </div>
  );
}
