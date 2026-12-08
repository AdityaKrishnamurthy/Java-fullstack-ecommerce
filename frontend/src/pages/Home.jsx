import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { categoriesAPI, productsAPI } from '../services/api';
import CategoryGrid from '../components/category/CategoryGrid';
import ProductCard from '../components/product/ProductCard';
import { Alert, ProductCardSkeleton } from '../components/ui';
import { formatPrice } from '../utils/format';
import { effectivePrice, isOnSale } from '../utils/product';

const PRINCIPLES = [
  {
    number: '01',
    title: 'Small batches',
    text: 'Every piece is made in short runs by makers who can still see the whole object through.',
  },
  {
    number: '02',
    title: 'Honest materials',
    text: 'Stoneware, linen, walnut, brass. Surfaces that age with use rather than hide it.',
  },
  {
    number: '03',
    title: 'Made to stay',
    text: 'We would rather sell you one lamp you keep for a decade than four you replace.',
  },
];

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [categoryResponse, featuredResponse] = await Promise.all([
        categoriesAPI.list(),
        productsAPI.featured({ size: 4 }),
      ]);
      setCategories(categoryResponse.data?.data || []);
      setFeatured(featuredResponse.data?.data?.content || []);
    } catch {
      setError('We could not load the collection just now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const heroProduct = featured[0];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="container-page grid items-center gap-12 py-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-20">
          <div className="animate-fade-up">
            <p className="eyebrow">The Stillroom collection · Vol. 04</p>
            <h1 className="display-title mt-5 max-w-xl text-balance text-ink">
              Objects that make a room feel <em className="font-normal italic text-forest-700">quieter</em>.
            </h1>
            <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ink/65 sm:text-base">
              A small, considered edit of lighting, ceramics, desk pieces and textiles for the home.
              Warm materials, useful forms, and nothing that has to shout for attention.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/products" className="btn-primary btn-lg">
                Shop the collection
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            <a href="#categories" className="btn-light btn-lg">
              Explore by category
            </a>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6 text-sm">
              <div>
                <dt className="text-ink/50">Shipping</dt>
                <dd className="mt-1 font-medium text-ink">Free over ₹500</dd>
              </div>
              <div>
                <dt className="text-ink/50">Checkout</dt>
                <dd className="mt-1 font-medium text-ink">Demo cash on delivery</dd>
              </div>
              <div>
                <dt className="text-ink/50">Collection</dt>
                <dd className="mt-1 font-medium text-ink">12 considered pieces</dd>
              </div>
            </dl>
          </div>

          <div className="relative animate-fade-in">
            <div className="relative overflow-hidden rounded-[28px] border border-line bg-paper-deep">
              <img
                src="/images/products/cove-table-lamp.svg"
                alt="Cove Table Lamp casting a warm pool of light in an arched studio niche"
                width="800"
                height="800"
                className="aspect-[5/5] w-full object-cover sm:aspect-[6/5] lg:aspect-square"
              />
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-ink/15 to-transparent" aria-hidden="true" />
            </div>
            {heroProduct && (
              <Link
                to={`/products/${heroProduct.id}`}
                className="absolute -bottom-5 left-4 right-4 flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface/95 px-5 py-4 shadow-lift backdrop-blur sm:left-6 sm:right-auto sm:w-[320px]"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/45">
                    Studio pick
                  </p>
                  <p className="mt-0.5 truncate font-display text-lg text-ink">{heroProduct.name}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium text-ink">{formatPrice(effectivePrice(heroProduct))}</p>
                  {isOnSale(heroProduct) && (
                    <p className="text-xs text-ink/40 line-through">{formatPrice(heroProduct.price)}</p>
                  )}
                </div>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="container-page mt-16 scroll-mt-28 sm:mt-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">Browse</p>
            <h2 className="mt-3 font-display text-3xl text-ink sm:text-4xl">Shop by room and ritual</h2>
          </div>
          <Link to="/products" className="link inline-flex items-center gap-1.5 self-start text-sm sm:self-auto">
            View all objects <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-8">
          {error ? (
            <Alert tone="error" title="Collection unavailable">
              <p>{error}</p>
              <button type="button" onClick={load} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
                <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
              </button>
            </Alert>
          ) : (
            <CategoryGrid categories={categories} loading={loading} />
          )}
        </div>
      </section>

      {/* Featured */}
      <section className="container-page mt-20 sm:mt-24">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-xl">
            <p className="eyebrow">Studio picks</p>
            <h2 className="mt-3 font-display text-3xl text-ink sm:text-4xl">The pieces we reach for daily</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/60">
              Four favourites from the collection — the ones that earn their place on the table, desk and bedside.
            </p>
          </div>
          <Link to="/products" className="btn-light self-start sm:self-auto">
            Shop all objects
          </Link>
        </div>

        <div className="mt-9 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {loading &&
            Array.from({ length: 4 }).map((_, index) => <ProductCardSkeleton key={index} />)}
          {!loading &&
            !error &&
            featured.map((product) => <ProductCard key={product.id} product={product} priority />)}
        </div>

        {!loading && !error && featured.length === 0 && (
          <Alert tone="info" className="mt-6">
            Featured pieces will appear here once the catalog has been seeded.
          </Alert>
        )}
      </section>

      {/* Editorial band */}
      <section className="container-page mt-20 sm:mt-28">
        <div className="grid overflow-hidden rounded-[28px] border border-line bg-surface lg:grid-cols-2">
          <div className="relative min-h-[320px]">
            <img
              src="/images/products/washed-linen-throw.svg"
              alt="Folded washed linen throws in oat and cream with a forest stripe"
              loading="lazy"
              decoding="async"
              width="800"
              height="800"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center p-8 sm:p-12">
            <p className="eyebrow">Our approach</p>
            <h2 className="mt-4 font-display text-3xl leading-tight text-ink sm:text-4xl">
              Made to be lived with, not just looked at.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink/65">
              Stillroom began as a list of things we actually wanted on our own desks and tables.
              Everything here had to pass one test: would we keep it after the novelty wore off?
            </p>
            <ol className="mt-8 space-y-6">
              {PRINCIPLES.map((principle) => (
                <li key={principle.number} className="flex gap-5">
                  <span className="mt-0.5 font-display text-lg text-clay">{principle.number}</span>
                  <div>
                    <h3 className="font-display text-lg text-ink">{principle.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink/60">{principle.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="container-page mt-20 sm:mt-24">
        <div className="relative overflow-hidden rounded-[28px] bg-forest-800 px-7 py-12 text-cream sm:px-14 sm:py-16">
          <div
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-forest-600/40 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-forest-200">
                Start with one thing
              </p>
              <h2 className="mt-4 font-display text-3xl leading-tight text-cream sm:text-4xl">
                A quieter home begins with a single good object.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-forest-100/80">
                Browse the full collection, save what you love, and check out with our demo cash-on-delivery flow.
              </p>
            </div>
            <Link
              to="/products"
              className="btn-primary btn-lg !bg-cream !text-forest-900 hover:!bg-paper active:!bg-paper-deep"
            >
              Find your first piece
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
