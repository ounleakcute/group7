
import { useState } from 'react'

import {
  Mail,
  Phone,
  MapPin,
  Send,
  Loader2,
  CheckCircle
} from 'lucide-react'

import {
  collection,
  addDoc,
  serverTimestamp
} from 'firebase/firestore'

import { db } from '../lib/firebase'

export default function Contact() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')

  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [savedDocumentId, setSavedDocumentId] = useState('')

  // =====================================
  // SEND MESSAGE TO FIREBASE
  // =====================================

  async function submit(e) {
    e.preventDefault()

    if (loading) return

    setSuccess(false)
    setErrorMessage('')
    setSavedDocumentId('')

    const nameValue = name.trim()
    const emailValue = email.trim().toLowerCase()
    const messageValue = message.trim()

    if (!nameValue || !emailValue || !messageValue) {
      setErrorMessage('Please fill in all fields!')
      return
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!emailRegex.test(emailValue)) {
      setErrorMessage('Please enter a valid email address.')
      return
    }

    if (nameValue.length > 100 || emailValue.length > 150 || messageValue.length > 3000) {
      setErrorMessage('Your message is too long.')
      return
    }

    setLoading(true)

    try {
      // Check Firebase connection
      if (!db) {
        throw new Error('Firebase Firestore is not initialized.')
      }

      console.log('Firebase Project ID:', db.app.options.projectId)

      // Save message to Firestore
      const docRef = await addDoc(
        collection(db, 'messages'),
        {
          name: nameValue,
          email: emailValue,
          message: messageValue,
          status: 'unread',
          created_at: serverTimestamp()
        }
      )

      console.log('Message saved successfully!')
      console.log('Firebase Project:', db.app.options.projectId)
      console.log('Message Document ID:', docRef.id)

      setSavedDocumentId(docRef.id)
      setSuccess(true)

      setName('')
      setEmail('')
      setMessage('')

    } catch (error) {
      console.error('Firebase Send Message Error:', error)
      console.error('Error Code:', error.code)
      console.error('Firebase Project:', db?.app?.options?.projectId)

      setErrorMessage(
        `${error.code || 'Error'}: ${error.message || 'Could not send message.'}`
      )

    } finally {
      setLoading(false)
    }
  }

  // =====================================
  // CONTACT PAGE
  // =====================================

  return (
    <main className="page">

      <div className="section-title">
        <h1>Contact Us 🌷</h1>
        <p>We are happy to hear from you!</p>
      </div>

      <div className="contact-layout">

        {/* CONTACT INFORMATION */}

        <div className="contact-info">

          <h2>Get In Touch ♡</h2>

          <p>
            <Mail />
            ad@gmail.com
          </p>

          <p>
            <Phone />
            Contact our shop
          </p>

          <p>
            <MapPin />
            Cambodia 🇰🇭
          </p>

        </div>

        {/* CONTACT FORM */}

        <form
          className="auth-card"
          onSubmit={submit}
        >

          <h2>Send Us A Message</h2>

          {/* SUCCESS MESSAGE */}

          {success && (
            <div
              style={{
                background: '#ecfdf5',
                color: '#15803d',
                padding: '12px',
                borderRadius: '10px',
                marginBottom: '15px'
              }}
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <CheckCircle size={18} />
                Your message has been saved to Firebase!
              </div>

              <p style={{
                fontSize: '12px',
                marginTop: '8px',
                wordBreak: 'break-all'
              }}>
                Document ID: {savedDocumentId}
              </p>

              <p style={{ fontSize: '12px' }}>
                Project: {db.app.options.projectId}
              </p>
            </div>
          )}

          {/* ERROR MESSAGE */}

          {errorMessage && (
            <div
              style={{
                background: '#fef2f2',
                color: '#b91c1c',
                padding: '12px',
                borderRadius: '10px',
                marginBottom: '15px',
                overflowWrap: 'anywhere'
              }}
            >
              <strong>Failed to send message!</strong>
              <p style={{ marginTop: '6px' }}>
                {errorMessage}
              </p>
            </div>
          )}

          <label>Your Name</label>

          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Your name"
            maxLength={100}
            required
          />

          <label>Email</label>

          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Your email"
            maxLength={150}
            required
          />

          <label>Message</label>

          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Write something..."
            rows={5}
            maxLength={3000}
            required
          />

          <button
            type="submit"
            className="primary-btn full-btn"
            disabled={loading}
          >

            {loading ? (
              <>
                <Loader2
                  size={17}
                  className="contact-loading"
                />
                Sending...
              </>
            ) : (
              <>
                <Send size={17} />
                Send Message
              </>
            )}

          </button>

        </form>

      </div>

    </main>
  )
}
