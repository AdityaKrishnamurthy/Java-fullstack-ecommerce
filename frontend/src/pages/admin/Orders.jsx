import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowPathIcon,
  MagnifyingGlassIcon,
  ShoppingBagIcon,
} from '@heroicons/react/24/outline';
import { adminAPI } from '../../services/api';
import {
  Alert,
  Button,
  EmptyState,
  Pagination,
  Select,
  Skeleton,
  StatusBadge,
} from '../../components/ui';
import { formatDateTime, formatPrice, getErrorMessage } from '../../utils/format';
import { ORDER_STATUSES, humanisePaymentMethod, humaniseStatus } from '../../utils/product';

const PAGE_SIZE = 12;

export default function AdminOrders() {
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') || '';
  const status = searchParams.get('status') || '';
  const page = Math.max(0, Number(searchParams.get('page') || 0) || 0);

  const [searchInput, setSearchInput] = useState(q);
  const [orders, setOrders] = useState([]);
  const [pageInfo, setPageInfo] = useState({ number: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
      if (status) params.status = status;
      const response = await adminAPI.getOrders(params);
      const data = response.data?.data || {};
      setOrders(data.content || []);
      setPageInfo({
        number: data.number ?? page,
        totalPages: data.totalPages ?? 0,
        totalElements: data.totalElements ?? 0,
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load orders.'));
      setOrders([]);
      setPageInfo({ number: 0, totalPages: 0, totalElements: 0 });
    } finally {
      setLoading(false);
    }
  }, [page, q, status]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearch = (event) => {
    event.preventDefault();
    updateParams({ q: searchInput.trim() });
  };

  const hasFilters = Boolean(q || status);

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Fulfilment</p>
          <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">Orders</h1>
          <p className="mt-2 text-sm text-ink/55">
            Review new orders, move them through fulfilment, and keep tracking details up to date.
          </p>
        </div>
      </div>

      <div className="mt-7 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr_auto]">
          <form onSubmit={handleSearch} className="relative" role="search">
            <label htmlFor="admin-order-search" className="sr-only">
              Search orders
            </label>
            <MagnifyingGlassIcon
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40"
              aria-hidden="true"
            />
            <input
              id="admin-order-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by order number, customer name or email"
              className="input pl-10"
            />
          </form>
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(event) => updateParams({ status: event.target.value })}
          >
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((value) => (
              <option key={value} value={value}>
                {humaniseStatus(value)}
              </option>
            ))}
          </Select>
          <Button type="button" variant="light" onClick={handleSearch}>
            Search
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink/50">
          <span>
            {loading
              ? 'Loading…'
              : `${pageInfo.totalElements} ${pageInfo.totalElements === 1 ? 'order' : 'orders'}`}
          </span>
          {hasFilters && (
            <button type="button" onClick={() => setSearchParams({}, { replace: true })} className="link text-xs">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && (
        <Alert tone="error" title="Could not load orders" className="mt-5">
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

      {!loading && !error && orders.length === 0 && (
        <div className="mt-6">
          <EmptyState
            icon={ShoppingBagIcon}
            title="No orders match those filters"
            description="Try a different search term or status, or clear the filters to see every order."
            action={
              hasFilters ? (
                <Button variant="light" onClick={() => setSearchParams({}, { replace: true })}>
                  Clear filters
                </Button>
              ) : null
            }
          />
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <>
          <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="overflow-x-auto">
              <table className="admin-table min-w-[900px]">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Placed</th>
                    <th>Items</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-paper/50">
                      <td>
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="font-medium text-forest-700 hover:underline"
                        >
                          {order.orderNumber || order.id}
                        </Link>
                      </td>
                      <td>
                        <p className="font-medium text-ink">{order.userName || 'Customer'}</p>
                        <p className="text-xs text-ink/50">{order.userEmail}</p>
                      </td>
                      <td className="whitespace-nowrap text-ink/60">{formatDateTime(order.createdAt)}</td>
                      <td className="whitespace-nowrap text-ink/60">
                        {order.items?.length || 0} {order.items?.length === 1 ? 'line' : 'lines'}
                      </td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td>
                        <p className="whitespace-nowrap text-ink/70">
                          {humanisePaymentMethod(order.paymentMethod)}
                        </p>
                        <p className="text-xs text-ink/45">{humaniseStatus(order.paymentStatus)}</p>
                      </td>
                      <td className="whitespace-nowrap text-right font-medium text-ink">
                        {formatPrice(order.totalAmount)}
                      </td>
                    </tr>
                  ))}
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
    </div>
  );
}
