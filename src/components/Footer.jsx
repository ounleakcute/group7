
import {
  Heart, Facebook, Instagram, Mail,
  Phone, MapPin, ArrowUp, ShoppingBag
} from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="cute-footer">

      <div className="footer-decoration">
        🎀 💗 🌸
      </div>

      <div className="footer-container">

        {/* Brand */}
        <div className="footer-brand">
          <Link to="/" className="footer-logo">
            L_online<span>♡</span>
          </Link>

          <p>
            Discover beautiful and lovely products
            made for your everyday life.
            Thank you for shopping with us! 💗
          </p>

          <div className="footer-socials">
            <a href="https://www.facebook.com/"
              target="_blank" rel="noreferrer">
              <Facebook/>
            </a>

            <a href="https://www.instagram.com/"
              target="_blank" rel="noreferrer">
              <Instagram/>
            </a>

            <a href="https://www.tiktok.com/"
              target="_blank" rel="noreferrer">
              ♪
            </a>
          </div>
        </div>

        {/* Quick Links */}
        <div className="footer-links">
          <h3>Quick Links 🌷</h3>
          <Link to="/">Home</Link>
          <Link to="/favorites">My Favorites</Link>
          <Link to="/cart">Shopping Cart</Link>
          <Link to="/contact">Contact Us</Link>
        </div>

        {/* Categories */}
        <div className="footer-links">
          <h3>Categories 🎀</h3>
          <Link to="/#products">Beauty</Link>
          <Link to="/#products">Accessories</Link>
          <Link to="/#products">Home Decor</Link>
          <Link to="/#products">Technology</Link>
        </div>

        {/* Contact */}
        <div className="footer-contact">
          <h3>Get In Touch 💌</h3>

          <p><Mail size={17}/> sreyleak@gmail.com</p>
          <p><Phone size={17}/> Cambodia</p>
          <p><MapPin size={17}/> Phnom Penh, Cambodia</p>

          <p className="footer-love">
            Made with <Heart size={15} fill="currentColor"/>
            for you
          </p>
        </div>

      </div>

      <div className="footer-bottom">
        <p>
          © {new Date().getFullYear()} L_online.
          All Rights Reserved.
        </p>

        <a href="#top" className="back-top">
          Back to Top <ArrowUp size={16}/>
        </a>
      </div>

    </footer>
  )
}
