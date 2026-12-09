/* eslint-disable react-refresh/only-export-components -- shadcn exports its cva variants next to the component */
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { IS_CLASSIC } from "@/shared/config/design"
import { Slot } from "radix-ui"

// Corner radius of the small sizes. In the Figma kit every size has the same 8px (button/radius/* → radius/sm);
// the classic design keeps the smaller radius it always had.
const SMALL_RADIUS_10 = IS_CLASSIC ? "rounded-[min(var(--radius-md),10px)]" : "rounded-lg"
const SMALL_RADIUS_12 = IS_CLASSIC ? "rounded-[min(var(--radius-md),12px)]" : "rounded-lg"

/**
 * Sizes in the Figma kit: XS 24, SM 32, MD 36 (default), LG 48. The home page blocks used to force a 32px
 * button on every size through their own classes; in the new design they follow the kit, in the classic one
 * they keep that look.
 */
const HOME_BUTTON_CLASS = IS_CLASSIC ? "h-8 rounded-lg px-3.5 text-xs font-semibold" : ""
const HOME_ICON_BUTTON_CLASS = IS_CLASSIC ? "size-8 rounded-lg" : ""

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-[#e07504]",
        // Grey buttons share one fill and one hover with the grey tiles (--fill in shadcn.css)
        outline: IS_CLASSIC
          ? "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
          : "border-border bg-transparent hover:bg-fill-hover hover:text-foreground aria-expanded:bg-fill-hover aria-expanded:text-foreground dark:border-input dark:hover:bg-fill-hover",
        secondary: IS_CLASSIC
          ? "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground"
          : "bg-fill text-secondary-foreground hover:bg-fill-hover aria-expanded:bg-fill-hover aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        // New design: solid red with white text, darker on hover (Figma: button/destructive/*). Classic keeps the tint.
        destructive: IS_CLASSIC
          ? "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40"
          : "bg-destructive-solid text-destructive-foreground hover:bg-destructive-solid-hover focus-visible:border-destructive-solid/40 focus-visible:ring-destructive-solid/30",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: IS_CLASSIC
          ? "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2"
          : "h-9 gap-2 px-3",
        xs: `h-6 gap-1 ${SMALL_RADIUS_10} px-2 text-xs in-data-[slot=button-group]:rounded-lg ${IS_CLASSIC ? "has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5" : ""} [&_svg:not([class*='size-'])]:size-3`,
        sm: IS_CLASSIC
          ? `h-7 gap-1 ${SMALL_RADIUS_12} px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5`
          : `h-8 gap-1 ${SMALL_RADIUS_12} px-3 text-xs in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-4`,
        lg: IS_CLASSIC
          ? "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2"
          : "h-12 gap-2 px-3",
        icon: IS_CLASSIC ? "size-8" : "size-9",
        "icon-xs":
          `size-6 ${SMALL_RADIUS_10} in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3`,
        "icon-sm":
          `${IS_CLASSIC ? "size-7" : "size-8"} ${SMALL_RADIUS_12} in-data-[slot=button-group]:rounded-lg`,
        "icon-lg": IS_CLASSIC ? "size-9" : "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants, HOME_BUTTON_CLASS, HOME_ICON_BUTTON_CLASS }
