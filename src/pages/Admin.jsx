
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  Plus, Trash2, Package, ShoppingBag, Users, Mail,
  Link2, Pencil, LayoutDashboard, Search, X,
  TrendingUp, Clock, CheckCircle, Sparkles, RefreshCw,
  Tag, CalendarClock, Percent, Flame
} from 'lucide-react'

// Convert date to local datetime input format
function toLocalDateTime(value) {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

// Check whether a discount is currently active
function isSaleActive(product) {
  if (Number(product.discount || 0) <= 0) return false

  if (!product.sale_end) return true

  return new Date(product.sale_end).getTime() > Date.now()
}

// Calculate discounted price
function getSalePrice(product) {
  const price = Number(product.price || 0)
  const discount = Number(product.discount || 0)

  return price - (price * discount / 100)
}

export default function Admin() {
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [messages, setMessages] = useState([])
  const [totalUsers, setTotalUsers] = useState(0)

  const [tab, setTab] = useState('dashboard')
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const emptyForm = {
    name: '',
    price: '',
    category: 'Cleanser',
    image: '',
    description: '',
    discount: '0',
    sale_end: ''
  }

  const [form, setForm] = useState(emptyForm)

  // LOAD PRODUCTS
  async function loadProducts() {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('id', { ascending: true })

    if (error) {
      console.error('Products:', error.message)
      return
    }

    const list = data || []
    setProducts(list)
    localStorage.setItem('l-products', JSON.stringify(list))
  }

  // LOAD ORDERS
  async function loadOrders() {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Orders:', error.message)
      return
    }

    setOrders(data || [])
  }

  // LOAD USERS
  async function loadTotalUsers() {
    const { count, error } = await supabase
      .from('user_roles')
      .select('*', { count: 'exact', head: true })

    if (error) {
      console.error('Users:', error.message)
      return
    }

    setTotalUsers(count || 0)
  }

  // LOAD MESSAGES
  async function loadMessages() {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Messages:', error.message)
      return
    }

    setMessages(data || [])
  }

  // LOAD ALL
  async function loadDashboard() {
    setLoading(true)

    try {
      await Promise.all([
        loadProducts(),
        loadOrders(),
        loadTotalUsers(),
        loadMessages()
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  // REFRESH
  async function refreshDashboard() {
    setRefreshing(true)

    try {
      await Promise.all([
        loadProducts(),
        loadOrders(),
        loadTotalUsers(),
        loadMessages()
      ])
    } finally {
      setRefreshing(false)
    }
  }

  // REALTIME
  useEffect(() => {
    const ordersChannel = supabase
      .channel('admin-orders')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders'
      }, loadOrders)
      .subscribe()

    const usersChannel = supabase
      .channel('admin-users')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'user_roles'
      }, loadTotalUsers)
      .subscribe()

    const messagesChannel = supabase
      .channel('admin-messages')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'messages'
      }, loadMessages)
      .subscribe()

    const productsChannel = supabase
      .channel('admin-products')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'products'
      }, loadProducts)
      .subscribe()

    return () => {
      supabase.removeChannel(ordersChannel)
      supabase.removeChannel(usersChannel)
      supabase.removeChannel(messagesChannel)
      supabase.removeChannel(productsChannel)
    }
  }, [])

  // ADD / EDIT PRODUCT
  async function saveProduct(e) {
    e.preventDefault()
    if (saving) return

    if (!form.name.trim() || !form.price || !form.image.trim()) {
      alert('Please complete product information.')
      return
    }

    const price = Number(form.price)
    const discount = Number(form.discount || 0)

    if (!Number.isFinite(price) || price < 0) {
      alert('Please enter a valid price.')
      return
    }

    if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
      alert('Discount must be between 0 and 100%.')
      return
    }

    if (discount > 0 && form.sale_end) {
      if (new Date(form.sale_end).getTime() <= Date.now()) {
        alert('Sale end date must be in the future.')
        return
      }
    }

    setSaving(true)

    const productData = {
      name: form.name.trim(),
      price,
      category: form.category,
      image: form.image.trim(),
      description: form.description.trim(),
      discount,
      sale_end: discount > 0 && form.sale_end
        ? new Date(form.sale_end).toISOString()
        : null,
      rating: editing !== null
        ? products.find(p => String(p.id) === String(editing))?.rating || 4.8
        : 4.8
    }

    try {
      let result

      if (editing !== null) {
        result = await supabase
          .from('products')
          .update(productData)
          .eq('id', editing)
      } else {
        result = await supabase
          .from('products')
          .insert(productData)
      }

      if (result.error) throw result.error

      await loadProducts()
      setForm(emptyForm)
      setEditing(null)

      alert(
        editing !== null
          ? 'Product updated successfully! ❤️'
          : 'Product added successfully! ❤️'
      )
    } catch (error) {
      alert('Save failed: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  // DELETE PRODUCT
  async function deleteProduct(id) {
    if (!confirm('Delete this product?')) return

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)

    if (error) {
      alert('Delete failed: ' + error.message)
      return
    }

    await loadProducts()

    if (String(editing) === String(id)) {
      setEditing(null)
      setForm(emptyForm)
    }

    alert('Product deleted! ❤️')
  }

  // EDIT PRODUCT
  function editProduct(p) {
    setEditing(p.id)

    setForm({
      name: p.name || '',
      price: p.price ?? '',
      category: p.category || 'Cleanser',
      image: p.image || '',
      description: p.description || '',
      discount: String(p.discount ?? 0),
      sale_end: toLocalDateTime(p.sale_end)
    })

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // CANCEL EDIT
  function cancelEdit() {
    setEditing(null)
    setForm(emptyForm)
  }

  // UPDATE ORDER
  async function updateOrder(id, status) {
    const { data, error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', id)
      .select()
      .single()

    if (error) {
      alert('Cannot update order: ' + error.message)
      return
    }

    setOrders(prev =>
      prev.map(o => String(o.id) === String(id) ? data : o)
    )
  }

  const filteredProducts = products.filter(p =>
    p.name?.toLowerCase().includes(search.toLowerCase())
  )

  const activeSales = products.filter(isSaleActive).length

  const stats = [
    { label: 'Products', value: products.length, icon: Package, color: 'pink' },
    { label: 'Orders', value: orders.length, icon: ShoppingBag, color: 'purple' },
    { label: 'Customers', value: totalUsers, icon: Users, color: 'blue' },
    { label: 'Messages', value: messages.length, icon: Mail, color: 'orange' }
  ]

  if (loading) {
    return (
      <main className="page admin-page">
        <div className="admin-empty">
          <Package size={35} />
          <h3>Loading...</h3>
        </div>
      </main>
    )
  }

  return (
    <main className="page admin-page">

      {/* HEADER */}
      <section className="dashboard-welcome">
        <div>
          <h1>Welcome Back! 🎀</h1>
          <p>Here's what's happening in your shop today.</p>
        </div>

        <div className="dashboard-date">
          <LayoutDashboard size={20} />
          <span>My Dashboard</span>
        </div>
      </section>

      <section className="admin-dashboard-panel">

        <div className="admin-panel-heading">
          <div>
            <h2>My Shop</h2>
            <p>Manage your products, orders and customers.</p>
          </div>
          <div className="panel-decoration">
            <Sparkles size={25} />
          </div>
        </div>

        {/* NAVIGATION */}
        <div className="admin-tabs">
          <button
            onClick={() => setTab('dashboard')}
            className={tab === 'dashboard' ? 'tab-active' : ''}
          >
            <LayoutDashboard size={17} /> Dashboard
          </button>

          <button
            onClick={() => setTab('products')}
            className={tab === 'products' ? 'tab-active' : ''}
          >
            <Package size={17} /> Products
            <span>{products.length}</span>
          </button>

          <button
            onClick={() => setTab('orders')}
            className={tab === 'orders' ? 'tab-active' : ''}
          >
            <ShoppingBag size={17} /> Orders
            <span>{orders.length}</span>
          </button>

          <button
            onClick={() => setTab('messages')}
            className={tab === 'messages' ? 'tab-active' : ''}
          >
            <Mail size={17} /> Messages
            <span>{messages.length}</span>
          </button>

          <button
            type="button"
            onClick={refreshDashboard}
            disabled={refreshing}
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : ''}
            />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {/* DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="admin-content">

            <div className="admin-list-heading">
              <h2>Shop Overview</h2>
              <button
                type="button"
                className="secondary-btn"
                onClick={refreshDashboard}
                disabled={refreshing}
              >
                <RefreshCw size={16} /> Refresh
              </button>
            </div>

            <section className="admin-stats">
              {stats.map(item => {
                const Icon = item.icon

                return (
                  <div
                    className={`admin-stat-card ${item.color}`}
                    key={item.label}
                  >
                    <div className="admin-stat-top">
                      <div className="admin-stat-icon">
                        <Icon size={23} />
                      </div>
                      <TrendingUp size={17} className="stat-trend" />
                    </div>

                    <h2>{item.value}</h2>
                    <h3>{item.label}</h3>
                  </div>
                )
              })}
            </section>

            {/* FLASH SALE SUMMARY */}
            <div className="admin-sale-summary">
              <div className="admin-sale-summary-icon">
                <Flame size={25} />
              </div>
              <div>
                <h3>Active Flash Sales</h3>
                <p>Products currently on discount</p>
              </div>
              <strong>{activeSales}</strong>
            </div>

            <div className="admin-list-heading">
              <h2>Latest Orders</h2>
              <button
                className="secondary-btn"
                type="button"
                onClick={() => setTab('orders')}
              >
                View All
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="admin-empty">
                <ShoppingBag size={35} />
                <h3>No orders yet</h3>
              </div>
            ) : (
              <div className="admin-order-grid">
                {orders.slice(0, 3).map(o => (
                  <div className="admin-order-card" key={o.id}>
                    <div className="order-card-top">
                      <div>
                        <span>ORDER</span>
                        <h3>#{o.id}</h3>
                      </div>
                      <div className="order-icon">
                        <ShoppingBag size={20} />
                      </div>
                    </div>

                    <div className="order-customer">
                      <p>
                        <b>Customer</b>
                        <span>{o.name || '—'}</span>
                      </p>
                      <p>
                        <b>Email</b>
                        <span>{o.customer_email || o.email || '—'}</span>
                      </p>
                      <p>
                        <b>Date</b>
                        <span>
                          {o.created_at
                            ? new Date(o.created_at).toLocaleString()
                            : '—'}
                        </span>
                      </p>
                    </div>

                    <div className="order-card-bottom">
                      <div>
                        <span>Total</span>
                        <strong>${Number(o.total || 0).toFixed(2)}</strong>
                      </div>
                      <span>{o.status || 'Pending'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PRODUCTS */}
        {tab === 'products' && (
          <div className="admin-content">

            {/* PRODUCT FORM */}
            <form className="admin-form" onSubmit={saveProduct}>
              <div className="form-heading">
                <div className="form-heading-icon">
                  {editing !== null
                    ? <Pencil size={21} />
                    : <Plus size={22} />}
                </div>
                <div>
                  <h2>
                    {editing !== null ? 'Edit Product' : 'Add Product'}
                  </h2>
                  <p>Add products and manage Flash Sale discounts.</p>
                </div>
              </div>

              <div className="admin-form-grid">

                <div className="admin-field">
                  <label>Product Name</label>
                  <input
                    value={form.name}
                    onChange={e =>
                      setForm({ ...form, name: e.target.value })
                    }
                    placeholder="Product name"
                    required
                  />
                </div>

                <div className="admin-field">
                  <label>Price ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={e =>
                      setForm({ ...form, price: e.target.value })
                    }
                    placeholder="0.00"
                    required
                  />
                </div>

                <div className="admin-field">
                  <label>Category</label>
                  <select
                    value={form.category}
                    onChange={e =>
                      setForm({ ...form, category: e.target.value })
                    }
                  >
                    <option>Cleanser</option>
                    <option>Toner</option>
                    <option>Serum</option>
                    <option>Moisturizer</option>
                    <option>Sunscreen</option>
                    <option>Mask</option>
                    <option>Eye Cream</option>
                    <option>Skincare Set</option>
                    <option>Beauty</option>
                    <option>Accessories</option>
                    <option>Home</option>
                    <option>Tech</option>
                  </select>
                </div>

                <div className="admin-field">
                  <label>
                    <Link2 size={15} /> Image URL
                  </label>
                  <input
                    type="url"
                    value={form.image}
                    onChange={e =>
                      setForm({ ...form, image: e.target.value })
                    }
                    placeholder="https://..."
                    required
                  />
                </div>
              </div>

              {/* IMAGE PREVIEW */}
              {form.image && (
                <div className="admin-image-preview">
                  <span>Image Preview</span>
                  <img
                    src={form.image}
                    alt="Preview"
                    onError={e => {
                      e.currentTarget.style.display = 'none'
                    }}
                    onLoad={e => {
                      e.currentTarget.style.display = 'block'
                    }}
                  />
                </div>
              )}

              <div className="admin-field">
                <label>Description</label>
                <textarea
                  value={form.description}
                  onChange={e =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Product description..."
                  rows="3"
                />
              </div>

              {/* FLASH SALE SETTINGS */}
              <div className="admin-flash-sale-form">
                <div className="admin-flash-sale-heading">
                  <div>
                    <Flame size={22} />
                    <h3>Flash Sale Settings</h3>
                  </div>
                  <span>Optional</span>
                </div>

                <div className="admin-form-grid">

                  <div className="admin-field">
                    <label>
                      <Percent size={15} />
                      Discount (%)
                    </label>

                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={form.discount}
                      onChange={e =>
                        setForm({ ...form, discount: e.target.value })
                      }
                      placeholder="Example: 20"
                    />

                    <small>Enter 0 to remove the discount.</small>
                  </div>

                  <div className="admin-field">
                    <label>
                      <CalendarClock size={15} />
                      Sale End Date & Time
                    </label>

                    <input
                      type="datetime-local"
                      value={form.sale_end}
                      onChange={e =>
                        setForm({ ...form, sale_end: e.target.value })
                      }
                      disabled={Number(form.discount) <= 0}
                    />

                    <small>
                      Leave empty for a sale without an end date.
                    </small>
                  </div>
                </div>

                {/* LIVE PRICE PREVIEW */}
                {Number(form.price) > 0 && Number(form.discount) > 0 && (
                  <div className="admin-sale-preview">
                    <div>
                      <span>Original Price</span>
                      <del>${Number(form.price).toFixed(2)}</del>
                    </div>

                    <div>
                      <span>Sale Price</span>
                      <strong>
                        $
                        {(
                          Number(form.price) *
                          (1 - Number(form.discount) / 100)
                        ).toFixed(2)}
                      </strong>
                    </div>

                    <span className="admin-sale-discount">
                      -{Number(form.discount)}% OFF
                    </span>
                  </div>
                )}
              </div>

              {/* FORM BUTTONS */}
              <div className="admin-form-buttons">
                <button
                  className="primary-btn"
                  type="submit"
                  disabled={saving}
                >
                  {editing !== null
                    ? <Pencil size={17} />
                    : <Plus size={17} />}

                  {saving
                    ? 'Saving...'
                    : editing !== null
                      ? 'Update Product'
                      : 'Add Product'}
                </button>

                {editing !== null && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={cancelEdit}
                  >
                    <X size={17} /> Cancel
                  </button>
                )}
              </div>
            </form>

            {/* PRODUCT LIST */}
            <div className="admin-list-heading">
              <h2>My Products ({products.length})</h2>

              <div className="admin-search">
                <Search size={17} />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search products..."
                />
              </div>
            </div>

            <div className="admin-product-grid">
              {filteredProducts.map(p => {
                const saleActive = isSaleActive(p)

                return (
                  <div className="admin-product-card" key={p.id}>
                    <div className="admin-product-image">
                      <img
                        src={p.image}
                        alt={p.name}
                        onError={e => {
                          e.currentTarget.src =
                            'https://placehold.co/400x400?text=No+Image'
                        }}
                      />

                      <span>{p.category}</span>

                      {saleActive && (
                        <strong className="admin-product-sale-badge">
                          -{Number(p.discount)}% OFF
                        </strong>
                      )}
                    </div>

                    <div className="admin-product-info">
                      <h3>{p.name}</h3>

                      {saleActive ? (
                        <div className="admin-product-sale-prices">
                          <del>${Number(p.price).toFixed(2)}</del>
                          <strong>
                            ${getSalePrice(p).toFixed(2)}
                          </strong>
                        </div>
                      ) : (
                        <strong>
                          ${Number(p.price).toFixed(2)}
                        </strong>
                      )}

                      {saleActive && (
                        <small className="admin-product-sale-end">
                          <Clock size={13} />
                          {p.sale_end
                            ? `Ends ${new Date(p.sale_end).toLocaleString()}`
                            : 'No end date'}
                        </small>
                      )}

                      <div className="admin-product-actions">
                        <button onClick={() => editProduct(p)}>
                          <Pencil size={15} /> Edit
                        </button>

                        <button onClick={() => deleteProduct(p.id)}>
                          <Trash2 size={15} /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}

              {filteredProducts.length === 0 && (
                <div className="admin-empty">
                  <Package size={35} />
                  <h3>No products found</h3>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="admin-content">
            <div className="admin-list-heading">
              <h2>All Orders ({orders.length})</h2>

              <button
                type="button"
                className="secondary-btn"
                onClick={loadOrders}
              >
                <RefreshCw size={16} /> Refresh
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="admin-empty">
                <ShoppingBag size={35} />
                <h3>No orders yet</h3>
              </div>
            ) : (
              <div className="admin-order-grid">
                {orders.map(o => (
                  <div className="admin-order-card" key={o.id}>
                    <div className="order-card-top">
                      <div>
                        <span>ORDER</span>
                        <h3>#{o.id}</h3>
                      </div>

                      <div className="order-icon">
                        <ShoppingBag size={20} />
                      </div>
                    </div>

                    <div className="order-customer">
                      <p>
                        <b>Customer</b>
                        <span>{o.name || '—'}</span>
                      </p>
                      <p>
                        <b>Email</b>
                        <span>{o.customer_email || o.email || '—'}</span>
                      </p>
                      <p>
                        <b>Phone</b>
                        <span>{o.phone || '—'}</span>
                      </p>
                      <p>
                        <b>Address</b>
                        <span>{o.address || '—'}</span>
                      </p>
                      <p>
                        <b>Payment</b>
                        <span>{o.payment || '—'}</span>
                      </p>
                      <p>
                        <b>Date</b>
                        <span>
                          {o.created_at
                            ? new Date(o.created_at).toLocaleString()
                            : '—'}
                        </span>
                      </p>
                    </div>

                    <div className="order-items">
                      <b>Items</b>

                      {Array.isArray(o.items) && o.items.length > 0 ? (
                        <div>
                          {o.items.map((item, index) => (
                            <p key={item.id ?? index}>
                              {item.name} × {item.qty}
                              {' — '}
                              $
                              {(
                                Number(item.price || 0) *
                                Number(item.qty || 0)
                              ).toFixed(2)}
                            </p>
                          ))}
                        </div>
                      ) : (
                        <p>No item details</p>
                      )}
                    </div>

                    <div className="order-card-bottom">
                      <div>
                        <span>Total</span>
                        <strong>
                          ${Number(o.total || 0).toFixed(2)}
                        </strong>
                      </div>

                      <select
                        className={`order-status status-${(
                          o.status || 'Pending'
                        ).toLowerCase()}`}
                        value={o.status || 'Pending'}
                        onChange={e =>
                          updateOrder(o.id, e.target.value)
                        }
                      >
                        <option>Pending</option>
                        <option>Processing</option>
                        <option>Shipped</option>
                        <option>Completed</option>
                        <option>Cancelled</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MESSAGES */}
        {tab === 'messages' && (
          <div className="admin-content">
            <div className="admin-list-heading">
              <h2>Messages ({messages.length})</h2>

              <button
                type="button"
                className="secondary-btn"
                onClick={loadMessages}
              >
                <RefreshCw size={16} /> Refresh
              </button>
            </div>

            {messages.length === 0 ? (
              <div className="admin-empty">
                <Mail size={35} />
                <h3>No messages yet</h3>
              </div>
            ) : (
              <div className="admin-message-grid">
                {messages.map((m, index) => (
                  <div
                    className="admin-message-card"
                    key={m.id ?? index}
                  >
                    <div className="message-avatar">
                      {(m.name || 'C').charAt(0).toUpperCase()}
                    </div>

                    <div className="message-content">
                      <h3>{m.name || 'Customer'}</h3>
                      <span>{m.email || 'No email'}</span>
                      <p>{m.message}</p>

                      <small>
                        <Clock size={13} />
                        {m.created_at
                          ? new Date(m.created_at).toLocaleString()
                          : '—'}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </section>

      <div className="admin-footer-note">
        <CheckCircle size={16} />
        <span>L_online</span>
        <Sparkles size={15} />
      </div>
    </main>
  )
}
