import { Link } from 'react-router-dom';
import { ArrowUpRightIcon } from '@heroicons/react/24/outline';

export default function CategoryGrid({ categories = [], loading = false }) {
  if (loading) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton aspect-[4/5] w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {categories.map((category) => (
        <Link
          key={category.id}
          to={`/products?category=${category.id}`}
          className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-shadow hover:shadow-soft"
        >
          <div className="aspect-[5/4] overflow-hidden bg-paper-deep/60">
            <img
              src={category.image || '/images/categories/lighting.svg'}
              alt=""
              loading="lazy"
              decoding="async"
              width="800"
              height="800"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          </div>
          <div className="flex flex-1 flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-xl text-ink">{category.name}</h3>
              <ArrowUpRightIcon className="mt-1 h-4 w-4 shrink-0 text-ink/35 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-forest-700" />
            </div>
            {category.description && (
              <p className="mt-2 text-sm leading-relaxed text-ink/60">{category.description}</p>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}
