import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    data-slot="textarea"
    className={cn(
      "flex min-h-[88px] w-full rounded-xl border border-slate-900/12 dark:border-white/[0.11] bg-white/75 dark:bg-[#0b0a18]/65 backdrop-blur-xl px-3.5 py-2.5 text-sm text-foreground shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-all duration-150 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-violet-500/70 focus-visible:ring-2 focus-visible:ring-violet-500/25 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export { Textarea };
