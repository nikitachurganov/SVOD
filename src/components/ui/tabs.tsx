"use client"

import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-2", className)} {...props} />
}

/**
 * Tabs as buttons in a pill, the same look as the «Ваши / Команда» switch (segmented.tsx).
 * The active tab is a plate that rolls from one tab to another when the active one changes.
 */
function TabsList({ className, children, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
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
      className={cn("relative inline-flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-border/50 bg-muted/80 p-0.5 text-xs font-medium [scrollbar-width:none]", className)}
      {...props}
    >
      {plate && (
        <span
          aria-hidden="true"
          data-slot="tabs-plate"
          className="pointer-events-none absolute top-0.5 bottom-0.5 rounded-md bg-[#e8eaed] transition-[left,width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none dark:bg-[#3c3f42] dark:ring-1 dark:ring-white/15"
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
