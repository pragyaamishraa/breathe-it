import { motion, type HTMLMotionProps } from 'framer-motion'
import { cn } from '../../lib/cn'
import { hoverLift } from '../../motion/variants'

type CardProps = HTMLMotionProps<'div'> & { interactive?: boolean }

export function Card({ className, interactive, ...props }: CardProps) {
  return (
    <motion.div
      className={cn(
        'rounded-card border border-white/70 bg-ivory/75 p-6 shadow-soft backdrop-blur-md',
        className,
      )}
      {...(interactive ? hoverLift : {})}
      {...props}
    />
  )
}
