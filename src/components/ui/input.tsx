import { controlBox, controlSizes, classicFieldSizes, type FieldSize } from "@/shared/ui/fieldSize"
import * as React from "react"
import { cn } from "@/lib/utils"
import { IS_CLASSIC } from "@/shared/config/design"
import type { FieldBackground } from "@/shared/ui/fieldBackground"

type InputProps = Omit<React.ComponentProps<"input">, "size"> & {
  size?: FieldSize | number
  background?: FieldBackground
  variant?: "default" | "group"
}

function Input({ className, type, size, variant, background = "white", ...props }: InputProps) {
  const fieldSize = typeof size === "string" ? size : undefined
  if (variant === "group") {
    return <input {...props} type={type} data-slot="input-group-control"
      className={cn("min-w-0 flex-1 border-0 bg-transparent p-0 outline-none", className)} />
  }
  return (
    <input
      type={type}
      size={typeof size === "number" ? size : undefined}
      data-size={fieldSize}
      data-slot="input"
      data-field-background={background}
      className={cn(
        IS_CLASSIC
          ? "h-8 rounded-lg border border-input bg-transparent px-2.5 md:text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40"
          : ["sv-field", controlBox, controlSizes[fieldSize ?? "middle"]],
        "w-full min-w-0 py-1 transition-[border-color,box-shadow,background-color] outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        IS_CLASSIC && (fieldSize ? classicFieldSizes[fieldSize] : "text-base"),
        className
      )}
      {...props}
    />
  )
}

export { Input }
