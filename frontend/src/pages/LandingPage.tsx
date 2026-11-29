import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { sections } from '../app/navigation'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { springs } from '../motion/springs'
import { fadeUp, stagger } from '../motion/variants'

const COPY: Record<string, string> = {
  '/dashboard': 'An estimated Indian AQI and US AQI side by side, with every pollutant and how much data sits behind it.',
  '/assistant': 'Ask plain-language questions and get answers grounded in the modelled data for your place.',
  '/planner': 'Choose an activity and a time window, and see the lowest-AQI hours in the forecast.',
  '/forecast': 'Hourly and daily charts for the coming days, clearly marked as model forecasts.',
  '/explorer': 'Search any city and compare up to four of them side by side.',
}

const motes = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 53) % 100}%`,
  top: `${(i * 29) % 90}%`,
  size: 6 + ((i * 7) % 14),
  duration: 6 + (i % 5) * 2,
}))

/** Decorative drifting particles and rings. Purely visual, no data. */
function Atmosphere() {
  const reduce = useReducedMotion()
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      {[18, 28, 38].map((size, i) => (
        <motion.div
          key={size}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-mauve/20"
          style={{ width: `min(${size}rem, 90vw)`, height: `min(${size}rem, 90vw)` }}
          animate={reduce ? undefined : { scale: [1, 1.06, 1], opacity: [0.4, 0.9, 0.4] }}
          transition={{ duration: 7, repeat: Infinity, delay: i * 1.2 }}
        />
      ))}
      {motes.map((m, i) => (
        <motion.span
          key={i}
          className={`absolute rounded-full ${i % 2 ? 'bg-lavender/60' : 'bg-rose/50'}`}
          style={{ left: m.left, top: m.top, width: m.size, height: m.size }}
          animate={reduce ? undefined : { y: [0, -28, 0], x: [0, i % 2 ? 14 : -14, 0] }}
          transition={{ duration: m.duration, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  )
}

export function LandingPage() {
  const reduce = useReducedMotion()
  const { scrollY } = useScroll()
  const y = useTransform(scrollY, [0, 500], [0, reduce ? 0 : 80])
  return (
    <div className="space-y-24">
      <motion.section variants={stagger} initial="initial" animate="animate" style={{ y }} className="relative isolate flex min-h-[70dvh] flex-col items-center justify-center text-center">
        <Atmosphere />
        <motion.p variants={fadeUp} className="text-xs font-semibold uppercase tracking-[0.25em] text-mauve">Urban air quality assistant</motion.p>
        <motion.h1 variants={fadeUp} className="mt-4 text-5xl leading-tight sm:text-7xl lg:text-8xl">
          Know your air. <em className="block text-mauve">Own your day.</em>
        </motion.h1>
        <motion.p variants={fadeUp} className="mt-6 max-w-xl text-lg leading-relaxed">
          Modelled air-quality estimates and forecasts, turned into calm, practical choices about your day.
        </motion.p>
        <motion.div variants={fadeUp} className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/dashboard">Check my air <ArrowRight aria-hidden="true" className="size-4" /></ButtonLink>
          <ButtonLink to="/explorer" variant="secondary">Compare cities</ButtonLink>
        </motion.div>
      </motion.section>

      <div className="space-y-6">
        {sections.map(({ to, label, icon: Icon }, i) => (
          <motion.section
            key={to}
            initial={{ opacity: 0, x: i % 2 ? 60 : -60 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={springs.gentle}
            className={`max-w-2xl ${i % 2 ? 'ml-auto' : ''}`}
          >
            <Card interactive className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <span className={`rounded-3xl p-5 ${i % 2 ? 'bg-lavender-soft' : 'bg-blush-soft'}`}><Icon aria-hidden="true" /></span>
              <div className="flex-1">
                <h2 className="text-2xl">{label}</h2>
                <p className="mt-1 text-sm leading-relaxed">{COPY[to]}</p>
              </div>
              <ButtonLink to={to} variant="secondary">Open</ButtonLink>
            </Card>
          </motion.section>
        ))}
      </div>

      <motion.section initial={{ opacity: 0, scale: 0.94 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} className="rounded-card bg-coffee px-6 py-14 text-center text-cream">
        <h2 className="text-4xl text-cream">Step outside informed.</h2>
        <p className="mx-auto mt-3 max-w-md text-sm">Estimates from a global model, not monitoring stations. Always follow official advisories.</p>
        <ButtonLink to="/dashboard" variant="secondary" className="mt-6 !bg-cream">Open the dashboard</ButtonLink>
      </motion.section>
    </div>
  )
}
