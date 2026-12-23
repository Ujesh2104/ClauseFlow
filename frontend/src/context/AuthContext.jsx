import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  getCurrentUser,
  login as authLogin,
  logout as authLogout,
  register as authRegister,
} from '../services/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getCurrentUser())

  const syncSession = useCallback(() => {
    setUser(getCurrentUser())
  }, [])

  const login = useCallback(async (email, password) => {
    const session = await authLogin(email, password)
    setUser(getCurrentUser() || session)
    return session
  }, [])

  const register = useCallback(async (name, email, password, role) => {
    return authRegister(name, email, password, role)
  }, [])

  const logout = useCallback(() => {
    authLogout()
    setUser(null)
  }, [])

  // Keep auth state synced across tabs and browser Back-Forward Cache (bfcache) restores
  useEffect(() => {
    const handleStorage = (event) => {
      if (
        !event.key ||
        event.key === 'clauseflow_session' ||
        event.key === 'currentUser' ||
        event.key === 'token' ||
        event.key === 'authToken'
      ) {
        syncSession()
      }
    }
    const handlePageShow = () => {
      syncSession()
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('pageshow', handlePageShow)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('pageshow', handlePageShow)
    }
  }, [syncSession])

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      syncSession,
    }),
    [user, login, register, logout, syncSession]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.')
  }
  return ctx
}
