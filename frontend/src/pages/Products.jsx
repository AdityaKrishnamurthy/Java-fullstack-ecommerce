import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowPathIcon,
  AdjustmentsHorizontalIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { categoriesAPI, productsAPI } from '../services/api';
import ProductCard from '../components/product/ProductCard';
import {
  Alert,
  Button,
  EmptyState,
  Pagination,
  ProductCardSkeleton,
  Select,
} from '../components/ui';
import { getErrorMessage } from '../utils/format';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
  { value: 'name-asc', label: 'Name: A to Z' },
];

const PRICE_BANDS = [
  { value: 'under-1000', label: 'Under ₹1,000', min: '', max: '1000' },
  { value: '1000-2500', label: '₹1,000 – ₹2,500', min: '1000', max: '2500' },
  { value: '2500-4000', label: '₹2,500 – ₹4,000', min: '2500', max: '4000' },
  { value: 'over-4000', label: 'Over ₹4,000', min: '4000', max: '' },
];

const PAGE_SIZE = 9;

function sortToParams(value) {
  switch (value) {
    case 'price-asc':
      return { sortBy: 'price', sortDir: 'asc' };
    case 'price-desc':
      return { sortBy: 'price', sortDir: 'desc' };
    case 'rating':
      return { sortBy: 'averageRating', sortDir: 'desc' };
    case 'name-asc':
      return { sortBy: 'name', sortDir: 'asc' };
    default:
      return { sortBy: 'createdAt', sortDir: 'desc' };
  }
}

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [pageInfo, setPageInfo] = useState({ number: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const query = searchParams.get('q') || '';
  const categoryId = searchParams.get('category') || '';
  const bandValue = searchParams.get('price') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Math.max(0, Number(searchParams.get('page') || 0) || 0);

  const activeBand = useMemo(
    () => PRICE_BANDS.find((band) => band.value === bandValue) || null,
    [bandValue]
  );

  const [searchInput, setSearchInput] = useState(query);
  useEffect(() => {
    setSearchInput(query);
  }, [query]);

  useEffect(() => {
    let active = true;
    categoriesAPI
      .list()
      .then((response) => {
        if (active) setCategories(response.data?.data || []);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateParams = useCallback(
    (changes, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(changes).forEach(([key, value]) => {
        if (value === '' || value === null || value === undefined) {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      });
      if (resetPage) next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        size: PAGE_SIZE,
        ...sortToParams(sort),
      };
      if (query.trim()) params.q = query.trim();
      if (categoryId) params.categoryId = categoryId;
      if (activeBand?.min) params.minPrice = activeBand.min;
      if (activeBand?.max) params.maxPrice = activeBand.max;

      const response = await productsAPI.list(params);
      const data = response.data?.data || {};
      setProducts(data.content || []);
      setPageInfo({
        number: data.number ?? page,
        totalPages: data.totalPages ?? 0,
        totalElements: data.totalElements ?? 0,
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load products. Please try again.'));
      setProducts([]);
      setPageInfo({ number: 0, totalPages: 0, totalElements: 0 });
    } finally {
      setLoading(false);
    }
  }, [page, query, categoryId, activeBand, sort]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    updateParams({ q: searchInput.trim() });
  };

  const clearFilters = () => setSearchParams({}, { replace: true });
  const hasFilters = Boolean(query || categoryId || bandValue || sort !== 'newest');

  const activeCategory = categories.find((category) => category.id === categoryId);

  const filterPanel = (
    <div className="space-y-8">
      <div>
        <h3 className="eyebrow text-[10px]">Search</h3>
        <form onSubmit={handleSearchSubmit} className="relative mt-3">
          <label htmlFor="catalog-search" className="sr-only">
            Search products
          </label>
          <MagnifyingGlassIcon
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40"
            aria-hidden="true"
          />
          <input
            id="catalog-search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Lamp, mug, linen…"
            className="input pl-10"
          />
        </form>
      </div>

      <div>
        <h3 className="eyebrow text-[10px]">Category</h3>
        <div className="mt-3 space-y-1.5">
          <button
            type="button"
            onClick={() => updateParams({ category: '' })}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
              !categoryId ? 'bg-forest-700 text-cream' : 'text-ink/70 hover:bg-paper'
            }`}
          >
            All objects
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => updateParams({ category: category.id })}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                categoryId === category.id ? 'bg-forest-700 text-cream' : 'text-ink/70 hover:bg-paper'
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="eyebrow text-[10px]">Price</h3>
        <div className="mt-3 space-y-1.5">
          {PRICE_BANDS.map((band) => (
            <button
              key={band.value}
              type="button"
              onClick={() => updateParams({ price: bandValue === band.value ? '' : band.value })}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                bandValue === band.value ? 'bg-forest-700 text-cream' : 'text-ink/70 hover:bg-paper'
              }`}
            >
              {band.label}
            </button>
          ))}
        </div>
      </div>

      {hasFilters && (
        <button type="button" onClick={clearFilters} className="link text-sm">
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="container-page py-10 sm:py-14">
      <header className="max-w-2xl">
        <p className="eyebrow">The collection</p>
        <h1 className="mt-3 font-display text-4xl text-ink sm:text-5xl">
          {activeCategory ? activeCategory.name : 'All objects'}
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink/60">
          {activeCategory?.description ||
            'Lighting, ceramics, desk pieces and textiles — each chosen for daily use and quiet looks.'}
        </p>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[230px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-32">{filterPanel}</div>
        </aside>

        <div>
          <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFiltersOpen((open) => !open)}
                className="btn-light btn-sm lg:hidden"
                aria-expanded={filtersOpen}
              >
                <AdjustmentsHorizontalIcon className="h-4 w-4" />
                Filters
              </button>
              <p className="text-sm text-ink/55" aria-live="polite">
                {loading
                  ? 'Loading objects…'
                  : `${pageInfo.totalElements} ${pageInfo.totalElements === 1 ? 'object' : 'objects'}${
                      query ? ` matching “${query}”` : ''
                    }`}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="sort" className="text-xs text-ink/50">
                Sort by
              </label>
              <Select
                id="sort"
                value={sort}
                onChange={(event) => updateParams({ sort: event.target.value === 'newest' ? '' : event.target.value })}
                className="w-48"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {filtersOpen && (
            <div className="mt-5 rounded-2xl border border-line bg-surface p-5 lg:hidden">
              <div className="mb-4 flex items-center justify-between">
                <p className="font-display text-lg text-ink">Refine</p>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink/50 hover:bg-paper"
                  aria-label="Close filters"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
              {filterPanel}
              <Button className="mt-6 w-full" onClick={() => setFiltersOpen(false)}>
                Show results
              </Button>
            </div>
          )}

          {hasFilters && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {query && (
                <button
                  type="button"
                  onClick={() => updateParams({ q: '' })}
                  className="chip hover:border-forest-600"
                >
                  Search: {query} <XMarkIcon className="h-3.5 w-3.5" />
                </button>
              )}
              {activeCategory && (
                <button
                  type="button"
                  onClick={() => updateParams({ category: '' })}
                  className="chip hover:border-forest-600"
                >
                  {activeCategory.name} <XMarkIcon className="h-3.5 w-3.5" />
                </button>
              )}
              {activeBand && (
                <button
                  type="button"
                  onClick={() => updateParams({ price: '' })}
                  className="chip hover:border-forest-600"
                >
                  {activeBand.label} <XMarkIcon className="h-3.5 w-3.5" />
                </button>
              )}
              {sort !== 'newest' && (
                <button
                  type="button"
                  onClick={() => updateParams({ sort: '' })}
                  className="chip hover:border-forest-600"
                >
                  {SORT_OPTIONS.find((option) => option.value === sort)?.label}
                  <XMarkIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="mt-8">
            {error && (
              <Alert tone="error" title="Could not load the collection">
                <p>{error}</p>
                <button type="button" onClick={loadProducts} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
                  <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
                </button>
              </Alert>
            )}

            {loading && !error && (
              <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <ProductCardSkeleton key={index} />
                ))}
              </div>
            )}

            {!loading && !error && products.length === 0 && (
              <EmptyState
                icon={MagnifyingGlassIcon}
                title="No objects match those filters"
                description="Try a different search term, widen the price range, or clear the filters to see the whole collection."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear all filters
                  </Button>
                }
              />
            )}

            {!loading && !error && products.length > 0 && (
              <>
                <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                  {products.map((product, index) => (
                    <ProductCard key={product.id} product={product} priority={index < 3} />
                  ))}
                </div>
                <Pagination
                  className="mt-12"
                  page={pageInfo.number}
                  totalPages={pageInfo.totalPages}
                  onChange={(nextPage) => {
                    updateParams({ page: nextPage === 0 ? '' : nextPage }, { resetPage: false });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
