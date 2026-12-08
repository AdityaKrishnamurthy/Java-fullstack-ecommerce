import { useState } from 'react';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import { Dialog } from '@headlessui/react';
import toast from 'react-hot-toast';
import {
  ArchiveBoxIcon,
  Bars3Icon,
  CircleStackIcon,
  HomeIcon,
  ShoppingBagIcon,
  Squares2X2Icon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useAuthStore } from '../../store/authStore';

const NAV = [
  { to: '/admin', label: 'Overview', icon: Squares2X2Icon, end: true },
  { to: '/admin/products', label: 'Products', icon: ArchiveBoxIcon },
  { to: '/admin/categories', label: 'Categories', icon: CircleStackIcon },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBagIcon },
  { to: '/admin/users', label: 'Customers', icon: UsersIcon },
];

function NavItems({ onNavigate }) {
  return (
    <nav className="space-y-1" aria-label="Admin">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
              isActive
                ? 'bg-forest-700 text-cream'
                : 'text-ink/65 hover:bg-paper hover:text-ink'
            }`
          }
        >
          <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const handleSignOut = () => {
    logout();
    navigate('/');
    toast.success('Signed out of the studio admin');
  };

  return (
    <div className="min-h-screen bg-paper lg:flex">
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-forest-700 focus:px-4 focus:py-2 focus:text-sm focus:text-cream"
      >
        Skip to admin content
      </a>
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
        <div className="px-2">
          <Link to="/" className="inline-flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-medium text-ink">Stillroom</span>
            <span className="h-1.5 w-1.5 rounded-full bg-clay" aria-hidden="true" />
          </Link>
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/40">
            Studio admin
          </p>
        </div>

        <div className="mt-8 flex-1">
          <NavItems />
        </div>

        <div className="border-t border-line px-2 pt-5">
          <p className="truncate text-sm font-medium text-ink">{user?.firstName} {user?.lastName}</p>
          <p className="truncate text-xs text-ink/50">{user?.email}</p>
          <div className="mt-4 flex flex-col gap-2">
            <Link to="/" className="flex items-center gap-2 text-sm text-ink/65 transition-colors hover:text-forest-800">
              <HomeIcon className="h-4 w-4" /> View storefront
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="text-left text-sm text-error-600 transition-colors hover:text-error-700"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-paper/90 px-5 backdrop-blur sm:px-8 lg:hidden">
          <Link to="/admin" className="font-display text-xl font-medium text-ink">
            Stillroom <span className="text-xs font-sans font-semibold uppercase tracking-[0.14em] text-ink/45">Admin</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink/75 hover:bg-surface"
            aria-label="Open admin menu"
          >
            <Bars3Icon className="h-6 w-6" />
          </button>
        </header>

        <main id="admin-content" tabIndex={-1} className="flex-1 px-5 py-7 focus:outline-none sm:px-8 sm:py-9">
          <Outlet />
        </main>
      </div>

      <Dialog open={mobileOpen} onClose={setMobileOpen} className="relative z-50 lg:hidden">
        <div className="fixed inset-0 bg-ink/35 backdrop-blur-[2px]" aria-hidden="true" />
        <div className="fixed inset-y-0 left-0 flex w-72 flex-col bg-surface p-5 shadow-lift">
          <Dialog.Title className="sr-only">Admin navigation</Dialog.Title>
          <div className="flex items-center justify-between">
            <span className="font-display text-xl">Studio admin</span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink/65 hover:bg-paper"
              aria-label="Close admin menu"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-6 flex-1">
            <NavItems onNavigate={() => setMobileOpen(false)} />
          </div>
          <div className="border-t border-line pt-4">
            <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 text-sm text-ink/65">
              <HomeIcon className="h-4 w-4" /> View storefront
            </Link>
            <button type="button" onClick={handleSignOut} className="mt-3 block text-sm text-error-600">
              Sign out
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
