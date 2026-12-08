import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowPathIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  PlusIcon,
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
import { formatPrice, getErrorMessage } from '../../utils/format';
import { effectivePrice, isOnSale, productImage, productToRequest } from '../../utils/product';

const PAGE_SIZE = 10;

export default function AdminProducts() {
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const active = searchParams.get('active') || '';
  const page = Math.max(0, Number(searchParams.get('page') || 0) || 0);

  const [searchInput, setSearchInput] = useState(q);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [pageInfo, setPageInfo] = useState({ number: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState('');
  const [confirm, setConfirm] = useState(null); // { product, type: 'archive' | 'relist' }
  const [working, setWorking] = useState(false);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    let mounted = true;
    adminAPI
      .getCategories()
      .then((response) => {
        if (mounted) setCategories(response.data?.data || []);
      })
      .catch(() => {
        if (mounted) setCategories([]);
      });
    return () => {
      mounted = false;
    };
  }, []);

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
      if (category) params.categoryId = category;
      if (active === 'active') params.active = true;
      if (active === 'retired') params.active = false;

      const response = await adminAPI.getProducts(params);
      const data = response.data?.data || {};
      setProducts(data.content || []);
      setPageInfo({
        number: data.number ?? page,
        totalPages: data.totalPages ?? 0,
        totalElements: data.totalElements ?? 0,
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load products.'));
    } finally {
      setLoading(false);
    }
  }, [page, q, category, active]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearch = (event) => {
    event.preventDefault();
    updateParams({ q: searchInput.trim() });
  };

  const runAction = async () => {
    if (!confirm) return;
    setWorking(true);
    setActionError('');
    const { product, type } = confirm;
    try {
      if (type === 'archive') {
        await adminAPI.archiveProduct(product.id);
        toast.success(`${product.name} removed from sale`);
      } else {
        const current = await adminAPI.getProduct(product.id);
        await adminAPI.updateProduct(product.id, productToRequest(current.data.data, { active: true }));
        toast.success(`${product.name} is back on sale`);
      }
      setConfirm(null);
      await load();
    } catch (err) {
      const message = getErrorMessage(err, 'Could not update the product.');
      setActionError(message);
      toast.error(message);
      setConfirm(null);
    } finally {
      setWorking(false);
    }
  };

  const hasFilters = Boolean(q || category || active);

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">Products</h1>
          <p className="mt-2 text-sm text-ink/55">
            Add pieces, adjust prices and stock, and retire items without losing order history.
          </p>
        </div>
        <Link to="/admin/products/new" className="btn-primary btn-sm self-start sm:self-auto">
          <PlusIcon className="h-4 w-4" /> Add product
        </Link>
      </div>

      <div className="mt-7 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr_auto]">
          <form onSubmit={handleSearch} className="relative" role="search">
            <label htmlFor="admin-product-search" className="sr-only">
              Search products
            </label>
            <MagnifyingGlassIcon
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40"
              aria-hidden="true"
            />
            <input
              id="admin-product-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name, brand or description"
              className="input pl-10"
            />
          </form>
          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(event) => updateParams({ category: event.target.value })}
          >
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by status"
            value={active}
            onChange={(event) => updateParams({ active: event.target.value })}
          >
            <option value="">All statuses</option>
            <option value="active">On sale</option>
            <option value="retired">Retired</option>
          </Select>
          <Button type="button" variant="light" onClick={handleSearch}>
            Search
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink/50">
          <span>
            {loading ? 'Loading…' : `${pageInfo.totalElements} ${pageInfo.totalElements === 1 ? 'product' : 'products'}`}
          </span>
          {hasFilters && (
            <button type="button" onClick={() => setSearchParams({}, { replace: true })} className="link text-xs">
              Clear filters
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
        <Alert tone="error" title="Could not load products" className="mt-5">
          <p>{error}</p>
          <button type="button" onClick={load} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
            <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
          </button>
        </Alert>
      )}

      {loading && !error && (
        <div className="mt-5 space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {!loading && !error && products.length === 0 && (
        <div className="mt-6">
          <EmptyState
            icon={MagnifyingGlassIcon}
            title="No products match those filters"
            description="Try a broader search or clear the filters. You can also add a new product to the catalog."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {hasFilters && (
                  <Button variant="light" onClick={() => setSearchParams({}, { replace: true })}>
                    Clear filters
                  </Button>
                )}
                <Link to="/admin/products/new" className="btn-primary">
                  <PlusIcon className="h-4 w-4" /> Add product
                </Link>
              </div>
            }
          />
        </div>
      )}

      {!loading && !error && products.length > 0 && (
        <>
          <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="overflow-x-auto">
              <table className="admin-table min-w-[820px]">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => {
                    const price = effectivePrice(product);
                    const lowStock = Number(product.stockQuantity) < 10;
                    return (
                      <tr key={product.id} className="hover:bg-paper/50">
                        <td>
                          <div className="flex items-center gap-3">
                            <img
                              src={productImage(product)}
                              alt=""
                              width="800"
                              height="800"
                              loading="lazy"
                              className="h-12 w-12 shrink-0 rounded-lg border border-line bg-paper object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-ink">{product.name}</p>
                              <p className="truncate text-xs text-ink/50">{product.brand || 'No brand'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap">{product.categoryName || '—'}</td>
                        <td className="whitespace-nowrap">
                          <span className="font-medium text-ink">{formatPrice(price)}</span>
                          {isOnSale(product) && (
                            <span className="ml-2 text-xs text-ink/40 line-through">
                              {formatPrice(product.price)}
                            </span>
                          )}
                        </td>
                        <td>
                          <Badge tone={product.stockQuantity === 0 ? 'danger' : lowStock ? 'warning' : 'neutral'}>
                            {product.stockQuantity === 0 ? 'Out of stock' : `${product.stockQuantity} in stock`}
                          </Badge>
                        </td>
                        <td>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={product.active ? 'success' : 'neutral'}>
                              {product.active ? 'On sale' : 'Retired'}
                            </Badge>
                            {product.featured && <Badge tone="clay">Featured</Badge>}
                          </div>
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              to={`/admin/products/${product.id}/edit`}
                              className="btn-light btn-sm"
                              aria-label={`Edit ${product.name}`}
                            >
                              <PencilSquareIcon className="h-4 w-4" /> Edit
                            </Link>
                            {product.active ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setConfirm({ product, type: 'archive' })}
                              >
                                Remove
                              </Button>
                            ) : (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setConfirm({ product, type: 'relist' })}
                              >
                                Relist
                              </Button>
                            )}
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
        tone={confirm?.type === 'archive' ? 'danger' : 'primary'}
        title={confirm?.type === 'archive' ? 'Remove from sale?' : 'Put back on sale?'}
        description={
          confirm?.type === 'archive'
            ? `${confirm?.product?.name} will be hidden from the storefront and can no longer be purchased. Existing orders keep their full history, and you can relist it at any time.`
            : `${confirm?.product?.name} will be visible and purchasable in the storefront again.`
        }
        confirmLabel={confirm?.type === 'archive' ? 'Remove from sale' : 'Relist product'}
        cancelLabel="Keep as is"
      />
    </div>
  );
}
