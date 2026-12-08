import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Dialog, Menu } from '@headlessui/react';
import toast from 'react-hot-toast';
import {
  ArchiveBoxIcon,
  Bars3Icon,
  HeartIcon,
  MagnifyingGlassIcon,
  ShoppingBagIcon,
  UserIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { categoriesAPI } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { useWishlistStore } from '../../store/wishlistStore';

function Wordmark({ onClick }) {
  return (
    <Link to="/" onClick={onClick} className="group inline-flex items-baseline gap-1.5" aria-label="Stillroom home">
      <span className="font-display text-[26px] font-medium leading-none tracking-[-0.02em] text-ink">
        Stillroom
      </span>
      <span className="h-1.5 w-1.5 rounded-full bg-clay transition-transform duration-300 group-hover:scale-125" aria-hidden="true" />
    </Link>
  );
}

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');

  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const logout = useAuthStore((state) => state.logout);
  const cart = useCartStore((state) => state.cart);
  const wishlistItems = useWishlistStore((state) => state.items);

  const cartCount = cart?.totalItems || 0;
  const wishlistCount = wishlistItems.length;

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

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  const handleSearch = (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products');
    setMobileOpen(false);
  };

  const handleSignOut = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
    toast.success('You have been signed out');
  };

  const navLinkClass = ({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/90 backdrop-blur-md">
      <div className="bg-forest-900 text-cream/90">
        <div className="container-page flex h-9 items-center justify-between gap-4 text-[12px]">
          <p className="truncate">Complimentary shipping on orders over ₹500 · A small, considered collection</p>
          <p className="hidden shrink-0 text-cream/70 sm:block">Demo checkout · Cash on Delivery</p>
        </div>
      </div>

      <div className="container-page flex h-[68px] items-center justify-between gap-6">
        <div className="flex items-center gap-8">
          <Wordmark />
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
            <NavLink to="/products" end className={navLinkClass}>
              Shop all
            </NavLink>
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/products?category=${category.id}`}
                className={`nav-link ${
                  location.search.includes(`category=${category.id}`) ? 'nav-link-active' : ''
                }`}
              >
                {category.name}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <form onSubmit={handleSearch} className="relative hidden md:block" role="search">
            <label htmlFor="header-search" className="sr-only">
              Search the collection
            </label>
            <MagnifyingGlassIcon
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40"
              aria-hidden="true"
            />
            <input
              id="header-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search objects"
              className="h-9 w-44 rounded-full border border-line bg-surface/70 pl-9 pr-3 text-sm text-ink placeholder:text-ink/40 transition-all focus:w-56 focus:border-forest-600 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-forest-600/20 lg:w-52 lg:focus:w-64"
            />
          </form>

          <Link
            to="/wishlist"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink/70 transition-colors hover:bg-surface hover:text-forest-800"
            aria-label={`Wishlist${wishlistCount ? `, ${wishlistCount} saved` : ''}`}
          >
            <HeartIcon className="h-[21px] w-[21px]" />
            {wishlistCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-clay px-1 text-[10px] font-semibold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink/70 transition-colors hover:bg-surface hover:text-forest-800"
            aria-label={`Shopping bag${cartCount ? `, ${cartCount} items` : ''}`}
          >
            <ShoppingBagIcon className="h-[21px] w-[21px]" />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-forest-700 px-1 text-[10px] font-semibold text-cream">
                {cartCount}
              </span>
            )}
          </Link>

          {isAuthenticated ? (
            <Menu as="div" className="relative hidden sm:block">
              <Menu.Button
                className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface/70 px-3 text-sm text-ink/75 transition-colors hover:border-forest-600 hover:text-forest-800"
                aria-label="Account menu"
              >
                <UserIcon className="h-[18px] w-[18px]" />
                <span className="max-w-[90px] truncate">{user?.firstName || 'Account'}</span>
              </Menu.Button>
              <Menu.Items className="absolute right-0 mt-2 w-52 origin-top-right rounded-xl border border-line bg-surface p-1.5 shadow-lift focus:outline-none">
                <div className="border-b border-line/70 px-3 py-2">
                  <p className="truncate text-sm font-medium text-ink">{user?.firstName} {user?.lastName}</p>
                  <p className="truncate text-xs text-ink/50">{user?.email}</p>
                </div>
                <Menu.Item>
                  {({ active }) => (
                    <Link
                      to="/profile"
                      className={`mt-1 block rounded-lg px-3 py-2 text-sm ${active ? 'bg-paper text-ink' : 'text-ink/75'}`}
                    >
                      Profile &amp; address
                    </Link>
                  )}
                </Menu.Item>
                <Menu.Item>
                  {({ active }) => (
                    <Link
                      to="/orders"
                      className={`block rounded-lg px-3 py-2 text-sm ${active ? 'bg-paper text-ink' : 'text-ink/75'}`}
                    >
                      Your orders
                    </Link>
                  )}
                </Menu.Item>
                {user?.roles?.includes('ADMIN') && (
                  <Menu.Item>
                    {({ active }) => (
                      <Link
                        to="/admin"
                        className={`block rounded-lg px-3 py-2 text-sm ${active ? 'bg-paper text-ink' : 'text-ink/75'}`}
                      >
                        Studio admin
                      </Link>
                    )}
                  </Menu.Item>
                )}
                <Menu.Item>
                  {({ active }) => (
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className={`mt-1 block w-full rounded-lg border-t border-line/70 px-3 pb-2 pt-2.5 text-left text-sm text-error-600 ${
                        active ? 'bg-error-50' : ''
                      }`}
                    >
                      Sign out
                    </button>
                  )}
                </Menu.Item>
              </Menu.Items>
            </Menu>
          ) : (
            <Link to="/login" className="btn-primary btn-sm hidden sm:inline-flex">
              Sign in
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink/75 transition-colors hover:bg-surface lg:hidden"
            aria-label="Open menu"
          >
            <Bars3Icon className="h-6 w-6" />
          </button>
        </div>
      </div>

      <Dialog open={mobileOpen} onClose={setMobileOpen} className="relative z-50 lg:hidden">
        <div className="fixed inset-0 bg-ink/35 backdrop-blur-[2px]" aria-hidden="true" />
        <div className="fixed inset-y-0 right-0 flex w-full max-w-sm flex-col bg-paper shadow-lift">
          <Dialog.Title className="sr-only">Site menu</Dialog.Title>
          <div className="flex h-[68px] items-center justify-between border-b border-line px-5">
            <Wordmark onClick={() => setMobileOpen(false)} />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink/70 hover:bg-surface"
              aria-label="Close menu"
            >
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-6">
            <form onSubmit={handleSearch} className="relative" role="search">
              <label htmlFor="mobile-search" className="sr-only">
                Search the collection
              </label>
              <MagnifyingGlassIcon
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40"
                aria-hidden="true"
              />
              <input
                id="mobile-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search objects"
                className="input pl-10"
              />
            </form>

            <nav className="mt-7 space-y-1" aria-label="Mobile">
              <Link to="/products" onClick={() => setMobileOpen(false)} className="block rounded-lg px-2 py-2.5 font-display text-xl text-ink hover:bg-surface">
                Shop all
              </Link>
              {categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/products?category=${category.id}`}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-2 py-2.5 font-display text-xl text-ink hover:bg-surface"
                >
                  {category.name}
                </Link>
              ))}
            </nav>

            <div className="mt-8 border-t border-line pt-6">
              {isAuthenticated ? (
                <div className="space-y-1">
                  <p className="px-2 pb-2 text-xs text-ink/50">
                    Signed in as {user?.email}
                  </p>
                  <Link to="/profile" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-ink hover:bg-surface">
                    <UserIcon className="h-5 w-5 text-ink/50" /> Profile &amp; address
                  </Link>
                  <Link to="/orders" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-ink hover:bg-surface">
                    <ArchiveBoxIcon className="h-5 w-5 text-ink/50" /> Your orders
                  </Link>
                  {user?.roles?.includes('ADMIN') && (
                    <Link to="/admin" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-ink hover:bg-surface">
                      <ArchiveBoxIcon className="h-5 w-5 text-ink/50" /> Studio admin
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="mt-2 block w-full rounded-lg px-2 py-2.5 text-left text-sm font-medium text-error-600 hover:bg-error-50"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                    Sign in
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-light w-full">
                    Create an account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </Dialog>
    </header>
  );
}
