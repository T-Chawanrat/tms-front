import { useEffect, useState } from "react";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import AxiosInstance from "../../services/apiClient";

type Serial = { serial_no: string; package_name: string | null; package_detail_name: string | null };
type Props = { receiveCode: string | null; onClose: () => void; onCreated: (code: string) => void };

export default function CreateReturnOrderDialog({ receiveCode, onClose, onCreated }: Props) {
  const [items, setItems] = useState<Serial[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!receiveCode) return;
    let active = true;
    setItems([]);
    setSelected([]);
    setError("");
    setLoading(true);
    void AxiosInstance.get<{ data?: Serial[] }>(`/product-warehouses/${encodeURIComponent(receiveCode)}/serials`)
      .then(({ data }) => {
        if (active) setItems(Array.isArray(data.data) ? data.data : []);
      })
      .catch(() => {
        if (active) setError("โหลดรายการ SN ไม่สำเร็จ กรุณาปิดและลองใหม่");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [receiveCode]);

  const submit = async () => {
    if (!receiveCode || !selected.length || saving) return;
    setSaving(true);
    setError("");
    try {
      const { data } = await AxiosInstance.post<{ data?: { receive_code?: string } }>("/product-warehouses/return-orders", {
        receive_code: receiveCode,
        serial_nos: selected,
      });
      if (!data.data?.receive_code) throw new Error("ไม่พบเลขบิลที่สร้าง กรุณาตรวจสอบรายการก่อนทำซ้ำ");
      onCreated(data.data.receive_code);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      setError(err.response?.data?.message || "ไม่สามารถยืนยันผลได้ กรุณาตรวจสอบรายการก่อนทำซ้ำ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={Boolean(receiveCode)}
      onClose={() => {
        if (!saving) onClose();
      }}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>สร้างบิลส่งคืน (RO)</DialogTitle>
      <DialogContent dividers>
        <p className="text-sm text-slate-600">
          บิลต้นทาง <strong className="text-slate-900">{receiveCode}</strong>
        </p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-700">
            เลือก SN ที่ต้องการส่งคืน ({selected.length}/{items.length})
          </span>
          <button
            type="button"
            disabled={loading || saving || !items.length}
            onClick={() => setSelected(selected.length === items.length ? [] : items.map((item) => item.serial_no))}
            className="text-sm font-semibold text-blue-600 disabled:opacity-50"
          >
            เลือกทั้งหมด
          </button>
        </div>
        <div className="mt-3 max-h-72 overflow-y-auto rounded-lg border border-slate-200">
          {loading ? (
            <p className="p-4 text-sm text-slate-500">กำลังโหลดรายการ SN...</p>
          ) : items.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">ไม่พบ SN ในคลัง</p>
          ) : (
            items.map((item) => (
              <label key={item.serial_no} className="flex cursor-pointer items-center gap-3 border-b border-slate-100 p-3 last:border-0">
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={selected.includes(item.serial_no)}
                  onChange={() =>
                    setSelected((current) =>
                      current.includes(item.serial_no) ? current.filter((value) => value !== item.serial_no) : [...current, item.serial_no],
                    )
                  }
                  className="h-4 w-4 accent-blue-600"
                />
                <span className="min-w-0">
                  <span className="block break-all font-mono text-sm font-semibold text-slate-800">{item.serial_no}</span>
                  <span className="text-xs text-slate-500">{[item.package_name, item.package_detail_name].filter(Boolean).join(" - ") || "-"}</span>
                </span>
              </label>
            ))
          )}
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </DialogContent>
      <DialogActions>
        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 disabled:opacity-50"
        >
          ยกเลิก
        </button>
        <button
          type="button"
          disabled={loading || saving || !selected.length}
          onClick={() => void submit()}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving ? "กำลังสร้างบิล..." : "ยืนยันสร้าง RO"}
        </button>
      </DialogActions>
    </Dialog>
  );
}
