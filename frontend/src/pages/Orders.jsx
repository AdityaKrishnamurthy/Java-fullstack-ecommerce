import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowPathIcon, ArchiveBoxIcon } from '@heroicons/react/24/outline';
import { ordersAPI } from '../services/api';
import { Alert, Button, EmptyState, Pagination, StatusBadge } from '../components/ui';
import { formatDate, formatPrice, getErrorMessage } from '../utils/format';

const PAGE_SIZE = 8;

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({ number: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (nextPage = page) => {
    setLoading(true);
    setError(null);
    try {
      const response = await ordersAPI.list({ page: nextPage, size: PAGE_SIZE });
      const data = response.data?.data || {};
      setOrders(data.content || []);
      setPageInfo({
        number: data.number ?? nextPage,
        totalPages: data.totalPages ?? 0,
        totalElements: data.totalElements ?? 0,
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load your orders.'));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load(page);
  }, [load, page]);

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="max-w-2xl">
        <p className="eyebrow">Your account</p>
        <h1 className="mt-3 font-display text-4xl text-ink sm:text-5xl">Orders</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink/60">
          Track what is on its way, revisit past purchases, or cancel an order before it ships.
        </p>
      </div>

      <div className="mt-10">
        {error && (
          <Alert tone="error" title="Could not load your orders">
            <p>{error}</p>
            <button type="button" onClick={() => load(page)} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
              <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
            </button>
          </Alert>
        )}

        {loading && !error && (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="skeleton h-28 w-full rounded-2xl" />
            ))}
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <EmptyState
            icon={ArchiveBoxIcon}
            title="No orders yet"
            description="When you place your first order it will appear here with its status and delivery details."
            action={
              <Link to="/products" className="btn-primary">
                Browse the collection
              </Link>
            }
          />
        )}

        {!loading && !error && orders.length > 0 && (
          <>
            <ul className="space-y-4">
              {orders.map((order) => (
                <li key={order.id}>
                  <article className="rounded-2xl border border-line bg-surface p-5 transition-shadow hover:shadow-soft sm:p-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-lg text-ink">
                            {order.orderNumber || order.id}
                          </p>
                          <StatusBadge status={order.status} />
                        </div>
                        <p className="mt-1 text-sm text-ink/55">
                          Placed on {formatDate(order.createdAt)} · {order.items?.length || 0}{' '}
                          {order.items?.length === 1 ? 'item' : 'items'}
                        </p>

                        <div className="mt-4 flex items-center gap-2">
                          {(order.items || []).slice(0, 4).map((item) => (
                            <Link
                              key={`${order.id}-${item.productId}`}
                              to={`/products/${item.productId}`}
                              className="block h-12 w-12 overflow-hidden rounded-lg border border-line bg-paper-deep/50"
                              title={item.productName}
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
                          ))}
                          {(order.items?.length || 0) > 4 && (
                            <span className="text-xs text-ink/45">+{order.items.length - 4} more</span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-start gap-3 border-t border-line/70 pt-4 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-end lg:border-0 lg:pt-0">
                        <div className="text-left sm:text-right">
                          <p className="font-display text-2xl text-ink">{formatPrice(order.totalAmount)}</p>
                          <p className="text-xs text-ink/45">
                            {order.paymentMethod === 'COD' ? 'Cash on delivery' : `Payment: ${order.paymentStatus}`}
                          </p>
                        </div>
                        <Link to={`/orders/${order.id}`} className="btn-light btn-sm">
                          View details
                        </Link>
                      </div>
                    </div>
                  </article>
                </li>
              ))}
            </ul>

            <Pagination
              className="mt-10"
              page={pageInfo.number}
              totalPages={pageInfo.totalPages}
              onChange={(next) => {
                setPage(next);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
