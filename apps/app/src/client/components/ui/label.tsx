import * as React from "react"
import { cn } from "cn"
import { Label as LabelPrimitive } from "radix-ui"

// Shared with text that names a value but has no control to label.
const labelClass =
  "text-[15px] font-medium text-foreground select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-50"

function Label({
  className,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(labelClass, className)}
      {...props}
    />
  )
}

export { Label, labelClass }
