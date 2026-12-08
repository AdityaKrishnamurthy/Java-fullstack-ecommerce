import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowPathIcon,
  MagnifyingGlassIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import { adminAPI } from '../../services/api';
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Pagination,
  Select,
  Skeleton,
} from '../../components/ui';
import { formatDate, getErrorMessage } from '../../utils/format';
import { useAuthStore } from '../../store/authStore';

const PAGE_SIZE = 12;

export default function AdminUsers() {
  const currentUser = useAuthStore((state) => state.user);
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') || '';
  const page = Math.max(0, Number(searchParams.get('page') || 0) || 0);

  const [searchInput, setSearchInput] = useState(q);
  const [users, setUsers] = useState([]);
  const [pageInfo, setPageInfo] = useState({ number: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState('');
  const [confirm, setConfirm] = useState(null); // { user, type: 'deactivate' | 'activate' | 'promote' | 'demote' }
  const [working, setWorking] = useState(false);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  const updateParams = useCallback(
    (changes, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(changes).forEach(([key, value]) => {
        if (value === '' || value === null || value === undefined) next.delete(key);
        else next.set(key, String(value));
      });
      if (resetPage) next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, size: PAGE_SIZE };
      if (q.trim()) params.q = q.trim();
      const response = await adminAPI.getUsers(params);
      const data = response.data?.data || {};
      setUsers(data.content || []);
      setPageInfo({
        number: data.number ?? page,
        totalPages: data.totalPages ?? 0,
        totalElements: data.totalElements ?? 0,
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  }, [page, q]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearch = (event) => {
    event.preventDefault();
    updateParams({ q: searchInput.trim() });
  };

  const isAdmin = (user) => (user.roles || []).includes('ADMIN') || user.role === 'ADMIN';

  const runAction = async () => {
    if (!confirm) return;
    const { user, type } = confirm;
    setWorking(true);
    setActionError('');
    try {
      if (type === 'deactivate' || type === 'activate') {
        await adminAPI.toggleUserStatus(user.id);
        toast.success(
          type === 'deactivate'
            ? `${user.firstName || user.email} can no longer sign in`
            : `${user.firstName || user.email} can sign in again`
        );
      } else {
        const role = type === 'promote' ? 'ADMIN' : 'USER';
        await adminAPI.updateUserRole(user.id, role);
        toast.success(
          role === 'ADMIN'
            ? `${user.firstName || user.email} is now a studio admin`
            : `${user.firstName || user.email} is now a customer`
        );
      }
      setConfirm(null);
      await load();
    } catch (err) {
      const message = getErrorMessage(err, 'Could not update this user.');
      setActionError(message);
      toast.error(message);
      setConfirm(null);
      await load();
    } finally {
      setWorking(false);
    }
  };

  const confirmCopy = (() => {
    if (!confirm) return { title: '', description: '', confirmLabel: '' };
    const name = `${confirm.user.firstName || ''} ${confirm.user.lastName || ''}`.trim() || confirm.user.email;
    switch (confirm.type) {
      case 'deactivate':
        return {
          title: 'Deactivate this account?',
          description: `${name} will be signed out and blocked from signing in again. Their existing orders are kept.`,
          confirmLabel: 'Deactivate account',
        };
      case 'activate':
        return {
          title: 'Reactivate this account?',
          description: `${name} will be able to sign in and use the storefront again.`,
          confirmLabel: 'Reactivate account',
        };
      case 'promote':
        return {
          title: 'Grant studio admin access?',
          description: `${name} will be able to manage products, categories, orders and customers. Only grant this to people you trust.`,
          confirmLabel: 'Make admin',
        };
      default:
        return {
          title: 'Remove admin access?',
          description: `${name} will lose access to the admin area and return to a standard customer account.`,
          confirmLabel: 'Make customer',
        };
    }
  })();

  return (
    <div>
      <div>
        <p className="eyebrow">People</p>
        <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">Customers</h1>
        <p className="mt-2 text-sm text-ink/55">
          Search accounts, manage access and grant admin rights when needed.
        </p>
      </div>

      <div className="mt-7 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row" role="search">
          <div className="relative flex-1">
            <label htmlFor="admin-user-search" className="sr-only">
              Search customers
            </label>
            <MagnifyingGlassIcon
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40"
              aria-hidden="true"
            />
            <input
              id="admin-user-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name or email"
              className="input pl-10"
            />
          </div>
          <Button type="submit" variant="light">
            Search
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink/50">
          <span>
            {loading
              ? 'Loading…'
              : `${pageInfo.totalElements} ${pageInfo.totalElements === 1 ? 'account' : 'accounts'}`}
          </span>
          {q && (
            <button type="button" onClick={() => setSearchParams({}, { replace: true })} className="link text-xs">
              Clear search
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <Alert tone="error" title="Action failed" className="mt-5">
          {actionError}
        </Alert>
      )}

      {error && (
        <Alert tone="error" title="Could not load customers" className="mt-5">
          <p>{error}</p>
          <button type="button" onClick={load} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
            <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
          </button>
        </Alert>
      )}

      {loading && !error && (
        <div className="mt-5 space-y-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {!loading && !error && users.length === 0 && (
        <div className="mt-6">
          <EmptyState
            icon={UsersIcon}
            title="No accounts match that search"
            description="Try a different name or email address, or clear the search to see everyone."
            action={
              q ? (
                <Button variant="light" onClick={() => setSearchParams({}, { replace: true })}>
                  Clear search
                </Button>
              ) : null
            }
          />
        </div>
      )}

      {!loading && !error && users.length > 0 && (
        <>
          <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="overflow-x-auto">
              <table className="admin-table min-w-[880px]">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Phone</th>
                    <th>Joined</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => {
                    const admin = isAdmin(user);
                    const self = user.id === currentUser?.id;
                    return (
                      <tr key={user.id} className="hover:bg-paper/50">
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper font-display text-base text-forest-800">
                              {(user.firstName || user.email || '?').charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <p className="font-medium text-ink">
                                {[user.firstName, user.lastName].filter(Boolean).join(' ') || 'Unnamed customer'}
                                {self && <span className="ml-1.5 text-xs font-normal text-ink/45">(you)</span>}
                              </p>
                              <p className="truncate text-xs text-ink/50">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap text-ink/60">{user.phone || '—'}</td>
                        <td className="whitespace-nowrap text-ink/60">{formatDate(user.createdAt)}</td>
                        <td>
                          <Badge tone={admin ? 'clay' : 'neutral'}>{admin ? 'Studio admin' : 'Customer'}</Badge>
                        </td>
                        <td>
                          <Badge tone={user.active ? 'success' : 'danger'}>
                            {user.active ? 'Active' : 'Deactivated'}
                          </Badge>
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="light"
                              size="sm"
                              disabled={self}
                              title={self ? 'You cannot change your own role' : undefined}
                              onClick={() => setConfirm({ user, type: admin ? 'demote' : 'promote' })}
                            >
                              {admin ? 'Make customer' : 'Make admin'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={self}
                              title={self ? 'You cannot deactivate your own account' : undefined}
                              onClick={() =>
                                setConfirm({ user, type: user.active ? 'deactivate' : 'activate' })
                              }
                            >
                              {user.active ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            className="mt-8"
            page={pageInfo.number}
            totalPages={pageInfo.totalPages}
            onChange={(next) => updateParams({ page: next === 0 ? '' : next }, { resetPage: false })}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={runAction}
        loading={working}
        tone={confirm ? ['deactivate', 'demote'].includes(confirm.type) ? 'danger' : 'primary' : 'primary'}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirmLabel={confirmCopy.confirmLabel}
        cancelLabel="Cancel"
      />
    </div>
  );
}
