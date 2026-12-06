import type { ComponentProps } from "react";

type InputProps = ComponentProps<"input">;

export default function Input({ className = "", type = "text", ...props }: InputProps) {
  return (
    <input
      type={type}
      className={`h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
