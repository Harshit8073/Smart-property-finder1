import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ProtectedRoute = ({ children, requiredRole = null }) => {
  const { token, authLoading, hasRole } = useAuth();

  if (authLoading) {
    return <div className="page-loading">Checking authentication...</div>;
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole && !hasRole(requiredRole)) {
    return <Navigate to="/properties" replace />;
  }

  return children;
};

export default ProtectedRoute;
