import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeftIcon,
  CheckBadgeIcon,
  HeartIcon,
  MinusIcon,
  PlusIcon,
  TruckIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { HeartIcon as HeartSolidIcon } from '@heroicons/react/24/solid';
import { productsAPI, reviewsAPI } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { useWishlistStore } from '../store/wishlistStore';
import ProductCard from '../components/product/ProductCard';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  PageLoader,
  ProductCardSkeleton,
  Textarea,
} from '../components/ui';
import { formatDate, formatPrice, getErrorMessage } from '../utils/format';
import {
  discountPercent,
  effectivePrice,
  isOnSale,
  productImage,
  stockLabel,
} from '../utils/product';

const SPEC_ROWS = [
  ['material', 'Material'],
  ['dimensions', 'Dimensions'],
  ['weight', 'Weight'],
  ['color', 'Colour'],
  ['warranty', 'Warranty'],
];

function StarPicker({ value, onChange }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          onClick={() => onChange(star)}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-lg transition-colors ${
            star <= value ? 'bg-clay/10 text-clay' : 'text-ink/25 hover:bg-paper hover:text-ink/50'
          }`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export default function ProductDetails() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const addToCart = useCartStore((state) => state.addToCart);
  const cartLoading = useCartStore((state) => state.isLoading);
  const wishlistItems = useWishlistStore((state) => state.items);
  const addToWishlist = useWishlistStore((state) => state.addToWishlist);
  const removeFromWishlist = useWishlistStore((state) => state.removeFromWishlist);

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [reviewError, setReviewError] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const response = await productsAPI.getById(id);
      const found = response.data?.data;
      setProduct(found);
      setQuantity(1);

      if (found?.categoryId) {
        productsAPI
          .list({ categoryId: found.categoryId, size: 5, sortBy: 'createdAt', sortDir: 'desc' })
          .then((relatedResponse) => {
            const items = relatedResponse.data?.data?.content || [];
            setRelated(items.filter((item) => item.id !== found.id).slice(0, 4));
          })
          .catch(() => setRelated([]));
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setNotFound(true);
      } else {
        setError(getErrorMessage(err, 'Could not load this product.'));
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);
    try {
      const response = await reviewsAPI.getByProduct(id, { size: 20 });
      setReviews(response.data?.data?.content || []);
    } catch {
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    loadReviews();
  }, [load, loadReviews]);

  if (loading) return <PageLoader label="Opening product" />;

  if (notFound) {
    return (
      <div className="container-page py-20">
        <EmptyState
          title="This piece is no longer on the shelf"
          description="It may have been retired from the collection. Explore the rest of the studio edit instead."
          action={
            <Link to="/products" className="btn-primary">
              Browse the collection
            </Link>
          }
        />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container-page py-20">
        <Alert tone="error" title="Product unavailable">
          <p>{error || 'Something went wrong while loading this product.'}</p>
          <button type="button" onClick={load} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
            <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
          </button>
        </Alert>
      </div>
    );
  }

  const price = effectivePrice(product);
  const onSale = isOnSale(product);
  const percent = discountPercent(product);
  const stock = stockLabel(product.stockQuantity);
  const stockCount = Number(product.stockQuantity ?? 0);
  const soldOut = stockCount <= 0;
  const maxQty = Math.max(1, Math.min(stockCount || 1, 10));
  const saved = wishlistItems.some((item) => item.id === product.id);
  const specs = product.specs || {};

  const handleAdd = async () => {
    if (!isAuthenticated) {
      const returnTo = encodeURIComponent(location.pathname + location.search);
      navigate(`/login?returnTo=${returnTo}`);
      return;
    }
    setAdding(true);
    const result = await addToCart(product.id, quantity);
    setAdding(false);
    if (result.success) {
      setQuantity(1);
    }
  };

  const handleWishlist = async () => {
    if (!isAuthenticated) {
      const returnTo = encodeURIComponent(location.pathname + location.search);
      navigate(`/login?returnTo=${returnTo}`);
      return;
    }
    if (saved) {
      await removeFromWishlist(product.id);
    } else {
      await addToWishlist(product);
    }
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!reviewForm.comment.trim()) {
      setReviewError('Please write a few words about the product.');
      return;
    }
    setReviewError('');
    setReviewSubmitting(true);
    try {
      await reviewsAPI.create({
        productId: product.id,
        rating: reviewForm.rating,
        title: reviewForm.title.trim(),
        comment: reviewForm.comment.trim(),
      });
      toast.success('Thank you — your review is live');
      setReviewForm({ rating: 5, title: '', comment: '' });
      await Promise.all([loadReviews(), load()]);
    } catch (err) {
      setReviewError(getErrorMessage(err, 'Could not submit your review.'));
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div className="container-page py-8 sm:py-12">
      <Link
        to="/products"
        className="inline-flex items-center gap-2 text-sm text-ink/55 transition-colors hover:text-forest-800"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to the collection
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div>
          <div className="overflow-hidden rounded-[28px] border border-line bg-paper-deep/50">
            <img
              src={productImage(product)}
              alt={product.name}
              width="800"
              height="800"
              className="aspect-square w-full object-cover"
            />
          </div>
          {product.tags?.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {product.tags.slice(0, 6).map((tag) => (
                <Link key={tag} to={`/products?q=${encodeURIComponent(tag)}`} className="chip hover:border-forest-600">
                  {tag}
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:pt-2">
          <div className="flex flex-wrap items-center gap-2">
            {product.categoryId ? (
              <Link to={`/products?category=${product.categoryId}`} className="eyebrow">
                {product.categoryName || 'Collection'}
              </Link>
            ) : (
              <span className="eyebrow">{product.categoryName || 'Collection'}</span>
            )}
            {onSale && percent > 0 && <Badge tone="clay">Save {percent}%</Badge>}
            {product.featured && <Badge tone="info">Studio pick</Badge>}
          </div>

          <h1 className="mt-3 font-display text-4xl leading-tight text-ink sm:text-5xl">{product.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink/55">
            {product.brand && <span>by {product.brand}</span>}
            {product.reviewCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <span className="text-clay" aria-hidden="true">★</span>
                {Number(product.averageRating).toFixed(1)}
                <span className="text-ink/40">({product.reviewCount} reviews)</span>
              </span>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <span className="font-display text-3xl text-ink">{formatPrice(price)}</span>
            {onSale && (
              <>
                <span className="text-base text-ink/40 line-through">{formatPrice(product.price)}</span>
                <span className="text-sm font-medium text-clay">
                  You save {formatPrice(Number(product.price) - Number(product.discountPrice))}
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-ink/45">Inclusive of all taxes · Shipping calculated at checkout</p>

          {product.description && (
            <p className="mt-6 text-[15px] leading-relaxed text-ink/70">{product.description}</p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {soldOut ? (
              <Badge tone="danger">Out of stock</Badge>
            ) : (
              <Badge tone={stock.tone === 'success' ? 'success' : stock.tone === 'warning' ? 'warning' : 'neutral'}>
                {stock.text}
              </Badge>
            )}
            {!soldOut && stockCount < 10 && (
              <span className="text-xs text-ink/50">Small batch — restocks take a few weeks.</span>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="inline-flex h-12 items-center rounded-full border border-line bg-surface">
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                disabled={quantity <= 1 || soldOut}
                className="inline-flex h-12 w-12 items-center justify-center rounded-l-full text-ink/65 transition-colors hover:bg-paper disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                <MinusIcon className="h-4 w-4" />
              </button>
              <span className="w-8 text-center text-sm font-medium" aria-live="polite">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))}
                disabled={quantity >= maxQty || soldOut}
                className="inline-flex h-12 w-12 items-center justify-center rounded-r-full text-ink/65 transition-colors hover:bg-paper disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <PlusIcon className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="lg"
              className="h-12 flex-1 !px-7"
              onClick={handleAdd}
              loading={adding}
              disabled={soldOut || cartLoading}
            >
              {soldOut ? 'Currently out of stock' : `Add to bag · ${formatPrice(price * quantity)}`}
            </Button>

            <button
              type="button"
              onClick={handleWishlist}
              aria-pressed={saved}
              aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-colors ${
                saved
                  ? 'border-clay/30 bg-clay/10 text-clay'
                  : 'border-line bg-surface text-ink/60 hover:border-forest-600 hover:text-forest-800'
              }`}
            >
              {saved ? <HeartSolidIcon className="h-5 w-5" /> : <HeartIcon className="h-5 w-5" />}
            </button>
          </div>

          <div className="mt-8 space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm">
            <div className="flex items-start gap-3">
              <TruckIcon className="mt-0.5 h-5 w-5 shrink-0 text-forest-700" aria-hidden="true" />
              <p className="text-ink/65">
                Free shipping on orders over ₹500, otherwise a flat ₹50.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <CheckBadgeIcon className="mt-0.5 h-5 w-5 shrink-0 text-forest-700" aria-hidden="true" />
              <p className="text-ink/65">
                Demo checkout: pay by cash on delivery. No payment details are collected.
              </p>
            </div>
          </div>

          {SPEC_ROWS.some(([key]) => specs[key]) && (
            <div className="mt-8">
              <h2 className="eyebrow text-[10px]">Details</h2>
              <dl className="mt-3 divide-y divide-line/70 border-y border-line text-sm">
                {SPEC_ROWS.filter(([key]) => specs[key]).map(([key, label]) => (
                  <div key={key} className="grid grid-cols-[110px_1fr] gap-4 py-3">
                    <dt className="text-ink/50">{label}</dt>
                    <dd className="text-ink/80">{specs[key]}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-20 grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16" aria-labelledby="reviews-heading">
        <div>
          <p className="eyebrow">From the people who use it</p>
          <h2 id="reviews-heading" className="mt-3 font-display text-3xl text-ink">
            Reviews
          </h2>
          {product.reviewCount > 0 && (
            <p className="mt-2 text-sm text-ink/55">
              {Number(product.averageRating).toFixed(1)} average from {product.reviewCount}{' '}
              {product.reviewCount === 1 ? 'review' : 'reviews'}
            </p>
          )}

          {isAuthenticated ? (
            <form onSubmit={handleReviewSubmit} className="mt-7 space-y-4 rounded-2xl border border-line bg-surface p-5">
              <h3 className="font-display text-xl text-ink">Share your thoughts</h3>
              <div>
                <span className="label">Your rating</span>
                <StarPicker
                  value={reviewForm.rating}
                  onChange={(rating) => setReviewForm((form) => ({ ...form, rating }))}
                />
              </div>
              <div>
                <label htmlFor="review-title" className="label">
                  Headline <span className="font-normal text-ink/40">(optional)</span>
                </label>
                <input
                  id="review-title"
                  type="text"
                  maxLength={120}
                  value={reviewForm.title}
                  onChange={(event) => setReviewForm((form) => ({ ...form, title: event.target.value }))}
                  placeholder="Sums it up in a few words"
                  className="input"
                />
              </div>
              <Textarea
                id="review-comment"
                name="comment"
                label="Your review"
                required
                rows={4}
                maxLength={2000}
                value={reviewForm.comment}
                onChange={(event) => setReviewForm((form) => ({ ...form, comment: event.target.value }))}
                placeholder="How does it feel, how do you use it?"
                error={reviewError}
              />
              <Button type="submit" loading={reviewSubmitting}>
                Submit review
              </Button>
            </form>
          ) : (
            <div className="mt-7 rounded-2xl border border-line bg-surface p-5 text-sm text-ink/65">
              <p>Bought this piece? Sign in to leave a review.</p>
              <Link
                to={`/login?returnTo=${encodeURIComponent(`/products/${product.id}`)}`}
                className="btn-primary btn-sm mt-4"
              >
                Sign in
              </Link>
            </div>
          )}
        </div>

        <div>
          {reviewsLoading && (
            <div className="space-y-4">
              {Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="skeleton h-28 w-full rounded-2xl" />
              ))}
            </div>
          )}

          {!reviewsLoading && reviews.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink/55">
              No reviews yet. Be the first to share how this piece lives in your home.
            </div>
          )}

          {!reviewsLoading && reviews.length > 0 && (
            <ul className="space-y-4">
              {reviews.map((review) => (
                <li key={review.id} className="rounded-2xl border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-clay" aria-label={`${review.rating} out of 5 stars`}>
                        {'★'.repeat(review.rating)}
                        <span className="text-ink/20">{'★'.repeat(5 - review.rating)}</span>
                      </span>
                      {review.verified && <Badge tone="success">Verified buyer</Badge>}
                    </div>
                    <span className="text-xs text-ink/45">{formatDate(review.createdAt)}</span>
                  </div>
                  {review.title && <h4 className="mt-3 font-display text-lg text-ink">{review.title}</h4>}
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/70">{review.comment}</p>
                  <p className="mt-3 text-xs text-ink/45">— {review.userName || 'A customer'}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Related */}
      {(related.length > 0 || loading) && (
        <section className="mt-20">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Goes well with</p>
              <h2 className="mt-3 font-display text-3xl text-ink">More from {product.categoryName || 'the collection'}</h2>
            </div>
          </div>
          <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {related.length === 0
              ? Array.from({ length: 4 }).map((_, index) => <ProductCardSkeleton key={index} />)
              : related.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}
    </div>
  );
}
