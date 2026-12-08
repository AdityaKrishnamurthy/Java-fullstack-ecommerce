import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthStore } from '../store/authStore';
import { Alert, Button, Input } from '../components/ui';
import { safeReturnTo } from './Login';

export default function Register() {
  const [searchParams] = useSearchParams();
  const returnTo = safeReturnTo(searchParams.get('returnTo'), '/');

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const register = useAuthStore((state) => state.register);
  const loading = useAuthStore((state) => state.isLoading);
  const clearError = useAuthStore((state) => state.clearError);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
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
    if (!form.firstName.trim()) next.firstName = 'First name is required';
    if (!form.lastName.trim()) next.lastName = 'Last name is required';
    if (!form.email.trim()) next.email = 'Email is required';
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Enter a valid email address';
    if (form.phone.trim() && !/^[0-9+\-\s()]{7,20}$/.test(form.phone.trim())) {
      next.phone = 'Enter a valid phone number';
    }
    if (!form.password) next.password = 'Password is required';
    else if (form.password.length < 6) next.password = 'Use at least 6 characters';
    if (form.confirmPassword !== form.password) next.confirmPassword = 'Passwords do not match';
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
    const result = await register({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      password: form.password,
    });
    if (result.success) {
      toast.success('Your account is ready');
    } else {
      setFormError(result.error || 'Registration failed');
    }
  };

  return (
    <div className="container-page py-10 sm:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[28px] border border-line bg-surface lg:grid-cols-[1fr_1fr]">
        <div className="relative hidden min-h-[560px] lg:block">
          <img
            src="/images/products/cove-table-lamp.svg"
            alt="Cove Table Lamp glowing softly in a studio arch"
            width="800"
            height="800"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-forest-900/70 via-forest-900/10 to-transparent" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 p-10 text-cream">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/70">Stillroom</p>
            <p className="mt-3 font-display text-3xl leading-tight">
              Create an account to save pieces and follow your orders.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-10 lg:p-12">
          <p className="eyebrow">Join the studio</p>
          <h1 className="mt-3 font-display text-3xl text-ink sm:text-4xl">Create an account</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink/60">
            It takes a moment. You will get a wishlist, a saved bag and order tracking.
          </p>

          {formError && (
            <Alert tone="error" title="Could not create your account" className="mt-6">
              {formError}
            </Alert>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                name="firstName"
                label="First name"
                required
                autoComplete="given-name"
                value={form.firstName}
                onChange={handleChange('firstName')}
                error={errors.firstName}
              />
              <Input
                name="lastName"
                label="Last name"
                required
                autoComplete="family-name"
                value={form.lastName}
                onChange={handleChange('lastName')}
                error={errors.lastName}
              />
            </div>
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
              name="phone"
              type="tel"
              label="Phone number"
              autoComplete="tel"
              placeholder="Optional — helps prefill delivery"
              value={form.phone}
              onChange={handleChange('phone')}
              error={errors.phone}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                name="password"
                type="password"
                label="Password"
                required
                autoComplete="new-password"
                hint="At least 6 characters"
                value={form.password}
                onChange={handleChange('password')}
                error={errors.password}
              />
              <Input
                name="confirmPassword"
                type="password"
                label="Confirm password"
                required
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={handleChange('confirmPassword')}
                error={errors.confirmPassword}
              />
            </div>

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Create account
            </Button>
          </form>

          <p className="mt-7 text-sm text-ink/60">
            Already have an account?{' '}
            <Link
              to={`/login${returnTo !== '/' ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`}
              className="link"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
