import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Pills, as on the landing page (ADR 0006). The focus ring keeps an offset so
// it stays visible on the orange pill.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-transparent font-sans font-medium whitespace-nowrap no-underline transition-colors outline-ring select-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // The white pill (.pill-white): the usual primary action.
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        // The orange pill (.pill-orange): the page's one emphasis action, such as "Create link".
        brand: "bg-brand text-brand-foreground hover:bg-brand-hover",
        outline: "border-input bg-transparent text-foreground hover:border-muted-foreground",
        ghost: "bg-transparent text-foreground hover:bg-accent",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-5.5 text-[15px]",
        // 44px on phones, where fingers need the room.
        sm: "min-h-11 px-4 text-sm md:min-h-9",
        // shadcn's icon-sm (the sidebar and sheet use it), 44px on phones too.
        "icon-sm": "size-11 md:size-8",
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

export { Button, buttonVariants }
