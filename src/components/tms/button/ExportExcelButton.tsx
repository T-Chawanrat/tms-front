import type { ComponentProps } from "react";
import { Download } from "lucide-react";

type ExportExcelButtonProps = Omit<ComponentProps<"button">, "type" | "children"> & { iconSize?: number };

export default function ExportExcelButton({ iconSize = 14, ...props }: ExportExcelButtonProps) {
  return <button type="button" {...props}><Download size={iconSize} /> Export Excel</button>;
}
