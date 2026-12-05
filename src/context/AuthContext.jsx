import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  async function loadUser(sessionUser) {
    if (!sessionUser) {
      setUser(null)
      return null
    }

    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', sessionUser.id)
      .maybeSingle()

    if (error) {
      console.error('Role error:', error.message)
    }

    // ពិនិត្យថា Supabase បានទាញ Role ត្រឹមត្រូវឬអត់
    console.log('Logged-in email:', sessionUser.email)
    console.log('Role query data:', data)
    console.log('Role query error:', error)

  const currentUser = {
  id: sessionUser.id,
  email: sessionUser.email,
  role: data?.role || 'user',
  full_name: sessionUser.user_metadata?.full_name || '',
  phone: sessionUser.user_metadata?.phone || '',
  address: sessionUser.user_metadata?.address || ''
}

    console.log('Current user:', currentUser)

    setUser(currentUser)
    return currentUser
  }

  useEffect(() => {
    let mounted = true

    async function init() {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        console.error('Session error:', error.message)
      }

      if (mounted) {
        await loadUser(data.session?.user || null)
        setLoading(false)
      }
    }

    init()

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return

      Promise.resolve().then(() => {
        if (mounted) loadUser(session?.user || null)
      })
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // REGISTER
  async function register(email, password) {
    email = email.trim().toLowerCase()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { error: 'Please enter a valid email!' }
    }

    if (password.length < 5) {
      return { error: 'Password must be at least 5 characters!' }
    }

    if (email === 'admin@gmail.com') {
      return { error: 'This email is reserved!' }
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password
    })

    if (error) {
      return { error: error.message }
    }

    if (!data.user || !data.session) {
      return {
        error: 'Please turn OFF Confirm Email in Supabase first.'
      }
    }

    const currentUser = await loadUser(data.user)

    return {
      success: true,
      user: currentUser
    }
  }

  // LOGIN
  async function login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password
    })

    if (error) return { error: error.message }

    const currentUser = await loadUser(data.user)

    return {
      success: true,
      user: currentUser
    }
  }

  // LOGOUT
  async function logout() {
    const { error } = await supabase.auth.signOut()

    if (error) return { error: error.message }

    setUser(null)
    return { success: true }
  }

  return (
    <AuthContext.Provider
      value={{ user, login, register, logout, loading }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)