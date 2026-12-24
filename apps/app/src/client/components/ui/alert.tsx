import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// A 4px panel set apart by a hairline, never a fill: the destructive variant is
// the readable red as text and border only.
const alertVariants = cva(
  "grid w-full gap-2 rounded-lg border px-4 py-3 text-left text-[15px]",
  {
    variants: {
      variant: {
        default: "border-border bg-card text-card-foreground",
        destructive: "border-destructive/50 bg-transparent text-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

/** A notice. It is announced as an alert unless `role` says otherwise (such as "status"). */
function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Alert }
