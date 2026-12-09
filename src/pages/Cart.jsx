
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

import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  limit
} from 'firebase/firestore'

import { db } from '../lib/firebase'

// Convert Firestore Timestamp or date to milliseconds
function getSaleEndTime(product) {
  if (!product?.sale_end) return null

  if (typeof product.sale_end?.toDate === 'function') {
    return product.sale_end.toDate().getTime()
  }

  const time = new Date(product.sale_end).getTime()

  return Number.isNaN(time) ? null : time
}

// Check sale status
function isSaleActive(product) {
  if (Number(product?.discount || 0) <= 0) return false

  const endTime = getSaleEndTime(product)

  if (!endTime) return !product.sale_end

  return endTime > Date.now()
}

// Calculate current price
function getCurrentPrice(product) {
  const originalPrice = Number(
    product.price || product.original_price || 0
  )

  if (!isSaleActive(product)) return originalPrice

  const discount = Number(product.discount || 0)

  return Math.max(
    0,
    originalPrice - originalPrice * discount / 100
  )
}

// Find product in Firebase
async function findFirebaseProduct(id) {
  // 1. Search by Firebase document ID
  const productRef = doc(db, 'products', String(id))
  const productSnap = await getDoc(productRef)

  if (productSnap.exists()) {
    return {
      ...productSnap.data(),
      id: productSnap.id
    }
  }

  // 2. Search old imported product by legacy_id
  const productsRef = collection(db, 'products')

  let oldQuery = query(
    productsRef,
    where('legacy_id', '==', String(id)),
    limit(1)
  )

  let oldSnap = await getDocs(oldQuery)

  // Support numeric legacy IDs
  if (oldSnap.empty && /^\d+$/.test(String(id))) {
    oldQuery = query(
      productsRef,
      where('legacy_id', '==', Number(id)),
      limit(1)
    )

    oldSnap = await getDocs(oldQuery)
  }

  if (!oldSnap.empty) {
    const oldDoc = oldSnap.docs[0]

    return {
      ...oldDoc.data(),
      id: oldDoc.id
    }
  }

  return null
}

export default function Cart() {
  const [cart, setCart] = useState([])
  const [loadingPrices, setLoadingPrices] = useState(false)

  // Load cart from LocalStorage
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

  // Refresh latest prices from Firebase
  async function refreshPrices(savedCart) {
    if (!savedCart.length) return

    setLoadingPrices(true)

    try {
      const updated = await Promise.all(
        savedCart.map(async item => {
          try {
            const latest = await findFirebaseProduct(item.id)

            // Keep cart item if product is not found
            if (!latest) return item

            const saleActive = isSaleActive(latest)

            const originalPrice = Number(
              latest.price || latest.original_price || 0
            )

            return {
              ...item,
              ...latest,
              id: latest.id,
              name: latest.name || item.name,
              image:
                latest.image ||
                latest.image_url ||
                item.image,
              original_price: originalPrice,
              price: getCurrentPrice(latest),
              discount: saleActive
                ? Number(latest.discount || 0)
                : 0,
              sale_end: latest.sale_end,
              qty: Number(item.qty || 1)
            }
          } catch (error) {
            console.error(
              'Firebase Product Price Error:',
              error
            )

            return item
          }
        })
      )

      setCart(updated)

      localStorage.setItem(
        'l-cart',
        JSON.stringify(updated)
      )

      window.dispatchEvent(new Event('cart-updated'))
    } catch (error) {
      console.error('Refresh Firebase Cart Error:', error)
    } finally {
      setLoadingPrices(false)
    }
  }

  // Initial load and event listeners
  useEffect(() => {
    let active = true

    async function initializeCart() {
      let saved = []

      try {
        saved = JSON.parse(
          localStorage.getItem('l-cart') || '[]'
        )

        if (!Array.isArray(saved)) saved = []
      } catch {
        saved = []
      }

      if (!active) return

      setCart(saved)

      if (saved.length > 0) {
        await refreshPrices(saved)
      }
    }

    initializeCart()

    function handleUpdate() {
      load()
    }

    window.addEventListener('cart-updated', handleUpdate)
    window.addEventListener('storage', handleUpdate)

    return () => {
      active = false

      window.removeEventListener(
        'cart-updated',
        handleUpdate
      )

      window.removeEventListener(
        'storage',
        handleUpdate
      )
    }
  }, [])

  // Save cart
  function update(next) {
    setCart(next)

    localStorage.setItem(
      'l-cart',
      JSON.stringify(next)
    )

    window.dispatchEvent(new Event('cart-updated'))
  }

  // Change quantity
  function change(id, amount) {
    const next = cart
      .map(p =>
        String(p.id) === String(id)
          ? {
              ...p,
              qty: Math.max(
                0,
                Number(p.qty || 1) + amount
              )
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

  // Total quantity
  const totalQty = cart.reduce(
    (sum, p) => sum + Number(p.qty || 0),
    0
  )

  // Current subtotal
  const total = cart.reduce(
    (sum, p) =>
      sum +
      Number(p.price || 0) *
      Number(p.qty || 0),
    0
  )

  // Original subtotal
  const originalTotal = cart.reduce(
    (sum, p) =>
      sum +
      Number(
        p.original_price ?? p.price ?? 0
      ) *
      Number(p.qty || 0),
    0
  )

  const totalSaved = Math.max(
    0,
    originalTotal - total
  )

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

          <p>
            Let's find something lovely for you 🌸
          </p>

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
                Number(
                  p.original_price || p.price || 0
                ) > Number(p.price || 0)

              return (
                <div className="cart-item" key={p.id}>

                  <img
                    src={
                      p.image ||
                      p.image_url ||
                      'https://placehold.co/200x200?text=No+Image'
                    }
                    alt={p.name || 'Product'}
                    onError={e => {
                      e.currentTarget.src =
                        'https://placehold.co/200x200?text=No+Image'
                    }}
                  />

                  <div className="cart-item-info">

                    <h3>{p.name || 'Product'}</h3>

                    {saleActive ? (
                      <div className="cart-sale-prices">

                        <b className="cart-current-price">
                          ${Number(p.price || 0).toFixed(2)}
                        </b>

                        <del>
                          ${Number(
                            p.original_price
                          ).toFixed(2)}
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
                      ${
                        (
                          Number(p.price || 0) *
                          Number(p.qty || 0)
                        ).toFixed(2)
                      }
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
                Number(
                  p.original_price || p.price || 0
                ) > Number(p.price || 0)

              return (
                <div
                  className="summary-product"
                  key={p.id}
                >
                  <div>
                    <strong>{p.name}</strong>

                    <small>
                      {p.qty} × $
                      {Number(p.price || 0).toFixed(2)}
                    </small>

                    {saleActive && (
                      <small className="summary-sale-label">
                        {p.discount}% Flash Sale
                      </small>
                    )}
                  </div>

                  <b>
                    ${
                      (
                        Number(p.price || 0) *
                        Number(p.qty || 0)
                      ).toFixed(2)
                    }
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
