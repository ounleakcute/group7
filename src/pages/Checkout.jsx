
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { QRCodeSVG } from 'qrcode.react'

import {
  ShoppingBag,
  MapPin,
  Phone,
  User,
  CreditCard,
  ArrowLeft,
  Heart,
  CheckCircle,
  Printer,
  Home,
  Tag,
  Loader2
} from 'lucide-react'

// =====================================
// FLASH SALE PRICE
// =====================================
function getSalePrice(product) {
  const originalPrice = Number(product.price || 0)
  const discount = Number(product.discount || 0)

  const saleActive =
    discount > 0 &&
    (!product.sale_end ||
      new Date(product.sale_end).getTime() > Date.now())

  if (!saleActive) {
    return originalPrice
  }

  return Number(
    (originalPrice * (1 - discount / 100)).toFixed(2)
  )
}

function isSaleActive(product) {
  return (
    Number(product.discount || 0) > 0 &&
    (
      !product.sale_end ||
      new Date(product.sale_end).getTime() > Date.now()
    )
  )
}

// =====================================
// CHECKOUT COMPONENT
// =====================================
export default function Checkout() {
  const navigate = useNavigate()

  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('l-cart') || '[]')
    } catch {
      return []
    }
  })

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [payment, setPayment] = useState('Cash on Delivery')

  const [receipt, setReceipt] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // =====================================
  // CART TOTAL
  // =====================================
  const total = cart.reduce(
    (sum, item) =>
      sum + Number(item.price || 0) * Number(item.qty || 0),
    0
  )

  // =====================================
  // SUBMIT ORDER
  // =====================================
  async function submit(e) {
    e.preventDefault()
    setError('')

    if (loading) return

    if (!name.trim() || !phone.trim() || !address.trim()) {
      setError('Please complete all delivery information.')
      return
    }

    if (!cart.length) {
      setError('Your cart is empty!')
      return
    }

    setLoading(true)

    try {
      // 1. GET AUTHENTICATED USER
      const {
        data: { user: authUser },
        error: authError
      } = await supabase.auth.getUser()

      if (authError) throw authError

      if (!authUser) {
        navigate('/login')
        return
      }

      // 2. CHECK PRODUCT IDs
      const productIds = [
        ...new Set(cart.map(item => item.id))
      ]

      if (
        productIds.length === 0 ||
        productIds.some(id => id === undefined || id === null)
      ) {
        throw new Error('Invalid product in your cart.')
      }

      // 3. GET LATEST PRODUCTS FROM SUPABASE
      const {
        data: latestProducts,
        error: productError
      } = await supabase
        .from('products')
        .select('*')
        .in('id', productIds)

      if (productError) throw productError

      if (!latestProducts || latestProducts.length !== productIds.length) {
        throw new Error(
          'Some products are no longer available. Please check your cart.'
        )
      }

      // 4. UPDATE PRODUCT PRICES
      const updatedItems = cart.map(item => {
        const latest = latestProducts.find(
          product => String(product.id) === String(item.id)
        )

        if (!latest) {
          throw new Error(
            `${item.name} is no longer available.`
          )
        }

        const qty = Number(item.qty || 0)

        if (!Number.isInteger(qty) || qty < 1) {
          throw new Error('Invalid product quantity.')
        }

        const originalPrice = Number(latest.price || 0)
        const saleActive = isSaleActive(latest)

        const currentPrice = getSalePrice(latest)

        return {
          ...item,
          id: latest.id,
          name: latest.name,
          image: latest.image,
          price: currentPrice,
          original_price: originalPrice,
          discount: saleActive
            ? Number(latest.discount || 0)
            : 0,
          sale_end: latest.sale_end,
          qty
        }
      })

      // 5. CALCULATE FINAL TOTAL
      const finalTotal = updatedItems.reduce(
        (sum, item) =>
          sum + Number(item.price) * Number(item.qty),
        0
      )

      // 6. PREPARE ORDER DATA
      const orderData = {
        user_id: authUser.id,
        customer_email: authUser.email,
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        payment,
        items: updatedItems,
        total: Number(finalTotal.toFixed(2)),
        status: 'Pending'
      }

      console.log('ORDER DATA:', orderData)

      // 7. SAVE ORDER TO SUPABASE
      const {
        data,
        error: orderError
      } = await supabase
        .from('orders')
        .insert(orderData)
        .select()
        .single()

      if (orderError) throw orderError

      if (!data) {
        throw new Error(
          'Order was not returned from Supabase.'
        )
      }

      // 8. PREPARE RECEIPT
      const savedOrder = {
        ...data,
        date: data.created_at
          ? new Date(data.created_at).toLocaleString()
          : new Date().toLocaleString()
      }

      // 9. CLEAR CART AFTER SUCCESS
      localStorage.removeItem('l-cart')

      window.dispatchEvent(
        new Event('cart-updated')
      )

      setCart([])
      setReceipt(savedOrder)

    } catch (err) {
      console.error('Checkout Error:', err)

      setError(
        err.message ||
        'Could not place your order. Please try again.'
      )

    } finally {
      setLoading(false)
    }
  }

  // =====================================
  // PRINT INVOICE
  // =====================================
  function printReceipt() {
    window.print()
  }

  // =====================================
  // SUCCESS RECEIPT
  // =====================================
  if (receipt) {
    const qrData = JSON.stringify({
      orderId: receipt.id,
      total: receipt.total,
      payment: receipt.payment,
      status: receipt.status
    })

    return (
      <div className="receipt-page">
        <div className="receipt-card">

          <div className="receipt-success">
            <CheckCircle size={55} />

            <h1>Order Successful!</h1>

            <p>
              Thank you for shopping with L_online ♡
            </p>
          </div>

          <div className="receipt-brand">
            <h2>L_online ♡</h2>

            <p>Beauty, Delivered with Love</p>

            <span>OFFICIAL ORDER RECEIPT</span>
          </div>

          <div className="receipt-order-info">
            <div>
              <small>Order Number</small>
              <strong>#{receipt.id}</strong>
            </div>

            <div>
              <small>Order Date</small>
              <strong>{receipt.date}</strong>
            </div>

            <div>
              <small>Payment Method</small>
              <strong>{receipt.payment}</strong>
            </div>

            <div>
              <small>Order Status</small>
              <strong className="receipt-pending">
                {receipt.status}
              </strong>
            </div>
          </div>

          <div className="receipt-divider" />

          <h3>Customer Information</h3>

          <div className="receipt-customer">
            <p>
              <User size={16} />
              {receipt.name}
            </p>

            <p>
              <Phone size={16} />
              {receipt.phone}
            </p>

            <p>
              <MapPin size={16} />
              {receipt.address}
            </p>

            <p>
              ✉ {receipt.customer_email}
            </p>
          </div>

          <div className="receipt-divider" />

          <h3>Order Details</h3>

          <div className="receipt-items">
            {(receipt.items || []).map((item, index) => (
              <div
                className="receipt-item"
                key={item.id ?? index}
              >
                <div>
                  <strong>{item.name}</strong>

                  <small>
                    ${Number(item.price).toFixed(2)}
                    {' × '}
                    {item.qty}

                    {Number(item.discount) > 0 && (
                      <span
                        style={{
                          color: '#e83e79',
                          marginLeft: 6
                        }}
                      >
                        (-{item.discount}%)
                      </span>
                    )}
                  </small>

                  {Number(item.discount) > 0 && (
                    <small
                      style={{
                        color: '#999',
                        textDecoration: 'line-through'
                      }}
                    >
                      Original: $
                      {Number(
                        item.original_price || item.price
                      ).toFixed(2)}
                    </small>
                  )}
                </div>

                <strong>
                  $
                  {(
                    Number(item.price) *
                    Number(item.qty)
                  ).toFixed(2)}
                </strong>
              </div>
            ))}
          </div>

          <div className="receipt-divider" />

          <div className="receipt-total">
            <span>Subtotal</span>

            <strong>
              ${Number(receipt.total).toFixed(2)}
            </strong>
          </div>

          <div className="receipt-total">
            <span>Delivery</span>
            <strong>FREE</strong>
          </div>

          <div className="receipt-grand-total">
            <span>Grand Total</span>

            <strong>
              ${Number(receipt.total).toFixed(2)}
            </strong>
          </div>

          <div className="receipt-qr">
            <h3>Your Order QR Code ♡</h3>

            <p>
              Scan to view your order information
            </p>

            <div className="receipt-qr-image">
              <QRCodeSVG
                value={qrData}
                size={180}
                level="H"
                includeMargin
              />
            </div>

            <small>
              Order ID: #{receipt.id}
            </small>

            {receipt.payment === 'ABA Pay' && (
              <p className="receipt-aba-note">
                Please complete your payment using the
                official ABA KHQR provided by the shop.
              </p>
            )}
          </div>

          <div className="receipt-thankyou">
            <Heart size={17} fill="currentColor" />

            <p>
              Thank you for supporting L_online!
            </p>

            <small>
              We hope you love your purchase ♡
            </small>
          </div>

          <div className="receipt-buttons">
            <button onClick={printReceipt}>
              <Printer size={18} />
              Print Invoice
            </button>

            <button onClick={() => navigate('/')}>
              <Home size={18} />
              Continue Shopping
            </button>
          </div>

        </div>
      </div>
    )
  }

  // =====================================
  // EMPTY CART
  // =====================================
  if (!cart.length) {
    return (
      <div className="cute-checkout-empty">
        <ShoppingBag size={50} />

        <h2>Your Cart is Empty ♡</h2>

        <p>
          Let's find something lovely for you!
        </p>

        <Link to="/" className="checkout-submit">
          Shop Now
        </Link>
      </div>
    )
  }

  // =====================================
  // CHECKOUT FORM
  // =====================================
  return (
    <div className="cute-checkout-page">

      <Link to="/cart" className="checkout-back">
        <ArrowLeft size={18} />
        Back to Cart
      </Link>

      <div className="checkout-heading">
        <span className="checkout-pink-icon">
          <Heart size={24} fill="currentColor" />
        </span>

        <h1>Complete Your Order</h1>

        <p>
          A little beauty, delivered with love ♡
        </p>
      </div>

      <form
        className="cute-checkout-layout"
        onSubmit={submit}
      >

        <div className="checkout-left">

          {/* DELIVERY INFORMATION */}
          <section className="checkout-box">

            <div className="checkout-section-title">
              <MapPin size={20} />
              <h2>Delivery Information</h2>
            </div>

            <label>Full Name</label>

            <div className="checkout-input">
              <User size={18} />

              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Enter your full name"
                required
              />
            </div>

            <label>Phone Number</label>

            <div className="checkout-input">
              <Phone size={18} />

              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="Enter your phone number"
                required
              />
            </div>

            <label>Delivery Address</label>

            <textarea
              className="checkout-address"
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Enter your delivery address..."
              required
            />

          </section>

          {/* PAYMENT METHOD */}
          <section className="checkout-box">

            <div className="checkout-section-title">
              <CreditCard size={20} />
              <h2>Payment Method</h2>
            </div>

            <div className="payment-options">

              <label
                className={`payment-option ${
                  payment === 'Cash on Delivery'
                    ? 'payment-active'
                    : ''
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="Cash on Delivery"
                  checked={payment === 'Cash on Delivery'}
                  onChange={e => setPayment(e.target.value)}
                />

                <span className="payment-icon">
                  💵
                </span>

                <span>
                  <strong>Cash on Delivery</strong>
                  <small>
                    Pay when your order arrives
                  </small>
                </span>
              </label>

              <label
                className={`payment-option ${
                  payment === 'ABA Pay'
                    ? 'payment-active'
                    : ''
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="ABA Pay"
                  checked={payment === 'ABA Pay'}
                  onChange={e => setPayment(e.target.value)}
                />

                <span className="payment-icon">
                  💳
                </span>

                <span>
                  <strong>ABA Pay</strong>
                  <small>
                    Pay using ABA Mobile
                  </small>
                </span>
              </label>

            </div>

            {/* ABA PAYMENT */}
            {payment === 'ABA Pay' && (
              <div className="aba-payment-box">

                <div className="aba-payment-header">
                  <CheckCircle size={20} />

                  <div>
                    <strong>ABA Payment</strong>

                    <p>
                      Use the shop's official ABA KHQR to pay
                    </p>
                  </div>
                </div>

                <div className="aba-qr-frame">
                  <img
                    src="/aba-qr.png"
                    alt="ABA KHQR"
                    onError={e => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                </div>

                <div className="aba-account-name">
                  <small>Account Name</small>
                  <strong>VEN SREYLEAK</strong>
                </div>

                <div className="aba-amount">
                  <small>Amount to Pay</small>

                  <strong>
                    ${total.toFixed(2)}
                  </strong>
                </div>

                <p className="aba-note">
                  Please pay the correct amount using the
                  official ABA KHQR before confirming your order.
                </p>

              </div>
            )}

          </section>

        </div>

        {/* ORDER SUMMARY */}
        <aside className="checkout-box checkout-summary">

          <div className="checkout-section-title">
            <ShoppingBag size={20} />
            <h2>Order Summary</h2>
          </div>

          <div className="checkout-items">

            {cart.map((item, index) => (
              <div
                className="checkout-product"
                key={item.id ?? index}
              >
                <div className="checkout-product-info">
                  <strong>{item.name}</strong>

                  <small>
                    Qty: {item.qty}
                  </small>

                  {Number(item.discount) > 0 && (
                    <small
                      style={{
                        color: '#e83e79',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <Tag size={13} />
                      {item.discount}% OFF
                    </small>
                  )}
                </div>

                <span>
                  $
                  {(
                    Number(item.price) *
                    Number(item.qty)
                  ).toFixed(2)}
                </span>
              </div>
            ))}

          </div>

          <div className="checkout-price-line">
            <span>Subtotal</span>

            <span>
              ${total.toFixed(2)}
            </span>
          </div>

          <div className="checkout-price-line">
            <span>Delivery</span>

            <span className="checkout-free">
              FREE
            </span>
          </div>

          <div className="checkout-grand-total">
            <span>Total</span>

            <strong>
              ${total.toFixed(2)}
            </strong>
          </div>

          {error && (
            <p
              style={{
                color: '#dc2626',
                background: '#fff1f2',
                padding: '12px',
                borderRadius: '10px',
                margin: '12px 0'
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="checkout-submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2
                  size={18}
                  className="checkout-loading-icon"
                />
                Placing Order...
              </>
            ) : (
              'Confirm Order ♡'
            )}
          </button>

          <div className="checkout-safe">
            <Heart size={15} fill="currentColor" />
            Thank you for shopping with L_online
          </div>

        </aside>

      </form>
    </div>
  )
}
