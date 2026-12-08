import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { useWishlistStore } from '../../store/wishlistStore';

export default function StoreLayout() {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const token = useAuthStore((state) => state.token);

  const cartInitialized = useCartStore((state) => state.initialized);
  const fetchCart = useCartStore((state) => state.fetchCart);
  const wishlistInitialized = useWishlistStore((state) => state.initialized);
  const fetchWishlist = useWishlistStore((state) => state.fetchWishlist);

  // Restore the signed-in user's bag and wishlist from the server once per session.
  useEffect(() => {
    if (!isAuthenticated || !token) return;
    if (!cartInitialized) fetchCart();
    if (!wishlistInitialized) fetchWishlist();
  }, [isAuthenticated, token, cartInitialized, fetchCart, wishlistInitialized, fetchWishlist]);

  // Reset scroll on navigation, but let the browser restore position on back/forward.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-forest-700 focus:px-4 focus:py-2 focus:text-sm focus:text-cream"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
