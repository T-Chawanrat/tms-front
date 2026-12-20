import { useCallback, useEffect, useRef, useState } from "react";
import AxiosInstance from "../../services/apiClient";
import { normalizeSerialText } from "../../utils/textSanitizer";
import ScanInput from "../../components/tms/scan/ScanInput";
import ReceiveSaveButton from "../../components/tms/button/ReceiveSaveButton";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";

type Row = { serial_id: string; serial_no: string; truck_load_id: number; truck_code: string; driver_name: string | null; return_source: "ON_TRUCK" | "PENDING_RETURN" };

function ReturnTable({ rows, pending }: { rows: Row[]; pending: boolean }) {
  const badge = pending ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-700";
  const serialBadge = pending ? "border-red-300 bg-red-50 text-red-600" : "border-emerald-300 bg-emerald-50 text-emerald-700";
  const truckCount = new Set(rows.map((row) => row.truck_load_id).filter(Boolean)).size;
  return <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-2.5">
      <span className="text-sm font-semibold text-slate-700">{pending ? "รายการรอยิง" : "รายการรอยืนยัน"}</span>
      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge}`}>{rows.length} รายการ · {truckCount} ใบปิดบรรทุก</span>
    </div>
    <div className="min-h-0 flex-1 overflow-auto"><table className="w-full min-w-[850px] table-fixed border-collapse text-xs"><thead className="sticky top-0 z-10 bg-slate-100 text-slate-600"><tr>
      <th className="w-[300px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">SERIAL NO</th>
      <th className="w-[160px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">สถานะ</th>
      <th className="w-[200px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">เลขใบปิดบรรทุก</th>
      <th className="w-[170px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">คนขับ</th>
    </tr></thead>
      <tbody>{rows.length ? rows.map((row, i) => <tr key={`${row.truck_load_id}-${row.serial_no}`} className={`${i % 2 === 0 ? "bg-white" : "bg-slate-50/70"} ${pending ? "hover:bg-blue-50/50" : "hover:bg-emerald-50/50"}`}>
        <td title={row.serial_no} className="whitespace-nowrap border-b border-slate-100 px-3 py-2 align-top"><span className={`inline-block whitespace-nowrap rounded-lg border px-2.5 py-1 font-mono text-sm font-semibold leading-5 ${serialBadge}`}>{row.serial_no}</span></td>
        <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2"><span className={`rounded-full px-2 py-1 font-semibold ${row.return_source === "PENDING_RETURN" ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"}`}>{row.return_source === "PENDING_RETURN" ? "รอคืนคลัง" : "อยู่บนรถ"}</span></td>
        <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2">{row.truck_code || "-"}</td><td className="whitespace-nowrap border-b border-slate-100 px-3 py-2">{row.driver_name || "-"}</td>
      </tr>) : <tr><td colSpan={4} className="px-3 py-10 text-center text-sm text-slate-500">{pending ? "ไม่มีรายการรอยิง" : "ยังไม่มีรายการรอยืนยัน"}</td></tr>}</tbody>
    </table></div>
  </section>;
}

export default function DriverReturnReceive() {
  const inputRef = useRef<HTMLInputElement>(null);
  const removeRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Row[]>([]);
  const [scan, setScan] = useState("");
  const [remove, setRemove] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try { const response = await AxiosInstance.get("/driver-warehouse-returns/serials"); setRows(response.data.data || []); }
    catch (e: any) { setError(e?.response?.data?.message || "ไม่สามารถโหลดรายการรับคืนได้"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const move = (value: string, removeMode: boolean) => {
    const serial = normalizeSerialText(value);
    if (removeMode) setRemove(""); else setScan("");
    if (!serial) return;
    const source = removeMode ? selected : rows;
    const row = source.find((item) => normalizeSerialText(item.serial_no) === serial);
    if (!row) { setError(`ไม่พบ SN ${value} ในรายการ${removeMode ? "รอยืนยัน" : "รอยิง"}`); return; }
    setError(""); setMessage("");
    if (removeMode) { setSelected((items) => items.filter((item) => item !== row)); setRows((items) => [...items, row]); setRemove(""); }
    else { setRows((items) => items.filter((item) => item !== row)); setSelected((items) => [...items, row]); setScan(""); }
  };
  const save = async () => {
    setSaving(true); setError("");
    try { const response = await AxiosInstance.post("/driver-warehouse-returns", { serial_nos: selected.map((row) => row.serial_no) }); setSelected([]); setMessage(response.data.message); await load(); }
    catch (e: any) { setError(e?.response?.data?.message || "ไม่สามารถรับคืนเข้าคลังได้"); }
    finally { setSaving(false); setConfirm(false); }
  };
  return <div className="flex h-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
    <div className="mb-3 flex items-end justify-between gap-4"><h1 className="text-lg font-bold text-slate-900">รับคืนจากคนขับ</h1><ReceiveSaveButton count={selected.length} disabled={saving || loading || !selected.length} onClick={() => setConfirm(true)} /></div>
    <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm"><div className="grid gap-3 lg:grid-cols-2">
      <ScanInput label="ยิง SN รับคืนเข้าคลัง" value={scan} onChange={setScan} onScan={(value) => move(value, false)} inputRef={inputRef} disabled={loading || saving} preventSpaces placeholder="ยิง SN เพื่อเพิ่มในรายการรอยืนยัน" />
      <ScanInput label="ยิงลบรายการ" value={remove} onChange={setRemove} onScan={(value) => move(value, true)} inputRef={removeRef} disabled={loading || saving || !selected.length} preventSpaces placeholder="ยิง SN ฝั่งขวาเพื่อส่งกลับฝั่งซ้าย" tone="amber" />
    </div></div>
    {error && <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
    {message && !error && <div className="mb-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}
    <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-2"><ReturnTable rows={rows} pending /><ReturnTable rows={selected} pending={false} /></div>
    <ConfirmModal open={confirm} title="ยืนยันรับคืนจากคนขับ" description={`ต้องการรับคืนสินค้าเข้าคลัง ${selected.length} รายการ ใช่หรือไม่`} confirmLabel="ยืนยันบันทึก" loading={saving} success closeOnBackdrop={false} closeOnEscape={false} onClose={() => setConfirm(false)} onConfirm={() => void save()} />
  </div>;
}
