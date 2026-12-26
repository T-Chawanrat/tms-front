import { useState } from "react";
import { isAxiosError } from "axios";
import Input from "../../components/tms/form/Input";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";
import AxiosInstance from "../../services/apiClient";
import type { ReceiveReportRow } from "../../types/receiveReport";

type Props = {
  bill: ReceiveReportRow;
  onClose: () => void;
  onCancelled: () => void;
};

export default function CancelReceiveModal({ bill, onClose, onCancelled }: Props) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const confirm = async () => {
    if (saving) return;
    if (!reason.trim()) {
      setError("กรุณาระบุเหตุผลการยกเลิกบิล");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await AxiosInstance.post(`/receive-report/${bill.receive_business_id}/cancel`, {
        source_type: bill.source_type,
        receive_code: bill.receive_code,
        reason: reason.trim(),
      });
      onCancelled();
    } catch (err) {
      setError((isAxiosError(err) && err.response?.data?.message) || "ยกเลิกบิลไม่สำเร็จ");
      setSaving(false);
    }
  };

  return (
    <ConfirmModal
      open
      danger
      title="ยืนยันการยกเลิกบิล"
      confirmLabel="ยืนยัน"
      cancelLabel="กลับ"
      loadingLabel="กำลังยกเลิกบิล..."
      loading={saving}
      error={error}
      onClose={onClose}
      onConfirm={confirm}
      description={
        <div className="space-y-3">
          <div>
            <p className="break-all font-semibold text-slate-900">{bill.receive_code}</p>
            <p>{bill.customer_name}</p>
          </div>
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">
            การยกเลิกมีผลทันทีต่อทั้ง {bill.bill_serial_count} SN ในบิลนี้
          </p>
          <label className="block font-medium text-slate-800">
            เหตุผลการยกเลิกบิล <span className="text-red-600">*</span>
            <Input
              className="mt-1"
              autoFocus
              required
              disabled={saving}
              maxLength={500}
              value={reason}
              onChange={(event) => { setReason(event.target.value); setError(""); }}
              placeholder="ระบุเหตุผลการยกเลิกบิล"
            />
          </label>
        </div>
      }
    />
  );
}
