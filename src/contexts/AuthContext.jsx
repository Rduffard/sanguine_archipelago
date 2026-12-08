import { createContext, useEffect, useState } from 'react'
import { getCharacters, getCurrentUser, getSession, logoutSession, replacementIdentity, signIn, signUp } from '../lib/api'

const AuthContext = createContext(null)

const AUTH_KEY = replacementIdentity ? 'cw_auth_replacement' : 'cw_auth'
const LEGACY_AUTH_KEY = 'cw_archipelago_auth'

function readStoredAuth() {
  const raw = window.localStorage.getItem(AUTH_KEY)

  if (!raw) {
    if (replacementIdentity) return { token: null, user: null }
    const legacyRaw = window.localStorage.getItem(LEGACY_AUTH_KEY)

    if (!legacyRaw) {
      return { token: null, user: null }
    }

    try {
      const parsed = JSON.parse(legacyRaw)
      const migrated = {
        token: parsed?.token ?? null,
        user: parsed?.user ?? null,
      }

      window.localStorage.setItem(AUTH_KEY, JSON.stringify(migrated))
      if (!replacementIdentity) window.localStorage.removeItem(LEGACY_AUTH_KEY)

      return migrated
    } catch {
      if (!replacementIdentity) window.localStorage.removeItem(LEGACY_AUTH_KEY)
      return { token: null, user: null }
    }
  }

  try {
    const parsed = JSON.parse(raw)
    return {
      token: parsed?.token ?? null,
      user: parsed?.user ?? null,
    }
  } catch {
    window.localStorage.removeItem(AUTH_KEY)
    return { token: null, user: null }
  }
}

function writeStoredAuth({ token, user }) {
  window.localStorage.setItem(AUTH_KEY, JSON.stringify({ token, user }))
  if (!replacementIdentity) window.localStorage.removeItem(LEGACY_AUTH_KEY)
}

function clearStoredAuth() {
  window.localStorage.removeItem(AUTH_KEY)
  if (!replacementIdentity) window.localStorage.removeItem(LEGACY_AUTH_KEY)
}

export function AuthProvider({ children }) {
  const stored = readStoredAuth()

  const [token, setToken] = useState(stored.token)
  const [user, setUser] = useState(stored.user)
  const [characters, setCharacters] = useState([])
  const [isLoading, setIsLoading] = useState(replacementIdentity || Boolean(stored.token))

  useEffect(() => {
    if (!replacementIdentity) return
    let active = true
    const refresh = () => {
      if (!document.hidden) getSession().then(session => {
        if (active) setToken(session.token)
      }).catch(() => {
        if (active) setIsLoading(false)
      })
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  useEffect(() => {
    if (!token) {
      setUser(null)
      setCharacters([])
      if (!replacementIdentity) setIsLoading(false)
      return
    }

    let cancelled = false

    async function bootstrapSession() {
      setIsLoading(true)

      try {
        const [nextUser, nextCharacters] = await Promise.all([
          getCurrentUser(token),
          getCharacters(token),
        ])

        if (cancelled) {
          return
        }

        setUser(nextUser)
        setCharacters(nextCharacters)
        writeStoredAuth({ token, user: nextUser })
      } catch {
        if (!cancelled) {
          setToken(null)
          setUser(null)
          setCharacters([])
          clearStoredAuth()
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    bootstrapSession()

    return () => {
      cancelled = true
    }
  }, [token])

  async function login(credentials) {
    const result = await signIn(credentials)
    const nextUser = await getCurrentUser(result.token)

    setToken(result.token)
    setUser(nextUser)
    writeStoredAuth({ token: result.token, user: nextUser })

    const nextCharacters = await getCharacters(result.token)
    setCharacters(nextCharacters)

    return nextUser
  }

  async function signup(credentials) {
    await signUp(credentials)
    return login({
      email: credentials.email,
      password: credentials.password,
    })
  }

  async function logout() {
    if (replacementIdentity) await logoutSession()
    setToken(null)
    setUser(null)
    setCharacters([])
    clearStoredAuth()
  }

  const value = {
    token,
    user,
    characters,
    isLoading,
    login,
    signup,
    logout,
    setCharacters,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthContext
