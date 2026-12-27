import { useEffect, useState } from 'react'
import { CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export function LoginForm({
  onSwitchToRegister,
  onLoginSuccess,
  showRegistered = false,
  prefillCredentials = null,
}) {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [authError, setAuthError] = useState('')
  const [registeredVisible, setRegisteredVisible] = useState(showRegistered)
  const [submitting, setSubmitting] = useState(false)

  // Always reset inputs and errors when /login mounts (or prefill when a Demo role card is chosen)
  useEffect(() => {
    if (prefillCredentials?.email && prefillCredentials?.password) {
      setEmail(prefillCredentials.email)
      setPassword(prefillCredentials.password)
      setAuthError('')
      setFieldErrors({})
      setRegisteredVisible(false)
      return
    }
    setEmail('')
    setPassword('')
    setAuthError('')
    setFieldErrors({})
  }, [prefillCredentials])

  const validate = () => {
    const next = {}
    const cleanEmail = email.trim()
    const cleanPassword = password.trim()

    if (!cleanEmail || !cleanPassword) {
      if (!cleanEmail) next.email = 'Please enter your work email.'
      if (!cleanPassword) next.password = 'Please enter your password.'
      setFieldErrors(next)
      setAuthError('Please enter both your work email and password.')
      return false
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      next.email = 'Please enter a valid email address.'
      setFieldErrors(next)
      return false
    }

    setFieldErrors({})
    return true
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setAuthError('')
    setRegisteredVisible(false)

    if (!validate()) return

    setSubmitting(true)
    try {
      const session = await login(email.trim(), password)
      onLoginSuccess(session)
    } catch (err) {
      setAuthError(err?.message || 'Incorrect email or password.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-5 flex justify-center">
        <img
          src="/images/logo-dark.png"
          alt="ClauseFlow"
          className="block h-11 w-auto object-contain"
        />
      </div>

      <h1 className="text-center font-['Instrument_Serif',serif] text-[clamp(2rem,7vw,2.25rem)] leading-[1.08] font-normal tracking-[-0.02em] text-white">
        Welcome back
      </h1>
      <p className="mt-2 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/55">
        Enter your workspace credentials to continue.
      </p>

      {registeredVisible && (
        <div
          role="status"
          className="mt-5 flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-emerald-200"
        >
          <CheckCircle2 size={15} strokeWidth={2} className="shrink-0 text-emerald-400" />
          <span>Account created</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate autoComplete="off" className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="auth-login-email"
            className="mb-2 block font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium uppercase tracking-[0.14em] text-white/75"
          >
            Work Email
          </label>
          <input
            id="auth-login-email"
            name="cf_login_email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }))
              if (authError) setAuthError('')
              if (registeredVisible) setRegisteredVisible(false)
            }}
            placeholder="name@company.com"
            aria-invalid={Boolean(fieldErrors.email)}
            className={`w-full rounded-xl border bg-[#0A0A0A] px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-base text-white placeholder-white/30 outline-none transition-colors duration-200 focus:border-[#8B001C] sm:text-sm ${
              fieldErrors.email ? 'border-[#C81D3D]' : 'border-white/10'
            }`}
          />
          {fieldErrors.email && (
            <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#E04562]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="auth-login-password"
            className="mb-2 block font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium uppercase tracking-[0.14em] text-white/75"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="auth-login-password"
              name="cf_login_password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (fieldErrors.password)
                  setFieldErrors((prev) => ({ ...prev, password: '' }))
                if (authError) setAuthError('')
                if (registeredVisible) setRegisteredVisible(false)
              }}
              placeholder="Enter your password"
              aria-invalid={Boolean(fieldErrors.password)}
              className={`w-full rounded-xl border bg-[#0A0A0A] py-3 pr-14 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-base text-white placeholder-white/30 outline-none transition-colors duration-200 focus:border-[#8B001C] sm:pr-12 sm:text-sm ${
                fieldErrors.password ? 'border-[#C81D3D]' : 'border-white/10'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-1/2 right-1.5 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-white/70 transition-colors hover:text-white sm:right-2 sm:h-9 sm:w-9"
            >
              {showPassword ? (
                <EyeOff size={18} strokeWidth={1.9} />
              ) : (
                <Eye size={18} strokeWidth={1.9} />
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#E04562]">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-xl border border-[#8B001C]/60 bg-[#8B001C]/15 px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-white"
          >
            {authError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#8B001C] py-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors duration-200 hover:bg-white hover:text-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Signing In...' : 'Sign In'}
        </button>
      </form>

      <div className="mt-6 border-t border-white/10 pt-5 text-center">
        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/60">
          New here?{' '}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="font-semibold text-white underline decoration-[#8B001C] decoration-2 underline-offset-4 transition-colors hover:text-[#B80025]"
          >
            Create an account
          </button>
        </p>

        <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] leading-relaxed text-white/40">
          Demo mode: your account is saved on this device only.
        </p>
      </div>
    </div>
  )
}

export function RegisterForm({ onSwitchToLogin, onRegisteredSuccess }) {
  const { register } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const validate = () => {
    const next = {}
    const cleanName = name.trim()
    const cleanEmail = email.trim()

    if (!cleanName) {
      next.name = 'Please enter your full name.'
    }
    if (!cleanEmail) {
      next.email = 'Please enter your work email.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      next.email = 'Please enter a valid email address.'
    }
    if (!role) {
      next.role = 'Please select a role.'
    }
    if (!password) {
      next.password = 'Please create a password.'
    } else if (password.length < 8) {
      next.password = 'Password must be at least 8 characters.'
    }

    setFieldErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitError('')

    if (!validate()) return

    setSubmitting(true)
    try {
      await register(name, email, password, role)
      onRegisteredSuccess()
    } catch (err) {
      setSubmitError(err?.message || 'Unable to create account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-5 flex justify-center">
        <img
          src="/images/logo-dark.png"
          alt="ClauseFlow"
          className="block h-11 w-auto object-contain"
        />
      </div>

      <h1 className="text-center font-['Instrument_Serif',serif] text-[clamp(2rem,7vw,2.25rem)] leading-[1.08] font-normal tracking-[-0.02em] text-white">
        Create your account
      </h1>
      <p className="mt-2 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/55">
        Start managing agreements with AI precision.
      </p>

      <form onSubmit={handleSubmit} noValidate autoComplete="off" className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="auth-register-name"
            className="mb-2 block font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium uppercase tracking-[0.14em] text-white/75"
          >
            Full Name
          </label>
          <input
            id="auth-register-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }))
              if (submitError) setSubmitError('')
            }}
            placeholder="Alex Morgan"
            aria-invalid={Boolean(fieldErrors.name)}
            className={`w-full rounded-xl border bg-[#0A0A0A] px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-base text-white placeholder-white/30 outline-none transition-colors duration-200 focus:border-[#8B001C] sm:text-sm ${
              fieldErrors.name ? 'border-[#C81D3D]' : 'border-white/10'
            }`}
          />
          {fieldErrors.name && (
            <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#E04562]">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="auth-register-email"
            className="mb-2 block font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium uppercase tracking-[0.14em] text-white/75"
          >
            Work Email
          </label>
          <input
            id="auth-register-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }))
              if (submitError) setSubmitError('')
            }}
            placeholder="name@company.com"
            aria-invalid={Boolean(fieldErrors.email)}
            className={`w-full rounded-xl border bg-[#0A0A0A] px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-base text-white placeholder-white/30 outline-none transition-colors duration-200 focus:border-[#8B001C] sm:text-sm ${
              fieldErrors.email ? 'border-[#C81D3D]' : 'border-white/10'
            }`}
          />
          {fieldErrors.email && (
            <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#E04562]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="auth-register-role"
            className="mb-2 block font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium uppercase tracking-[0.14em] text-white/75"
          >
            Select role
          </label>
          <div className="grid grid-cols-3 gap-2.5" id="auth-register-role" role="radiogroup" aria-label="Select role">
            {['Sales', 'Legal', 'Admin'].map((option) => {
              const selected = role === option
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setRole(option)
                    if (fieldErrors.role) setFieldErrors((prev) => ({ ...prev, role: '' }))
                    if (submitError) setSubmitError('')
                  }}
                  className={`min-h-[44px] rounded-xl border px-3 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors duration-200 ${
                    selected
                      ? 'border-[#8B001C] bg-[#8B001C] text-white'
                      : 'border-white/15 bg-[#0A0A0A] text-white/70 hover:border-white/40 hover:text-white'
                  }`}
                >
                  {option}
                </button>
              )
            })}
          </div>
          {fieldErrors.role ? (
            <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#E04562]">
              {fieldErrors.role}
            </p>
          ) : (
            <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/40">
              Select your workspace role
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="auth-register-password"
            className="mb-2 block font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium uppercase tracking-[0.14em] text-white/75"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="auth-register-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (fieldErrors.password)
                  setFieldErrors((prev) => ({ ...prev, password: '' }))
                if (submitError) setSubmitError('')
              }}
              placeholder="Minimum 8 characters"
              aria-invalid={Boolean(fieldErrors.password)}
              className={`w-full rounded-xl border bg-[#0A0A0A] py-3 pr-14 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-base text-white placeholder-white/30 outline-none transition-colors duration-200 focus:border-[#8B001C] sm:pr-12 sm:text-sm ${
                fieldErrors.password ? 'border-[#C81D3D]' : 'border-white/10'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-1/2 right-1.5 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-white/70 transition-colors hover:text-white sm:right-2 sm:h-9 sm:w-9"
            >
              {showPassword ? (
                <EyeOff size={18} strokeWidth={1.9} />
              ) : (
                <Eye size={18} strokeWidth={1.9} />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#E04562]">
              {fieldErrors.password}
            </p>
          ) : (
            <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/40">
              Use at least 8 characters.
            </p>
          )}
        </div>

        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-[#8B001C]/60 bg-[#8B001C]/15 px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-white"
          >
            {submitError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#8B001C] py-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors duration-200 hover:bg-white hover:text-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>

      <div className="mt-6 border-t border-white/10 pt-5 text-center">
        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/60">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="font-semibold text-white underline decoration-[#8B001C] decoration-2 underline-offset-4 transition-colors hover:text-[#B80025]"
          >
            Sign In
          </button>
        </p>

        <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] leading-relaxed text-white/40">
          Demo mode: your account is saved on this device only.
        </p>
      </div>
    </div>
  )
}
