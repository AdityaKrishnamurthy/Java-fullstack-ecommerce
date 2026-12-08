import { forwardRef } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { humaniseStatus } from '../../utils/product';

/* ------------------------------------------------------------------ */
/* Buttons & links                                                     */
/* ------------------------------------------------------------------ */

const VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  light: 'btn-light',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}) {
  const sizeClass = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '';
  return (
    <button
      type={type}
      className={`${VARIANTS[variant] || VARIANTS.primary} ${sizeClass} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Forms                                                               */
/* ------------------------------------------------------------------ */

export const Input = forwardRef(function Input(
  { label, error, hint, id, className = '', required, ...props },
  ref
) {
  const inputId = id || props.name;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
          {required && <span className="ml-0.5 text-clay" aria-hidden="true">*</span>}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        className={`input ${error ? 'input-error' : ''}`}
        {...props}
      />
      {hint && !error && (
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-ink/50">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, hint, id, className = '', rows = 4, required, ...props },
  ref
) {
  const inputId = id || props.name;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
          {required && <span className="ml-0.5 text-clay" aria-hidden="true">*</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        className={`input min-h-[96px] resize-y ${error ? 'input-error' : ''}`}
        {...props}
      />
      {hint && !error && (
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-ink/50">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
});

export const Select = forwardRef(function Select(
  { label, error, hint, id, className = '', children, required, ...props },
  ref
) {
  const inputId = id || props.name;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
          {required && <span className="ml-0.5 text-clay" aria-hidden="true">*</span>}
        </label>
      )}
      <select
        ref={ref}
        id={inputId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        className={`input cursor-pointer pr-8 ${error ? 'input-error' : ''}`}
        {...props}
      >
        {children}
      </select>
      {hint && !error && (
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-ink/50">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
});

export function Checkbox({ label, id, className = '', ...props }) {
  const inputId = id || props.name;
  return (
    <label htmlFor={inputId} className={`flex cursor-pointer items-center gap-2.5 text-sm text-ink ${className}`}>
      <input
        id={inputId}
        type="checkbox"
        className="h-4 w-4 rounded border-line text-forest-700 accent-forest-700 focus:ring-forest-600"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Feedback                                                            */
/* ------------------------------------------------------------------ */

const ALERT_TONES = {
  error: { className: 'border-error-200 bg-error-50 text-error-800', Icon: ExclamationCircleIcon },
  success: { className: 'border-forest-200 bg-forest-50 text-forest-800', Icon: CheckCircleIcon },
  warning: { className: 'border-warning-200 bg-warning-50 text-warning-800', Icon: ExclamationTriangleIcon },
  info: { className: 'border-line bg-surface text-ink/80', Icon: InformationCircleIcon },
};

export function Alert({ tone = 'info', title, children, className = '' }) {
  const { className: toneClass, Icon } = ALERT_TONES[tone] || ALERT_TONES.info;
  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${toneClass} ${className}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={title ? 'mt-1 opacity-90' : 'opacity-90'}>{children}</div>}
      </div>
    </div>
  );
}

const BADGE_TONES = {
  neutral: 'border-line bg-paper text-ink/70',
  success: 'border-forest-200 bg-forest-50 text-forest-800',
  warning: 'border-warning-200 bg-warning-50 text-warning-800',
  danger: 'border-error-200 bg-error-50 text-error-800',
  info: 'border-forest-200 bg-surface text-forest-700',
  clay: 'border-clay/25 bg-clay/10 text-clay',
};

export function Badge({ tone = 'neutral', className = '', children }) {
  return <span className={`badge ${BADGE_TONES[tone] || BADGE_TONES.neutral} ${className}`}>{children}</span>;
}

const STATUS_TONES = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  PROCESSING: 'info',
  SHIPPED: 'clay',
  DELIVERED: 'success',
  COMPLETED: 'success',
  PAID: 'success',
  CANCELLED: 'danger',
  FAILED: 'danger',
  REFUNDED: 'neutral',
};

export function StatusBadge({ status, className = '' }) {
  const key = String(status || 'PENDING').toUpperCase();
  return (
    <Badge tone={STATUS_TONES[key] || 'neutral'} className={className}>
      {humaniseStatus(status)}
    </Badge>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <ArrowPathIcon className={`animate-spin ${className}`} aria-hidden="true" />
  );
}

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[52vh] flex-col items-center justify-center gap-3 text-ink/50" role="status">
      <Spinner className="h-7 w-7 text-forest-700" />
      <span className="text-sm">{label}…</span>
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <Skeleton className="aspect-square w-full rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-24" />
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-14 text-center ${className}`}>
      {Icon && (
        <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-paper text-forest-700">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
      <h3 className="font-display text-xl text-ink">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm leading-relaxed text-ink/60">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dialog                                                              */
/* ------------------------------------------------------------------ */

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
}) {
  return (
    <Transition show={open} as="div" className="relative z-50">
      <Transition.Child
        as="div"
        enter="duration-150 ease-out"
        enterFrom="opacity-0"
        enterTo="opacity-100"
        leave="duration-120 ease-in"
        leaveFrom="opacity-100"
        leaveTo="opacity-0"
        className="fixed inset-0 bg-ink/40 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Transition.Child
          as="div"
          enter="duration-150 ease-out"
          enterFrom="opacity-0 scale-95"
          enterTo="opacity-100 scale-100"
          leave="duration-120 ease-in"
          leaveFrom="opacity-100 scale-100"
          leaveTo="opacity-0 scale-95"
          className="w-full max-w-md"
        >
          <Dialog as="div" className="relative" onClose={loading ? () => {} : onClose}>
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-lift">
              <div className="flex items-start justify-between gap-4">
                <Dialog.Title className="font-display text-xl text-ink">{title}</Dialog.Title>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="-mr-1 -mt-1 rounded-full p-1.5 text-ink/40 transition-colors hover:bg-paper hover:text-ink disabled:opacity-40"
                  aria-label="Close dialog"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
              {description && (
                <Dialog.Description className="mt-2 text-sm leading-relaxed text-ink/65">
                  {description}
                </Dialog.Description>
              )}
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="light" onClick={onClose} disabled={loading}>
                  {cancelLabel}
                </Button>
                <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
                  {confirmLabel}
                </Button>
              </div>
            </div>
          </Dialog>
        </Transition.Child>
      </div>
    </Transition>
  );
}

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

export function Pagination({ page = 0, totalPages = 0, onChange, className = '' }) {
  if (totalPages <= 1) return null;
  const pages = [];
  const start = Math.max(0, Math.min(page - 2, totalPages - 5));
  const end = Math.min(totalPages, start + 5);
  for (let i = start; i < end; i += 1) pages.push(i);

  return (
    <nav className={`flex items-center justify-center gap-1.5 ${className}`} aria-label="Pagination">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 0}
        className="btn-light btn-sm"
      >
        Previous
      </button>
      {pages.map((index) => (
        <button
          key={index}
          type="button"
          onClick={() => onChange(index)}
          aria-current={index === page ? 'page' : undefined}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium transition-colors ${
            index === page
              ? 'bg-forest-700 text-cream'
              : 'border border-line bg-surface text-ink/70 hover:border-forest-600 hover:text-forest-800'
          }`}
        >
          {index + 1}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages - 1}
        className="btn-light btn-sm"
      >
        Next
      </button>
    </nav>
  );
}
