import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { categoriesAPI } from '../../services/api';

const accountLinks = [
  { label: 'Sign in', to: '/login' },
  { label: 'Create account', to: '/register' },
  { label: 'Wishlist', to: '/wishlist' },
  { label: 'Orders', to: '/orders' },
];

export default function Footer() {
  const [categories, setCategories] = useState([]);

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

  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="container-page grid gap-12 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <p className="font-display text-2xl text-ink">Stillroom</p>
          <p className="mt-3 text-sm leading-relaxed text-ink/60">
            Objects for home and desk, chosen for how they feel in the hand and how they sit in a room.
            Small batches, quiet materials, nothing extra.
          </p>
          <p className="mt-5 text-xs leading-relaxed text-ink/45">
            Demo storefront for a portfolio project. Orders use simulated cash-on-delivery checkout — no
            payment is taken and nothing is shipped.
          </p>
        </div>

        <div>
          <h3 className="eyebrow text-[10px]">Shop</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link to="/products" className="text-ink/65 transition-colors hover:text-forest-800">
                All objects
              </Link>
            </li>
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  to={`/products?category=${category.id}`}
                  className="text-ink/65 transition-colors hover:text-forest-800"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="eyebrow text-[10px]">Your account</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {accountLinks.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="text-ink/65 transition-colors hover:text-forest-800">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-line/80">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-ink/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Stillroom. A portfolio storefront.</p>
          <p>Built with Spring Boot, MongoDB, React &amp; Tailwind</p>
        </div>
      </div>
    </footer>
  );
}
