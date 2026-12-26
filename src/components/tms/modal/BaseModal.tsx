import { useId, type ReactNode } from "react";
import { Dialog, DialogActions, DialogContent, DialogTitle, type DialogProps } from "@mui/material";
import { ArrowLeft, X } from "lucide-react";

type BaseModalProps = {
  open: boolean;
  title: ReactNode;
  children: ReactNode;
  size?: DialogProps["maxWidth"] | number;
  descriptionId?: string;
  footer?: ReactNode;
  loading?: boolean;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  onBack?: () => void;
  onClose: () => void;
};

const iconButton = "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-600 transition-colors enabled:hover:bg-blue-50 enabled:hover:text-blue-700 disabled:opacity-40";

export default function BaseModal({
  open, title, children, size = "sm", descriptionId, footer, loading = false,
  closeOnBackdrop = true, closeOnEscape = true, onBack, onClose,
}: BaseModalProps) {
  const titleId = useId();
  const dismiss: DialogProps["onClose"] = (_, reason) => {
    if (loading || (reason === "backdropClick" && !closeOnBackdrop) || (reason === "escapeKeyDown" && !closeOnEscape)) return;
    (onBack ?? onClose)();
  };

  return (
    <Dialog
      open={open}
      fullWidth
      maxWidth={typeof size === "number" ? false : size}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={dismiss}
      slotProps={{
        paper: {
          className: "animate-scaleIn motion-reduce:animate-none !rounded-2xl !shadow-xl",
          sx: typeof size === "number" ? { maxWidth: size, width: "calc(100% - 32px)", m: 2 } : undefined,
        },
      }}
    >
      <DialogTitle className="flex items-center gap-2">
        {onBack && (
          <button type="button" className={iconButton} disabled={loading} aria-label="ย้อนกลับ" onClick={onBack}>
            <ArrowLeft size={20} />
          </button>
        )}
        <span id={titleId} className="min-w-0 flex-1 break-words">{title}</span>
        <button type="button" className={iconButton} disabled={loading} aria-label="ปิด" onClick={onClose}>
          <X size={20} />
        </button>
      </DialogTitle>
      <DialogContent dividers>{children}</DialogContent>
      {footer && <DialogActions className="!px-5 !py-3">{footer}</DialogActions>}
    </Dialog>
  );
}
