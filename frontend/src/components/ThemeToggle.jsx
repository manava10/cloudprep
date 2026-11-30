import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../theme/ThemeContext'
import { cx } from './ui'

const META = {
  light: { label: 'Light theme', icon: Sun },
  dark: { label: 'Dark theme', icon: Moon },
  system: { label: 'System theme', icon: Monitor },
}

/** Compact icon button that cycles Light -> Dark -> System. */
export function ThemeToggle({ light = false, showLabel = false, className }) {
  const { preference, cycle } = useTheme()
  const { label, icon: Icon } = META[preference] || META.system
  return (
    <button
      type="button"
      onClick={cycle}
      title={`${label} (click to switch)`}
      aria-label={`${label}. Click to switch theme`}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-[6px] text-sm font-medium transition-colors',
        showLabel ? 'px-3 py-2' : 'size-9',
        light
          ? 'text-white/75 hover:bg-white/10 hover:text-white'
          : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
        className,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      {showLabel && <span>{label}</span>}
    </button>
  )
}
