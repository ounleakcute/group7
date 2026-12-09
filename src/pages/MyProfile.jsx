
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  UserRound,
  Mail,
  Phone,
  MapPin,
  Save,
  ArrowLeft,
  Loader2,
  CheckCircle
} from 'lucide-react'

import { onAuthStateChanged } from 'firebase/auth'

import {
  doc,
  getDoc,
  updateDoc
} from 'firebase/firestore'

import { auth, db } from '../lib/firebase'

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

  // =====================================
  // LOAD PROFILE FROM FIREBASE
  // =====================================

  useEffect(() => {
    let active = true

    const unsubscribe = onAuthStateChanged(
      auth,
      async (currentUser) => {
        if (!active) return

        if (!currentUser) {
          setError('សូម Login មុនពេលមើលព័ត៌មានគណនី។')
          setLoading(false)
          return
        }

        try {
          const userRef = doc(db, 'users', currentUser.uid)
          const userSnap = await getDoc(userRef)

          if (!active) return

          if (!userSnap.exists()) {
            setError('រកមិនឃើញព័ត៌មានគណនីក្នុង Firebase ទេ។')
            setLoading(false)
            return
          }

          const userData = userSnap.data()

          setForm({
            full_name: userData.full_name || '',
            email: currentUser.email || userData.email || '',
            phone: userData.phone || '',
            address: userData.address || ''
          })

          setError('')
        } catch (err) {
          console.error('Firebase Load Profile Error:', err)

          if (active) {
            setError(
              err.message || 'មិនអាចទាញយកព័ត៌មានគណនីបានទេ។'
            )
          }
        } finally {
          if (active) {
            setLoading(false)
          }
        }
      }
    )

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  // =====================================
  // HANDLE INPUT CHANGE
  // =====================================

  function handleChange(e) {
    const { name, value } = e.target

    setForm(prev => ({
      ...prev,
      [name]: value
    }))

    setMessage('')
    setError('')
  }

  // =====================================
  // SAVE PROFILE TO FIRESTORE
  // =====================================

  async function handleSubmit(e) {
    e.preventDefault()

    if (saving) return

    setSaving(true)
    setMessage('')
    setError('')

    try {
      const currentUser = auth.currentUser

      if (!currentUser) {
        throw new Error('សូម Login មុនពេលរក្សាទុកព័ត៌មាន។')
      }

      const nameValue = form.full_name.trim()
      const phoneValue = form.phone.trim()
      const addressValue = form.address.trim()

      if (!nameValue) {
        throw new Error('សូមបញ្ចូលឈ្មោះរបស់អ្នក។')
      }

      if (nameValue.length > 100) {
        throw new Error('ឈ្មោះវែងពេក។')
      }

      if (phoneValue.length > 30) {
        throw new Error('លេខទូរស័ព្ទវែងពេក។')
      }

      if (addressValue.length > 500) {
        throw new Error('អាសយដ្ឋានវែងពេក។')
      }

      const userRef = doc(db, 'users', currentUser.uid)

      // Update only profile fields.
      // Email and role remain unchanged.
      await updateDoc(userRef, {
        full_name: nameValue,
        phone: phoneValue,
        address: addressValue
      })

      setForm(prev => ({
        ...prev,
        full_name: nameValue,
        phone: phoneValue,
        address: addressValue
      }))

      setMessage('រក្សាទុកព័ត៌មានបានជោគជ័យ! 💗')

      console.log('Firebase Profile Updated!')
      console.log('User UID:', currentUser.uid)
      console.log('Firebase Project:', db.app.options.projectId)

    } catch (err) {
      console.error('Firebase Update Profile Error:', err)

      setError(
        err.message || 'មិនអាចរក្សាទុកព័ត៌មានបានទេ។'
      )
    } finally {
      setSaving(false)
    }
  }

  // =====================================
  // LOADING
  // =====================================

  if (loading) {
    return (
      <div className="profile-loading">
        <Loader2 size={32} className="profile-spinner" />
        <p>Loading your profile...</p>
      </div>
    )
  }

  // =====================================
  // PROFILE PAGE
  // =====================================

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

          {/* SUCCESS */}

          {message && (
            <div className="profile-success">
              <CheckCircle size={18} />
              {message}
            </div>
          )}

          {/* ERROR */}

          {error && (
            <div className="profile-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>

            {/* FULL NAME */}

            <div className="profile-field">
              <label htmlFor="full_name">
                Full Name
              </label>

              <div className="profile-input-wrap">
                <UserRound size={19} />

                <input
                  id="full_name"
                  name="full_name"
                  type="text"
                  placeholder="Enter your full name"
                  value={form.full_name}
                  onChange={handleChange}
                  maxLength={100}
                  required
                />
              </div>
            </div>

            {/* EMAIL */}

            <div className="profile-field">
              <label htmlFor="email">
                Email Address
              </label>

              <div className="profile-input-wrap disabled">
                <Mail size={19} />

                <input
                  id="email"
                  type="email"
                  value={form.email}
                  disabled
                />
              </div>

              <small>
                Email មិនអាចកែប្រែពីទំព័រនេះបានទេ។
              </small>
            </div>

            {/* PHONE */}

            <div className="profile-field">
              <label htmlFor="phone">
                Phone Number
              </label>

              <div className="profile-input-wrap">
                <Phone size={19} />

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="Enter your phone number"
                  value={form.phone}
                  onChange={handleChange}
                  maxLength={30}
                />
              </div>
            </div>

            {/* ADDRESS */}

            <div className="profile-field">
              <label htmlFor="address">
                Delivery Address
              </label>

              <div className="profile-input-wrap profile-textarea-wrap">
                <MapPin size={19} />

                <textarea
                  id="address"
                  name="address"
                  rows="4"
                  placeholder="Enter your delivery address"
                  value={form.address}
                  onChange={handleChange}
                  maxLength={500}
                />
              </div>
            </div>

            {/* SAVE BUTTON */}

            <button
              type="submit"
              className="profile-save-btn"
              disabled={saving}
            >
              {saving ? (
                <>
                  <Loader2
                    size={18}
                    className="profile-spinner"
                  />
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

          <p>
            សូមពិនិត្យលេខទូរស័ព្ទ និងអាសយដ្ឋានឲ្យបានត្រឹមត្រូវ
            មុនពេលបញ្ជាទិញ។
          </p>
        </div>

      </div>
    </div>
  )
}
