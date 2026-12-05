
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Package, Clock, CheckCircle, XCircle,
  ShoppingBag, ArrowLeft, RefreshCw
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function MyOrders() {
  const { user } = useAuth()

  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function fetchOrders() {
    if (!user?.id) {
      setOrders([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Fetch orders error:', error)
      setError('មិនអាចទាញយក Order បានទេ។ សូមព្យាយាមម្ដងទៀត។')
    } else {
      setOrders(data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchOrders()
  }, [user?.id])

  function getStatus(status) {
    const value = (status || 'Pending').toLowerCase()

    if (value === 'completed' || value === 'delivered') {
      return {
        label: 'Completed',
        className: 'order-status completed',
        icon: <CheckCircle size={16} />
      }
    }

    if (value === 'cancelled' || value === 'canceled') {
      return {
        label: 'Cancelled',
        className: 'order-status cancelled',
        icon: <XCircle size={16} />
      }
    }

    if (value === 'processing' || value === 'shipping') {
      return {
        label: value === 'shipping' ? 'Shipping' : 'Processing',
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

  function formatDate(date) {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  function getItemName(item) {
    return item.name || item.title || item.product_name || 'Product'
  }

  function getItemPrice(item) {
    return Number(item.price || 0)
  }

  function getItemQty(item) {
    return Number(item.qty || item.quantity || 1)
  }

  if (loading) {
    return (
      <div className="my-orders-page">
        <div className="orders-loading">
          <RefreshCw className="loading-icon" size={30} />
          <p>Loading your orders...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="my-orders-page">
      <div className="orders-container">

        <Link to="/" className="orders-back">
          <ArrowLeft size={18} />
          Back to Shopping
        </Link>

        <div className="orders-heading">
          <div className="orders-heading-icon">
            <ShoppingBag size={27} />
          </div>

          <div>
            <h1>My Orders</h1>
            <p>មើលប្រវត្តិការបញ្ជាទិញរបស់អ្នក 💗</p>
          </div>
        </div>

        <div className="orders-summary">
          <div>
            <span>Total Orders</span>
            <strong>{orders.length}</strong>
          </div>

          <div>
            <span>Completed</span>
            <strong>
              {orders.filter(order =>
                ['completed', 'delivered'].includes(
                  (order.status || '').toLowerCase()
                )
              ).length}
            </strong>
          </div>

          <div>
            <span>Pending</span>
            <strong>
              {orders.filter(order =>
                (order.status || 'pending').toLowerCase() === 'pending'
              ).length}
            </strong>
          </div>
        </div>

        {error && (
          <div className="orders-error">
            <p>{error}</p>
            <button onClick={fetchOrders}>Try Again</button>
          </div>
        )}

        {!error && orders.length === 0 && (
          <div className="orders-empty">
            <div className="empty-order-icon">
              <Package size={45} />
            </div>

            <h2>No Orders Yet</h2>
            <p>អ្នកមិនទាន់មានការបញ្ជាទិញនៅឡើយទេ។</p>

            <Link to="/" className="shop-now-btn">
              <ShoppingBag size={18} />
              Start Shopping
            </Link>
          </div>
        )}

        {!error && orders.length > 0 && (
          <div className="orders-list">
            {orders.map(order => {
              const status = getStatus(order.status)
              const items = Array.isArray(order.items)
                ? order.items
                : []

              return (
                <div className="order-card" key={order.id}>
                  <div className="order-card-header">
                    <div>
                      <span className="order-label">ORDER ID</span>
                      <h3>#{order.id}</h3>
                      <p>{formatDate(order.created_at)}</p>
                    </div>

                    <span className={status.className}>
                      {status.icon}
                      {status.label}
                    </span>
                  </div>

                  <div className="order-items">
                    {items.map((item, index) => (
                      <div
                        className="order-item"
                        key={item.id || index}
                      >
                        <div className="order-item-icon">
                          <ShoppingBag size={19} />
                        </div>

                        <div className="order-item-info">
                          <strong>{getItemName(item)}</strong>
                          <span>
                            Qty: {getItemQty(item)}
                          </span>
                        </div>

                        <strong className="order-item-price">
                          ${(getItemPrice(item) * getItemQty(item)).toFixed(2)}
                        </strong>
                      </div>
                    ))}

                    {items.length === 0 && (
                      <p className="no-order-items">
                        No product details available.
                      </p>
                    )}
                  </div>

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
