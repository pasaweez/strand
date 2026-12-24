import * as React from "react"
import { cn } from "cn"

/** A single-line field: a pill, like the landing page's controls. */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-full border border-input bg-transparent px-4 text-[15px] text-foreground transition-colors outline-ring placeholder:text-muted-foreground hover:border-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
