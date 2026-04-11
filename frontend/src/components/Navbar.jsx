import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const { user, token, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          Smart Property Finder
        </Link>

        <nav className="nav-links">
          <NavLink to="/" className="nav-link">
            Home
          </NavLink>
          <NavLink to="/properties" className="nav-link">
            Properties
          </NavLink>
          {token && (
            <>
              <NavLink to="/favorites" className="nav-link">
                Favorites
              </NavLink>
              <NavLink to="/dashboard" className="nav-link">
                Dashboard
              </NavLink>
              {isAdmin && (
                <NavLink to="/add-property" className="nav-link">
                  Add Property
                </NavLink>
              )}
            </>
          )}
        </nav>

        <div className="auth-actions">
          {token ? (
            <>
              <span className="user-chip">
                {user?.email} ({user?.role || "User"})
              </span>
              <button className="btn btn-outline" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link className="btn btn-outline" to="/login">
                Login
              </Link>
              <Link className="btn btn-primary" to="/register">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
