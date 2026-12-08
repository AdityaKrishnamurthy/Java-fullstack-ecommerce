import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="font-display text-[88px] leading-none text-forest-700/20 sm:text-[120px]">404</p>
      <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">This shelf is empty</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink/60">
        The page you were looking for has moved or never existed. The collection, however, is right where
        you left it.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">
          Back to home
        </Link>
        <Link to="/products" className="btn-light">
          Browse the collection
        </Link>
      </div>
    </div>
  );
}
