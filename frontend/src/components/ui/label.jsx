import * as React from "react";
import { Label as RadixLabel } from "radix-ui";
import { cn } from "@/lib/utils";

const Label = React.forwardRef(({ className, ...props }, ref) => (
  <RadixLabel.Root
    ref={ref}
    data-slot="label"
    className={cn(
      "inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 mb-1.5",
      className
    )}
    {...props}
  />
));
Label.displayName = "Label";

export { Label };
