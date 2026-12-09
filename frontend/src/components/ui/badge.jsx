import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 backdrop-blur-md",
  {
    variants: {
      variant: {
        default:
          "border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300",
        secondary:
          "border-slate-900/12 dark:border-white/15 bg-slate-900/5 dark:bg-white/[0.08] text-foreground",
        destructive:
          "border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-300",
        success:
          "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
        warning:
          "border-orange-500/30 bg-orange-500/15 text-orange-700 dark:text-orange-300",
        purple:
          "border-indigo-500/30 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
        outline:
          "border-slate-900/15 dark:border-white/20 bg-transparent text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({ className, variant, ...props }) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
