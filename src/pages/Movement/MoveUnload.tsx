import { useCallback, useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { PackageMinus } from "lucide-react";
import errorSound from "../../../assets/sounds/error.mp3";
import successSound from "../../../assets/sounds/success.mp3";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";
import ScanInput from "../../components/tms/scan/ScanInput";
import Input from "../../components/tms/form/Input";
import { useAuth } from "../../context/AuthContext";
import AxiosInstance from "../../services/apiClient";
import { normalizeSerialText } from "../../utils/textSanitizer";

type Draft = {
  draft_id: number;
  serial_no: string;
  kind: string;
  status: string;
  truck_code: string;
  driver_name: string | null;
  plate: string | null;
  warehouse_name: string | null;
  version: string;
  stale?: boolean;
};

const types: Record<string, string> = { DC_TRUCK: "DT", DC_TRUCK_DC: "TK", PICKUP_TRUCK: "PU", RETURN_TRUCK: "RO" };
const statuses: Record<string, string> = { LOADED: "ขึ้นรถแล้ว", IN_TRANSIT: "อยู่ระหว่างขนส่ง", PICKUP: "เข้ารับสินค้า" };

export default function MoveUnload() {
  const { user } = useAuth();
  const destination = user?.warehouse_name || `คลัง ${user?.warehouse_id ?? "-"}`;
  const addRef = useRef<HTMLInputElement>(null);
  const removeRef = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const [rows, setRows] = useState<Draft[]>([]);
  const [scan, setScan] = useState("");
  const [remove, setRemove] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const disabled = !ready || busy;
  const stale = rows.some(row => row.stale);

  const load = useCallback(async (signal?: AbortSignal) => {
    setReady(false);
    try {
      const { data } = await AxiosInstance.get<Draft[]>("/move-unload/drafts", { signal });
      if (signal?.aborted) return;
      setRows(data);
      setReady(true);
      requestAnimationFrame(() => addRef.current?.focus());
    } catch {
      if (!signal?.aborted) setError("โหลดรายการรอยืนยันไม่ได้ กรุณารีเฟรชหน้า");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const submit = async (action: "DRAFT" | "REMOVE" | "CONFIRM", value = "") => {
    const serial = normalizeSerialText(value);
    if (disabled || locked.current || (action !== "CONFIRM" && !serial)) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    setScan("");
    setRemove("");
    try {
      const payload = action === "CONFIRM"
        ? { action, versions: rows.map(row => row.version), reason: reason.trim() }
        : { action, serial_no: serial };
      const { data } = await AxiosInstance.post("/move-unload", payload);
      if (action === "DRAFT") setRows(current => [...current, data]);
      if (action === "REMOVE") setRows(current => current.filter(row => normalizeSerialText(row.serial_no) !== serial));
      if (action === "CONFIRM") {
        setMessage(`ดึงสินค้าเข้า${destination} สำเร็จ ${data.received} รายการ`);
        setRows([]);
        setReason("");
      }
      void new Audio(successSound).play().catch(() => undefined);
    } catch (e) {
      void new Audio(errorSound).play().catch(() => undefined);
      setError((isAxiosError(e) && e.response?.data?.message) || "ตรวจสอบผลบันทึกไม่ได้ กรุณาตรวจรายการอีกครั้ง");
      await load();
    } finally {
      setConfirm(false);
      setBusy(false);
      locked.current = false;
      requestAnimationFrame(() => {
        const target = action === "REMOVE" && !removeRef.current?.disabled ? removeRef : addRef;
        target.current?.focus();
      });
    }
  };

  return (
    <div className="flex h-[calc(100vh-105px)] flex-col gap-3 overflow-auto bg-slate-50 px-1 py-2 text-slate-800">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold"><PackageMinus size={21} className="text-blue-600" />ดึงสินค้าลงจากรถ</h1>
          <p className="text-xs text-slate-600">ยิงเฉพาะพัสดุที่ได้รับจริง · รับเข้า {destination} · ดึงข้ามคลังได้</p>
        </div>
        <button type="button" onClick={() => setConfirm(true)} disabled={disabled || stale || !rows.length || !reason.trim()}
          className="h-9 shrink-0 rounded-md bg-emerald-600 px-5 text-sm font-semibold text-white disabled:bg-slate-300">
          บันทึก ({rows.length})
        </button>
      </div>
      <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm lg:grid-cols-2">
        <ScanInput label="ยิงดึงสินค้าลงจากรถ" value={scan} onChange={setScan} inputRef={addRef}
          onScan={v => void submit("DRAFT", v)} disabled={disabled} preventSpaces placeholder="ยิง SN เพื่อเพิ่มในรายการรอยืนยัน" />
        <ScanInput label="ยิงลบรายการ" value={remove} onChange={setRemove} inputRef={removeRef}
          onScan={v => void submit("REMOVE", v)} disabled={disabled || !rows.length} tone="amber" preventSpaces placeholder="ยิง SN เพื่อนำออกจากรายการ" />
        <label className="text-xs font-medium text-slate-600 lg:col-span-2">เหตุผลที่ดึงสินค้า <span className="text-red-600">*</span>
          <Input required maxLength={500} value={reason} disabled={busy} onChange={e => setReason(e.target.value)}
            className="mt-1 block !h-9 !rounded-md"
            placeholder="เช่น คนขับนำพัสดุมาวางที่คลังโดยไม่ได้แจ้งปัญหา" />
        </label>
      </div>
      {(error || stale) && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {error} {stale && "กรุณายิงลบรายการที่สถานะเปลี่ยนก่อนบันทึก"}
      </div>}
      {message && <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}
      <section className="flex min-h-48 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-sm font-semibold">
          รายการรอยืนยัน
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700">{rows.length} รายการ</span>
        </div>
        <div className="overflow-auto">
          <table className="w-full whitespace-nowrap text-left text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-600">
              <tr>{["SERIAL NO", "ประเภท", "สถานะเดิม", "เลขใบรถ", "คนขับล่าสุด", "ทะเบียนรถ", "คลังต้นทาง"].map(label =>
                <th key={label} className="border-b border-slate-200 px-3 py-2">{label}</th>)}</tr>
            </thead>
            <tbody>
              {!rows.length && <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-500">{ready ? "ยังไม่มีรายการรอยืนยัน" : "กำลังโหลดรายการ..."}</td></tr>}
              {[...rows].reverse().map(row => (
                <tr key={row.draft_id} className="border-b border-slate-100 even:bg-slate-50/70 hover:bg-blue-50/50">
                  <td className="px-3 py-2"><span className="inline-block rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-mono text-sm font-semibold text-emerald-700">{row.serial_no}</span></td>
                  <td className="px-3 py-2">{types[row.kind] || row.kind || "-"}</td>
                  <td className="px-3 py-2"><span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-1 font-semibold text-amber-800">{row.stale ? "สถานะเปลี่ยน" : statuses[row.status]}</span></td>
                  <td className="px-3 py-2">{row.truck_code || "-"}</td>
                  <td className="px-3 py-2">{row.driver_name || "-"}</td>
                  <td className="px-3 py-2">{row.plate || "-"}</td>
                  <td className="px-3 py-2">{row.warehouse_name || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <ConfirmModal open={confirm} title="ยืนยันดึงสินค้าลงจากรถ"
        description={<span className="break-words">รับสินค้า {rows.length} รายการเข้า {destination}<br />เหตุผล {reason.trim()}</span>}
        confirmLabel="ยืนยันบันทึก" loading={busy} success closeOnBackdrop={false} closeOnEscape={false}
        onClose={() => setConfirm(false)} onConfirm={() => void submit("CONFIRM")} />
    </div>
  );
}
