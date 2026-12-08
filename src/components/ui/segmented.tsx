import { cn } from "@/lib/utils"

interface SegmentedProps<T extends string> {
  value: T
  options: { label: string; value: T }[]
  onChange: (value: T) => void
  "aria-label": string
  className?: string
}

/** A few exclusive choices on a quiet track without a border, the chosen one filled: the look of the
    theme switch in the profile menu. Tabs (tabs.tsx) and antd Segmented (index.css) follow it. */
function Segmented<T extends string>({ value, options, onChange, className, ...props }: SegmentedProps<T>) {
  return (
    <div
      data-slot="segmented"
      role="group"
      aria-label={props["aria-label"]}
      className={cn("inline-flex items-center rounded-lg bg-[#f0f2f4] p-1 text-xs font-medium dark:bg-white/[.07]", className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-md px-3 py-1 transition-all",
            value === option.value
              ? "bg-white font-semibold text-foreground dark:bg-white/[.18] dark:text-white"
              : "text-foreground/60 hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export { Segmented }
