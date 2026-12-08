import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowPathIcon,
  ArrowRightIcon,
  BanknotesIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  ShoppingBagIcon,
  Squares2X2Icon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import { adminAPI } from '../../services/api';
import { Alert, Badge, EmptyState, Skeleton, StatusBadge } from '../../components/ui';
import { formatDate, formatPrice, getErrorMessage } from '../../utils/format';
import { productImage, stockLabel } from '../../utils/product';

function StatCard({ label, value, hint, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">{label}</p>
        {Icon && (
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-paper text-forest-700">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-3xl text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/50">{hint}</p>}
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsResponse, ordersResponse, productsResponse] = await Promise.all([
        adminAPI.getDashboardStats(),
        adminAPI.getOrders({ page: 0, size: 5 }),
        adminAPI.getProducts({ page: 0, size: 100 }),
      ]);
      setStats(statsResponse.data?.data || {});
      setRecentOrders(ordersResponse.data?.data?.content || []);
      const products = productsResponse.data?.data?.content || [];
      setLowStock(
        products
          .filter((product) => product.active && Number(product.stockQuantity) < 10)
          .sort((a, b) => a.stockQuantity - b.stockQuantity)
          .slice(0, 5)
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load the dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !stats) {
    return (
      <div>
        <div className="skeleton h-9 w-56" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-80 w-full rounded-2xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Studio overview</p>
          <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">Good to see you</h1>
          <p className="mt-2 text-sm text-ink/55">A live snapshot of the storefront, orders and stock.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/products/new" className="btn-primary btn-sm">
            <PlusIcon className="h-4 w-4" /> Add product
          </Link>
          <Link to="/admin/orders" className="btn-light btn-sm">
            View orders
          </Link>
        </div>
      </div>

      {error && (
        <Alert tone="error" title="Dashboard unavailable" className="mt-6">
          <p>{error}</p>
          <button type="button" onClick={load} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
            <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
          </button>
        </Alert>
      )}

      {stats && (
        <>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Recognised revenue"
              value={formatPrice(stats.totalRevenue || 0)}
              hint="Confirmed, processing, shipped and delivered orders"
              icon={BanknotesIcon}
            />
            <StatCard
              label="Orders"
              value={stats.totalOrders ?? 0}
              hint={`${stats.completedOrders ?? 0} delivered or beyond`}
              icon={ShoppingBagIcon}
            />
            <StatCard
              label="Active products"
              value={stats.activeProducts ?? 0}
              hint={`${stats.totalProducts ?? 0} product records in total`}
              icon={Squares2X2Icon}
            />
            <StatCard
              label="Customers"
              value={stats.totalUsers ?? 0}
              hint="Registered accounts"
              icon={UsersIcon}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Link
              to="/admin/orders?status=PENDING"
              className="group rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-forest-600"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Awaiting review</p>
              <p className="mt-2 font-display text-2xl text-ink">{stats.pendingOrders ?? 0} pending orders</p>
              <p className="mt-1 text-xs text-ink/50">Confirm or cancel new orders promptly.</p>
            </Link>
            <Link
              to="/admin/products"
              className="group rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-forest-600"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Inventory</p>
              <p className="mt-2 font-display text-2xl text-ink">{stats.lowStockProducts ?? 0} low stock</p>
              <p className="mt-1 text-xs text-ink/50">Active products below 10 units.</p>
            </Link>
            <Link
              to="/admin/categories"
              className="group rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-forest-600"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Catalog</p>
              <p className="mt-2 font-display text-2xl text-ink">Categories &amp; artwork</p>
              <p className="mt-1 text-xs text-ink/50">Organise the collection and its imagery.</p>
            </Link>
          </div>

          <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.9fr_1fr]">
            <section className="overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <h2 className="font-display text-xl text-ink">Recent orders</h2>
                <Link to="/admin/orders" className="link inline-flex items-center gap-1 text-xs">
                  All orders <ArrowRightIcon className="h-3 w-3" />
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={ShoppingBagIcon}
                    title="No orders yet"
                    description="New orders from the storefront will appear here."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Placed</th>
                        <th>Status</th>
                        <th className="text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map((order) => (
                        <tr key={order.id} className="transition-colors hover:bg-paper/60">
                          <td>
                            <Link
                              to={`/admin/orders/${order.id}`}
                              className="whitespace-nowrap font-medium text-forest-700 hover:underline"
                            >
                              {order.orderNumber || order.id}
                            </Link>
                          </td>
                          <td>
                            <p className="font-medium text-ink">{order.userName || 'Customer'}</p>
                            <p className="max-w-[165px] truncate text-xs text-ink/50" title={order.userEmail}>
                              {order.userEmail}
                            </p>
                          </td>
                          <td className="whitespace-nowrap text-ink/60">{formatDate(order.createdAt)}</td>
                          <td>
                            <StatusBadge status={order.status} />
                          </td>
                          <td className="whitespace-nowrap text-right font-medium text-ink">
                            {formatPrice(order.totalAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-line bg-surface">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <h2 className="font-display text-xl text-ink">Low stock</h2>
                <Link to="/admin/products" className="link inline-flex items-center gap-1 text-xs">
                  Products <ArrowRightIcon className="h-3 w-3" />
                </Link>
              </div>
              {lowStock.length === 0 ? (
                <div className="flex items-start gap-3 p-5 text-sm text-ink/60">
                  <ExclamationTriangleIcon className="mt-0.5 h-5 w-5 shrink-0 text-forest-600" aria-hidden="true" />
                  Every active product has at least 10 units in stock.
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {lowStock.map((product) => {
                    const stock = stockLabel(product.stockQuantity);
                    return (
                      <li key={product.id}>
                        <Link
                          to={`/admin/products/${product.id}/edit`}
                          className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-paper/60"
                        >
                          <img
                            src={productImage(product)}
                            alt=""
                            width="800"
                            height="800"
                            className="h-11 w-11 rounded-lg border border-line bg-paper object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ink">{product.name}</p>
                            <p className="truncate text-xs text-ink/50">{product.categoryName}</p>
                          </div>
                          <Badge tone={stock.tone === 'danger' ? 'danger' : 'warning'}>
                            {product.stockQuantity} left
                          </Badge>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
