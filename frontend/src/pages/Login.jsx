import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LockClosedIcon } from '@heroicons/react/24/outline';
import { useAuthStore } from '../store/authStore';
import { Alert, Button, Input } from '../components/ui';

export function safeReturnTo(value, fallback = '/') {
  if (!value || typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//')) return fallback;
  return value;
}

export default function Login() {
  const [searchParams] = useSearchParams();
  const returnTo = safeReturnTo(searchParams.get('returnTo'), '/');

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const login = useAuthStore((state) => state.login);
  const loading = useAuthStore((state) => state.isLoading);
  const clearError = useAuthStore((state) => state.clearError);

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    clearError();
  }, [clearError]);

  if (isAuthenticated) {
    return <Navigate to={returnTo} replace />;
  }

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
  };

  const validate = () => {
    const next = {};
    if (!form.email.trim()) next.email = 'Email is required';
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Enter a valid email address';
    if (!form.password) next.password = 'Password is required';
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    const validation = validate();
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    const result = await login({ email: form.email.trim(), password: form.password });
    if (result.success) {
      toast.success(`Welcome back${result.user?.firstName ? `, ${result.user.firstName}` : ''}`);
    } else {
      setFormError(result.error || 'Sign in failed');
    }
  };

  return (
    <div className="container-page py-10 sm:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[28px] border border-line bg-surface lg:grid-cols-[1fr_1fr]">
        <div className="relative hidden min-h-[520px] lg:block">
          <img
            src="/images/products/dune-carafe.svg"
            alt="Dune Carafe in smoke glass with a cork stopper"
            width="800"
            height="800"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-forest-900/70 via-forest-900/10 to-transparent" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 p-10 text-cream">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/70">Stillroom</p>
            <p className="mt-3 font-display text-3xl leading-tight">
              Welcome back to your quiet corner of the shop.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-10 lg:p-12">
          <p className="eyebrow">Your account</p>
          <h1 className="mt-3 font-display text-3xl text-ink sm:text-4xl">Sign in</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink/60">
            Sign in to see your bag, wishlist and order history.
          </p>

          {formError && (
            <Alert tone="error" title="Could not sign you in" className="mt-6">
              {formError}
            </Alert>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
            <Input
              name="email"
              type="email"
              label="Email address"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange('email')}
              error={errors.email}
            />
            <Input
              name="password"
              type="password"
              label="Password"
              required
              autoComplete="current-password"
              placeholder="Your password"
              value={form.password}
              onChange={handleChange('password')}
              error={errors.password}
            />

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              <LockClosedIcon className="h-4 w-4" />
              Sign in
            </Button>
          </form>

          <p className="mt-7 text-sm text-ink/60">
            New to Stillroom?{' '}
            <Link
              to={`/register${returnTo !== '/' ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`}
              className="link"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
