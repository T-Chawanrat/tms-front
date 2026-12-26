import { useEffect, useRef, useState } from "react";
import { Paperclip, Plus, X } from "lucide-react";
import { showErrorToast } from "../../utils/toast";

type Props = {
  files: File[];
  onChange: (files: File[]) => void;
};

export default function DocReturnImages({ files, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  const add = (added: File[]) => {
    if (files.length + added.length > 3) return showErrorToast("แนบได้สูงสุด 3 รูป");
    if (added.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      return showErrorToast("รองรับ JPG, PNG และ WebP รูปละไม่เกิน 5 MB");
    }
    onChange([...files, ...added]);
  };

  return (
    <div className="flex min-w-0 items-center gap-2">
      <input ref={input} hidden multiple type="file" accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          add(Array.from(event.target.files ?? []));
          event.target.value = "";
        }} />
      {previews.map((url, index) => (
        <div key={url} className="relative shrink-0">
          <a href={url} target="_blank" rel="noreferrer">
            <img className="h-9 w-9 rounded-md border border-slate-200 object-cover"
              src={url} alt={"เอกสารรับกลับ " + (index + 1)} />
          </a>
          <button type="button" aria-label={"ลบรูป " + (index + 1)}
            className="absolute -right-1 -top-1 rounded-full bg-slate-700 p-0.5 text-white hover:bg-red-600"
            onClick={() => onChange(files.filter((_, i) => i !== index))}>
            <X size={12} />
          </button>
        </div>
      ))}
      {files.length < 3 && (
        <button type="button" aria-label="แนบรูปเอกสารรับกลับ"
          title="แนบได้สูงสุด 3 รูป รูปละ 5 MB (ไม่บังคับ)"
          onClick={() => input.current?.click()}
          className="inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700">
          {files.length ? <Plus size={16} /> : <><Paperclip size={14} /> แนบรูป</>}
        </button>
      )}
    </div>
  );
}
