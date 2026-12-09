import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const Select = React.forwardRef(({ className, wrapperClassName, children, ...props }, ref) => (
  <div className={cn("relative flex items-center w-full", wrapperClassName)}>
    <select
      ref={ref}
      data-slot="select"
      className={cn(
        "flex h-9 w-full appearance-none rounded-xl border border-slate-900/12 dark:border-white/[0.11] bg-white/80 dark:bg-[#0d0c1c]/85 backdrop-blur-xl pl-3 pr-8 py-1.5 text-[13px] text-foreground shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-all duration-150 focus-visible:outline-none focus-visible:border-violet-500/70 focus-visible:ring-2 focus-visible:ring-violet-500/25 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
        className
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted-foreground" />
  </div>
));
Select.displayName = "Select";

export { Select };
