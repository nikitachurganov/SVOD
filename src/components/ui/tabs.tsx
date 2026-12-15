"use client"

import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"
import { IS_CLASSIC } from "@/shared/config/design"
import { controlSizes, type FieldSize } from "@/shared/ui/fieldSize"

type TabsVariant = "plate" | "compact" | "line"
export type TabsSize = FieldSize
const TabsSizeContext = React.createContext<TabsSize | undefined>(undefined)

type TabsProps<T extends string> = Omit<React.ComponentProps<typeof TabsPrimitive.Root>, "value" | "onValueChange"> & {
  value?: T
  onValueChange?: (value: T) => void
  options?: readonly { value: T; label: React.ReactNode; icon?: React.ReactNode; title?: string; disabled?: boolean }[]
  disabled?: boolean
  block?: boolean
  size?: TabsSize
  variant?: TabsVariant
}

function Tabs<T extends string = string>({
  className, options, onValueChange, size, variant, disabled, block, children, "aria-label": label, ...props
}: TabsProps<T>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      aria-label={options ? undefined : label}
      className={cn("flex flex-col gap-2", options && "min-w-0 max-w-full", options && !block && "w-fit", block && "w-full", className)}
      onValueChange={(value) => onValueChange?.(value as T)}
      {...props}
    >
      {options && (
        <TabsList size={size} aria-label={label} variant={variant} className={block ? "w-full" : undefined}>
          {options.map((option) => (
            <TabsTrigger
              key={option.value}
              value={option.value}
              disabled={disabled || option.disabled}
              title={option.title}
              aria-label={option.title}
              className={cn(
                block && "min-w-0 flex-1 whitespace-normal",
                option.icon && !option.label && "w-[var(--tab-height,2.25rem)] p-0"
              )}
            >
              {option.icon}
              {option.label}
            </TabsTrigger>
          ))}
        </TabsList>
      )}
      <TabsSizeContext.Provider value={size}>{children}</TabsSizeContext.Provider>
    </TabsPrimitive.Root>
  )
}

/** A single indicator moves between the triggers, including when their widths differ. */
function TabsList({
  className,
  children,
  variant = "plate",
  size,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & { variant?: TabsVariant; size?: TabsSize }) {
  const inheritedSize = React.useContext(TabsSizeContext)
  const isLine = variant === "line"
  const segmented = !IS_CLASSIC && !isLine
  const resolvedSize = size ?? inheritedSize ?? (segmented ? (variant === "compact" ? "small" : "middle") : undefined)
  const listRef = React.useRef<HTMLDivElement>(null)
  const [plate, setPlate] = React.useState<{ offset: number; size: number; vertical: boolean } | null>(null)

  React.useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
      const vertical = list.dataset.orientation === "vertical"
      const next = active ? {
        offset: vertical ? active.offsetTop : active.offsetLeft,
        size: vertical ? active.offsetHeight : active.offsetWidth,
        vertical,
      } : null
      setPlate((prev) => (prev && next && prev.offset === next.offset && prev.size === next.size && prev.vertical === next.vertical ? prev : next))
    }
    measure()
    const sizes = new ResizeObserver(measure)
    const observeTabs = () => {
      sizes.disconnect()
      sizes.observe(list)
      list.querySelectorAll("[role=tab]").forEach((tab) => sizes.observe(tab))
    }
    observeTabs()
    const mutations = new MutationObserver((changes) => {
      if (changes.some((change) => change.type === "childList")) observeTabs()
      measure()
    })
    mutations.observe(list, { attributes: true, attributeFilter: ["data-state", "data-orientation"], childList: true, subtree: true })
    return () => {
      mutations.disconnect()
      sizes.disconnect()
    }
  }, [])

  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      data-variant={variant}
      data-size={resolvedSize}
      className={cn(
        "group/tabs-list relative inline-flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-fill-hover p-1 text-xs font-normal [scrollbar-width:none] data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch",
        variant === "compact" && "gap-0",
        segmented && resolvedSize && [controlSizes[resolvedSize], "rounded-[var(--app-field-radius)] [--tabs-height:var(--app-field-height)] [--tab-radius:calc(var(--app-field-radius)-0.25rem)] [--tab-padding:var(--app-field-padding)]"],
        !segmented && resolvedSize === "small" && "[--tabs-height:var(--app-control-sm,36px)]",
        !segmented && resolvedSize === "middle" && "[--tabs-height:var(--app-control-md,44px)]",
        !segmented && resolvedSize === "large" && "[--tabs-height:var(--app-control-lg,64px)]",
        resolvedSize && (isLine ? "[--tab-height:calc(var(--tabs-height)-1px)]" : "[--tab-height:calc(var(--tabs-height)-0.5rem)]"),
        isLine && "w-full gap-6 rounded-none border-b border-border bg-transparent p-0 data-[orientation=vertical]:gap-1 data-[orientation=vertical]:border-b-0 data-[orientation=vertical]:border-e dark:bg-transparent",
        className
      )}
      {...props}
    >
      {plate && (
        <span
          aria-hidden="true"
          data-slot="tabs-plate"
          className={cn(
            "pointer-events-none absolute rounded-[var(--tab-radius,4px)] bg-white duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none dark:bg-white/[.18]",
            plate.vertical ? "top-0 transition-[transform,height]" : "left-0 transition-[transform,width]",
            isLine && "rounded-none bg-primary dark:bg-primary",
            plate.vertical && (isLine ? "end-0 w-0.5" : "inset-x-1"),
            !plate.vertical && (isLine ? "bottom-0 h-0.5" : "inset-y-1")
          )}
          style={plate.vertical
            ? { transform: `translateY(${plate.offset}px)`, height: plate.size }
            : { transform: `translateX(${plate.offset}px)`, width: plate.size }}
        />
      )}
      {children}
    </TabsPrimitive.List>
  )
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative z-10 inline-flex items-center justify-center gap-[var(--control-gap,0.375rem)] rounded-[var(--tab-radius,4px)] px-[var(--tab-padding,0.75rem)] py-2 text-sm font-normal whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-foreground dark:data-[state=active]:text-white",
        IS_CLASSIC && "group-data-[variant=compact]/tabs-list:py-1 group-data-[variant=compact]/tabs-list:text-xs",
        "group-data-[variant=line]/tabs-list:rounded-none group-data-[variant=line]/tabs-list:px-0 group-data-[variant=line]/tabs-list:py-2.5",
        "group-data-[size]/tabs-list:min-h-[var(--tab-height)] group-data-[size]/tabs-list:py-0!",
        "group-data-[size=large]/tabs-list:text-lg",
        !IS_CLASSIC && "group-[[data-size=middle]:not([data-variant=line])]/tabs-list:text-base",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn("flex-1 outline-none", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
