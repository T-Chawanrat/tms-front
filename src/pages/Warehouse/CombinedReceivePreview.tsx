import ConfirmModal from "../../components/tms/modal/ConfirmModal";
import ReceiveSaveButton from "../../components/tms/button/ReceiveSaveButton";
import { isAxiosError } from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import errorSound from "../../../assets/sounds/error.mp3";
import successSound from "../../../assets/sounds/success.mp3";
import ScanInput from "../../components/tms/scan/ScanInput";
import AxiosInstance from "../../services/apiClient";
import { connectSocket } from "../../services/socket";
import { normalizeSerialText } from "../../utils/textSanitizer";

type Row = {
  serial_no: string;
  serial_id: string;
  truck_load_id: number;
  truck_code: string;
  driver_name: string | null;
  product_id: number;
  draft_id?: number;
  stale?: boolean;
  source: "pickup" | "driver";
};

function Table({ rows, pending, loading }: { rows: Row[]; pending: boolean; loading: boolean }) {
  const badge = pending ? "border-red-200 bg-red-50 text-red-600" : "border-emerald-200 bg-emerald-50 text-emerald-700";
  const serialBadge = pending ? "border-red-300 bg-red-50 text-red-600" : "border-emerald-300 bg-emerald-50 text-emerald-700";
  const truckCount = new Set(rows.map((row) => row.truck_load_id).filter(Boolean)).size;
  return (
    <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-2.5">
        <span className="text-sm font-semibold text-slate-700">{pending ? "รายการรอยิง" : "รายการรอยืนยัน"}</span>
        <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${badge}`}>
          {rows.length} รายการ · {truckCount} ใบปิดบรรทุก
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[830px] table-fixed border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600">
            <tr>
              <th className="w-[300px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">SERIAL NO</th>
              <th className="w-[160px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">สถานะ</th>
              <th className="w-[200px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">เลขใบปิดบรรทุก</th>
              <th className="w-[170px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">คนขับ</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row, i) => (
                <tr
                  key={`${row.source}-${row.truck_load_id}-${row.serial_no}-${i}`}
                  className={`${i % 2 === 0 ? "bg-white" : "bg-slate-50/70"} ${pending ? "hover:bg-blue-50/50" : "hover:bg-emerald-50/50"}`}
                >
                  <td title={row.serial_no} className="whitespace-nowrap border-b border-slate-100 px-3 py-2 align-top">
                    <span
                      className={`inline-block whitespace-nowrap rounded-lg border px-2.5 py-1 font-mono text-sm font-semibold leading-5 ${serialBadge}`}
                    >
                      {row.serial_no}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2">
                    <span
                      className={`rounded-full border px-2 py-1 font-semibold ${row.stale ? "border-red-300 bg-red-50 text-red-700" : row.source === "driver" ? "border-amber-300 bg-amber-50 text-amber-800" : "border-blue-300 bg-blue-50 text-blue-800"}`}
                    >
                      {row.stale ? "กรุณายิงลบ" : row.source === "pickup" ? "รอรับเข้าคลัง" : "รอคืนคลัง"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2">{row.truck_code || "-"}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2">{row.driver_name || "-"}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="px-3 py-10 text-center text-sm text-slate-500">
                  {loading ? "กำลังโหลดรายการ..." : pending ? "ไม่มีรายการรอยิง" : "ยังไม่มีรายการรอยืนยัน"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function CombinedReceivePreview() {
  const inputRef = useRef<HTMLInputElement>(null);
  const removeRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Row[]>([]);
  const [scan, setScan] = useState("");
  const [remove, setRemove] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  const refreshed = useRef(0);
  const locked = useRef(false);
  const sounds = useRef<Record<"success" | "error", HTMLAudioElement> | null>(null);

  useEffect(() => {
    const audio = { success: new Audio(successSound), error: new Audio(errorSound) };
    sounds.current = audio;
    return () => {
      audio.success.pause();
      audio.error.pause();
      sounds.current = null;
    };
  }, []);

  const playSound = (type: "success" | "error") => {
    const audio = sounds.current?.[type];
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => undefined);
  };
  const disabled = loading || busy;
  const canSave = selected.length > 0 && !selected.some(row => row.stale);

  const load = useCallback(async (signal?: AbortSignal, background = false) => {
    if (!background) setLoading(true);
    try {
      const { data } = await AxiosInstance.get<{ data: Row[]; draft: Row[] }>("/combined-receives/serials", { signal });
      if (signal?.aborted || (background && locked.current)) return;
      setRows(data.data);
      setSelected(data.draft);
    } catch {
      if (signal?.aborted) return;
      if (background) {
        setError("อัปเดตรายการไม่สำเร็จ กรุณารีเฟรชหน้า");
        return;
      }
      setRows([]);
      setSelected([]);
      setError("โหลดรายการไม่สำเร็จ กรุณารีเฟรชหน้า");
    } finally {
      if (!background && !signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const socket = connectSocket();
    const refresh = () => setRevision(current => current + 1);
    const join = () => {
      socket.emit("pickup-receive:join");
      refresh();
    };
    socket.on("connect", join);
    socket.on("pickup-receive:updated", refresh);
    if (socket.connected) socket.emit("pickup-receive:join");
    void load(controller.signal);
    return () => {
      controller.abort();
      socket.off("connect", join);
      socket.off("pickup-receive:updated", refresh);
    };
  }, [load]);

  // Keep the batch stable while scanning or reviewing the confirmation dialog.
  useEffect(() => {
    if (revision === refreshed.current || disabled || confirm) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      await load(controller.signal, true);
      if (!controller.signal.aborted && !locked.current) refreshed.current = revision;
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [revision, disabled, confirm, load]);

  const submit = async (action: "DRAFT" | "REMOVE" | "CONFIRM", row?: Row) => {
    if (locked.current || loading) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload = row
        ? { action, serial_no: row.serial_no, product_id: row.product_id, draft_id: row.draft_id }
        : { action, draft_ids: selected.map(item => item.draft_id) };
      const { data } = await AxiosInstance.post("/combined-receives", payload);
      playSound("success");
      if (action === "DRAFT") {
        setRows(items => items.filter(item => item !== row));
        setSelected(items => [...items, data]);
      } else {
        if (action === "CONFIRM") setMessage(`รับสินค้าเข้าคลังสำเร็จ ${data.received} รายการ`);
        await load();
      }
    } catch (e) {
      playSound("error");
      const reason = isAxiosError(e) ? e.response?.data?.message : undefined;
      setError(reason || "ตรวจสอบผลบันทึกไม่ได้ กรุณาตรวจรายการอีกครั้ง");
      await load();
    } finally {
      locked.current = false;
      setBusy(false);
      setConfirm(false);
      requestAnimationFrame(() => {
        const target = action === "REMOVE" && !removeRef.current?.disabled ? removeRef : inputRef;
        target.current?.focus();
      });
    }
  };

  const move = (value: string, removing: boolean) => {
    if (removing) setRemove("");
    else setScan("");
    const serial = normalizeSerialText(value);
    if (!serial) return;
    setMessage("");
    const matches = (removing ? selected : rows).filter(row => normalizeSerialText(row.serial_no) === serial);
    if (matches.length !== 1) {
      playSound("error");
      setError(matches.length ? `พบ SN ${value} หลายรายการ กรุณาตรวจสอบ` : `ไม่พบ SN ${value} ในรายการ${removing ? "รอยืนยัน" : "รอยิง"}`);
      return;
    }
    void submit(removing ? "REMOVE" : "DRAFT", matches[0]);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
      <div className="mb-3 flex items-end justify-between gap-4">
        <h1 className="text-lg font-bold text-slate-900">รับสินค้าเข้าคลังจากรถ</h1>
        <ReceiveSaveButton count={selected.length} disabled={disabled || !canSave} onClick={() => setConfirm(true)} />
      </div>
      <ConfirmModal
        open={confirm}
        title="ยืนยันรับสินค้าเข้าคลังจากรถ"
        description={`รับเข้าคลัง ${selected.filter(row => row.source === "pickup").length} รายการ และรับคืน ${selected.filter(row => row.source === "driver").length} รายการ รวม ${selected.length} รายการ ใช่หรือไม่`}
        confirmLabel="ยืนยันบันทึก"
        loading={busy}
        success
        closeOnBackdrop={false}
        closeOnEscape={false}
        onClose={() => setConfirm(false)}
        onConfirm={() => void submit("CONFIRM")}
      />
      {message && <div className="mb-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}
      <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-2">
          <ScanInput
            label="ยิงสินค้าเข้าคลังจากรถ"
            value={scan}
            onChange={setScan}
            onScan={(value) => move(value, false)}
            inputRef={inputRef}
            disabled={disabled}
            preventSpaces
            placeholder="ยิง SN เพื่อเพิ่มในรายการรอยืนยัน"
          />
          <ScanInput
            label="ยิงลบรายการ"
            value={remove}
            onChange={setRemove}
            onScan={(value) => move(value, true)}
            inputRef={removeRef}
            disabled={disabled || !selected.length}
            preventSpaces
            placeholder="ยิง SN ฝั่งขวาเพื่อส่งกลับฝั่งซ้าย"
            tone="amber"
          />
        </div>
      </div>
      {error && <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-2">
        <Table rows={rows} pending loading={loading} />
        <Table rows={selected} pending={false} loading={loading} />
      </div>
    </div>
  );
}
