"use client"

import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-2", className)} {...props} />
}

/**
 * Tabs as buttons on a track, the same look as the segmented switch (segmented.tsx).
 * The active tab is a plate that rolls from one tab to another when the active one changes.
 * `line` is the ordinary underlined kind: no track, and the plate is a stripe under the active tab.
 */
function TabsList({
  className,
  children,
  variant = "plate",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & { variant?: "plate" | "line" }) {
  const isLine = variant === "line"
  const listRef = React.useRef<HTMLDivElement>(null)
  const [plate, setPlate] = React.useState<{ left: number; width: number } | null>(null)

  React.useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[data-state="active"]')
      const next = active ? { left: active.offsetLeft, width: active.offsetWidth } : null
      setPlate((prev) => (prev && next && prev.left === next.left && prev.width === next.width ? prev : next))
    }
    measure()
    const mutations = new MutationObserver(measure)
    mutations.observe(list, { attributes: true, attributeFilter: ["data-state"], childList: true, subtree: true })
    const sizes = new ResizeObserver(measure)
    sizes.observe(list)
    list.querySelectorAll("[role=tab]").forEach((tab) => sizes.observe(tab))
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
      className={cn(
        "group/tabs-list relative inline-flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-[#f0f2f4] p-1 text-xs font-medium [scrollbar-width:none] dark:bg-white/[.07]",
        isLine && "w-full gap-6 rounded-none border-b border-border bg-transparent p-0 dark:bg-transparent",
        className
      )}
      {...props}
    >
      {plate && (
        <span
          aria-hidden="true"
          data-slot="tabs-plate"
          className={cn(
            "pointer-events-none absolute top-1 bottom-1 rounded-md bg-white transition-[left,width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none dark:bg-white/[.18]",
            isLine && "top-auto bottom-0 h-0.5 rounded-none bg-primary dark:bg-primary"
          )}
          style={{ left: plate.left, width: plate.width }}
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
        "relative z-10 inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:font-semibold data-[state=active]:text-foreground dark:data-[state=active]:text-white",
        "group-data-[variant=line]/tabs-list:rounded-none group-data-[variant=line]/tabs-list:px-0 group-data-[variant=line]/tabs-list:py-2.5",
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
