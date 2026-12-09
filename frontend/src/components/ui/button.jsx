import * as React from "react";
import { Slot as RadixSlot } from "radix-ui";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const Slot = RadixSlot.Root;

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:pointer-events-none [&_svg]:shrink-0 active:translate-y-[0.5px]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-md shadow-blue-600/20 hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-md shadow-red-600/20 hover:bg-destructive/90",
        success:
          "bg-emerald-600 text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-600/90 dark:bg-emerald-600 dark:hover:bg-emerald-500",
        outline:
          "border border-slate-900/15 dark:border-white/15 bg-white/60 dark:bg-white/5 backdrop-blur-md text-foreground hover:bg-white/90 dark:hover:bg-white/10 hover:border-primary/40",
        secondary:
          "border border-slate-900/10 dark:border-white/10 bg-slate-900/5 dark:bg-white/10 backdrop-blur-md text-foreground hover:bg-slate-900/10 dark:hover:bg-white/15",
        ghost:
          "text-foreground hover:bg-slate-900/5 dark:hover:bg-white/10",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs gap-1.5",
        lg: "h-11 rounded-xl px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        data-slot="button"
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
