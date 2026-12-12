
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (password.length < 6) {
      setError('Password must be at least 6 characters!')
      return
    }

    if (password !== confirm) {
      setError('Passwords do not match!')
      return
    }

    setLoading(true)

    try {
      const result = await register(email.trim(), password)

      if (result?.error) {
        setError(result.error)
        return
      }

      if (!result?.success || !result?.user?.uid) {
        setError('Firebase did not return a new User ID.')
        return
      }

      setSuccess(
        `Account created successfully! UID: ${result.user.uid}`
      )

      console.log('NEW FIREBASE UID:', result.user.uid)

    } catch (err) {
      console.error('Register page error:', err)
      setError(err.message || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-icon">🌸</div>
        <h1>Create Account</h1>
        <p>Join our lovely shopping family!</p>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {success && (
          <div className="success-message" style={{ wordBreak: 'break-word' }}>
            {success}
            <button
              type="button"
              onClick={() => navigate('/')}
              style={{ display: 'block', marginTop: 12 }}
            >
              Continue to Home ♡
            </button>
          </div>
        )}

        <label>Email Address</label>
        <input
          type="email"
          placeholder="Your real email address"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
        />

        <label>Password</label>
        <div className="password-box">
          <input
            type={show ? 'text' : 'password'}
            placeholder="At least 6 characters"
            value={password}
            onChange={e => setPassword(e.target.value)}
            minLength={6}
            required
          />
          <button type="button" onClick={() => setShow(!show)}>
            {show ? 'Hide' : 'Show'}
          </button>
        </div>

        <label>Confirm Password</label>
        <input
          type="password"
          placeholder="Confirm your password"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
          minLength={6}
          required
        />

        <button
          className="primary-btn full-btn"
          type="submit"
          disabled={loading || !!success}
        >
          {loading ? 'Creating account...' : 'Create Account ♡'}
        </button>

        <p className="auth-bottom">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </form>
    </div>
  )
}
