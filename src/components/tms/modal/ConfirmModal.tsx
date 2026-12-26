import { useId, type ReactNode } from "react";
import FormError from "../form/FormError";
import BaseModal from "./BaseModal";

type Props = {
  open: boolean;
  title: string;
  description?: ReactNode;
  error?: string;
  loading?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  loadingLabel?: string;
  danger?: boolean;
  success?: boolean;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export default function ConfirmModal({
  open, title, description, error, loading = false, confirmLabel = "ยืนยัน",
  cancelLabel = "ยกเลิก", loadingLabel = "กำลังบันทึก...", danger = false,
  success = false, closeOnBackdrop = true, closeOnEscape = true, onClose, onConfirm,
}: Props) {
  const descriptionId = useId();
  const confirmColor = danger
    ? "bg-red-600 hover:bg-red-700"
    : success ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700";

  return (
    <BaseModal
      open={open}
      title={title}
      size={384}
      descriptionId={description ? descriptionId : undefined}
      loading={loading}
      closeOnBackdrop={closeOnBackdrop}
      closeOnEscape={closeOnEscape}
      onClose={onClose}
      footer={
        <div className="flex gap-3">
          <button type="button" disabled={loading} onClick={onClose}
            className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 disabled:opacity-60">
            {cancelLabel}
          </button>
          <button type="button" disabled={loading} onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60 ${confirmColor}`}>
            {loading ? loadingLabel : confirmLabel}
          </button>
        </div>
      }
    >
      {description && <div id={descriptionId} className="text-sm text-slate-600">{description}</div>}
      <FormError message={error} className={description ? "mt-4" : ""} />
    </BaseModal>
  );
}
