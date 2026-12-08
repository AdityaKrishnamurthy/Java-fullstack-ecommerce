import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowPathIcon,
  BanknotesIcon,
  LockClosedIcon,
  ShoppingBagIcon,
} from '@heroicons/react/24/outline';
import { ordersAPI } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { Alert, Button, EmptyState, Input, Skeleton, Textarea } from '../components/ui';
import {
  EMPTY_ADDRESS,
  addressFromUser,
  createRequestId,
  formatPrice,
  getErrorMessage,
  getFieldErrors,
  validateAddress,
} from '../utils/format';

export default function Checkout() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const cart = useCartStore((state) => state.cart);
  const cartLoading = useCartStore((state) => state.isLoading);
  const cartError = useCartStore((state) => state.error);
  const fetchCart = useCartStore((state) => state.fetchCart);
  const replaceCart = useCartStore((state) => state.replaceCart);

  const [address, setAddress] = useState(() => ({ ...EMPTY_ADDRESS, ...addressFromUser(user) }));
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // One idempotency key per checkout attempt. Retrying after a network timeout
  // reuses it so the server returns the original order instead of charging twice.
  const requestIdRef = useRef(createRequestId());

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  useEffect(() => {
    // Refresh prefill if the profile loads after the first render.
    setAddress((current) => {
      const fromUser = addressFromUser(user);
      const next = { ...current };
      Object.keys(fromUser).forEach((key) => {
        if (!current[key] && fromUser[key]) next[key] = fromUser[key];
      });
      return next;
    });
  }, [user]);

  const items = useMemo(() => cart?.items || [], [cart]);
  const unavailable = useMemo(() => items.filter((item) => item.available === false), [items]);
  const hasItems = items.length > 0;

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setAddress((current) => ({ ...current, [field]: value }));
    if (errors[field]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  };

  const handleBlur = (field) => () => {
    const validation = validateAddress(address);
    if (validation[field]) {
      setErrors((current) => ({ ...current, [field]: validation[field] }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setFormError('');

    const validation = validateAddress(address);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setFormError('Please check the highlighted fields in your delivery address.');
      return;
    }
    if (!hasItems) {
      setFormError('Your bag is empty.');
      return;
    }
    if (unavailable.length > 0) {
      setFormError('Remove unavailable items from your bag before placing the order.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        shippingAddress: {
          fullName: address.fullName.trim(),
          phone: address.phone.trim(),
          street: address.street.trim(),
          city: address.city.trim(),
          state: address.state.trim(),
          zipCode: address.zipCode.trim(),
          country: address.country.trim(),
        },
        paymentMethod: 'COD',
        notes: notes.trim() || undefined,
        clientRequestId: requestIdRef.current,
      };
      const response = await ordersAPI.create(payload);
      const order = response.data.data;
      replaceCart({});
      toast.success('Order placed');
      navigate(`/orders/${order.id}?placed=1`, { replace: true });
    } catch (error) {
      const serverFields = getFieldErrors(error);
      const mapped = {};
      Object.entries(serverFields).forEach(([key, message]) => {
        const field = key.startsWith('shippingAddress.') ? key.split('.').pop() : key;
        if (field in EMPTY_ADDRESS) mapped[field] = message;
      });
      if (Object.keys(mapped).length > 0) setErrors((current) => ({ ...current, ...mapped }));
      setFormError(getErrorMessage(error, 'Could not place your order. Please try again.'));
      // If stock or availability failed, refresh the cart so the user sees the current state.
      if (error.response?.status === 400) fetchCart();
    } finally {
      setSubmitting(false);
    }
  };

  if (!cart) {
    return (
      <div className="container-page py-12">
        <Skeleton className="h-10 w-52" />
        {!cartLoading && cartError ? (
          <Alert tone="error" title="Could not load your bag" className="mt-8 max-w-xl">
            <p>{cartError}</p>
            <button
              type="button"
              onClick={fetchCart}
              className="link mt-2 inline-flex items-center gap-1.5 text-sm"
            >
              <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
            </button>
          </Alert>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
            <Skeleton className="h-[520px] w-full rounded-2xl" />
            <Skeleton className="h-96 w-full rounded-2xl" />
          </div>
        )}
      </div>
    );
  }

  if (!hasItems) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={ShoppingBagIcon}
          title="Your bag is empty"
          description="Add a piece to your bag before heading to checkout."
          action={
            <Link to="/products" className="btn-primary">
              Browse the collection
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="max-w-2xl">
        <p className="eyebrow">Checkout</p>
        <h1 className="mt-3 font-display text-4xl text-ink sm:text-5xl">Where should it go?</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink/60">
          Enter a delivery address, review your order and place it with our demo cash-on-delivery option.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {formError && (
            <Alert tone="error" title="We could not place the order yet">
              {formError}
            </Alert>
          )}

          {unavailable.length > 0 && (
            <Alert tone="error" title="Your bag has unavailable items">
              <p>Remove them in your bag before placing the order.</p>
              <Link to="/cart" className="link mt-1 inline-block text-sm">
                Return to bag
              </Link>
            </Alert>
          )}

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
            <h2 className="font-display text-2xl text-ink">Delivery address</h2>
            <p className="mt-1 text-sm text-ink/55">We have prefilled this from your profile where possible.</p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <Input
                name="fullName"
                label="Full name"
                required
                autoComplete="name"
                value={address.fullName}
                onChange={handleChange('fullName')}
                onBlur={handleBlur('fullName')}
                error={errors.fullName}
                className="sm:col-span-2"
              />
              <Input
                name="phone"
                label="Phone number"
                required
                type="tel"
                autoComplete="tel"
                value={address.phone}
                onChange={handleChange('phone')}
                onBlur={handleBlur('phone')}
                error={errors.phone}
                hint="Used for delivery updates only."
              />
              <Input
                name="country"
                label="Country"
                required
                autoComplete="country-name"
                value={address.country}
                onChange={handleChange('country')}
                onBlur={handleBlur('country')}
                error={errors.country}
              />
              <Input
                name="street"
                label="Street address"
                required
                autoComplete="street-address"
                value={address.street}
                onChange={handleChange('street')}
                onBlur={handleBlur('street')}
                error={errors.street}
                className="sm:col-span-2"
              />
              <Input
                name="city"
                label="City"
                required
                autoComplete="address-level2"
                value={address.city}
                onChange={handleChange('city')}
                onBlur={handleBlur('city')}
                error={errors.city}
              />
              <Input
                name="state"
                label="State"
                required
                autoComplete="address-level1"
                value={address.state}
                onChange={handleChange('state')}
                onBlur={handleBlur('state')}
                error={errors.state}
              />
              <Input
                name="zipCode"
                label="PIN / ZIP code"
                required
                autoComplete="postal-code"
                value={address.zipCode}
                onChange={handleChange('zipCode')}
                onBlur={handleBlur('zipCode')}
                error={errors.zipCode}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
            <h2 className="font-display text-2xl text-ink">Payment method</h2>
            <p className="mt-1 text-sm text-ink/55">This demonstration store supports one payment option.</p>

            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border-2 border-forest-600 bg-forest-50/60 p-4">
              <input
                type="radio"
                name="paymentMethod"
                value="COD"
                checked
                readOnly
                className="mt-1 h-4 w-4 accent-forest-700"
              />
              <span>
                <span className="flex items-center gap-2 font-medium text-ink">
                  <BanknotesIcon className="h-5 w-5 text-forest-700" aria-hidden="true" />
                  Cash on Delivery — demo
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-ink/60">
                  Order now and pay in cash when it arrives. No payment details are collected, nothing is
                  charged, and no order is actually shipped.
                </span>
              </span>
            </label>

            <Textarea
              name="notes"
              label="Delivery notes (optional)"
              className="mt-6"
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Gate code, landmark, best time to deliver…"
              hint={`${notes.length}/1000`}
            />
          </section>
        </div>

        <aside className="rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-32">
          <h2 className="font-display text-2xl text-ink">Order summary</h2>

          <ul className="mt-5 max-h-72 space-y-4 overflow-y-auto pr-1">
            {items.map((item) => (
              <li key={item.productId} className="flex items-center gap-3">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-line bg-paper-deep/50">
                  <img
                    src={item.productImage || '/images/products/cove-table-lamp.svg'}
                    alt={item.productName}
                    width="800"
                    height="800"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute -right-0 -top-0 inline-flex h-5 min-w-[20px] items-center justify-center rounded-bl-lg bg-forest-700 px-1 text-[10px] font-semibold text-cream">
                    {item.quantity}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{item.productName}</p>
                  <p className="text-xs text-ink/50">{formatPrice(item.price)} each</p>
                </div>
                <p className="text-sm font-medium text-ink">{formatPrice(item.subtotal)}</p>
              </li>
            ))}
          </ul>

          <dl className="mt-6 space-y-3 border-t border-line pt-5 text-sm">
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
            <div className="flex items-center justify-between border-t border-line pt-3">
              <dt className="font-medium text-ink">Total due on delivery</dt>
              <dd className="font-display text-2xl text-ink">{formatPrice(cart.totalEstimate)}</dd>
            </div>
          </dl>

          <Button
            type="submit"
            size="lg"
            className="mt-6 w-full"
            loading={submitting}
            disabled={unavailable.length > 0 || submitting}
          >
            {submitting ? 'Placing order…' : `Place order · ${formatPrice(cart.totalEstimate)}`}
          </Button>

          <div className="mt-4 flex items-start justify-center gap-2 text-xs leading-relaxed text-ink/50">
            <LockClosedIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Final prices, tax and stock are verified by the server when the order is placed.</span>
          </div>

          {cartLoading && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink/45">
              <ArrowPathIcon className="h-3.5 w-3.5 animate-spin" /> Refreshing bag…
            </p>
          )}
        </aside>
      </form>
    </div>
  );
}
