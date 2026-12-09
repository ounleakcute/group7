
import { useEffect, useState } from 'react'
import { getAPIProducts } from '../lib/api'
import { RefreshCw, ShoppingBag, Star } from 'lucide-react'

export default function ApiTest() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadProducts = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getAPIProducts()
      setProducts(data)
    } catch (err) {
      setError('មិនអាចទាញយក Products ពី API បានទេ។ សូមសាកល្បងម្ដងទៀត។')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadProducts()
  }, [])

  return (
    <div className="min-h-screen bg-pink-50 px-4 py-10">
      <div className="mx-auto max-w-7xl">

        <div className="mb-8 text-center">
          <div className="mb-3 flex justify-center">
            <ShoppingBag size={40} className="text-pink-500" />
          </div>

          <h1 className="text-3xl font-bold text-pink-600">
            L_online API Products ♡
          </h1>

          <p className="mt-2 text-gray-500">
            Products loaded from DummyJSON API
          </p>

          <p className="mt-2 text-sm font-medium text-green-600">
            ✓ API Connected
          </p>
        </div>

        <div className="mb-6 flex items-center justify-between">
          <p className="font-semibold text-gray-700">
            Products: {products.length}
          </p>

          <button
            onClick={loadProducts}
            disabled={loading}
            className="flex items-center gap-2 rounded-full bg-pink-500 px-5 py-2 text-white hover:bg-pink-600 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {loading && (
          <div className="py-16 text-center text-pink-500">
            Loading Products...
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-white p-6 text-center text-red-500">
            {error}
            <button
              onClick={loadProducts}
              className="mt-4 block mx-auto rounded-full bg-pink-500 px-5 py-2 text-white"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {products.map((product) => (
              <div
                key={product.id}
                className="overflow-hidden rounded-2xl bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="aspect-square bg-white p-3">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="p-3">
                  <h3 className="line-clamp-2 min-h-10 font-semibold text-gray-800">
                    {product.name}
                  </h3>

                  <p className="mt-2 font-bold text-pink-600">
                    ${product.price}
                  </p>

                  <div className="mt-2 flex items-center gap-1 text-sm text-yellow-500">
                    <Star size={15} fill="currentColor" />
                    {product.rating}
                  </div>

                  <p className="mt-2 text-xs text-gray-400">
                    {product.category}
                  </p>

                  <p className="mt-1 text-xs text-green-600">
                    {product.source}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}
