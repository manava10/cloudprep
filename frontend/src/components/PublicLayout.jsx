import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ThemeToggle } from './ThemeToggle'
import { Button, Logo } from './ui'

export function PublicHeader() {
  const { user, isAdmin } = useAuth()
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
        <Logo />
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <Button to={isAdmin ? '/admin' : '/dashboard'}>Go to dashboard</Button>
          ) : (
            <>
              <Button variant="ghost" to="/login">
                Log in
              </Button>
              <Button to="/register">Sign up free</Button>
            </>
          )}
        </div>
      </header>
    </>
  )
}

export function Disclaimer({ className = '' }) {
  return (
    <p className={`text-sm text-muted ${className}`}>
      CloudPrep is a free, unofficial practice site. It is not affiliated with or endorsed by Amazon Web Services. AWS and
      related names are trademarks of Amazon.com, Inc. or its affiliates.
    </p>
  )
}

/** Centered card used by login, sign-up and the email pages. */
export function AuthCard({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="flex flex-1 items-start justify-center px-4 pb-16 pt-6 outline-none sm:pt-12">
        <div className="w-full max-w-[420px]">
          <div className="panel relative overflow-hidden px-6 py-7 sm:px-8">
            <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-1.5" />
            <h1 className="text-2xl font-bold wide">{title}</h1>
            {subtitle && <p className="mt-1.5 text-ink-soft">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-[15px] text-ink-soft">{footer}</div>}
        </div>
      </main>
    </div>
  )
}

export function TextLink({ to, children }) {
  return (
    <Link to={to} className="font-semibold text-pen hover:underline">
      {children}
    </Link>
  )
}
