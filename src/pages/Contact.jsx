
import { useState } from 'react'
import { Mail, Phone, MapPin, Send } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function Contact() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()

    if (loading) return

    if (!name.trim() || !email.trim() || !message.trim()) {
      alert('Please fill in all fields!')
      return
    }

    setLoading(true)

    try {
      const { error } = await supabase
        .from('messages')
        .insert([
          {
            name: name.trim(),
            email: email.trim().toLowerCase(),
            message: message.trim()
          }
        ])

      if (error) throw error

      alert('Message sent successfully! ❤️')

      setName('')
      setEmail('')
      setMessage('')

    } catch (error) {
      console.error('Send Message Error:', error)
      alert(error.message || 'Could not send message. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page">
      <div className="section-title">
        <h1>Contact Us 🌷</h1>
        <p>We are happy to hear from you!</p>
      </div>

      <div className="contact-layout">
        <div className="contact-info">
          <h2>Get In Touch ♡</h2>
          <p><Mail/> ad@gmail.com</p>
          <p><Phone/> Contact our shop</p>
          <p><MapPin/> Cambodia 🇰🇭</p>
        </div>

        <form className="auth-card" onSubmit={submit}>
          <h2>Send Us A Message</h2>

          <label>Your Name</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Your name"
            required
          />

          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Your email"
            required
          />

          <label>Message</label>
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Write something..."
            required
          />

          <button
            type="submit"
            className="primary-btn full-btn"
            disabled={loading}
          >
            <Send size={17}/>
            {loading ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </main>
  )
}
