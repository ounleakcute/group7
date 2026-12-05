
import { useEffect, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  ShoppingBag,
  Heart,
  User,
  LogOut,
  Menu,
  X,
  Home,
  Mail,
  LayoutDashboard,
  Package
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [cartCount, setCartCount] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)

  // Get user's display name
  const displayName =
    user?.full_name?.trim() ||
    user?.email?.split('@')[0] ||
    'User'

  // Update cart count
  useEffect(() => {
    function updateCart() {
      try {
        const cart = JSON.parse(localStorage.getItem('l-cart') || '[]')

        const total = cart.reduce(
          (sum, item) => sum + Number(item.qty || 0),
          0
        )

        setCartCount(total)
      } catch {
        setCartCount(0)
      }
    }

    updateCart()

    window.addEventListener('cart-updated', updateCart)
    window.addEventListener('storage', updateCart)

    return () => {
      window.removeEventListener('cart-updated', updateCart)
      window.removeEventListener('storage', updateCart)
    }
  }, [])

  // Close menu after changing page
  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname, location.hash])

  // Prevent background scrolling while mobile menu is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''

    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  // Logout
  async function handleLogout() {
    const result = await logout()

    if (result?.error) {
      alert(result.error)
      return
    }

    setMenuOpen(false)
    navigate('/')
  }

  const closeMenu = () => setMenuOpen(false)

  return (
    <>
      <header className="navbar">
        <div className="navbar-inner">

          {/* LOGO */}
          <Link to="/" className="logo" onClick={closeMenu}>
            <span className="logo-icon">♡</span>
            <span>L_online</span>
          </Link>

          {/* DESKTOP MENU */}
          <nav className="desktop-nav">
            <Link to="/" onClick={closeMenu}>
              <Home size={17} />
              Home
            </Link>

            <Link to="/favorites" onClick={closeMenu}>
              <Heart size={17} />
              Favorites
            </Link>

            <Link to="/cart" className="cart-link" onClick={closeMenu}>
              <ShoppingBag size={17} />
              Cart
              {cartCount > 0 && (
                <span className="cart-badge">{cartCount}</span>
              )}
            </Link>

            <Link to="/contact" onClick={closeMenu}>
              <Mail size={17} />
              Contact
            </Link>

            {user && (
              <>
                <Link to="/my-orders" onClick={closeMenu}>
                  <Package size={18} />
                  My Orders
                </Link>

                <Link to="/my-profile" onClick={closeMenu}>
                  <User size={18} />
                  My Profile
                </Link>
              </>
            )}

            {user?.role === 'admin' && (
              <Link to="/admin" onClick={closeMenu}>
                <LayoutDashboard size={17} />
                Dashboard
              </Link>
            )}
          </nav>

          {/* DESKTOP ACCOUNT */}
          <div className="nav-account desktop-account">
            {user ? (
              <>
                <Link to="/my-profile" className="nav-user">
                  <User size={17} />
                  {displayName}
                </Link>

                <button
                  onClick={handleLogout}
                  className="nav-login logout-btn"
                >
                  <LogOut size={17} />
                  Logout
                </button>
              </>
            ) : (
              <Link to="/login" className="nav-login">
                <User size={17} />
                Login
              </Link>
            )}
          </div>

          {/* MOBILE MENU BUTTON */}
          <button
            className={`mobile-menu-btn ${menuOpen ? 'menu-active' : ''}`}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={25} /> : <Menu size={25} />}
          </button>
        </div>
      </header>

      {/* MOBILE BACKDROP */}
      <div
        className={`mobile-backdrop ${menuOpen ? 'show' : ''}`}
        onClick={closeMenu}
      />

      {/* MOBILE MENU */}
      <aside className={`mobile-menu ${menuOpen ? 'open' : ''}`}>

        {/* MOBILE HEADER */}
        <div className="mobile-menu-header">
          <div className="mobile-menu-title">
            <span>♡</span>
            <strong>L_online</strong>
          </div>

          <button onClick={closeMenu} aria-label="Close menu">
            <X size={22} />
          </button>
        </div>

        {/* MOBILE LINKS */}
        <div className="mobile-menu-links">
          <Link to="/" onClick={closeMenu}>
            <Home size={20} />
            <span>Home</span>
          </Link>

          <Link to="/favorites" onClick={closeMenu}>
            <Heart size={20} />
            <span>Favorites</span>
          </Link>

          <Link to="/cart" onClick={closeMenu}>
            <ShoppingBag size={20} />
            <span>My Cart</span>

            {cartCount > 0 && (
              <span className="mobile-cart-count">
                {cartCount}
              </span>
            )}
          </Link>

          <Link to="/contact" onClick={closeMenu}>
            <Mail size={20} />
            <span>Contact</span>
          </Link>

          {user && (
            <>
              <Link to="/my-orders" onClick={closeMenu}>
                <Package size={20} />
                <span>My Orders</span>
              </Link>

              <Link to="/my-profile" onClick={closeMenu}>
                <User size={20} />
                <span>My Profile</span>
              </Link>
            </>
          )}

          {user?.role === 'admin' && (
            <Link to="/admin" onClick={closeMenu}>
              <LayoutDashboard size={20} />
              <span>Dashboard</span>
            </Link>
          )}
        </div>

        {/* MOBILE ACCOUNT */}
        <div className="mobile-menu-account">
          {user ? (
            <>
              <Link
                to="/my-profile"
                className="mobile-user-info"
                onClick={closeMenu}
              >
                <div className="mobile-user-icon">
                  <User size={21} />
                </div>

                <div>
                  <strong>{displayName}</strong>
                  <span>{user.email}</span>
                </div>
              </Link>

              <button
                className="mobile-logout"
                onClick={handleLogout}
              >
                <LogOut size={18} />
                Logout
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="mobile-login"
              onClick={closeMenu}
            >
              <User size={19} />
              Login to Your Account
            </Link>
          )}
        </div>

        {/* FOOTER */}
        <div className="mobile-menu-footer">
          Made with love ♡ L_online
        </div>
      </aside>
    </>
  )
}
