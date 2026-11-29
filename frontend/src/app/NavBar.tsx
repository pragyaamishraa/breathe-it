import { motion } from 'framer-motion'
import { Link, NavLink } from 'react-router-dom'
import { cn } from '../lib/cn'
import { springs } from '../motion/springs'
import { sections } from './navigation'

function NavItems({ variant }: { variant: 'top' | 'bottom' }) {
  const bottom = variant === 'bottom'
  return sections.map(({ to, label, short, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      className={cn(
        'relative flex items-center justify-center rounded-full font-medium',
        bottom ? 'min-h-14 flex-1 flex-col gap-1 text-[11px]' : 'min-h-10 gap-2 px-3 text-sm',
      )}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId={`nav-pill-${variant}`}
              transition={springs.snappy}
              className="absolute inset-0 rounded-full bg-blush-soft"
            />
          )}
          <Icon aria-hidden="true" className={cn('relative', bottom ? 'size-5' : 'size-4')} />
          <span className="relative">{bottom ? short : label}</span>
        </>
      )}
    </NavLink>
  ))
}

export function NavBar() {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-coffee/10 bg-cream/80 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 font-display text-xl text-coffee-deep">
            <img src="/favicon.svg" alt="" className="size-8" />
            Breathe it
          </Link>
          <nav aria-label="Main" className="hidden gap-1 lg:flex">
            <NavItems variant="top" />
          </nav>
        </div>
      </header>
      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 flex rounded-full border border-white/70 bg-ivory/90 p-1 shadow-lift backdrop-blur-lg lg:hidden"
      >
        <NavItems variant="bottom" />
      </nav>
    </>
  )
}
