import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0",
  {
    variants: {
      variant: {
        default:
          "border-blue-500/25 bg-blue-500/12 text-blue-700 dark:text-blue-300",
        secondary:
          "border-slate-900/10 dark:border-white/15 bg-slate-900/5 dark:bg-white/10 text-foreground",
        destructive:
          "border-red-500/25 bg-red-500/12 text-red-700 dark:text-red-300",
        success:
          "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
        warning:
          "border-orange-500/25 bg-orange-500/12 text-orange-700 dark:text-orange-300",
        purple:
          "border-violet-500/25 bg-violet-500/12 text-violet-700 dark:text-violet-300",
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
