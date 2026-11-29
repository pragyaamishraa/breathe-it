import { motion, type HTMLMotionProps } from 'framer-motion'
import { cn } from '../../lib/cn'
import { springs } from '../../motion/springs'

export function Chip({ active, className, ...props }: HTMLMotionProps<'button'> & { active?: boolean }) {
  return (
    <motion.button
      type="button"
      aria-pressed={active}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.95 }}
      transition={springs.snappy}
      className={cn(
        'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold',
        'disabled:cursor-not-allowed disabled:opacity-40',
        active ? 'border-coffee bg-coffee text-cream' : 'border-coffee/15 bg-ivory/80',
        className,
      )}
      {...props}
    />
  )
}
