import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeartIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useAuthStore } from '../store/authStore';
import { useWishlistStore } from '../store/wishlistStore';
import ProductCard from '../components/product/ProductCard';
import { Button, ConfirmDialog, EmptyState, ProductCardSkeleton } from '../components/ui';

export default function Wishlist() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const items = useWishlistStore((state) => state.items);
  const loading = useWishlistStore((state) => state.isLoading);
  const initialized = useWishlistStore((state) => state.initialized);
  const fetchWishlist = useWishlistStore((state) => state.fetchWishlist);
  const clearWishlist = useWishlistStore((state) => state.clearWishlist);

  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (isAuthenticated) fetchWishlist();
  }, [isAuthenticated, fetchWishlist]);

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <p className="eyebrow">Saved for later</p>
          <h1 className="mt-3 font-display text-4xl text-ink sm:text-5xl">Wishlist</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink/60">
            Pieces you are considering, kept in one place. Move them to your bag whenever the time is right.
          </p>
        </div>
        {isAuthenticated && items.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
            <TrashIcon className="h-4 w-4" /> Clear wishlist
          </Button>
        )}
      </div>

      {!isAuthenticated ? (
        <div className="mt-10">
          <EmptyState
            icon={HeartIcon}
            title="Sign in to see your wishlist"
            description="Your saved pieces are tied to your account, so they follow you between visits and devices."
            action={
              <Link to="/login?returnTo=%2Fwishlist" className="btn-primary">
                Sign in
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-10">
          {(loading || !initialized) && (
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          )}

          {!loading && initialized && items.length === 0 && (
            <EmptyState
              icon={HeartIcon}
              title="Nothing saved yet"
              description="Tap the heart on any product to keep it here while you decide."
              action={
                <Link to="/products" className="btn-primary">
                  Browse the collection
                </Link>
              }
            />
          )}

          {!loading && items.length > 0 && (
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={async () => {
          await clearWishlist();
          setConfirmClear(false);
        }}
        title="Clear your wishlist?"
        description="Every saved piece will be removed from your wishlist. This does not affect your bag or orders."
        confirmLabel="Clear wishlist"
      />
    </div>
  );
}
