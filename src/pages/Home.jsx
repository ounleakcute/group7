
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, onSnapshot } from 'firebase/firestore'
import { db } from '../lib/firebase'

import {
  Heart,
  ShoppingCart,
  Search,
  Star,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Flame,
  Clock
} from 'lucide-react'

const bannerSlides = [
  {
    image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=1600',
    label: 'L_ONLINE BEAUTY COLLECTION',
    title: 'Discover Your',
    subtitle: 'Natural Glow',
    description: 'Give your skin the love it deserves. Discover beautiful skincare made for your everyday glow.',
    button: 'Explore Collection'
  },
  {
    image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=1600',
    label: 'YOUR DAILY BEAUTY ROUTINE',
    title: 'Love Your Skin',
    subtitle: 'Every Day',
    description: 'Make every day special with gentle skincare and a little moment of self-love.',
    button: 'Shop Now'
  },
  {
    image: 'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?w=1600',
    label: 'BEAUTY IS YOURS',
    title: 'Feel Fresh',
    subtitle: 'Look Beautiful',
    description: 'Find your favorite beauty essentials and let your natural beauty shine.',
    button: 'Discover More'
  },
  {
    image: 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=1600',
    label: 'A LITTLE LOVE FOR YOU',
    title: 'Your Beauty',
    subtitle: 'Our Passion',
    description: 'Beautiful skin starts with the little things you do for yourself.',
    button: 'Shop Collection'
  }
]

const categories = [
  'All',
  'Cleanser',
  'Toner',
  'Serum',
  'Moisturizer',
  'Sunscreen',
  'Mask',
  'Eye Cream',
  'Skincare Set'
]

// Check if a product sale is active
function isSaleActive(product) {
  if (Number(product.discount || 0) <= 0) return false

  if (!product.sale_end) return true

  return new Date(product.sale_end).getTime() > Date.now()
}

// Calculate sale price
function getSalePrice(product) {
  const price = Number(product.price || 0)
  const discount = Number(product.discount || 0)

  return Math.max(0, price - (price * discount / 100))
}

// Countdown formatter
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

