import { useState } from "react";
import axios from "axios";
import AxiosInstance from "../../../services/apiClient";
import ConfirmModal from "../modal/ConfirmModal";

export default function CancelDeleteRequestButton({ requested, truckCode, url }: { requested?: string | null; truckCode?: string | null; url: string }) {
  const [open, setOpen] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  if (requested !== "Y" || cancelled) return null;

  const cancel = async () => {
    setLoading(true);
    setError("");
    try {
      await AxiosInstance.delete(url);
      setOpen(false);
      setCancelled(true);
    } catch (err) {
      setError(axios.isAxiosError(err) ? err.response?.data?.message || "ไม่สามารถยกเลิกคำขอได้" : "ไม่สามารถยกเลิกคำขอได้");
    } finally {
      setLoading(false);
    }
  };

  return <>
    <button type="button" onClick={() => setOpen(true)} className="h-9 shrink-0 rounded-md border border-orange-300 bg-orange-100 px-2.5 text-sm font-medium text-orange-700 hover:bg-orange-200">ยกเลิกคำขอลบ</button>
    <ConfirmModal open={open} title="ยืนยันยกเลิกคำขอลบ" description={`ต้องการยกเลิกคำขอลบใบรถ ${truckCode || "นี้"} ใช่ไหม`} error={error} loading={loading} confirmLabel="ยืนยัน" cancelLabel="กลับ" onClose={() => { setOpen(false); setError(""); }} onConfirm={() => void cancel()} />
  </>;
}
