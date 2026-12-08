import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { HeartIcon, PlusIcon } from '@heroicons/react/24/outline';
import { HeartIcon as HeartSolidIcon } from '@heroicons/react/24/solid';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { useWishlistStore } from '../../store/wishlistStore';
import { formatPrice } from '../../utils/format';
import { discountPercent, effectivePrice, isOnSale, productImage, stockLabel } from '../../utils/product';
import { Badge } from '../ui';

export default function ProductCard({ product, priority = false }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const addToCart = useCartStore((state) => state.addToCart);
  const cartLoading = useCartStore((state) => state.isLoading);
  const wishlistItems = useWishlistStore((state) => state.items);
  const addToWishlist = useWishlistStore((state) => state.addToWishlist);
  const removeFromWishlist = useWishlistStore((state) => state.removeFromWishlist);

  const saved = wishlistItems.some((item) => item.id === product.id);
  const price = effectivePrice(product);
  const onSale = isOnSale(product);
  const percent = discountPercent(product);
  const stock = stockLabel(product.stockQuantity);
  const soldOut = Number(product.stockQuantity ?? 0) <= 0;

  const handleAdd = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isAuthenticated) {
      toast('Sign in to start a bag');
      return;
    }
    await addToCart(product.id, 1);
  };

  const handleWishlist = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isAuthenticated) {
      toast('Sign in to save favourites');
      return;
    }
    if (saved) {
      await removeFromWishlist(product.id);
    } else {
      await addToWishlist(product);
    }
  };

  return (
    <article className="group relative flex flex-col">
      <Link
        to={`/products/${product.id}`}
        className="relative block overflow-hidden rounded-2xl border border-line bg-paper-deep/50"
        aria-label={product.name}
      >
        <div className="aspect-square w-full">
          <img
            src={productImage(product)}
            alt={product.name}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            width="800"
            height="800"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
          />
        </div>
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {onSale && percent > 0 && <Badge tone="clay">Save {percent}%</Badge>}
          {product.featured && !onSale && <Badge tone="info">Studio pick</Badge>}
        </div>
      </Link>

      <button
        type="button"
        onClick={handleWishlist}
        aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
        aria-pressed={saved}
        className={`absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition-colors ${
          saved
            ? 'border-clay/30 bg-surface text-clay'
            : 'border-line/80 bg-surface/90 text-ink/60 hover:border-forest-600 hover:text-forest-800'
        }`}
      >
        {saved ? <HeartSolidIcon className="h-[18px] w-[18px]" /> : <HeartIcon className="h-[18px] w-[18px]" />}
      </button>

      <div className="mt-4 flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/45">
            {product.categoryName || product.brand || 'Stillroom'}
          </span>
          {product.reviewCount > 0 && (
            <span className="text-xs text-ink/45" aria-label={`Rated ${Number(product.averageRating).toFixed(1)} out of 5`}>
              ★ {Number(product.averageRating).toFixed(1)}
            </span>
          )}
        </div>
        <h3 className="mt-1 font-display text-[19px] leading-snug text-ink">
          <Link to={`/products/${product.id}`} className="transition-colors hover:text-forest-800">
            {product.name}
          </Link>
        </h3>

        <div className="mt-3 flex items-end justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[15px] font-medium text-ink">{formatPrice(price)}</span>
            {onSale && (
              <span className="text-xs text-ink/40 line-through">{formatPrice(product.price)}</span>
            )}
            {stock.tone === 'warning' && <span className="w-full text-[11px] text-warning-700">{stock.text}</span>}
            {soldOut && <span className="w-full text-[11px] text-error-600">Out of stock</span>}
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={soldOut || cartLoading}
            aria-label={`Add ${product.name} to bag`}
            title={soldOut ? 'Out of stock' : 'Add to bag'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink/70 transition-colors hover:border-forest-700 hover:bg-forest-700 hover:text-cream disabled:cursor-not-allowed disabled:opacity-40"
          >
            <PlusIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
