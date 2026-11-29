import { CalendarClock, ChartSpline, LayoutDashboard, MessageCircle, Building2 } from 'lucide-react'

export const sections = [
  { to: '/dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { to: '/assistant', label: 'Assistant', short: 'Chat', icon: MessageCircle },
  { to: '/planner', label: 'Day Planner', short: 'Planner', icon: CalendarClock },
  { to: '/forecast', label: 'Forecast', short: 'Forecast', icon: ChartSpline },
  { to: '/explorer', label: 'City Explorer', short: 'Cities', icon: Building2 },
]
