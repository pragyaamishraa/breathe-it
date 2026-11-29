import { motion, type HTMLMotionProps } from 'framer-motion'
import { Link, type LinkProps } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { springs } from '../../motion/springs'

type Variant = 'primary' | 'secondary'

const styles = (variant: Variant, className?: string) =>
  cn(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold',
    'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
    variant === 'primary'
      ? 'bg-coffee text-cream shadow-soft'
      : 'border border-coffee/20 bg-ivory/70 text-coffee',
    className,
  )

const press = { whileHover: { scale: 1.03 }, whileTap: { scale: 0.96 }, transition: springs.snappy }

export function Button({
  variant = 'primary',
  className,
  ...props
}: HTMLMotionProps<'button'> & { variant?: Variant }) {
  return <motion.button type="button" className={styles(variant, className)} {...press} {...props} />
}

const MotionLink = motion.create(Link)

export function ButtonLink({
  variant = 'primary',
  className,
  to,
  children,
}: Pick<LinkProps, 'to' | 'children' | 'className'> & { variant?: Variant }) {
  return (
    <MotionLink to={to} className={styles(variant, className)} {...press}>
      {children}
    </MotionLink>
  )
}
