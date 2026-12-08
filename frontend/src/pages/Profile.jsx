import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthStore } from '../store/authStore';
import { Alert, Badge, Button, Input } from '../components/ui';
import { formatDate } from '../utils/format';

const TEXT_FIELDS = [
  { name: 'firstName', label: 'First name', required: true, autoComplete: 'given-name' },
  { name: 'lastName', label: 'Last name', required: true, autoComplete: 'family-name' },
  { name: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'tel' },
];

const ADDRESS_FIELDS = [
  { name: 'street', label: 'Street address', autoComplete: 'street-address', wide: true },
  { name: 'city', label: 'City', autoComplete: 'address-level2' },
  { name: 'state', label: 'State', autoComplete: 'address-level1' },
  { name: 'zipCode', label: 'PIN / ZIP code', autoComplete: 'postal-code' },
  { name: 'country', label: 'Country', autoComplete: 'country-name' },
];

export default function Profile() {
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.isLoading);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const fetchProfile = useAuthStore((state) => state.fetchProfile);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    zipCode: '',
    country: 'India',
  });
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (!user) return;
    setForm({
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      phone: user.phone || '',
      street: user.address?.street || '',
      city: user.address?.city || '',
      state: user.address?.state || '',
      zipCode: user.address?.zipCode || '',
      country: user.address?.country || 'India',
    });
  }, [user]);

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [field]: value }));
    setSaved(false);
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.firstName.trim()) next.firstName = 'First name is required';
    if (!form.lastName.trim()) next.lastName = 'Last name is required';
    if (form.phone.trim() && !/^[0-9+\-\s()]{7,20}$/.test(form.phone.trim())) {
      next.phone = 'Enter a valid phone number';
    }
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaved(false);
    const validation = validate();
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    const result = await updateProfile({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      phone: form.phone.trim(),
      street: form.street.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      zipCode: form.zipCode.trim(),
      country: form.country.trim(),
    });
    if (result.success) {
      setSaved(true);
      toast.success('Profile saved');
    } else {
      toast.error(result.error || 'Could not save your profile');
    }
  };

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="max-w-2xl">
        <p className="eyebrow">Your account</p>
        <h1 className="mt-3 font-display text-4xl text-ink sm:text-5xl">Profile &amp; address</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink/60">
          Keep your contact details and usual delivery address up to date — they are used to prefill checkout.
        </p>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_320px]">
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {saved && (
            <Alert tone="success" title="Profile saved">
              Your details are up to date.
            </Alert>
          )}

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
            <h2 className="font-display text-2xl text-ink">Contact details</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {TEXT_FIELDS.map((field) => (
                <Input
                  key={field.name}
                  name={field.name}
                  type={field.type || 'text'}
                  label={field.label}
                  required={field.required}
                  autoComplete={field.autoComplete}
                  value={form[field.name]}
                  onChange={handleChange(field.name)}
                  error={errors[field.name]}
                />
              ))}
              <Input
                name="email"
                type="email"
                label="Email address"
                value={user?.email || ''}
                readOnly
                disabled
                hint="Email is used to sign in and cannot be changed here."
              />
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
            <h2 className="font-display text-2xl text-ink">Default delivery address</h2>
            <p className="mt-1 text-sm text-ink/55">Optional, but it saves typing at checkout.</p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {ADDRESS_FIELDS.map((field) => (
                <Input
                  key={field.name}
                  name={field.name}
                  label={field.label}
                  autoComplete={field.autoComplete}
                  value={form[field.name]}
                  onChange={handleChange(field.name)}
                  className={field.wide ? 'sm:col-span-2' : ''}
                />
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" loading={loading}>
              Save changes
            </Button>
            <Link to="/orders" className="btn-light btn-lg">
              View your orders
            </Link>
          </div>
        </form>

        <aside className="rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-32">
          <h2 className="font-display text-xl text-ink">Account</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Name</dt>
              <dd className="mt-0.5 text-ink">
                {user?.firstName} {user?.lastName}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Email</dt>
              <dd className="mt-0.5 break-all text-ink">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Member since</dt>
              <dd className="mt-0.5 text-ink">{formatDate(user?.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.12em] text-ink/45">Access</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {(user?.roles || ['USER']).map((role) => (
                  <Badge key={role} tone={role === 'ADMIN' ? 'clay' : 'neutral'}>
                    {role === 'ADMIN' ? 'Studio admin' : 'Customer'}
                  </Badge>
                ))}
              </dd>
            </div>
          </dl>

          {user?.roles?.includes('ADMIN') && (
            <Link to="/admin" className="btn-secondary btn-sm mt-5 w-full">
              Open studio admin
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
