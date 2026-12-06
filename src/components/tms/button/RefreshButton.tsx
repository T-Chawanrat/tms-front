import type { ComponentProps } from "react";
import { RefreshCcw, RefreshCw } from "lucide-react";

type RefreshButtonProps = Omit<ComponentProps<"button">, "type" | "children" | "ref"> & {
  loading?: boolean;
  iconSize?: number;
  clockwise?: boolean;
};

export default function RefreshButton({ loading = false, disabled, iconSize = 14, clockwise = false, ...props }: RefreshButtonProps) {
  const Icon = clockwise ? RefreshCw : RefreshCcw;
  return (
    <button type="button" disabled={disabled || loading} {...props}>
      <span className="inline-flex items-center gap-1.5"><Icon size={iconSize} className={loading ? "animate-spin" : undefined} /> รีเฟรช</span>
    </button>
  );
}
