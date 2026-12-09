
import {
  createContext,
  useContext,
  useEffect,
  useState
} from 'react'

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'firebase/auth'

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from 'firebase/firestore'

import { auth, db } from '../lib/firebase'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // LOAD USER FROM FIRESTORE
  async function loadUser(firebaseUser) {
    if (!firebaseUser) {
      setUser(null)
      return null
    }

    try {
      const userRef = doc(db, 'users', firebaseUser.uid)
      const userSnap = await getDoc(userRef)

      let profile

      if (userSnap.exists()) {
        profile = userSnap.data()
      } else {
        // New account: default role is always user
        profile = {
          email: firebaseUser.email || '',
          role: 'user',
          full_name: firebaseUser.displayName || '',
          phone: '',
          address: '',
          createdAt: serverTimestamp()
        }

        await setDoc(userRef, profile)
      }

      const currentUser = {
        id: firebaseUser.uid,
        email: firebaseUser.email || '',
        role: profile.role || 'user',
        full_name: profile.full_name || '',
        phone: profile.phone || '',
        address: profile.address || ''
      }

      setUser(currentUser)
      return currentUser
    } catch (error) {
      console.error('Firebase user profile error:', error)
      setUser(null)
      return null
    }
  }

  // CHECK LOGIN STATE
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        await loadUser(firebaseUser)
      } finally {
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [])

  // REGISTER
  async function register(email, password, profile = {}) {
    email = email.trim().toLowerCase()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { error: 'Please enter a valid email!' }
    }

    if (password.length < 6) {
      return { error: 'Password must be at least 6 characters!' }
    }

    if (email === 'admin@gmail.com') {
      return { error: 'This email is reserved!' }
    }

    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      )

      const userRef = doc(db, 'users', credential.user.uid)

      await setDoc(userRef, {
        email,
        role: 'user',
        full_name: profile.full_name || profile.fullName || '',
        phone: profile.phone || '',
        address: profile.address || '',
        createdAt: serverTimestamp()
      })

      const currentUser = await loadUser(credential.user)

      return {
        success: true,
        user: currentUser
      }
    } catch (error) {
      console.error('Firebase Register Error:', error)
      return { error: error.message }
    }
  }

  // LOGIN
  async function login(email, password) {
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      )

      const currentUser = await loadUser(credential.user)

      if (!currentUser) {
        return {
          error: 'Cannot load your account profile. Please check Firestore Rules.'
        }
      }

      return {
        success: true,
        user: currentUser
      }
    } catch (error) {
      console.error('Firebase Login Error:', error)
      return { error: error.message }
    }
  }

  // LOGOUT
  async function logout() {
    try {
      await signOut(auth)
      setUser(null)
      return { success: true }
    } catch (error) {
      return { error: error.message }
    }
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
