const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const currencyPrecise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  return Number.isInteger(amount) ? currency.format(amount) : currencyPrecise.format(amount);
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const data = error.response?.data;
  if (data?.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors)[0];
    if (first) return first;
  }
  if (data?.message) return data.message;
  if (error.code === 'ECONNABORTED') return 'The request took too long. Please try again.';
  if (!error.response) return 'Cannot reach the server. Check your connection and try again.';
  return fallback;
}

export function getFieldErrors(error) {
  const errors = error?.response?.data?.errors;
  return errors && typeof errors === 'object' ? errors : {};
}

export const EMPTY_ADDRESS = {
  fullName: '',
  phone: '',
  street: '',
  city: '',
  state: '',
  zipCode: '',
  country: 'India',
};

export function addressFromUser(user) {
  const address = user?.address || {};
  return {
    fullName: [user?.firstName, user?.lastName].filter(Boolean).join(' '),
    phone: user?.phone || '',
    street: address.street || '',
    city: address.city || '',
    state: address.state || '',
    zipCode: address.zipCode || '',
    country: address.country || 'India',
  };
}

export function validateAddress(values) {
  const errors = {};
  const required = {
    fullName: 'Full name is required',
    phone: 'Phone number is required',
    street: 'Street address is required',
    city: 'City is required',
    state: 'State is required',
    zipCode: 'PIN / ZIP code is required',
    country: 'Country is required',
  };
  Object.entries(required).forEach(([field, message]) => {
    if (!values[field] || !String(values[field]).trim()) {
      errors[field] = message;
    }
  });
  if (values.phone && !/^[0-9+\-\s()]{7,20}$/.test(values.phone.trim())) {
    errors.phone = 'Enter a valid phone number';
  }
  if (values.zipCode && !/^[A-Za-z0-9 -]{3,12}$/.test(values.zipCode.trim())) {
    errors.zipCode = 'Enter a valid PIN / ZIP code';
  }
  return errors;
}

export function createRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
