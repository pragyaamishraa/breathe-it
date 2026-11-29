import { AnimatePresence, motion } from 'framer-motion'
import { Suspense, useEffect } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import { Skeleton } from '../components/ui/Skeleton'
import { pageTransition } from '../motion/variants'
import { AmbientBackground } from './AmbientBackground'
import { NavBar } from './NavBar'
import { pageTitle } from './navigation'
import { ServerStatus } from './ServerStatus'

export function AppShell() {
  const { pathname } = useLocation()
  // useOutlet keeps the old page's element alive while it animates out.
  const outlet = useOutlet()
  useEffect(() => {
    document.title = pageTitle(pathname)
  }, [pathname])
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only rounded-full bg-coffee px-4 py-2 text-cream focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
      >
        Skip to content
      </a>
      <AmbientBackground />
      <NavBar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo(0, 0)}>
          <motion.div key={pathname} variants={pageTransition} initial="initial" animate="animate" exit="exit">
            <Suspense fallback={<Skeleton className="h-96" />}>{outlet}</Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 lg:pb-6">
        <ServerStatus />
        <p className="mt-2 text-xs">
          Air data by{' '}
          <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>{' '}
          using CAMS models. Estimates only.
        </p>
      </footer>
    </div>
  )
}
