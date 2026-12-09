
import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { auth, db } from '../lib/firebase'

import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  limit,
  addDoc,
  serverTimestamp
} from 'firebase/firestore'

import {
  ShoppingBag,
  MapPin,
  Phone,
  User,
  CreditCard,
  ArrowLeft,
  Heart,
  CheckCircle,
  Home,
  Tag,
  Loader2,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Download,
  Upload,
  X
} from 'lucide-react'

const WORKER_URL = 'https://lonline-telegram.sochrst.workers.dev'

// =====================================
// PRODUCT HELPERS
// =====================================

function isSaleActive(product) {
  let saleEnd = product.sale_end

  if (saleEnd?.toDate) {
    saleEnd = saleEnd.toDate()
  } else if (saleEnd) {
    saleEnd = new Date(saleEnd)
  }

  return (
    Number(product.discount || 0) > 0 &&
    (!saleEnd || saleEnd.getTime() > Date.now())
  )
}

function getSalePrice(product) {
  const price = Number(product.price || 0)

  if (!isSaleActive(product)) return price

  return Number(
    (price * (1 - Number(product.discount || 0) / 100)).toFixed(2)
  )
}

function getProductImage(product, item) {
  return (
    product.image ||
    product.image_url ||
    product.img ||
    product.thumbnail ||
    product.product_image ||
    item.image ||
    item.image_url ||
    item.img ||
    ''
  )
}

async function findFirebaseProduct(productId) {
  const id = String(productId)

  const productRef = doc(db, 'products', id)
  const productSnap = await getDoc(productRef)

  if (productSnap.exists()) {
    return { ...productSnap.data(), id: productSnap.id }
  }

  const stringQuery = query(
    collection(db, 'products'),
    where('legacy_id', '==', id),
    limit(1)
  )

  const stringResult = await getDocs(stringQuery)

  if (!stringResult.empty) {
    const result = stringResult.docs[0]
    return { ...result.data(), id: result.id }
  }

  if (/^\d+$/.test(id)) {
    const numberQuery = query(
      collection(db, 'products'),
      where('legacy_id', '==', Number(id)),
      limit(1)
    )

    const numberResult = await getDocs(numberQuery)

    if (!numberResult.empty) {
      const result = numberResult.docs[0]
      return { ...result.data(), id: result.id }
    }
  }

  return null
}

// =====================================
// ABA RESPONSE HELPERS
// =====================================

function getStringValue(value) {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return ''
}

function getQRImage(data) {
  const sources = [
    data?.qr_image,
    data?.qrImage,
    data?.qr_image_url,
    data?.qrImageUrl,
    data?.qr_url,
    data?.qrUrl,
    data?.data?.qr_image,
    data?.data?.qrImage,
    data?.data?.qr_image_url,
    data?.data?.qrImageUrl
  ]

  for (const source of sources) {
    let value = source

    if (value && typeof value === 'object') {
      value =
        value.image ||
        value.url ||
        value.base64 ||
        value.content ||
        value.data ||
        ''
    }

    value = getStringValue(value).trim()

    if (!value) continue

    if (
      value.startsWith('http://') ||
      value.startsWith('https://') ||
      value.startsWith('data:image/')
    ) {
      return value
    }

    return `data:image/png;base64,${value}`
  }

  return ''
}

function getQRString(data) {
  const sources = [
    data?.qr_string,
    data?.qrString,
    data?.qr_code,
    data?.qrCode,
    data?.data?.qr_string,
    data?.data?.qrString,
    data?.data?.qr_code,
    data?.data?.qrCode
  ]

  for (const value of sources) {
    const result = getStringValue(value).trim()
    if (result) return result
  }

  return ''
}

// Avoid displaying [object Object]
function getPaymentStatus(result) {
  const candidates = [
    result?.payment_status,
    result?.status,
    result?.transaction_status,
    result?.data?.payment_status,
    result?.data?.status,
    result?.data?.transaction_status,
    result?.data?.payment?.status
  ]

  for (const value of candidates) {
    if (typeof value === 'string' || typeof value === 'number') {
      const status = String(value).trim().toLowerCase()
      if (status) return status
    }

    if (value && typeof value === 'object') {
      const nested =
        value.status ||
        value.payment_status ||
        value.transaction_status

      if (
        typeof nested === 'string' ||
        typeof nested === 'number'
      ) {
        return String(nested).trim().toLowerCase()
      }
    }
  }

  return ''
}

