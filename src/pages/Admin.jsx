
import { useEffect, useState } from 'react'

import {
  collection,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore'

import { db } from '../lib/firebase'
import { getAPIProducts } from '../lib/api'

import {
  Plus, Trash2, Package, ShoppingBag, Users, Mail,
  Link2, Pencil, LayoutDashboard, Search, X,
  TrendingUp, Clock, CheckCircle, Sparkles, RefreshCw,
  CalendarClock, Percent, Flame, CloudDownload
} from 'lucide-react'

// =====================================
// DATE HELPERS
// =====================================

function getDateValue(value) {
  if (!value) return 0

  if (typeof value.toDate === 'function') {
    return value.toDate().getTime()
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
}

function formatAdminDate(value) {
  if (!value) return '—'

  const date = typeof value.toDate === 'function'
    ? value.toDate()
    : new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleString()
}

function toLocalDateTime(value) {
  if (!value) return ''

  const date = typeof value.toDate === 'function'
    ? value.toDate()
    : new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  const offset = date.getTimezoneOffset() * 60000

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16)
}

// =====================================
// SALE HELPERS
// =====================================

function isSaleActive(product) {
  if (Number(product.discount || 0) <= 0) return false

  if (!product.sale_end) return true

  return getDateValue(product.sale_end) > Date.now()
}

function getSalePrice(product) {
  const price = Number(product.price || 0)
  const discount = Number(product.discount || 0)

  return price - (price * discount / 100)
}

// =====================================
// API CATEGORY HELPER
// =====================================

function getAPICategory(category) {
  const value = String(category || '').toLowerCase()

  if (
    ['beauty', 'skin-care', 'fragrances'].includes(value)
  ) {
    return 'Beauty'
  }

  if (
    [
      'smartphones',
      'laptops',
      'tablets',
      'mobile-accessories'
    ].includes(value)
  ) {
    return 'Tech'
  }

  if (
    [
      'furniture',
      'home-decoration',
      'kitchen-accessories',
      'groceries'
    ].includes(value)
  ) {
    return 'Home'
  }

  return 'Accessories'
}

// =====================================
// ADMIN COMPONENT
// =====================================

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
  const [importingAPI, setImportingAPI] = useState(false)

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

  // =====================================
  // LOAD PRODUCTS FROM FIREBASE
  // =====================================

  async function loadProducts() {
    try {
      const snapshot = await getDocs(
        collection(db, 'products')
      )

      const list = snapshot.docs.map(item => ({
        ...item.data(),
        id: item.id
      }))

      list.sort((a, b) =>
        String(a.id).localeCompare(
          String(b.id),
          undefined,
          { numeric: true }
        )
      )

      setProducts(list)

      localStorage.setItem(
        'l-products',
        JSON.stringify(list)
      )

    } catch (error) {
      console.error('Firebase Load Products Error:', error)
      throw error
    }
  }

  // =====================================
  // LOAD ORDERS FROM FIREBASE
  // =====================================

  async function loadOrders() {
    try {
      const snapshot = await getDocs(
        collection(db, 'orders')
      )

      const list = snapshot.docs.map(item => ({
        ...item.data(),
        id: item.id
      }))

      list.sort((a, b) =>
        getDateValue(b.created_at) -
        getDateValue(a.created_at)
      )

      setOrders(list)

    } catch (error) {
      console.error('Firebase Load Orders Error:', error)
      throw error
    }
  }

  // =====================================
  // LOAD USERS FROM FIREBASE
  // =====================================

  async function loadTotalUsers() {
    try {
      const snapshot = await getDocs(
        collection(db, 'users')
      )

      const customers = snapshot.docs.filter(item =>
        item.data().role !== 'admin'
      )

      setTotalUsers(customers.length)

    } catch (error) {
      console.error('Firebase Load Users Error:', error)
      throw error
    }
  }

  // =====================================
  // LOAD MESSAGES FROM FIREBASE
  // =====================================

  async function loadMessages() {
    try {
      const snapshot = await getDocs(
        collection(db, 'messages')
      )

      const list = snapshot.docs.map(item => ({
        ...item.data(),
        id: item.id
      }))

      list.sort((a, b) =>
        getDateValue(b.created_at) -
        getDateValue(a.created_at)
      )

      setMessages(list)

    } catch (error) {
      console.error('Firebase Load Messages Error:', error)
      throw error
    }
  }

  // =====================================
  // LOAD DASHBOARD
  // =====================================

  async function loadDashboard() {
    setLoading(true)

    try {
      await Promise.all([
        loadProducts(),
        loadOrders(),
        loadTotalUsers(),
        loadMessages()
      ])
    } catch (error) {
      console.error('Firebase Dashboard Load Error:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  // =====================================
  // REFRESH DASHBOARD
  // =====================================

  async function refreshDashboard() {
    setRefreshing(true)

    try {
      await Promise.all([
        loadProducts(),
        loadOrders(),
        loadTotalUsers(),
        loadMessages()
      ])
    } catch (error) {
      console.error('Firebase Refresh Error:', error)
      alert('Refresh failed: ' + error.message)
    } finally {
      setRefreshing(false)
    }
  }

  // =====================================
  // IMPORT PRODUCTS FROM DUMMYJSON API
  // =====================================

  async function importAPIProducts() {
    if (importingAPI) return

    const confirmed = window.confirm(
      'Import products from DummyJSON API into Firebase?'
    )

    if (!confirmed) return

    setImportingAPI(true)

    try {
      // 1. Fetch products from DummyJSON API
      const apiProducts = await getAPIProducts()

      if (!Array.isArray(apiProducts) || apiProducts.length === 0) {
        alert('No products found from API.')
        return
      }

      // 2. Check existing products in Firebase
      const existingSnapshots = await Promise.all(
        apiProducts.map(product =>
          getDoc(
            doc(db, 'products', String(product.id))
          )
        )
      )

      // 3. Prevent duplicate imports
      const newProducts = apiProducts.filter(
        (product, index) => !existingSnapshots[index].exists()
      )

      if (newProducts.length === 0) {
        alert(
          'All API products have already been imported! ❤️'
        )
        return
      }

      // 4. Save new products to Firebase
      const batch = writeBatch(db)

      newProducts.forEach(product => {
        const productRef = doc(
          db,
          'products',
          String(product.id)
        )

        batch.set(productRef, {
          name: product.name,
          title: product.title,
          price: Number(product.price || 0),
          category: getAPICategory(product.category),
          image: product.image || '',
          images: product.images || [],
          description: product.description || '',
          rating: Number(product.rating || 4.8),
          stock: Number(product.stock || 0),

          discount: 0,
          sale_end: null,

          api_id: product.api_id,
          source: 'DummyJSON API',

          created_at: serverTimestamp(),
          updated_at: serverTimestamp()
        })
      })

      await batch.commit()

      // 5. Reload products
      await loadProducts()

      alert(
        `Successfully imported ${newProducts.length} products from DummyJSON API! ❤️\n\n` +
        `Already existed: ${apiProducts.length - newProducts.length}`
      )

    } catch (error) {
      console.error('DummyJSON Import Error:', error)

      alert(
        'API Import failed: ' + error.message
      )

    } finally {
      setImportingAPI(false)
    }
  }

  // =====================================
  // FIREBASE REALTIME
  // =====================================

  useEffect(() => {
    const unsubscribeProducts = onSnapshot(
      collection(db, 'products'),

      snapshot => {
        const list = snapshot.docs.map(item => ({
          ...item.data(),
          id: item.id
        }))

        list.sort((a, b) =>
          String(a.id).localeCompare(
            String(b.id),
            undefined,
            { numeric: true }
          )
        )

        setProducts(list)

        localStorage.setItem(
          'l-products',
          JSON.stringify(list)
        )
      },

      error => {
        console.error('Products Realtime Error:', error)
      }
    )

    const unsubscribeOrders = onSnapshot(
      collection(db, 'orders'),

      snapshot => {
        const list = snapshot.docs.map(item => ({
          ...item.data(),
          id: item.id
        }))

        list.sort((a, b) =>
          getDateValue(b.created_at) -
          getDateValue(a.created_at)
        )

        setOrders(list)
      },

      error => {
        console.error('Orders Realtime Error:', error)
      }
    )

    const unsubscribeUsers = onSnapshot(
      collection(db, 'users'),

      snapshot => {
        const customers = snapshot.docs.filter(
          item => item.data().role !== 'admin'
        )

        setTotalUsers(customers.length)
      },

      error => {
        console.error('Users Realtime Error:', error)
      }
    )

    const unsubscribeMessages = onSnapshot(
      collection(db, 'messages'),

      snapshot => {
        const list = snapshot.docs.map(item => ({
          ...item.data(),
          id: item.id
        }))

        list.sort((a, b) =>
          getDateValue(b.created_at) -
          getDateValue(a.created_at)
        )

        setMessages(list)
      },

      error => {
        console.error('Messages Realtime Error:', error)
      }
    )

    return () => {
      unsubscribeProducts()
      unsubscribeOrders()
      unsubscribeUsers()
      unsubscribeMessages()
    }
  }, [])

  // =====================================
  // ADD / EDIT PRODUCT IN FIREBASE
  // =====================================

  async function saveProduct(e) {
    e.preventDefault()

    if (saving) return

    if (
      !form.name.trim() ||
      !form.price ||
      !form.image.trim()
    ) {
      alert('Please complete product information.')
      return
    }

    const price = Number(form.price)
    const discount = Number(form.discount || 0)

    if (!Number.isFinite(price) || price < 0) {
      alert('Please enter a valid price.')
      return
    }

    if (
      !Number.isFinite(discount) ||
      discount < 0 ||
      discount > 100
    ) {
      alert('Discount must be between 0 and 100%.')
      return
    }

    if (discount > 0 && form.sale_end) {
      if (
        new Date(form.sale_end).getTime() <= Date.now()
      ) {
        alert('Sale end date must be in the future.')
        return
      }
    }

    setSaving(true)

    const existingProduct = editing !== null
      ? products.find(
          p => String(p.id) === String(editing)
        )
      : null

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

      rating: existingProduct?.rating || 4.8,

      updated_at: new Date().toISOString()
    }

    try {
      if (editing !== null) {
        await updateDoc(
          doc(db, 'products', String(editing)),
          productData
        )
      } else {
        await addDoc(
          collection(db, 'products'),
          {
            ...productData,
            created_at: new Date().toISOString()
          }
        )
      }

      await loadProducts()

      setForm(emptyForm)
      setEditing(null)

      alert(
        editing !== null
          ? 'Product updated successfully! ❤️'
          : 'Product added successfully! ❤️'
      )

    } catch (error) {
      console.error('Firebase Save Product Error:', error)

      alert('Save failed: ' + error.message)

    } finally {
      setSaving(false)
    }
  }

  // =====================================
  // DELETE PRODUCT FROM FIREBASE
  // =====================================

  async function deleteProduct(id) {
    if (!window.confirm('Delete this product?')) return

    try {
      await deleteDoc(
        doc(db, 'products', String(id))
      )

      await loadProducts()

      if (String(editing) === String(id)) {
        setEditing(null)
        setForm(emptyForm)
      }

      alert('Product deleted! ❤️')

    } catch (error) {
      console.error('Firebase Delete Product Error:', error)

      alert('Delete failed: ' + error.message)
    }
  }

  // =====================================
  // EDIT PRODUCT
  // =====================================

  function editProduct(product) {
    setEditing(product.id)

    setForm({
      name: product.name || '',
      price: product.price ?? '',
      category: product.category || 'Cleanser',
      image: product.image || '',
      description: product.description || '',
      discount: String(product.discount ?? 0),
      sale_end: toLocalDateTime(product.sale_end)
    })

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  // =====================================
  // CANCEL EDIT
  // =====================================

  function cancelEdit() {
    setEditing(null)
    setForm(emptyForm)
  }

  // =====================================
  // UPDATE ORDER IN FIREBASE
  // =====================================

  async function updateOrder(id, status) {
    try {
      await updateDoc(
        doc(db, 'orders', String(id)),
        {
          status,
          updated_at: serverTimestamp()
        }
      )

      setOrders(prev =>
        prev.map(order =>
          String(order.id) === String(id)
            ? { ...order, status }
            : order
        )
      )

    } catch (error) {
      console.error('Firebase Update Order Error:', error)

      alert('Cannot update order: ' + error.message)
    }
  }

  // =====================================
  // FILTER PRODUCTS
  // =====================================

  const filteredProducts = products.filter(product =>
    product.name?.toLowerCase().includes(
      search.toLowerCase()
    )
  )

  const activeSales = products.filter(isSaleActive).length

  // =====================================
  // DASHBOARD STATS
  // =====================================

  const stats = [
    {
      label: 'Products',
      value: products.length,
      icon: Package,
      color: 'pink'
    },
    {
      label: 'Orders',
      value: orders.length,
      icon: ShoppingBag,
      color: 'purple'
    },
    {
      label: 'Customers',
      value: totalUsers,
      icon: Users,
      color: 'blue'
    },
    {
      label: 'Messages',
      value: messages.length,
      icon: Mail,
      color: 'orange'
    }
  ]

  // =====================================
  // LOADING SCREEN
  // =====================================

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

  // =====================================
  // MAIN ADMIN UI
  // =====================================

  return (
    <main className="page admin-page">

      {/* HEADER */}
      <section className="dashboard-welcome">
        <div>
          <h1>Welcome Back! 🎀</h1>
          <p>
            Here's what's happening in your shop today.
          </p>
        </div>

        <div className="dashboard-date">
          <LayoutDashboard size={20} />
          <span>My Dashboard</span>
        </div>
      </section>

      <section className="admin-dashboard-panel">

        {/* PANEL HEADING */}
        <div className="admin-panel-heading">
          <div>
            <h2>My Shop</h2>
            <p>
              Manage your products, orders and customers.
            </p>
          </div>

          <div className="panel-decoration">
            <Sparkles size={25} />
          </div>
        </div>

        {/* NAVIGATION */}
        <div className="admin-tabs">

          <button
            onClick={() => setTab('dashboard')}
            className={
              tab === 'dashboard' ? 'tab-active' : ''
            }
          >
            <LayoutDashboard size={17} />
            Dashboard
          </button>

          <button
            onClick={() => setTab('products')}
            className={
              tab === 'products' ? 'tab-active' : ''
            }
          >
            <Package size={17} />
            Products
            <span>{products.length}</span>
          </button>

          <button
            onClick={() => setTab('orders')}
            className={
              tab === 'orders' ? 'tab-active' : ''
            }
          >
            <ShoppingBag size={17} />
            Orders
            <span>{orders.length}</span>
          </button>

          <button
            onClick={() => setTab('messages')}
            className={
              tab === 'messages' ? 'tab-active' : ''
            }
          >
            <Mail size={17} />
            Messages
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

        {/* =====================================
            DASHBOARD
        ===================================== */}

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
                <RefreshCw size={16} />
                Refresh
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

                      <TrendingUp
                        size={17}
                        className="stat-trend"
                      />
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
                <p>
                  Products currently on discount
                </p>
              </div>

              <strong>{activeSales}</strong>
            </div>

            {/* LATEST ORDERS */}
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

                {orders.slice(0, 3).map(order => (
                  <div
                    className="admin-order-card"
                    key={order.id}
                  >

                    <div className="order-card-top">
                      <div>
                        <span>ORDER</span>
                        <h3>#{order.id}</h3>
                      </div>

                      <div className="order-icon">
                        <ShoppingBag size={20} />
                      </div>
                    </div>

                    <div className="order-customer">

                      <p>
                        <b>Customer</b>
                        <span>{order.name || '—'}</span>
                      </p>

                      <p>
                        <b>Email</b>
                        <span>
                          {order.customer_email || order.email || '—'}
                        </span>
                      </p>

                      <p>
                        <b>Date</b>
                        <span>
                          {formatAdminDate(order.created_at)}
                        </span>
                      </p>

                    </div>

                    <div className="order-card-bottom">
                      <div>
                        <span>Total</span>

                        <strong>
                          ${Number(order.total || 0).toFixed(2)}
                        </strong>
                      </div>

                      <span>
                        {order.status || 'Pending'}
                      </span>
                    </div>

                  </div>
                ))}

              </div>
            )}

          </div>
        )}

        {/* =====================================
            PRODUCTS
        ===================================== */}

        {tab === 'products' && (
          <div className="admin-content">

            {/* PRODUCT FORM */}
            <form
              className="admin-form"
              onSubmit={saveProduct}
            >

              <div className="form-heading">

                <div className="form-heading-icon">
                  {editing !== null
                    ? <Pencil size={21} />
                    : <Plus size={22} />}
                </div>

                <div>
                  <h2>
                    {editing !== null
                      ? 'Edit Product'
                      : 'Add Product'}
                  </h2>

                  <p>
                    Add products and manage Flash Sale discounts.
                  </p>
                </div>

              </div>

              <div className="admin-form-grid">

                <div className="admin-field">
                  <label>Product Name</label>

                  <input
                    value={form.name}
                    onChange={e =>
                      setForm({
                        ...form,
                        name: e.target.value
                      })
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
                      setForm({
                        ...form,
                        price: e.target.value
                      })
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
                      setForm({
                        ...form,
                        category: e.target.value
                      })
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
                    <Link2 size={15} />
                    Image URL
                  </label>

                  <input
                    type="url"
                    value={form.image}
                    onChange={e =>
                      setForm({
                        ...form,
                        image: e.target.value
                      })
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

              {/* DESCRIPTION */}
              <div className="admin-field">
                <label>Description</label>

                <textarea
                  value={form.description}
                  onChange={e =>
                    setForm({
                      ...form,
                      description: e.target.value
                    })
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
                        setForm({
                          ...form,
                          discount: e.target.value
                        })
                      }
                      placeholder="Example: 20"
                    />

                    <small>
                      Enter 0 to remove the discount.
                    </small>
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
                        setForm({
                          ...form,
                          sale_end: e.target.value
                        })
                      }
                      disabled={Number(form.discount) <= 0}
                    />

                    <small>
                      Leave empty for a sale without an end date.
                    </small>
                  </div>

                </div>

                {Number(form.price) > 0 &&
                  Number(form.discount) > 0 && (
                    <div className="admin-sale-preview">

                      <div>
                        <span>Original Price</span>

                        <del>
                          ${Number(form.price).toFixed(2)}
                        </del>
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
                    <X size={17} />
                    Cancel
                  </button>
                )}

              </div>

            </form>

            {/* PRODUCT LIST */}
            <div className="admin-list-heading">

              <h2>
                My Products ({products.length})
              </h2>

              <div
                style={{
                  display: 'flex',
                  gap: '10px',
                  flexWrap: 'wrap',
                  alignItems: 'center'
                }}
              >

                {/* IMPORT FROM API BUTTON */}
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={importAPIProducts}
                  disabled={importingAPI}
                >
                  <CloudDownload
                    size={17}
                    className={importingAPI ? 'animate-spin' : ''}
                  />

                  {importingAPI
                    ? 'Importing...'
                    : 'Import from API'}
                </button>

                <div className="admin-search">
                  <Search size={17} />

                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search products..."
                  />
                </div>

              </div>

            </div>

            <div className="admin-product-grid">

              {filteredProducts.map(product => {
                const saleActive = isSaleActive(product)

                return (
                  <div
                    className="admin-product-card"
                    key={product.id}
                  >

                    <div className="admin-product-image">

                      <img
                        src={product.image}
                        alt={product.name}
                        onError={e => {
                          e.currentTarget.src =
                            'https://placehold.co/400x400?text=No+Image'
                        }}
                      />

                      <span>{product.category}</span>

                      {saleActive && (
                        <strong className="admin-product-sale-badge">
                          -{Number(product.discount)}% OFF
                        </strong>
                      )}

                    </div>

                    <div className="admin-product-info">

                      <h3>{product.name}</h3>

                      {saleActive ? (
                        <div className="admin-product-sale-prices">

                          <del>
                            ${Number(product.price).toFixed(2)}
                          </del>

                          <strong>
                            ${getSalePrice(product).toFixed(2)}
                          </strong>

                        </div>
                      ) : (
                        <strong>
                          ${Number(product.price).toFixed(2)}
                        </strong>
                      )}

                      {saleActive && (
                        <small className="admin-product-sale-end">
                          <Clock size={13} />

                          {product.sale_end
                            ? `Ends ${formatAdminDate(product.sale_end)}`
                            : 'No end date'}
                        </small>
                      )}

                      {product.source === 'DummyJSON API' && (
                        <small style={{ color: '#16a34a' }}>
                          API Product
                        </small>
                      )}

                      <div className="admin-product-actions">

                        <button
                          type="button"
                          onClick={() => editProduct(product)}
                        >
                          <Pencil size={15} />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteProduct(product.id)}
                        >
                          <Trash2 size={15} />
                          Delete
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

        {/* =====================================
            ORDERS
        ===================================== */}

        {tab === 'orders' && (
          <div className="admin-content">

            <div className="admin-list-heading">

              <h2>
                All Orders ({orders.length})
              </h2>

              <button
                type="button"
                className="secondary-btn"
                onClick={loadOrders}
              >
                <RefreshCw size={16} />
                Refresh
              </button>

            </div>

            {orders.length === 0 ? (
              <div className="admin-empty">
                <ShoppingBag size={35} />
                <h3>No orders yet</h3>
              </div>
            ) : (
              <div className="admin-order-grid">

                {orders.map(order => (
                  <div
                    className="admin-order-card"
                    key={order.id}
                  >

                    <div className="order-card-top">

                      <div>
                        <span>ORDER</span>
                        <h3>#{order.id}</h3>
                      </div>

                      <div className="order-icon">
                        <ShoppingBag size={20} />
                      </div>

                    </div>

                    <div className="order-customer">

                      <p>
                        <b>Customer</b>
                        <span>{order.name || '—'}</span>
                      </p>

                      <p>
                        <b>Email</b>
                        <span>
                          {order.customer_email || order.email || '—'}
                        </span>
                      </p>

                      <p>
                        <b>Phone</b>
                        <span>{order.phone || '—'}</span>
                      </p>

                      <p>
                        <b>Address</b>
                        <span>{order.address || '—'}</span>
                      </p>

                      <p>
                        <b>Payment</b>
                        <span>{order.payment || '—'}</span>
                      </p>

                      <p>
                        <b>Date</b>
                        <span>
                          {formatAdminDate(order.created_at)}
                        </span>
                      </p>

                    </div>

                    {/* ORDER ITEMS */}
                    <div className="order-items">

                      <b>Items</b>

                      {Array.isArray(order.items) &&
                      order.items.length > 0 ? (
                        <div>
                          {order.items.map((item, index) => {
                            const qty = Number(
                              item.qty || item.quantity || 1
                            )

                            const price = Number(item.price || 0)

                            return (
                              <p key={item.id || index}>
                                {item.name || item.title || 'Product'}
                                {' × '}
                                {qty}
                                {' — '}
                                ${(price * qty).toFixed(2)}
                              </p>
                            )
                          })}
                        </div>
                      ) : (
                        <p>No item details</p>
                      )}

                    </div>

                    {/* ORDER TOTAL AND STATUS */}
                    <div className="order-card-bottom">

                      <div>
                        <span>Total</span>

                        <strong>
                          ${Number(order.total || 0).toFixed(2)}
                        </strong>
                      </div>

                      <select
                        className={`order-status status-${(
                          order.status || 'Pending'
                        ).toLowerCase()}`}
                        value={order.status || 'Pending'}
                        onChange={e =>
                          updateOrder(order.id, e.target.value)
                        }
                      >
                        <option>Pending</option>
                        <option>Processing</option>
                        <option>Shipping</option>
                        <option>Shipped</option>
                        <option>Completed</option>
                        <option>Delivered</option>
                        <option>Cancelled</option>
                      </select>

                    </div>

                  </div>
                ))}

              </div>
            )}

          </div>
        )}

        {/* =====================================
            MESSAGES
        ===================================== */}

        {tab === 'messages' && (
          <div className="admin-content">

            <div className="admin-list-heading">

              <h2>
                Messages ({messages.length})
              </h2>

              <button
                type="button"
                className="secondary-btn"
                onClick={loadMessages}
              >
                <RefreshCw size={16} />
                Refresh
              </button>

            </div>

            {messages.length === 0 ? (
              <div className="admin-empty">
                <Mail size={35} />
                <h3>No messages yet</h3>
              </div>
            ) : (
              <div className="admin-message-grid">

                {messages.map((message, index) => (
                  <div
                    className="admin-message-card"
                    key={message.id || index}
                  >

                    <div className="message-avatar">
                      {(message.name || 'C')
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div className="message-content">

                      <h3>
                        {message.name || 'Customer'}
                      </h3>

                      <span>
                        {message.email || 'No email'}
                      </span>

                      <p>
                        {message.message || ''}
                      </p>

                      <small>
                        <Clock size={13} />

                        {formatAdminDate(message.created_at)}
                      </small>

                    </div>

                  </div>
                ))}

              </div>
            )}

          </div>
        )}

      </section>

      {/* FOOTER */}
      <div className="admin-footer-note">
        <CheckCircle size={16} />
        <span>L_online</span>
        <Sparkles size={15} />
      </div>

    </main>
  )
}
