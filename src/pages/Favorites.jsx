
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Heart,
  Trash2,
  ShoppingBag,
  ArrowLeft,
  Sparkles
} from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function Favorites() {
  const [products, setProducts] = useState([])
  const [removingId, setRemovingId] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  async function load() {
    const ids = JSON.parse(
      localStorage.getItem('l-favorites') || '[]'
    )

    if (!ids.length) {
      setProducts([])
      setLoading(false)
      return
    }

    const { data, error } = await supabase
      .from('products')
      .select('*')
      .in('id', ids)

    if (error) {
      console.error('Favorites error:', error.message)
      setMessage('Could not load favorites. Please try again.')
      setLoading(false)
      return
    }

    // Keep the same order as the user's favorite list
    const sorted = ids
      .map(id => data.find(p => String(p.id) === String(id)))
      .filter(Boolean)

    setProducts(sorted)
    setLoading(false)
  }

  useEffect(() => {
    load()

    function handleUpdate() {
      load()
    }

    window.addEventListener('storage', handleUpdate)
    window.addEventListener('favorites-updated', handleUpdate)

    return () => {
      window.removeEventListener('storage', handleUpdate)
      window.removeEventListener('favorites-updated', handleUpdate)
    }
  }, [])

  function remove(id) {
    if (removingId !== null) return

    setRemovingId(id)

    setTimeout(() => {
      const ids = JSON.parse(
        localStorage.getItem('l-favorites') || '[]'
      )

      const next = ids.filter(
        x => String(x) !== String(id)
      )

      localStorage.setItem(
        'l-favorites',
        JSON.stringify(next)
      )

      setProducts(old =>
        old.filter(p => String(p.id) !== String(id))
      )

      window.dispatchEvent(
        new Event('favorites-updated')
      )

      setRemovingId(null)
      setMessage('Removed from Favorites 💗')

      setTimeout(() => setMessage(''), 2200)
    }, 400)
  }

  function addCart(product) {
    const old = JSON.parse(
      localStorage.getItem('l-cart') || '[]'
    )

    const found = old.find(
      x => String(x.id) === String(product.id)
    )

    const next = found
      ? old.map(x =>
          String(x.id) === String(product.id)
            ? { ...x, qty: Number(x.qty || 1) + 1 }
            : x
        )
      : [...old, { ...product, qty: 1 }]

    localStorage.setItem('l-cart', JSON.stringify(next))

    window.dispatchEvent(new Event('cart-updated'))

    setMessage('Added to Cart Successfully 🛍️')

    setTimeout(() => setMessage(''), 2200)
  }

  return (
    <main className="page favorites-page">

      <div className="favorite-hero">
        <div>
          <span className="favorite-label">
            <Sparkles size={15} />
            YOUR LOVELY COLLECTION
          </span>

          <h1>
            My Favorites <span>♡</span>
          </h1>

          <p>
            All the little things you love in one place.
          </p>
        </div>

        <div className="favorite-count">
          <Heart size={30} fill="#e77b9d" color="#e77b9d" />
          <strong>{products.length}</strong>
          <small>Favorite Items</small>
        </div>
      </div>

      <div className="favorite-toolbar">
        <div>
          <h2>Saved Products 🌷</h2>
          <p>You have {products.length} lovely items</p>
        </div>

        <Link to="/" className="continue-shopping">
          <ArrowLeft size={16} />
          Continue Shopping
        </Link>
      </div>

      {message && (
        <div className="favorite-message">
          {message}
        </div>
      )}

      {loading ? (
        <div className="favorite-empty">
          <Heart size={40} />
          <h2>Loading your favorites... 🌸</h2>
        </div>
      ) : products.length > 0 ? (
        <div className="products-grid">

          {products.map((p, index) => (
            <article
              className={`product-card favorite-card ${
                removingId === p.id ? 'removing-card' : ''
              }`}
              key={p.id}
            >

              <div className="favorite-image">
                <Link to={`/product/${p.id}`}>
                  <img
                    src={p.image}
                    alt={p.name}
                    onError={e => {
                      e.currentTarget.src =
                        'https://placehold.co/400x400?text=No+Image'
                    }}
                  />
                </Link>

                <span className="favorite-number">
                  ♡ {index + 1}
                </span>

                <button
                  className={`favorite-remove-icon ${
                    removingId === p.id ? 'heart-pop' : ''
                  }`}
                  onClick={() => remove(p.id)}
                  disabled={removingId !== null}
                  title="Remove Favorite"
                >
                  <Heart
                    size={20}
                    fill="#e77b9d"
                    color="#e77b9d"
                  />
                </button>
              </div>

              <div className="product-info">
                <small>{p.category}</small>
                <h3>{p.name}</h3>

                <div className="favorite-price">
                  <strong>
                    ${Number(p.price || 0).toFixed(2)}
                  </strong>

                  <span>
                    <Heart
                      size={13}
                      fill="#e77b9d"
                      color="#e77b9d"
                    />
                    Loved
                  </span>
                </div>

                <Link
                  to={`/product/${p.id}`}
                  className="detail-btn"
                >
                  View Details
                </Link>

                <button
                  className="add-btn"
                  onClick={() => addCart(p)}
                >
                  <ShoppingBag size={16} />
                  Add to Cart
                </button>

                <button
                  className="remove-btn"
                  onClick={() => remove(p.id)}
                  disabled={removingId !== null}
                >
                  <Trash2 size={15} />
                  Remove Favorite
                </button>
              </div>
            </article>
          ))}

        </div>
      ) : (
        <div className="favorite-empty">
          <div className="empty-heart">
            <Heart size={55} />
          </div>

          <h2>Your Favorites Are Empty!</h2>

          <p>
            You haven't saved anything yet.
            Let's find something cute for you ♡
          </p>

          <Link to="/" className="primary-btn">
            <ShoppingBag size={18} />
            Explore Products
          </Link>
        </div>
      )}

    </main>
  )
}
