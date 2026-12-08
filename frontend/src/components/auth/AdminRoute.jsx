import { Link, Navigate, useLocation } from 'react-router-dom';
import { LockClosedIcon } from '@heroicons/react/24/outline';
import { useAuthStore } from '../../store/authStore';
import { EmptyState } from '../ui';

export default function AdminRoute({ children }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (!isAuthenticated || !token) {
    const returnTo = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />;
  }

  const isAdmin = Boolean(user?.roles?.includes('ADMIN'));
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-5">
        <div className="w-full max-w-lg">
          <EmptyState
            icon={LockClosedIcon}
            title="This area is for studio staff"
            description="Your account does not have administrator access. The admin APIs enforce the same rule on the server."
            action={
              <Link to="/" className="btn-primary">
                Back to the shop
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return children;
}