function isPaymentSuccessful(status) {
  return [
    'success',
    'successful',
    'paid',
    'completed',
    'approved'
  ].includes(String(status).toLowerCase())
}

// =====================================
// WORKER REQUEST
// =====================================

async function callWorker(path, body) {
  const user = auth.currentUser

  if (!user) {
    throw new Error('Please login first.')
  }

  const token = await user.getIdToken()

  const response = await fetch(`${WORKER_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(body)
  })

  const result = await response.json()

  if (!response.ok || result.success === false) {
    throw new Error(result.message || 'Payment request failed.')
  }

  return result.data ?? result
}

// =====================================
// CHECKOUT COMPONENT
// =====================================

export default function Checkout() {
  const navigate = useNavigate()

  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('l-cart') || '[]')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  })

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [payment, setPayment] = useState('Cash on Delivery')

  const [loading, setLoading] = useState(false)
  const [priceSyncLoading, setPriceSyncLoading] = useState(true)
  const [checkingPayment, setCheckingPayment] = useState(false)

  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState(null)

  const [qrPayment, setQrPayment] = useState(null)
  const [cardPayment, setCardPayment] = useState(null)

  const [paymentMessage, setPaymentMessage] = useState(
    'Waiting for payment...'
  )

  const [paymentConfirmed, setPaymentConfirmed] = useState(false)

  // PAYMENT PROOF
  const [proofFile, setProofFile] = useState(null)
  const [proofPreview, setProofPreview] = useState('')
  const [uploadingProof, setUploadingProof] = useState(false)
  const [proofMessage, setProofMessage] = useState('')
  const [proofSubmitted, setProofSubmitted] = useState(false)

  // =====================================
  // CLEAN CART
  // =====================================

  function clearCart() {
    localStorage.removeItem('l-cart')
    window.dispatchEvent(new Event('cart-updated'))
    setCart([])
  }

  // =====================================
  // LOAD UPDATED PRODUCTS
  // =====================================

  async function getUpdatedCart() {
    let savedCart = []

    try {
      savedCart = JSON.parse(localStorage.getItem('l-cart') || '[]')
    } catch {
      savedCart = []
    }

    if (!Array.isArray(savedCart) || savedCart.length === 0) {
      throw new Error('Your cart is empty.')
    }

    return Promise.all(
      savedCart.map(async item => {
        const product = await findFirebaseProduct(item.id)

        if (!product) {
          throw new Error(`${item.name || 'A product'} is unavailable.`)
        }

        const qty = Number(item.qty || 0)

        if (!Number.isInteger(qty) || qty < 1) {
          throw new Error('Invalid product quantity.')
        }

        const saleActive = isSaleActive(product)

        return {
          id: product.id,
          name: product.name || product.title || item.name || 'Product',
          image: getProductImage(product, item),
          price: getSalePrice(product),
          original_price: Number(product.price || 0),
          discount: saleActive ? Number(product.discount || 0) : 0,
          qty
        }
      })
    )
  }

  // =====================================
  // SYNC CART PRICES
  // =====================================

  useEffect(() => {
    let active = true

    async function syncCartPrices() {
      setPriceSyncLoading(true)
      setError('')

      try {
        let savedCart = []

        try {
          savedCart = JSON.parse(localStorage.getItem('l-cart') || '[]')
        } catch {
          savedCart = []
        }

        if (!Array.isArray(savedCart) || savedCart.length === 0) {
          if (active) setCart([])
          return
        }

        const updatedCart = await getUpdatedCart()

        if (!active) return

        setCart(updatedCart)

        localStorage.setItem('l-cart', JSON.stringify(updatedCart))
        window.dispatchEvent(new Event('cart-updated'))
      } catch (err) {
        console.error('Firebase price sync error:', err)

        if (active) {
          setError(err.message || 'Cannot update product prices.')
        }
      } finally {
        if (active) setPriceSyncLoading(false)
      }
    }

    syncCartPrices()

    return () => {
      active = false
    }
  }, [])

  // =====================================
  // CLEAN PREVIEW URL
  // =====================================

  useEffect(() => {
    return () => {
      if (proofPreview) URL.revokeObjectURL(proofPreview)
    }
  }, [proofPreview])

  // =====================================
  // TOTAL PRICE
  // =====================================

  const total = Number(
    cart.reduce(
      (sum, item) =>
        sum + Number(item.price || 0) * Number(item.qty || 0),
      0
    ).toFixed(2)
  )

  const originalTotal = Number(
    cart.reduce(
      (sum, item) =>
        sum + Number(item.original_price ?? item.price ?? 0) *
        Number(item.qty || 0),
      0
    ).toFixed(2)
  )

  const totalSaved = Math.max(
    0,
    Number((originalTotal - total).toFixed(2))
  )

  // =====================================
  // RECEIPT
  // =====================================

  function createReceipt(order) {
    setReceipt({
      ...order,
      date: new Date().toLocaleString()
    })
  }

  // =====================================
  // TELEGRAM ORDER NOTIFICATION
  // =====================================

  async function notifyTelegram(order) {
    try {
      await callWorker('/telegram', { order })
      return true
    } catch (err) {
      console.error('Telegram notification error:', err)
      return false
    }
  }

  // =====================================
  // SUBMIT ORDER
  // =====================================

  async function submit(e) {
    e.preventDefault()
    setError('')

    if (loading || priceSyncLoading) return

    if (!name.trim() || !phone.trim() || !address.trim()) {
      setError('Please complete all delivery information.')
      return
    }

    if (!cart.length) {
      setError('Your cart is empty.')
      return
    }

    const currentUser = auth.currentUser

    if (!currentUser) {
      navigate('/login')
      return
    }

    const isCOD = payment === 'Cash on Delivery'
    const isQR = payment === 'ABA KHQR'
    const isCard = payment === 'Visa / Mastercard'

    const cleanPhone = phone.replace(/[\s-]/g, '').trim()

    if (
      !isCOD &&
      !/^(0\d{8,9}|\+855\d{8,9}|855\d{8,9})$/.test(cleanPhone)
    ) {
      setError('សូមបញ្ចូលលេខទូរស័ព្ទកម្ពុជាឱ្យបានត្រឹមត្រូវ')
      return
    }

    setLoading(true)

    try {
      const updatedItems = await getUpdatedCart()

      const finalTotal = Number(
        updatedItems.reduce(
          (sum, item) =>
            sum + Number(item.price) * Number(item.qty),
          0
        ).toFixed(2)
      )

      if (!Number.isFinite(finalTotal) || finalTotal <= 0) {
        throw new Error('Invalid order total.')
      }

      const orderItems = updatedItems.map(item => ({
        id: item.id,
        name: item.name,
        image: item.image || '',
        price: Number(item.price),
        original_price: Number(item.original_price),
        discount: Number(item.discount || 0),
        qty: Number(item.qty)
      }))

      const transactionId =
        'L' + Date.now().toString() +
        Math.floor(Math.random() * 900 + 100)

      const orderData = {
        user_id: currentUser.uid,
        customer_email: currentUser.email || '',
        name: name.trim(),
        phone: isCOD ? phone.trim() : cleanPhone,
        address: address.trim(),
        payment,
        items: orderItems,
        total: finalTotal,
        status: isCOD ? 'Pending' : 'Awaiting Payment',
        payment_status: 'pending',
        payment_provider: isCOD ? null : 'ABA PayWay',
        payment_currency: 'USD',
        payment_transaction_id: isCOD ? null : transactionId,
        payment_reference: null,
        payment_proof: null,
        payment_proof_path: null,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp()
      }

      const orderRef = await addDoc(
        collection(db, 'orders'),
        orderData
      )

      const savedOrder = {
        ...orderData,
        id: orderRef.id,
        created_at: new Date()
      }

      await notifyTelegram(savedOrder)

      // CASH ON DELIVERY
      if (isCOD) {
        clearCart()
        createReceipt(savedOrder)
        return
      }

      const paymentInput = {
        tran_id: transactionId,
        amount: finalTotal,
        name: name.trim(),
        email: currentUser.email || '',
        phone: cleanPhone
      }

      // ABA KHQR
      if (isQR) {
        const result = await callWorker('/aba/qr', paymentInput)

        console.log('ABA QR response:', result)

        const qrImage = getQRImage(result)
        const qrString = getQRString(result)

        const deeplink = getStringValue(
          result?.abapay_deeplink ||
          result?.abapayDeeplink ||
          result?.deeplink ||
          result?.data?.abapay_deeplink ||
          ''
        )

        const checkoutUrl = getStringValue(
          result?.checkout_qr_url ||
          result?.checkoutQrUrl ||
          result?.data?.checkout_qr_url ||
          result?.data?.checkoutQrUrl ||
          ''
        )

        if (!qrImage && !qrString && !checkoutUrl) {
          throw new Error(
            'ABA did not return a QR image or QR code. Please check the Worker response.'
          )
        }

        setQrPayment({
          orderId: orderRef.id,
          transactionId,
          amount: finalTotal,
          qrImage,
          qrString,
          deeplink,
          checkoutUrl
        })

        setProofFile(null)
        setProofPreview('')
        setProofMessage('')
        setProofSubmitted(false)
        setPaymentConfirmed(false)

        setPaymentMessage('Please scan the QR code to pay.')

        clearCart()
        return
      }

      // VISA / MASTERCARD
      if (isCard) {
        const result = await callWorker('/aba/card', paymentInput)

        if (!result.html) {
          console.error('ABA Card response:', result)
          throw new Error('ABA did not return the card checkout page.')
        }

        setCardPayment({
          orderId: orderRef.id,
          transactionId,
          html: result.html,
          amount: finalTotal
        })

        setPaymentConfirmed(false)
        clearCart()
        return
      }
    } catch (err) {
      console.error('Firebase / ABA Checkout Error:', err)
      setError(err.message || 'Could not place your order. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // =====================================
  // SELECT PAYMENT PROOF
  // =====================================

  function handleProofChange(e) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setProofMessage('សូមជ្រើសរើសរូប JPG ឬ PNG ប៉ុណ្ណោះ។')
      e.target.value = ''
      return
    }

    if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
      setProofMessage('រូបភាពត្រូវមានទំហំមិនលើស 5MB។')
      e.target.value = ''
      return
    }

    if (proofPreview) URL.revokeObjectURL(proofPreview)

    setProofFile(file)
    setProofPreview(URL.createObjectURL(file))
    setProofMessage('')
  }

  // =====================================
  // REMOVE PAYMENT PROOF
  // =====================================

  function removeProof() {
    if (proofPreview) URL.revokeObjectURL(proofPreview)

    setProofFile(null)
    setProofPreview('')
    setProofMessage('')

    const input = document.getElementById('payment-proof-input')
    if (input) input.value = ''
  }

  // =====================================
  // UPLOAD PAYMENT PROOF TO TELEGRAM
  // =====================================

  async function uploadPaymentProof() {
    if (!proofFile || !qrPayment?.orderId) {
      setProofMessage('សូមជ្រើសរើសរូបបង្កាន់ដៃជាមុន។')
      return
    }

    const currentUser = auth.currentUser

    if (!currentUser) {
      navigate('/login')
      return
    }

    setUploadingProof(true)
    setProofMessage('កំពុងផ្ញើបង្កាន់ដៃទៅ Telegram...')

    try {
      const token = await currentUser.getIdToken()
      const formData = new FormData()

      formData.append('photo', proofFile)
      formData.append('orderId', qrPayment.orderId)
      formData.append('transactionId', qrPayment.transactionId)
      formData.append('amount', String(qrPayment.amount))

      const response = await fetch(`${WORKER_URL}/telegram/proof`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      })

      const result = await response.json()

      if (!response.ok || result.success !== true) {
        throw new Error(result.message || 'Telegram upload failed.')
      }

      console.log('Telegram proof uploaded:', {
        message_id: result.message_id,
        file_id: result.file_id,
        orderId: qrPayment.orderId
      })

      setProofSubmitted(true)

      setProofMessage(
        'បានផ្ញើបង្កាន់ដៃទៅ Telegram ជោគជ័យ! រង់ចាំ Admin ផ្ទៀងផ្ទាត់។'
      )

      setPaymentMessage(
        'Payment proof sent to Telegram. Waiting for admin verification.'
      )

      setProofFile(null)

      if (proofPreview) URL.revokeObjectURL(proofPreview)
      setProofPreview('')

      const input = document.getElementById('payment-proof-input')
      if (input) input.value = ''
    } catch (err) {
      console.error('Telegram proof upload error:', err)

      setProofMessage(
        err.message || 'Upload failed. Please try again.'
      )
    } finally {
      setUploadingProof(false)
    }
  }

  // =====================================
  // CHECK ABA KHQR PAYMENT
  // =====================================

  async function checkPaymentStatus() {
    if (!qrPayment?.transactionId || checkingPayment) return

    setCheckingPayment(true)
    setPaymentMessage('Checking payment with ABA...')

    try {
      const result = await callWorker('/aba/check', {
        tran_id: qrPayment.transactionId
      })

      console.log('ABA transaction check:', result)

      const status = getPaymentStatus(result)

      if (isPaymentSuccessful(status)) {
        setPaymentConfirmed(true)

        setPaymentMessage(
          'Payment successful! Thank you for shopping with L_online.'
        )
      } else {
        setPaymentMessage(
          `Payment not confirmed yet. ABA status: ${status || 'Pending'}`
        )
      }
    } catch (err) {
      console.error('ABA check error:', err)
      setPaymentMessage(err.message || 'Could not check payment.')
    } finally {
      setCheckingPayment(false)
    }
  }

  // =====================================
  // CHECK CARD PAYMENT
  // =====================================

  async function checkCardPayment() {
    if (!cardPayment?.transactionId || checkingPayment) return

    setCheckingPayment(true)

    try {
      const result = await callWorker('/aba/check', {
        tran_id: cardPayment.transactionId
      })

      console.log('ABA card transaction check:', result)

      const status = getPaymentStatus(result)

      if (isPaymentSuccessful(status)) {
        setPaymentConfirmed(true)
        setPaymentMessage('Payment successful! Thank you for shopping.')
      } else {
        setPaymentMessage(
          status
            ? `ABA transaction status: ${status}`
            : 'ABA has not confirmed this payment yet.'
        )
      }
    } catch (err) {
      console.error('ABA card check error:', err)
      setPaymentMessage(err.message || 'Could not check payment.')
    } finally {
      setCheckingPayment(false)
    }
  }

  function printReceipt() {
    window.print()
  }

  // =====================================
  // KHQR PAYMENT SCREEN
  // =====================================

  if (qrPayment) {
    return (
      <div className="cute-checkout-page">
        <div
          className="checkout-box"
          style={{
            maxWidth: '520px',
            margin: '35px auto',
            textAlign: 'center'
          }}
        >
          {paymentConfirmed ? (
            <>
              <CheckCircle size={60} color="#198754" />

              <h1 style={{ color: '#198754' }}>
                Payment Successful! ♡
              </h1>

              <p>
                Thank you for shopping with L_online.
              </p>

              <h2>
                ${Number(qrPayment.amount).toFixed(2)} USD
              </h2>

              <p>
                ABA has reported that your payment was successful.
              </p>

              <button
                type="button"
                className="checkout-submit"
                onClick={() => navigate('/')}
                style={{
                  width: '100%',
                  marginTop: '20px'
                }}
              >
                <ShoppingBag size={18} />
                Continue Shopping ♡
              </button>
            </>
          ) : proofSubmitted ? (
            <>
              <CheckCircle size={60} color="#198754" />

              <h1 style={{ color: '#198754' }}>
                Receipt Sent Successfully! ♡
              </h1>

              <p>
                បានផ្ញើបង្កាន់ដៃទៅ Telegram ជោគជ័យ!
              </p>

              <p>
                រង់ចាំ Admin ផ្ទៀងផ្ទាត់ការទូទាត់របស់អ្នក។
              </p>

              <p>
                Order ID: <strong>{qrPayment.orderId}</strong>
              </p>

              <button
                type="button"
                className="checkout-submit"
                onClick={() => navigate('/')}
                style={{
                  width: '100%',
                  marginTop: '20px'
                }}
              >
                <ShoppingBag size={18} />
                Continue Shopping ♡
              </button>

              <button
                type="button"
                onClick={() => navigate('/')}
                style={{
                  marginTop: '12px',
                  background: 'transparent',
                  border: 'none',
                  color: '#d63384',
                  cursor: 'pointer'
                }}
              >
                ត្រឡប់ទៅទំព័រដើម
              </button>
            </>
          ) : (
            <>
              <ShieldCheck size={48} color="#d63384" />

              <h1>Scan to Pay ♡</h1>

              <p>ABA KHQR Payment</p>

              <h2>
                ${Number(qrPayment.amount).toFixed(2)} USD
              </h2>

              {qrPayment.qrImage ? (
                <img
                  src={qrPayment.qrImage}
                  alt="ABA KHQR Payment"
                  style={{
                    width: '260px',
                    maxWidth: '100%',
                    display: 'block',
                    margin: '20px auto',
                    borderRadius: '12px',
                    border: '1px solid #eee'
                  }}
                />
              ) : qrPayment.checkoutUrl ? (
                <a
                  href={qrPayment.checkoutUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="checkout-submit"
                >
                  Open ABA QR
                </a>
              ) : (
                <div
                  style={{
                    padding: '15px',
                    background: '#f8f8f8',
                    borderRadius: '12px',
                    overflowWrap: 'anywhere'
                  }}
                >
                  {qrPayment.qrString}
                </div>
              )}

              {qrPayment.deeplink && (
                <a
                  href={qrPayment.deeplink}
                  className="checkout-submit"
                  style={{
                    display: 'block',
                    textAlign: 'center',
                    textDecoration: 'none',
                    marginTop: '15px'
                  }}
                >
                  Open ABA Mobile
                </a>
              )}

              <p style={{ marginTop: '20px' }}>
                <strong>Payment Status</strong>
              </p>

              <p>{paymentMessage}</p>

              <button
                type="button"
                className="checkout-submit"
                onClick={checkPaymentStatus}
                disabled={checkingPayment}
                style={{
                  width: '100%',
                  marginTop: '15px'
                }}
              >
                {checkingPayment ? 'Checking...' : 'Check Payment Now'}
              </button>

              {/* PAYMENT PROOF UPLOAD */}

              <div
                style={{
                  marginTop: '25px',
                  padding: '18px',
                  border: '1px solid #f3c5d9',
                  borderRadius: '14px',
                  textAlign: 'left',
                  background: '#fffafd'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '9px',
                    marginBottom: '10px'
                  }}
                >
                  <Upload size={22} color="#d63384" />

                  <h3 style={{ margin: 0 }}>
                    Upload Payment Receipt ♡
                  </h3>
                </div>

                <p>
                  សូម Screenshot បង្កាន់ដៃបង់ប្រាក់ពី ABA Mobile
                  ហើយ Upload នៅទីនេះ។
                </p>

                <input
                  id="payment-proof-input"
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleProofChange}
                  disabled={uploadingProof}
                  style={{
                    width: '100%',
                    marginTop: '10px'
                  }}
                />

                {proofPreview && (
                  <div style={{ marginTop: '15px' }}>
                    <img
                      src={proofPreview}
                      alt="Payment receipt preview"
                      style={{
                        width: '100%',
                        maxWidth: '300px',
                        display: 'block',
                        margin: '0 auto',
                        borderRadius: '12px',
                        border: '1px solid #eee'
                      }}
                    />

                    <button
                      type="button"
                      onClick={removeProof}
                      disabled={uploadingProof}
                      style={{
                        marginTop: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      <X size={16} />
                      Remove Image
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="checkout-submit"
                  onClick={uploadPaymentProof}
                  disabled={!proofFile || uploadingProof}
                  style={{
                    width: '100%',
                    marginTop: '15px',
                    opacity: !proofFile || uploadingProof ? 0.6 : 1
                  }}
                >
                  {uploadingProof ? (
                    <>
                      <Loader2
                        size={18}
                        className="checkout-loading-icon"
                      />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload size={18} />
                      Submit Payment Proof ♡
                    </>
                  )}
                </button>

                {proofMessage && (
                  <p
                    style={{
                      marginTop: '12px',
                      overflowWrap: 'anywhere',
                      color: proofMessage.includes('ជោគជ័យ')
                        ? '#198754'
                        : '#d63384'
                    }}
                  >
                    {proofMessage}
                  </p>
                )}
              </div>

              <p
                style={{
                  fontSize: '12px',
                  color: '#777',
                  marginTop: '15px'
                }}
              >
                Sandbox test payment. Please check your payment status.
              </p>
            </>
          )}
        </div>
      </div>
    )
  }

  // =====================================
  // CARD PAYMENT SCREEN
  // =====================================

  if (cardPayment) {
    return (
      <div className="cute-checkout-page">
        <div
          className="checkout-box"
          style={{
            maxWidth: '650px',
            margin: '30px auto',
            textAlign: 'center'
          }}
        >
          {paymentConfirmed ? (
            <>
              <CheckCircle size={60} color="#198754" />

              <h1 style={{ color: '#198754' }}>
                Payment Successful! ♡
              </h1>

              <p>{paymentMessage}</p>

              <button
                type="button"
                className="checkout-submit"
                onClick={() => navigate('/')}
                style={{
                  width: '100%',
                  marginTop: '20px'
                }}
              >
                <ShoppingBag size={18} />
                Continue Shopping ♡
              </button>
            </>
          ) : (
            <>
              <h2>
                <CreditCard size={25} />
                {' '}Visa / Mastercard
              </h2>

              <p>
                Amount: ${Number(cardPayment.amount).toFixed(2)} USD
              </p>

              <iframe
                title="ABA PayWay Card Checkout"
                srcDoc={cardPayment.html}
                sandbox="allow-forms allow-scripts allow-same-origin allow-top-navigation allow-popups"
                style={{
                  width: '100%',
                  minHeight: '650px',
                  border: 'none',
                  borderRadius: '12px'
                }}
              />

              <p>{paymentMessage}</p>

              <button
                type="button"
                className="checkout-submit"
                onClick={checkCardPayment}
                disabled={checkingPayment}
                style={{ width: '100%' }}
              >
                {checkingPayment ? 'Checking...' : 'Check Card Payment'}
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  // =====================================
  // COD RECEIPT SCREEN
  // =====================================

  if (receipt) {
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
              <small>Payment Status</small>
              <strong className="receipt-pending">
                PAY ON DELIVERY
              </strong>
            </div>
          </div>

          <div className="receipt-divider" />

          <h3>Customer Information</h3>

          <div className="receipt-customer">
            <p><User size={16} /> {receipt.name}</p>
            <p><Phone size={16} /> {receipt.phone}</p>
            <p><MapPin size={16} /> {receipt.address}</p>
            <p>✉ {receipt.customer_email}</p>
          </div>

          <div className="receipt-divider" />

          <h3>Order Details</h3>

          <div className="receipt-items">
            {(receipt.items || []).map((item, index) => (
              <div
                className="receipt-item"
                key={item.id ?? index}
              >
                <div className="receipt-item-info">
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      style={{
                        width: '48px',
                        height: '48px',
                        objectFit: 'cover',
                        borderRadius: '9px'
                      }}
                      onError={e => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  )}

                  <div>
                    <strong>{item.name}</strong>

                    <small>
                      ${Number(item.price).toFixed(2)}
                      {' × '}
                      {item.qty}
                    </small>
                  </div>
                </div>

                <strong>
                  ${(Number(item.price) * Number(item.qty)).toFixed(2)}
                </strong>
              </div>
            ))}
          </div>

          <div className="receipt-divider" />

          <div className="receipt-grand-total">
            <span>Grand Total</span>
            <strong>${Number(receipt.total).toFixed(2)}</strong>
          </div>

          <div className="aba-receipt-pending">
            <ShieldCheck size={22} />

            <div>
              <strong>Cash on Delivery</strong>
              <p>
                Please prepare the payment when your order arrives.
              </p>
            </div>
          </div>

          <div className="receipt-thankyou">
            <Heart size={17} fill="currentColor" />

            <p>Thank you for supporting L_online!</p>

            <small>We hope you love your purchase ♡</small>
          </div>

          <div className="receipt-buttons">
            <button onClick={printReceipt}>
              <Download size={18} />
              Save Receipt as PDF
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

  if (!cart.length && !priceSyncLoading) {
    return (
      <div className="cute-checkout-empty">
        <ShoppingBag size={50} />

        <h2>Your Cart is Empty ♡</h2>

        <p>Let's find something lovely for you!</p>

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

        <p>A little beauty, delivered with love ♡</p>
      </div>

      {priceSyncLoading && (
        <div className="cart-price-loading">
          <RefreshCw
            size={18}
            className="checkout-loading-icon"
          />
          Updating product prices...
        </div>
      )}

      <form className="cute-checkout-layout" onSubmit={submit}>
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

          {/* PAYMENT METHODS */}

          <section className="checkout-box">
            <div className="checkout-section-title">
              <CreditCard size={20} />
              <h2>Payment Method</h2>
            </div>

            <div className="payment-options">
              <label
                className={`payment-option ${
                  payment === 'Cash on Delivery' ? 'payment-active' : ''
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="Cash on Delivery"
                  checked={payment === 'Cash on Delivery'}
                  onChange={e => setPayment(e.target.value)}
                />

                <span className="payment-icon">💵</span>

                <span>
                  <strong>Cash on Delivery</strong>
                  <small>Pay when your order arrives</small>
                </span>
              </label>

              <label
                className={`payment-option ${
                  payment === 'ABA KHQR' ? 'payment-active' : ''
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="ABA KHQR"
                  checked={payment === 'ABA KHQR'}
                  onChange={e => setPayment(e.target.value)}
                />

                <span className="payment-icon">📱</span>

                <span>
                  <strong>ABA KHQR</strong>
                  <small>Scan QR code to pay</small>
                </span>
              </label>

              <label
                className={`payment-option ${
                  payment === 'Visa / Mastercard' ? 'payment-active' : ''
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="Visa / Mastercard"
                  checked={payment === 'Visa / Mastercard'}
                  onChange={e => setPayment(e.target.value)}
                />

                <span className="payment-icon">💳</span>

                <span>
                  <strong>Visa / Mastercard</strong>
                  <small>Pay using your bank card</small>
                </span>
              </label>
            </div>

            <div className="aba-payment-box">
              <div className="aba-payment-header">
                <ShieldCheck size={23} />

                <div>
                  <strong>Secure Checkout with L_online</strong>
                  <p>Your order will be saved in Firebase.</p>
                </div>
              </div>

              <p className="aba-note">
                {payment === 'Cash on Delivery'
                  ? 'Pay when your products arrive at your address.'
                  : payment === 'ABA KHQR'
                    ? 'A KHQR payment code will appear after you confirm your order.'
                    : 'ABA PayWay card checkout will open after you confirm your order.'}
              </p>
            </div>

            <p className="aba-verification-note">
              <ShieldCheck size={19} />
              ABA PayWay Sandbox — test mode
            </p>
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

                  <small>Qty: {item.qty}</small>

                  {Number(item.discount) > 0 && (
                    <small className="checkout-discount">
                      <Tag size={13} />
                      {' '}{item.discount}% OFF
                    </small>
                  )}
                </div>

                <span>
                  ${(Number(item.price) * Number(item.qty)).toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <div className="checkout-price-line">
            <span>Subtotal</span>
            <span>${total.toFixed(2)}</span>
          </div>

          {totalSaved > 0 && (
            <div className="checkout-price-line">
              <span>You Saved</span>

              <span className="checkout-discount">
                -${totalSaved.toFixed(2)}
              </span>
            </div>
          )}

          <div className="checkout-price-line">
            <span>Delivery</span>
            <span className="checkout-free">FREE</span>
          </div>

          <div className="checkout-grand-total">
            <span>Total</span>

            <strong>
              {priceSyncLoading ? 'Updating...' : `$${total.toFixed(2)}`}
            </strong>
          </div>

          {error && (
            <p className="checkout-error">
              <AlertCircle
                size={16}
                style={{
                  display: 'inline',
                  verticalAlign: 'middle',
                  marginRight: '5px'
                }}
              />
              {error}
            </p>
          )}

          <button
            type="submit"
            className="checkout-submit"
            disabled={loading || priceSyncLoading || !cart.length}
          >
            {loading ? (
              <>
                <Loader2
                  size={18}
                  className="checkout-loading-icon"
                />
                Processing...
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