export default function Home() {
  const [products, setProducts] = useState([])

  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('l-favorites') || '[]')
    } catch {
      return []
    }
  })

  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [currentSlide, setCurrentSlide] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [now, setNow] = useState(Date.now())

  // Load products from Firebase Firestore
  useEffect(() => {
    let active = true

    const unsubscribe = onSnapshot(
      collection(db, 'products'),
      (snapshot) => {
        if (!active) return

        const list = snapshot.docs.map(item => ({
          ...item.data(),
          id: item.id
        }))

        // Sort products
        list.sort((a, b) =>
          String(a.id).localeCompare(String(b.id), undefined, {
            numeric: true
          })
        )

        setProducts(list)
        localStorage.setItem('l-products', JSON.stringify(list))
        setLoadError('')
        setLoading(false)
      },
      (error) => {
        if (!active) return

        console.error('Firebase Load Products Error:', error)

        setLoadError(
          'Could not load products from Firebase. Please try again.'
        )

        setLoading(false)
      }
    )

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  // Update countdown every second
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // Auto banner slider
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % bannerSlides.length)
    }, 5000)

    return () => clearInterval(timer)
  }, [])

  // Sync favorites
  useEffect(() => {
    function updateFavorites() {
      try {
        setFavorites(
          JSON.parse(localStorage.getItem('l-favorites') || '[]')
        )
      } catch {
        setFavorites([])
      }
    }

    window.addEventListener('favorites-updated', updateFavorites)
    window.addEventListener('storage', updateFavorites)

    return () => {
      window.removeEventListener('favorites-updated', updateFavorites)
      window.removeEventListener('storage', updateFavorites)
    }
  }, [])

  function nextSlide() {
    setCurrentSlide(prev => (prev + 1) % bannerSlides.length)
  }

  function prevSlide() {
    setCurrentSlide(prev =>
      (prev - 1 + bannerSlides.length) % bannerSlides.length
    )
  }

  // Add or remove favorite
  function addFavorite(id) {
    let old = []

    try {
      old = JSON.parse(localStorage.getItem('l-favorites') || '[]')
    } catch {
      old = []
    }

    const exists = old.some(item => String(item) === String(id))

    const next = exists
      ? old.filter(item => String(item) !== String(id))
      : [...old, id]

    localStorage.setItem('l-favorites', JSON.stringify(next))
    setFavorites(next)

    window.dispatchEvent(new Event('favorites-updated'))
  }

  // Add product to cart with sale price
  function addCart(product) {
    let cart = []

    try {
      cart = JSON.parse(localStorage.getItem('l-cart') || '[]')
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
      item => String(item.id) === String(product.id)
    )

    const next = found
      ? cart.map(item =>
          String(item.id) === String(product.id)
            ? {
                ...item,
                price: cartProduct.price,
                original_price: cartProduct.original_price,
                discount: cartProduct.discount,
                qty: Number(item.qty || 1) + 1
              }
            : item
        )
      : [...cart, cartProduct]

    localStorage.setItem('l-cart', JSON.stringify(next))

    window.dispatchEvent(new Event('cart-updated'))

    alert(
      saleActive
        ? 'Flash Sale price added to cart! ❤️'
        : 'Added to cart successfully! 🛍️'
    )
  }

  // Search and category filter
  const filteredProducts = products.filter(product => {
    const productName = (product.name || '').toLowerCase()
    const productCategory = product.category || ''

    const matchCategory =
      category === 'All' || productCategory === category

    const matchSearch = productName.includes(
      search.trim().toLowerCase()
    )

    return matchCategory && matchSearch
  })

  // Active flash sale products
  const saleProducts = products.filter(isSaleActive)

  const slide = bannerSlides[currentSlide]

  // Product card
  function ProductCard({ product }) {
    const isFavorite = favorites.some(
      id => String(id) === String(product.id)
    )

    const saleActive = isSaleActive(product)

    return (
      <article className="product-card" key={product.id}>
        <div className="product-image-wrap">
          <Link to={`/product/${product.id}`}>
            <img
              src={
                product.image ||
                'https://placehold.co/600x600?text=Beauty+Product'
              }
              alt={product.name}
              className="product-image"
              loading="lazy"
              onError={e => {
                e.currentTarget.src =
                  'https://placehold.co/600x600?text=Beauty+Product'
              }}
            />
          </Link>

          <button
            className={`favorite-btn ${
              isFavorite ? 'is-favorite' : ''
            }`}
            onClick={() => addFavorite(product.id)}
            aria-label={
              isFavorite ? 'Remove favorite' : 'Add favorite'
            }
          >
            <Heart
              size={21}
              fill={isFavorite ? '#ff315b' : 'none'}
              color={isFavorite ? '#ff315b' : '#999'}
            />
          </button>

          {saleActive ? (
            <span className="product-badge sale-product-badge">
              -{Number(product.discount)}% OFF
            </span>
          ) : (
            <span className="product-badge">Beauty ♡</span>
          )}
        </div>

        <div className="product-info">
          <span className="product-category">
            {product.category || 'Beauty'}
          </span>

          <Link
            to={`/product/${product.id}`}
            className="product-name"
          >
            {product.name}
          </Link>

          <div className="product-rating">
            {[1, 2, 3, 4, 5].map(star => (
              <Star
                key={star}
                size={14}
                fill="#f5b942"
                color="#f5b942"
              />
            ))}

            <small>
              {Number(product.rating || 5).toFixed(1)}
            </small>
          </div>

          <div className="product-bottom">
            <div className="product-price-area">
              {saleActive ? (
                <>
                  <del className="product-old-price">
                    ${Number(product.price || 0).toFixed(2)}
                  </del>

                  <strong className="product-sale-price">
                    ${getSalePrice(product).toFixed(2)}
                  </strong>
                </>
              ) : (
                <strong>
                  ${Number(product.price || 0).toFixed(2)}
                </strong>
              )}
            </div>

            <button
              className="add-cart-btn"
              onClick={() => addCart(product)}
              title="Add to cart"
            >
              <ShoppingCart size={17} />
              Add
            </button>
          </div>
        </div>
      </article>
    )
  }

  return (
    <main className="home-page">

      {/* PREMIUM HERO BANNER */}
      <section className="hero-wow">
        <div className="hero-wow-image" key={currentSlide}>
          <img
            src={slide.image}
            alt="L_online skincare collection"
          />

          <div className="hero-wow-overlay"></div>

          <div className="hero-wow-content">
            <h1>
              {slide.title}
              <br />
              <span>{slide.subtitle}</span>
            </h1>

            <p>{slide.description}</p>

            <a href="#products" className="hero-wow-button">
              {slide.button}
              <ArrowRight size={19} />
            </a>

            <div className="hero-wow-bottom">
              <div className="hero-wow-dots">
                {bannerSlides.map((item, index) => (
                  <button
                    key={index}
                    className={
                      currentSlide === index
                        ? 'wow-dot active'
                        : 'wow-dot'
                    }
                    onClick={() => setCurrentSlide(index)}
                    aria-label={`Show banner ${index + 1}`}
                  />
                ))}
              </div>

              <span className="hero-wow-count">
                0{currentSlide + 1} / 0{bannerSlides.length}
              </span>
            </div>
          </div>

          <div className="hero-wow-card">
            <span>♡</span>

            <div>
              <strong>Love Your Skin</strong>
              <small>Beauty begins with you</small>
            </div>
          </div>

          <button
            className="hero-wow-arrow hero-wow-prev"
            onClick={prevSlide}
            aria-label="Previous banner"
          >
            <ChevronLeft size={23} />
          </button>

          <button
            className="hero-wow-arrow hero-wow-next"
            onClick={nextSlide}
            aria-label="Next banner"
          >
            <ChevronRight size={23} />
          </button>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="benefits-section">
        <div>🌸 <span>Beauty Essentials</span></div>
        <div>💗 <span>Carefully Selected</span></div>
        <div>🌷 <span>Glow Every Day</span></div>
      </section>

      {/* FLASH SALE */}
      {!loading && !loadError && saleProducts.length > 0 && (
        <section className="flash-sale-section" id="flash-sale">
          <div className="flash-sale-heading">
            <div>
              <span className="flash-sale-kicker">
                <Flame size={17} />
                LIMITED TIME OFFERS
              </span>

              <h2>Flash Sale <span>♡</span></h2>

              <p>
                Special prices for your favorite beauty products.
              </p>
            </div>

            <a href="#products" className="flash-sale-view-all">
              Shop All
              <ArrowRight size={17} />
            </a>
          </div>

          <div className="flash-sale-grid">
            {saleProducts.map(product => {
              const countdown = getCountdown(
                product.sale_end,
                now
              )

              return (
                <div className="flash-sale-card" key={product.id}>
                  <div className="flash-sale-image">
                    <Link to={`/product/${product.id}`}>
                      <img
                        src={
                          product.image ||
                          'https://placehold.co/600x600?text=Beauty+Product'
                        }
                        alt={product.name}
                        loading="lazy"
                        onError={e => {
                          e.currentTarget.src =
                            'https://placehold.co/600x600?text=Beauty+Product'
                        }}
                      />
                    </Link>

                    <span className="flash-sale-discount">
                      -{Number(product.discount)}%
                    </span>

                    <button
                      className="flash-sale-heart"
                      onClick={() => addFavorite(product.id)}
                      aria-label="Add to favorites"
                    >
                      <Heart
                        size={19}
                        fill={
                          favorites.some(
                            id => String(id) === String(product.id)
                          )
                            ? '#ff315b'
                            : 'none'
                        }
                        color="#ff315b"
                      />
                    </button>
                  </div>

                  <div className="flash-sale-info">
                    <span>
                      {product.category || 'Beauty'}
                    </span>

                    <Link
                      to={`/product/${product.id}`}
                      className="flash-sale-name"
                    >
                      {product.name}
                    </Link>

                    <div className="flash-sale-prices">
                      <strong>
                        ${getSalePrice(product).toFixed(2)}
                      </strong>

                      <del>
                        ${Number(product.price || 0).toFixed(2)}
                      </del>
                    </div>

                    <div className="flash-sale-timer">
                      <Clock size={14} />

                      <span>
                        {product.sale_end
                          ? `Ends in ${countdown}`
                          : 'Special price'}
                      </span>
                    </div>

                    <button
                      className="flash-sale-add"
                      onClick={() => addCart(product)}
                    >
                      <ShoppingCart size={17} />
                      Add to Cart
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* PRODUCTS */}
      <section className="products-section" id="products">
        <div className="section-heading">
          <h2>Our Skincare Collection</h2>
          <p>
            Find the perfect care for your beautiful skin.
          </p>
        </div>

        {/* SEARCH */}
        <div className="shop-search">
          <Search size={20} />

          <input
            type="text"
            placeholder="Search skincare products..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        {/* CATEGORY */}
        <div className="category-list">
          {categories.map(item => (
            <button
              key={item}
              className={
                category === item ? 'category-active' : ''
              }
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>

        {/* LOADING */}
        {loading && (
          <div className="empty-products">
            <RefreshCw size={30} className="loading-icon" />
            <h3>Loading products...</h3>
          </div>
        )}

        {/* ERROR */}
        {!loading && loadError && (
          <div className="empty-products">
            <span>🌸</span>
            <h3>{loadError}</h3>

            <button onClick={() => window.location.reload()}>
              Try again
            </button>
          </div>
        )}

        {/* PRODUCT GRID */}
        {!loading && !loadError && (
          <div className="product-grid">
            {filteredProducts.map(product => (
              <ProductCard
                key={product.id}
                product={product}
              />
            ))}
          </div>
        )}

        {/* EMPTY PRODUCTS */}
        {!loading && !loadError && filteredProducts.length === 0 && (
          <div className="empty-products">
            <span>🌸</span>
            <h3>No products found</h3>
            <p>Try another search or category.</p>

            <button
              onClick={() => {
                setSearch('')
                setCategory('All')
              }}
            >
              Show all products
            </button>
          </div>
        )}
      </section>

      {/* BEAUTY PROMOTION */}
      <section className="beauty-banner">
        <div className="beauty-banner-content">
          <span>♡ A LITTLE LOVE FOR YOUR SKIN ♡</span>

          <h2>Be Your Own Kind of Beautiful</h2>

          <p>
            Take a moment for yourself.
            Your skin deserves love.
          </p>

          <Link to="/favorites">
            My Favorites
            <Heart size={17} />
          </Link>
        </div>

        <div className="beauty-banner-decoration">
          <Sparkles size={60} />
          <span>♡</span>
        </div>
      </section>

    </main>
  )
}
