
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

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // =====================================
  // LOAD USER PROFILE
  // =====================================
  async function loadUser(firebaseUser) {
    if (!firebaseUser) {
      setUser(null)
      return null
    }

    const currentUser = {
      uid: firebaseUser.uid,
      id: firebaseUser.uid,
      email: firebaseUser.email || '',
      role: 'user',
      full_name: firebaseUser.displayName || '',
      phone: '',
      address: ''
    }

    try {
      const userRef = doc(db, 'users', firebaseUser.uid)
      const userSnap = await getDoc(userRef)

      let profile

      if (userSnap.exists()) {
        profile = userSnap.data()
      } else {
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

      const result = {
        ...currentUser,
        role: profile.role || 'user',
        full_name: profile.full_name || '',
        phone: profile.phone || '',
        address: profile.address || ''
      }

      setUser(result)
      return result

    } catch (error) {
      console.error('Firestore Profile Error:', error)
      setUser(currentUser)
      return {
        ...currentUser,
        profileError: error.message
      }
    }
  }

  // =====================================
  // CHECK LOGIN STATE
  // =====================================
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        try {
          await loadUser(firebaseUser)
        } catch (error) {
          console.error('Auth State Error:', error)
          setUser(null)
        } finally {
          setLoading(false)
        }
      },
      (error) => {
        console.error('Firebase Auth Listener Error:', error)
        setUser(null)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [])

  // =====================================
  // REGISTER
  // =====================================
  async function register(email, password, profile = {}) {
    const cleanEmail = email.trim().toLowerCase()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: 'Please enter a valid email!' }
    }

    if (password.length < 6) {
      return {
        error: 'Password must be at least 6 characters!'
      }
    }

    if (cleanEmail === 'admin@gmail.com') {
      return { error: 'This email is reserved!' }
    }

    let credential

    // STEP 1: CREATE FIREBASE AUTH ACCOUNT
    try {
      console.log('Registering Firebase account:', cleanEmail)
      console.log('Firebase Project:', auth.app.options.projectId)

      credential = await createUserWithEmailAndPassword(
        auth,
        cleanEmail,
        password
      )

      console.log('Firebase Auth User Created:', credential.user.uid)

    } catch (error) {
      console.error('Firebase Authentication Register Error:', {
        code: error.code,
        message: error.message
      })

      return {
        error: `${error.code || 'auth/error'}: ${error.message}`
      }
    }

    // STEP 2: SAVE USER PROFILE TO FIRESTORE
    const userData = {
      email: cleanEmail,
      role: 'user',
      full_name: profile.full_name || profile.fullName || '',
      phone: profile.phone || '',
      address: profile.address || '',
      createdAt: serverTimestamp()
    }

    let profileWarning = ''

    try {
      await setDoc(
        doc(db, 'users', credential.user.uid),
        userData
      )

      console.log('Firestore User Profile Created')

    } catch (error) {
      console.error('Firestore Register Profile Error:', {
        code: error.code,
        message: error.message
      })

      profileWarning =
        'Firebase Authentication account was created, but Firestore profile failed: ' +
        error.message
    }

    const currentUser = {
      uid: credential.user.uid,
      id: credential.user.uid,
      email: cleanEmail,
      role: 'user',
      full_name: userData.full_name,
      phone: userData.phone,
      address: userData.address
    }

    setUser(currentUser)

    return {
      success: true,
      user: currentUser,
      warning: profileWarning
    }
  }

  // =====================================
  // LOGIN
  // =====================================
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
          error: 'Unable to load user profile.'
        }
      }

      return {
        success: true,
        user: currentUser
      }

    } catch (error) {
      console.error('Firebase Login Error:', {
        code: error.code,
        message: error.message
      })

      return {
        error: `${error.code || 'auth/error'}: ${error.message}`
      }
    }
  }

  // =====================================
  // LOGOUT
  // =====================================
  async function logout() {
    try {
      await signOut(auth)
      setUser(null)

      return { success: true }

    } catch (error) {
      console.error('Firebase Logout Error:', error)

      return { error: error.message }
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        logout,
        loading
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
