
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  Tag,
  RefreshCw
} from 'lucide-react'
import { supabase } from '../lib/supabase'

function isSaleActive(product) {
  if (Number(product.discount || 0) <= 0) return false

  if (!product.sale_end) return true

  return new Date(product.sale_end).getTime() > Date.now()
}

function getCurrentPrice(product) {
  const originalPrice = Number(
    product.price || product.original_price || 0
  )

  if (!isSaleActive(product)) return originalPrice

  const discount = Number(product.discount || 0)

  return Math.max(0, originalPrice - originalPrice * discount / 100)
}

export default function Cart() {
  const [cart, setCart] = useState([])
  const [loadingPrices, setLoadingPrices] = useState(false)

  // Load cart
  function load() {
    try {
      const saved = JSON.parse(
        localStorage.getItem('l-cart') || '[]'
      )

      setCart(Array.isArray(saved) ? saved : [])
    } catch {
      setCart([])
    }
  }

  useEffect(() => {
    load()

    function handleUpdate() {
      load()
    }

    window.addEventListener('cart-updated', handleUpdate)
    window.addEventListener('storage', handleUpdate)

    return () => {
      window.removeEventListener('cart-updated', handleUpdate)
      window.removeEventListener('storage', handleUpdate)
    }
  }, [])

  // Refresh current product prices from Supabase
  useEffect(() => {
    let active = true

    async function refreshPrices() {
      if (cart.length === 0) return

      setLoadingPrices(true)

      const ids = cart.map(item => item.id)

      const { data, error } = await supabase
        .from('products')
        .select('id, name, price, discount, sale_end, image')
        .in('id', ids)

      if (!active) return

      if (error) {
        console.error('Refresh cart prices:', error.message)
        setLoadingPrices(false)
        return
      }

      const updated = cart.map(item => {
        const latest = data?.find(
          product => String(product.id) === String(item.id)
        )

        if (!latest) return item

        const saleActive = isSaleActive(latest)

        return {
          ...item,
          name: latest.name || item.name,
          image: latest.image || item.image,
          original_price: Number(latest.price || 0),
          price: getCurrentPrice(latest),
          discount: saleActive ? Number(latest.discount || 0) : 0,
          sale_end: latest.sale_end
        }
      })

      setCart(updated)
      localStorage.setItem('l-cart', JSON.stringify(updated))
      setLoadingPrices(false)
    }

    refreshPrices()

    return () => {
      active = false
    }
  }, [])

  // Save cart
  function update(next) {
    setCart(next)
    localStorage.setItem('l-cart', JSON.stringify(next))
    window.dispatchEvent(new Event('cart-updated'))
  }

  // Change quantity
  function change(id, amount) {
    const next = cart
      .map(p =>
        String(p.id) === String(id)
          ? {
              ...p,
              qty: Math.max(0, Number(p.qty || 1) + amount)
            }
          : p
      )
      .filter(p => Number(p.qty) > 0)

    update(next)
  }

  // Remove product
  function remove(id) {
    update(
      cart.filter(p => String(p.id) !== String(id))
    )
  }

  // Clear cart
  function clearCart() {
    update([])
  }

  const totalQty = cart.reduce(
    (sum, p) => sum + Number(p.qty || 0),
    0
  )

  const total = cart.reduce(
    (sum, p) =>
      sum + Number(p.price || 0) * Number(p.qty || 0),
    0
  )

  const originalTotal = cart.reduce(
    (sum, p) =>
      sum +
      Number(p.original_price ?? p.price ?? 0) *
      Number(p.qty || 0),
    0
  )

  const totalSaved = Math.max(0, originalTotal - total)

  return (
    <main className="page">
      <div className="section-title">
        <h1>My Shopping Cart 🛍️</h1>
        <p>Your lovely shopping bag ♡</p>
      </div>

      {loadingPrices && (
        <p className="cart-price-loading">
          <RefreshCw size={15} />
          Checking latest prices...
        </p>
      )}

      {cart.length === 0 ? (
        <div className="empty-page">
          <ShoppingBag size={50} color="#e77b9d" />
          <h2>Your Cart is Empty!</h2>
          <p>Let's find something lovely for you 🌸</p>
          <Link to="/" className="primary-btn">
            Shop Now
          </Link>
        </div>
      ) : (
        <div className="cart-layout">

          {/* CART PRODUCTS */}
          <div>
            {cart.map(p => {
              const saleActive =
                Number(p.discount || 0) > 0 &&
                Number(p.original_price || p.price || 0) >
                  Number(p.price || 0)

              return (
                <div className="cart-item" key={p.id}>
                  <img
                    src={
                      p.image ||
                      'https://placehold.co/200x200?text=No+Image'
                    }
                    alt={p.name}
                    onError={e => {
                      e.currentTarget.src =
                        'https://placehold.co/200x200?text=No+Image'
                    }}
                  />

                  <div className="cart-item-info">
                    <h3>{p.name}</h3>

                    {saleActive ? (
                      <div className="cart-sale-prices">
                        <b className="cart-current-price">
                          ${Number(p.price || 0).toFixed(2)}
                        </b>

                        <del>
                          ${Number(p.original_price).toFixed(2)}
                        </del>

                        <span>
                          <Tag size={12} />
                          {Number(p.discount)}% OFF
                        </span>
                      </div>
                    ) : (
                      <b>
                        ${Number(p.price || 0).toFixed(2)}
                      </b>
                    )}

                    <div className="quantity">
                      <button
                        onClick={() => change(p.id, -1)}
                        disabled={Number(p.qty) <= 1}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={14} />
                      </button>

                      {p.qty}

                      <button
                        onClick={() => change(p.id, 1)}
                        aria-label="Increase quantity"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="cart-item-actions">
                    <strong>
                      ${(Number(p.price || 0) * Number(p.qty || 0)).toFixed(2)}
                    </strong>

                    <button
                      onClick={() => remove(p.id)}
                      aria-label="Remove product"
                    >
                      <Trash2 color="#e77b9d" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* ORDER SUMMARY */}
          <div className="summary-card">
            <h2>Order Summary ♡</h2>

            <p>Total Products: {cart.length}</p>
            <p>Total Quantity: {totalQty}</p>

            <hr />

            <h3>Product Details 🌸</h3>

            {cart.map(p => {
              const saleActive =
                Number(p.discount || 0) > 0 &&
                Number(p.original_price || p.price || 0) >
                  Number(p.price || 0)

              return (
                <div className="summary-product" key={p.id}>
                  <div>
                    <strong>{p.name}</strong>

                    <small>
                      {p.qty} × ${Number(p.price || 0).toFixed(2)}
                    </small>

                    {saleActive && (
                      <small className="summary-sale-label">
                        {p.discount}% Flash Sale
                      </small>
                    )}
                  </div>

                  <b>
                    ${(Number(p.price || 0) * Number(p.qty || 0)).toFixed(2)}
                  </b>
                </div>
              )
            })}

            <hr />

            <div className="summary-line">
              <span>Subtotal</span>
              <b>${total.toFixed(2)}</b>
            </div>

            {totalSaved > 0 && (
              <div className="summary-line cart-saved-line">
                <span>You Saved 🎉</span>
                <b>-${totalSaved.toFixed(2)}</b>
              </div>
            )}

            <div className="summary-line">
              <span>Shipping</span>
              <b>FREE</b>
            </div>

            <hr />

            <div className="summary-total">
              <span>Total Payment</span>
              <strong>${total.toFixed(2)}</strong>
            </div>

            <Link
              to="/checkout"
              className="primary-btn full-btn"
            >
              Checkout Now →
            </Link>

            <button
              className="secondary-btn full-btn"
              onClick={clearCart}
              style={{ marginTop: '10px' }}
            >
              <Trash2 size={16} />
              Clear Cart
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
