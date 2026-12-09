
const API_URL = 'https://dummyjson.com'

/**
 * Get all products from DummyJSON API
 */
export const getAPIProducts = async () => {
  try {
    const response = await fetch(`${API_URL}/products?limit=30`)

    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`)
    }

    const data = await response.json()

    return data.products.map((product) => ({
      id: `dummyjson_${product.id}`,
      api_id: product.id,
      name: product.title,
      title: product.title,
      description: product.description,
      price: product.price,
      image: product.thumbnail,
      images: product.images,
      category: product.category,
      brand: product.brand || '',
      rating: product.rating,
      stock: product.stock,
      source: 'DummyJSON API'
    }))
  } catch (error) {
    console.error('DummyJSON API Error:', error)
    throw error
  }
}

/**
 * Get product categories from DummyJSON API
 */
export const getAPIProductCategories = async () => {
  try {
    const response = await fetch(`${API_URL}/products/categories`)

    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`)
    }

    return await response.json()
  } catch (error) {
    console.error('API Categories Error:', error)
    throw error
  }
}
