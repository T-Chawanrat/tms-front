import { Trash2 } from "lucide-react";

export default function DeleteRequestBadge({ requested }: { requested?: string | null }) {
  if (requested !== "Y") return null;
  return <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-red-700"><Trash2 size={14} aria-hidden="true" />ขอลบ</span>;
}
