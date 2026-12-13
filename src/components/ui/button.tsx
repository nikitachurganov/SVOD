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
const PRESSED_NEUTRAL = IS_CLASSIC
  ? "active:bg-foreground/10 dark:active:bg-foreground/10"
  : "active:bg-[var(--fill-pressed)]"
const BUTTON_TEXT = IS_CLASSIC ? "font-medium" : "font-normal disabled:aria-busy:opacity-100"
const FOCUS_CLASS = IS_CLASSIC
  ? "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
  : "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--button-focus-ring)]"

const buttonVariants = cva(
  `group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm ${BUTTON_TEXT} whitespace-nowrap transition-colors outline-none select-none ${FOCUS_CLASS} disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4`,
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-[var(--button-primary-hover)] active:bg-[var(--button-primary-pressed)]",
        // Grey buttons share one fill and one hover with the grey tiles (--fill in shadcn.css)
        outline: IS_CLASSIC
          ? `border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50 ${PRESSED_NEUTRAL}`
          : `border-[color:var(--button-border)] bg-transparent text-foreground hover:bg-fill-hover aria-expanded:bg-fill-hover ${PRESSED_NEUTRAL}`,
        secondary: IS_CLASSIC
          ? `bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground ${PRESSED_NEUTRAL}`
          : `bg-fill text-foreground hover:bg-fill-hover aria-expanded:bg-fill-hover ${PRESSED_NEUTRAL}`,
        floating: "bg-popover text-popover-foreground shadow-[0_2px_8px_var(--app-shadow)] hover:bg-[var(--button-floating-hover)] active:bg-[var(--button-floating-pressed)]",
        ghost: IS_CLASSIC
          ? `hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50 ${PRESSED_NEUTRAL}`
          : `text-foreground hover:bg-fill-hover aria-expanded:bg-fill-hover ${PRESSED_NEUTRAL}`,
        // New design: solid red with white text, darker on hover (Figma: button/destructive/*). Classic keeps the tint.
        destructive: IS_CLASSIC
          ? "bg-destructive/10 text-destructive hover:bg-destructive/20 active:bg-destructive/30 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:active:bg-destructive/40 dark:focus-visible:ring-destructive/40"
          : "bg-destructive-solid text-destructive-foreground hover:bg-destructive-solid-hover active:bg-destructive-solid-hover",
        link: IS_CLASSIC
          ? "text-primary underline-offset-4 hover:underline active:bg-primary/10"
          : "bg-transparent text-[color:var(--button-link)] hover:text-[color:var(--primitive-background-brand-hover)] disabled:opacity-100 aria-disabled:opacity-100 disabled:text-[color:var(--primitive-text-disabled)] aria-disabled:text-[color:var(--primitive-text-disabled)]",
      },
      size: {
        default: IS_CLASSIC
          ? "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2"
          : "h-[var(--app-control-md)] gap-2 rounded-xl px-4 text-base",
        xs: `h-6 gap-1 ${SMALL_RADIUS_10} px-2 text-xs in-data-[slot=button-group]:rounded-lg ${IS_CLASSIC ? "has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5" : ""} [&_svg:not([class*='size-'])]:size-3`,
        sm: IS_CLASSIC
          ? `h-7 gap-1 ${SMALL_RADIUS_12} px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5`
          : `h-[var(--app-control-sm)] gap-1 ${SMALL_RADIUS_12} px-3 text-sm in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-4`,
        lg: IS_CLASSIC
          ? "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2"
          : "h-[var(--app-control-lg)] gap-2 rounded-xl px-5 text-lg",
        icon: IS_CLASSIC ? "size-8" : "size-[var(--app-control-md)] rounded-xl",
        "icon-xs":
          `size-6 ${SMALL_RADIUS_10} in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3`,
        "icon-sm":
          `${IS_CLASSIC ? "size-7" : "size-[var(--app-control-sm)]"} ${SMALL_RADIUS_12} in-data-[slot=button-group]:rounded-lg`,
        "icon-lg": IS_CLASSIC ? "size-9" : "size-[var(--app-control-lg)] rounded-xl",
      },
    },
    compoundVariants: [
      { variant: "link", className: IS_CLASSIC ? "" : "w-fit h-auto p-0 border-0 rounded-none" },
      { variant: "link", size: "default", className: IS_CLASSIC ? "" : "leading-[19px]" },
      { variant: "link", size: "sm", className: IS_CLASSIC ? "" : "leading-5" },
      { variant: "link", size: "lg", className: IS_CLASSIC ? "" : "leading-[22px]" },
    ],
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
  type = "button",
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      type={asChild ? undefined : type}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants, HOME_BUTTON_CLASS, HOME_ICON_BUTTON_CLASS }
