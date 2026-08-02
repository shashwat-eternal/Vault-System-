import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute({ children }: { children: JSX.Element }) {
  const { user, initializing } = useAuth();

  if (initializing) {
    return <div className="vault-loading">Verifying session…</div>;
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return children;
}
