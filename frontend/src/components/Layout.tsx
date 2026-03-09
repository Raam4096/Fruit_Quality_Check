import { Link, useLocation } from 'react-router-dom'

const navItems = [
  { to: '/', label: 'Home' },
  { to: '/scan', label: 'Scan' },
  { to: '/history', label: 'History' },
  { to: '/insights', label: 'Insights' },
  { to: '/about', label: 'About' },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const loc = useLocation()

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-lg border-b border-primary-100/80 shadow-theme">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <nav className="flex items-center justify-between h-14">
            <Link
              to="/"
              className="flex items-center gap-2.5 font-semibold text-stone-900 hover:text-primary-600 transition-colors duration-300 group"
            >
              <span className="w-9 h-9 rounded-xl bg-primary-100 flex items-center justify-center text-primary-600 text-lg leading-none transition-transform duration-300 group-hover:scale-110 group-hover:shadow-glow animate-pulse-soft">
                ◆
              </span>
              <span className="tracking-tight">Fruit Quality</span>
              <span className="theme-dot bg-theme-success" title="Live" aria-hidden />
            </Link>
            <div className="flex items-center gap-1 flex-wrap justify-end">
              {navItems.map(({ to, label }) => {
                const isActive = loc.pathname === to
                return (
                  <Link
                    key={to}
                    to={to}
                    className={`
                      relative px-3 py-2 rounded-button text-sm font-medium
                      transition-all duration-300 ease-out
                      ${isActive
                        ? 'bg-primary-50 text-primary-700'
                        : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                      }
                    `}
                  >
                    {label}
                    {isActive && (
                      <span className="absolute bottom-1 left-3 right-3 h-0.5 bg-primary-500 rounded-full" />
                    )}
                  </Link>
                )
              })}
            </div>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-primary-100/80 bg-white/70 backdrop-blur-sm py-5 mt-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <p className="text-sm text-stone-500">
            Smart Fruit Quality &amp; Safety Detection — local AI, no data sent externally
          </p>
          <p className="text-xs text-stone-400 mt-1.5">
            © 2026 Fruit Quality. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}
