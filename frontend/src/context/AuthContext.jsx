import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  ensureDemoAccounts,
  getCurrentUser,
  login as authLogin,
  logout as authLogout,
  register as authRegister,
  resetDemoData as authResetDemoData,
} from '../services/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getCurrentUser())

  const syncSession = useCallback(() => {
    setUser(getCurrentUser())
  }, [])

  // Seed demo accounts once on boot and downgrade any old self-registered Admin accounts to Sales
  useEffect(() => {
    let active = true
    ensureDemoAccounts().then(() => {
      if (active) setUser(getCurrentUser())
    })
    return () => {
      active = false
    }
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

  const resetDemoData = useCallback(async () => {
    await authResetDemoData()
    setUser(null)
    return { ok: true }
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
    const handleAuthChanged = () => {
      syncSession()
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('pageshow', handlePageShow)
    window.addEventListener('clauseflow:auth-changed', handleAuthChanged)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('pageshow', handlePageShow)
      window.removeEventListener('clauseflow:auth-changed', handleAuthChanged)
    }
  }, [syncSession])

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      resetDemoData,
      syncSession,
    }),
    [user, login, register, logout, resetDemoData, syncSession]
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
