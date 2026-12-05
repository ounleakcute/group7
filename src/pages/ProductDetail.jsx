
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import {
  ShoppingBag,
  Heart,
  Flame,
  Clock,
  Tag
} from 'lucide-react'
import { supabase } from '../lib/supabase'

function isSaleActive(product) {
  if (Number(product.discount || 0) <= 0) return false

  if (!product.sale_end) return true

  return new Date(product.sale_end).getTime() > Date.now()
}

function getSalePrice(product) {
  const price = Number(product.price || 0)
  const discount = Number(product.discount || 0)

  return Math.max(0, price - (price * discount / 100))
}

function getCountdown(endDate, now) {
  if (!endDate) return 'Special price'

  const difference = new Date(endDate).getTime() - now

  if (difference <= 0) return 'Sale ended'

  const days = Math.floor(difference / (1000 * 60 * 60 * 24))
  const hours = Math.floor((difference / (1000 * 60 * 60)) % 24)
  const minutes = Math.floor((difference / (1000 * 60)) % 60)
  const seconds = Math.floor((difference / 1000) % 60)

  const pad = value => String(value).padStart(2, '0')

  if (days > 0) {
    return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
  }

  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isFavorite, setIsFavorite] = useState(false)
  const [now, setNow] = useState(Date.now())

  // Load product from Supabase
  useEffect(() => {
    let active = true

    async function loadProduct() {
      setLoading(true)

      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', id)
        .maybeSingle()

      if (error) {
        console.error('Product error:', error.message)
      }

      if (active) {
        setProduct(data || null)

        if (data) {
          let products = []

          try {
            products = JSON.parse(
              localStorage.getItem('l-products') || '[]'
            )
          } catch {
            products = []
          }

          const next = [
            ...products.filter(p => String(p.id) !== String(data.id)),
            data
          ]

          localStorage.setItem('l-products', JSON.stringify(next))
        }

        setLoading(false)
      }
    }

    loadProduct()

    return () => {
      active = false
    }
  }, [id])

  // Countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // Check favorite status
  useEffect(() => {
    if (!product) return

    function checkFavorite() {
      let favorites = []

      try {
        favorites = JSON.parse(
          localStorage.getItem('l-favorites') || '[]'
        )
      } catch {
        favorites = []
      }

      setIsFavorite(
        favorites.some(x => String(x) === String(product.id))
      )
    }

    checkFavorite()

    window.addEventListener('favorites-updated', checkFavorite)
    window.addEventListener('storage', checkFavorite)

    return () => {
      window.removeEventListener('favorites-updated', checkFavorite)
      window.removeEventListener('storage', checkFavorite)
    }
  }, [product])

  // Add to cart with current sale price
  function addCart() {
    if (!product) return

    let cart = []

    try {
      cart = JSON.parse(
        localStorage.getItem('l-cart') || '[]'
      )
    } catch {
      cart = []
    }

    const saleActive = isSaleActive(product)

    const cartProduct = {
      ...product,
      price: saleActive
        ? getSalePrice(product)
        : Number(product.price || 0),
      original_price: Number(product.price || 0),
      discount: saleActive ? Number(product.discount || 0) : 0,
      qty: 1
    }

    const found = cart.find(
      x => String(x.id) === String(product.id)
    )

    const next = found
      ? cart.map(x =>
          String(x.id) === String(product.id)
            ? {
                ...x,
                price: cartProduct.price,
                original_price: cartProduct.original_price,
                discount: cartProduct.discount,
                qty: Number(x.qty || 0) + 1
              }
            : x
        )
      : [...cart, cartProduct]

    localStorage.setItem('l-cart', JSON.stringify(next))

    window.dispatchEvent(new Event('cart-updated'))

    navigate('/cart')
  }

  // Favorite
  function favorite() {
    if (!product) return

    let old = []

    try {
      old = JSON.parse(
        localStorage.getItem('l-favorites') || '[]'
      )
    } catch {
      old = []
    }

    const exists = old.some(
      x => String(x) === String(product.id)
    )

    const next = exists
      ? old.filter(x => String(x) !== String(product.id))
      : [...old, product.id]

    localStorage.setItem('l-favorites', JSON.stringify(next))

    setIsFavorite(!exists)

    window.dispatchEvent(new Event('favorites-updated'))

    alert(
      exists
        ? 'Removed from Favorites ❤️'
        : 'Added to Favorites! ❤️'
    )
  }

  if (loading) {
    return (
      <div className="empty-page">
        Loading product... 🌸
      </div>
    )
  }

  if (!product) {
    return (
      <div className="empty-page">
        Product not found 🌸
        <Link to="/">Go Home</Link>
      </div>
    )
  }

  const saleActive = isSaleActive(product)
  const salePrice = getSalePrice(product)
  const countdown = getCountdown(product.sale_end, now)

  return (
    <div className="detail-page">

      <div className="detail-image-wrap">
        <img
          src={
            product.image ||
            'https://placehold.co/600x600?text=Beauty+Product'
          }
          alt={product.name}
          onError={e => {
            e.currentTarget.src =
              'https://placehold.co/600x600?text=No+Image'
          }}
        />

        {saleActive && (
          <span className="detail-sale-badge">
            <Flame size={16} />
            {Number(product.discount)}% OFF
          </span>
        )}
      </div>

      <div className="detail-content">
        <small>{product.category || 'Beauty'}</small>

        <h1>{product.name}</h1>

        {/* PRICE */}
        <div className="detail-price-area">
          {saleActive ? (
            <>
              <div className="detail-sale-price">
                ${salePrice.toFixed(2)}
              </div>

              <del className="detail-old-price">
                ${Number(product.price || 0).toFixed(2)}
              </del>

              <span className="detail-save-label">
                Save {Number(product.discount)}%
              </span>
            </>
          ) : (
            <h2>${Number(product.price || 0).toFixed(2)}</h2>
          )}
        </div>

        {/* FLASH SALE COUNTDOWN */}
        {saleActive && (
          <div className="detail-flash-sale">
            <div className="detail-flash-heading">
              <Flame size={19} />
              <strong>FLASH SALE</strong>
            </div>

            <div className="detail-flash-timer">
              <Clock size={17} />
              <span>
                {product.sale_end
                  ? `Sale ends in ${countdown}`
                  : 'Special sale price'}
              </span>
            </div>

            <p>Enjoy this special price before the offer ends! 💗</p>
          </div>
        )}

        <p className="detail-description">
          {product.description || 'A lovely beauty product selected for you.'}
        </p>

        <button className="primary-btn" onClick={addCart}>
          <ShoppingBag size={18} />
          {saleActive ? 'Buy at Sale Price' : 'Add to Cart'}
        </button>

        <button className="secondary-btn" onClick={favorite}>
          <Heart
            size={18}
            fill={isFavorite ? '#ec4899' : 'none'}
            color={isFavorite ? '#ec4899' : 'currentColor'}
          />
          {isFavorite ? 'Remove Favorite' : 'Add to Favorite'}
        </button>

        <p>♡ Thank you for shopping with L_online!</p>

        <Link to="/" className="detail-back-link">
          ← Continue Shopping
        </Link>
      </div>
    </div>
  )
}
