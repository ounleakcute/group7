
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Package,
  Clock,
  CheckCircle,
  XCircle,
  ShoppingBag,
  ArrowLeft,
  RefreshCw,
  Image as ImageIcon
} from 'lucide-react'

import {
  collection,
  getDocs,
  query,
  where
} from 'firebase/firestore'

import { db } from '../lib/firebase'
import { useAuth } from '../context/AuthContext'

export default function MyOrders() {
  const { user } = useAuth()

  const userId = user?.id || user?.uid

  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // =====================================
  // DATE HELPER
  // =====================================

  function getDateValue(date) {
    if (!date) return 0

    if (typeof date.toDate === 'function') {
      return date.toDate().getTime()
    }

    const value = new Date(date).getTime()

    return Number.isNaN(value) ? 0 : value
  }

  // =====================================
  // FETCH ORDERS FROM FIREBASE
  // =====================================

  async function fetchOrders() {
    if (!userId) {
      setOrders([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const ordersQuery = query(
        collection(db, 'orders'),
        where('user_id', '==', userId)
      )

      const snapshot = await getDocs(ordersQuery)

      const orderList = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }))

      orderList.sort((a, b) =>
        getDateValue(b.created_at) -
        getDateValue(a.created_at)
      )

      setOrders(orderList)

    } catch (err) {
      console.error('Firebase Fetch Orders Error:', err)

      setError(
        'មិនអាចទាញយក Order បានទេ។ សូមព្យាយាមម្ដងទៀត។'
      )

    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOrders()
  }, [userId])

  // =====================================
  // FORMAT DATE
  // =====================================

  function formatDate(date) {
    if (!date) return 'Date unavailable'

    const dateValue = typeof date.toDate === 'function'
      ? date.toDate()
      : date

    const parsedDate = new Date(dateValue)

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Date unavailable'
    }

    return parsedDate.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // =====================================
  // ORDER STATUS
  // =====================================

  function getStatus(status) {
    const value = (status || 'Pending').toLowerCase()

    if (
      value === 'completed' ||
      value === 'delivered'
    ) {
      return {
        label: 'Completed',
        className: 'order-status completed',
        icon: <CheckCircle size={16} />
      }
    }

    if (
      value === 'cancelled' ||
      value === 'canceled'
    ) {
      return {
        label: 'Cancelled',
        className: 'order-status cancelled',
        icon: <XCircle size={16} />
      }
    }

    if (
      value === 'processing' ||
      value === 'shipping' ||
      value === 'shipped'
    ) {
      return {
        label: value === 'shipping' || value === 'shipped'
          ? 'Shipping'
          : 'Processing',
        className: 'order-status processing',
        icon: <Package size={16} />
      }
    }

    return {
      label: 'Pending',
      className: 'order-status pending',
      icon: <Clock size={16} />
    }
  }

  // =====================================
  // PRODUCT DETAILS
  // =====================================

  function getItemName(item) {
    return (
      item.name ||
      item.title ||
      item.product_name ||
      'Product'
    )
  }

  function getItemImage(item) {
    return (
      item.image ||
      item.img ||
      item.thumbnail ||
      item.product_image ||
      item.image_url ||
      ''
    )
  }

  function getItemPrice(item) {
    return Number(item.price || 0)
  }

  function getItemQty(item) {
    return Number(item.qty || item.quantity || 1)
  }

  // =====================================
  // LOADING SCREEN
  // =====================================

  if (loading) {
    return (
      <div className="my-orders-page">
        <div className="orders-loading">
          <RefreshCw
            className="loading-icon"
            size={30}
          />

          <p>Loading your orders...</p>
        </div>
      </div>
    )
  }

  // =====================================
  // MAIN PAGE
  // =====================================

  return (
    <div className="my-orders-page">

      <div className="orders-container">

        {/* BACK BUTTON */}
        <Link to="/" className="orders-back">
          <ArrowLeft size={18} />
          Back to Shopping
        </Link>

        {/* HEADING */}
        <div className="orders-heading">

          <div className="orders-heading-icon">
            <ShoppingBag size={27} />
          </div>

          <div>
            <h1>My Orders</h1>
            <p>
              មើលប្រវត្តិការបញ្ជាទិញរបស់អ្នក 💗
            </p>
          </div>

        </div>

        {/* SUMMARY */}
        <div className="orders-summary">

          <div>
            <span>Total Orders</span>
            <strong>{orders.length}</strong>
          </div>

          <div>
            <span>Completed</span>

            <strong>
              {
                orders.filter(order =>
                  ['completed', 'delivered'].includes(
                    (order.status || '').toLowerCase()
                  )
                ).length
              }
            </strong>
          </div>

          <div>
            <span>Pending</span>

            <strong>
              {
                orders.filter(order =>
                  (order.status || 'pending').toLowerCase() === 'pending'
                ).length
              }
            </strong>
          </div>

        </div>

        {/* ERROR */}
        {error && (
          <div className="orders-error">

            <p>{error}</p>

            <button onClick={fetchOrders}>
              <RefreshCw size={15} />
              Try Again
            </button>

          </div>
        )}

        {/* EMPTY ORDERS */}
        {!error && orders.length === 0 && (
          <div className="orders-empty">

            <div className="empty-order-icon">
              <Package size={45} />
            </div>

            <h2>No Orders Yet</h2>

            <p>
              អ្នកមិនទាន់មានការបញ្ជាទិញនៅឡើយទេ។
            </p>

            <Link to="/" className="shop-now-btn">
              <ShoppingBag size={18} />
              Start Shopping
            </Link>

          </div>
        )}

        {/* ORDER LIST */}
        {!error && orders.length > 0 && (
          <div className="orders-list">

            {orders.map(order => {

              const status = getStatus(order.status)

              const items = Array.isArray(order.items)
                ? order.items
                : []

              return (
                <div
                  className="order-card"
                  key={order.id}
                >

                  {/* ORDER HEADER */}
                  <div className="order-card-header">

                    <div>
                      <span className="order-label">
                        ORDER ID
                      </span>

                      <h3>#{order.id}</h3>

                      <p>
                        {formatDate(order.created_at)}
                      </p>
                    </div>

                    <span className={status.className}>
                      {status.icon}
                      {status.label}
                    </span>

                  </div>

                  {/* PRODUCT ITEMS */}
                  <div className="order-items">

                    {items.map((item, index) => {

                      const image = getItemImage(item)

                      return (
                        <div
                          className="order-item"
                          key={item.id || index}
                        >

                          {/* PRODUCT IMAGE */}
                          <div className="order-item-icon">

                            {image ? (
                              <img
                                src={image}
                                alt={getItemName(item)}
                                style={{
                                  width: '65px',
                                  height: '65px',
                                  objectFit: 'cover',
                                  borderRadius: '12px',
                                  display: 'block'
                                }}
                                onError={e => {
                                  e.currentTarget.style.display = 'none'
                                  e.currentTarget.nextElementSibling.style.display = 'flex'
                                }}
                              />
                            ) : null}

                            <div
                              className="order-item-image-fallback"
                              style={{
                                display: image ? 'none' : 'flex',
                                width: '65px',
                                height: '65px',
                                borderRadius: '12px',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: '#fff0f6',
                                color: '#e879a5'
                              }}
                            >
                              {image ? (
                                <ImageIcon size={25} />
                              ) : (
                                <ShoppingBag size={25} />
                              )}
                            </div>

                          </div>

                          {/* PRODUCT INFO */}
                          <div className="order-item-info">

                            <strong>
                              {getItemName(item)}
                            </strong>

                            <span>
                              Qty: {getItemQty(item)}
                            </span>

                            <span>
                              ${getItemPrice(item).toFixed(2)} / item
                            </span>

                          </div>

                          {/* PRODUCT TOTAL */}
                          <strong className="order-item-price">
                            ${
                              (
                                getItemPrice(item) *
                                getItemQty(item)
                              ).toFixed(2)
                            }
                          </strong>

                        </div>
                      )
                    })}

                    {items.length === 0 && (
                      <p className="no-order-items">
                        No product details available.
                      </p>
                    )}

                  </div>

                  {/* ORDER FOOTER */}
                  <div className="order-card-footer">

                    <div>
                      <span>Total Amount</span>

                      <strong>
                        ${Number(order.total || 0).toFixed(2)}
                      </strong>
                    </div>

                    <span className="order-payment">
                      {order.payment || 'Payment not specified'}
                    </span>

                  </div>

                </div>
              )
            })}

          </div>
        )}

      </div>

    </div>
  )
}
