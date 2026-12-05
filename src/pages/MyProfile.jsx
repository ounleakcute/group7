
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  UserRound, Mail, Phone, MapPin,
  Save, ArrowLeft, Loader2, CheckCircle
} from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function MyProfile() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    address: ''
  })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadProfile() {
      const { data, error } = await supabase.auth.getUser()

      if (error || !data?.user) {
        setError('មិនអាចទាញយកព័ត៌មានគណនីបានទេ។')
        setLoading(false)
        return
      }

      const currentUser = data.user
      const metadata = currentUser.user_metadata || {}

      setForm({
        full_name: metadata.full_name || '',
        email: currentUser.email || '',
        phone: metadata.phone || '',
        address: metadata.address || ''
      })

      setLoading(false)
    }

    loadProfile()
  }, [])

  function handleChange(e) {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')

    const { data, error } = await supabase.auth.updateUser({
  data: {
    full_name: form.full_name.trim(),
    phone: form.phone.trim(),
    address: form.address.trim()
  }
})

if (error) {
  setError(error.message)
} else {
  setForm(prev => ({
    ...prev,
    full_name: data.user.user_metadata.full_name || ''
  }))
  setMessage('រក្សាទុកព័ត៌មានបានជោគជ័យ! 💗')
}

    if (error) {
      setError(error.message)
    } else {
      setMessage('រក្សាទុកព័ត៌មានបានជោគជ័យ! 💗')
    }

    setSaving(false)
  }

  if (loading) {
    return (
      <div className="profile-loading">
        <Loader2 size={32} className="profile-spinner" />
        <p>Loading your profile...</p>
      </div>
    )
  }

  return (
    <div className="my-profile-page">
      <div className="profile-container">

        <Link to="/" className="profile-back">
          <ArrowLeft size={18} />
          Back to Shopping
        </Link>

        <div className="profile-heading">
          <div className="profile-avatar">
            <UserRound size={38} />
          </div>
          <div>
            <h1>My Profile</h1>
            <p>គ្រប់គ្រងព័ត៌មានគណនីរបស់អ្នក 💗</p>
          </div>
        </div>

        <div className="profile-card">
          <div className="profile-card-title">
            <h2>Personal Information</h2>
            <p>កែប្រែព័ត៌មានផ្ទាល់ខ្លួនរបស់អ្នក</p>
          </div>

          {message && (
            <div className="profile-success">
              <CheckCircle size={18} />
              {message}
            </div>
          )}

          {error && (
            <div className="profile-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="profile-field">
              <label htmlFor="full_name">Full Name</label>
              <div className="profile-input-wrap">
                <UserRound size={19} />
                <input
                  id="full_name"
                  name="full_name"
                  type="text"
                  placeholder="Enter your full name"
                  value={form.full_name}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="profile-field">
              <label htmlFor="email">Email Address</label>
              <div className="profile-input-wrap disabled">
                <Mail size={19} />
                <input
                  id="email"
                  type="email"
                  value={form.email}
                  disabled
                />
              </div>
              <small>Email មិនអាចកែប្រែពីទំព័រនេះបានទេ។</small>
            </div>

            <div className="profile-field">
              <label htmlFor="phone">Phone Number</label>
              <div className="profile-input-wrap">
                <Phone size={19} />
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="Enter your phone number"
                  value={form.phone}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="profile-field">
              <label htmlFor="address">Delivery Address</label>
              <div className="profile-input-wrap profile-textarea-wrap">
                <MapPin size={19} />
                <textarea
                  id="address"
                  name="address"
                  rows="4"
                  placeholder="Enter your delivery address"
                  value={form.address}
                  onChange={handleChange}
                />
              </div>
            </div>

            <button
              type="submit"
              className="profile-save-btn"
              disabled={saving}
            >
              {saving ? (
                <>
                  <Loader2 size={18} className="profile-spinner" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={18} />
                  Save Changes
                </>
              )}
            </button>
          </form>
        </div>

        <div className="profile-note">
          <span>💗</span>
          <p>សូមពិនិត្យលេខទូរស័ព្ទ និងអាសយដ្ឋានឲ្យបានត្រឹមត្រូវ មុនពេលបញ្ជាទិញ។</p>
        </div>

      </div>
    </div>
  )
}
