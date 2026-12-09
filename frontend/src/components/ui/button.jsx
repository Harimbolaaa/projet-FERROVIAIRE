import * as React from "react";
import { Slot as RadixSlot } from "radix-ui";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const Slot = RadixSlot.Root;

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:pointer-events-none [&_svg]:shrink-0 active:translate-y-[0.5px]",
  {
    variants: {
      variant: {
        default:
          "border border-white/15 bg-gradient-to-r from-[#8b2cf5] via-[#7c3aed] to-[#4f46e5] text-white shadow-[0_0_24px_rgba(124,58,237,0.42)] hover:shadow-[0_0_32px_rgba(139,92,246,0.62)] hover:brightness-110",
        destructive:
          "border border-red-400/25 bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-[0_0_20px_rgba(220,38,38,0.3)] hover:brightness-110",
        success:
          "border border-emerald-400/25 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-[0_0_20px_rgba(16,185,129,0.28)] hover:brightness-110",
        outline:
          "border border-slate-900/15 dark:border-white/[0.15] bg-white/70 dark:bg-[#0d0b1a]/65 backdrop-blur-xl text-foreground shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] hover:bg-white/95 dark:hover:bg-white/[0.08] hover:border-violet-500/45 dark:hover:border-white/30",
        secondary:
          "border border-slate-900/10 dark:border-white/[0.12] bg-slate-900/5 dark:bg-white/[0.06] backdrop-blur-xl text-foreground hover:bg-slate-900/10 dark:hover:bg-white/[0.11]",
        ghost:
          "text-foreground hover:bg-slate-900/5 dark:hover:bg-white/[0.08]",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3.5 text-xs gap-1.5",
        lg: "h-11 px-7 text-[15px]",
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
