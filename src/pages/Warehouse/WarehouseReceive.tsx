import { useCallback, useEffect, useRef, useState } from "react";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";

import errorSound from "../../../assets/sounds/error.mp3";
import successSound from "../../../assets/sounds/success.mp3";
import AxiosInstance from "../../services/apiClient";
import { connectSocket } from "../../services/socket";
import { formatThaiNumber, normalizeSerialText } from "../../utils/textSanitizer";
import CustomerDropdown, { type Customer } from "../../components/tms/dropdown/CustomerDropdown";
import ScanInput from "../../components/tms/scan/ScanInput";
import ReceiveTable from "../../components/tms/table/ReceiveTable";
import ReceiveSaveButton from "../../components/tms/button/ReceiveSaveButton";

type WarehouseReceiveRow = {
  serial_no: string;
  customer_id: number | null;
  customer_name: string | null;
  to_warehouse_id: number | null;
  to_warehouse_name: string | null;
};

type WarehouseReceiveResponse = {
  success?: boolean;
  data: WarehouseReceiveRow[];
  draft?: WarehouseReceiveRow[];
  total: number;
};

export default function WarehouseReceive({ embedded = false }: { embedded?: boolean }) {
  const receiveInputRef = useRef<HTMLInputElement | null>(null);
  const removeInputRef = useRef<HTMLInputElement | null>(null);
  const successAudioRef = useRef<HTMLAudioElement | null>(null);
  const errorAudioRef = useRef<HTMLAudioElement | null>(null);

  const [customerFilter, setCustomerFilter] = useState("");
  const [customerText, setCustomerText] = useState("");
  const [receiveSerialInput, setReceiveSerialInput] = useState("");
  const [removeSerialInput, setRemoveSerialInput] = useState("");

  const [pendingRows, setPendingRows] = useState<WarehouseReceiveRow[]>([]);
  const [scannedRows, setScannedRows] = useState<WarehouseReceiveRow[]>([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    successAudioRef.current = new Audio(successSound);
    errorAudioRef.current = new Audio(errorSound);

    successAudioRef.current.preload = "auto";
    errorAudioRef.current.preload = "auto";

    return () => {
      successAudioRef.current?.pause();
      errorAudioRef.current?.pause();
      successAudioRef.current = null;
      errorAudioRef.current = null;
    };
  }, []);

  const playSound = useCallback((type: "success" | "error") => {
    const audio = type === "success" ? successAudioRef.current : errorAudioRef.current;

    if (!audio) {
      return;
    }

    audio.pause();
    audio.currentTime = 0;

    void audio.play().catch((playError) => {
      console.warn(`unable to play ${type} sound:`, playError);
    });
  }, []);

  const focusReceiveInput = useCallback(() => {
    window.setTimeout(() => {
      receiveInputRef.current?.focus();
    }, 0);
  }, []);

  const focusRemoveInput = useCallback(() => {
    window.setTimeout(() => {
      removeInputRef.current?.focus();
    }, 0);
  }, []);

  const fetchSerials = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setInfo(null);

      const response = await AxiosInstance.get<WarehouseReceiveResponse>("/warehouse-receives/serials", {
        params: {
          customer_id: customerFilter || undefined,
        },
      });

      const rows = Array.isArray(response.data?.data) ? response.data.data : [];
      const draftRows = Array.isArray(response.data?.draft) ? response.data.draft : [];
      const draftSerials = new Set(draftRows.map((row) => normalizeSerialText(row.serial_no)));

      setPendingRows(rows.filter((row) => !draftSerials.has(normalizeSerialText(row.serial_no))));
      setScannedRows(draftRows);
      setReceiveSerialInput("");
    } catch (err) {
      console.error("fetch warehouse receive serials error:", err);
      setPendingRows([]);
      setScannedRows([]);
      setError("ไม่สามารถโหลดรายการ Serial No ได้");
    } finally {
      setLoading(false);
      focusReceiveInput();
    }
  }, [customerFilter, focusReceiveInput]);

  useEffect(() => {
    fetchSerials();
  }, [fetchSerials]);

  useEffect(() => {
    const socket = connectSocket();
    const join = () => socket.emit("warehouse-receive:join");
    const refresh = () => void fetchSerials();
    socket.on("connect", join);
    if (socket.connected) join();
    socket.on("warehouse-receive:updated", refresh);
    return () => {
      socket.off("connect", join);
      socket.off("warehouse-receive:updated", refresh);
    };
  }, [fetchSerials]);

  const handleReceiveScan = async (value?: string) => {
    const rawSerial = (value ?? receiveSerialInput).trim();
    const serial = normalizeSerialText(rawSerial);

    if (!serial) {
      focusReceiveInput();
      return;
    }

    setError(null);
    setInfo(null);

    const targetIndex = pendingRows.findIndex((row) => normalizeSerialText(row.serial_no) === serial);

    if (targetIndex === -1) {
      playSound("error");
      setError(`ไม่พบ Serial No ${rawSerial} ในรายการรอยิง`);
      setReceiveSerialInput("");
      focusReceiveInput();
      return;
    }

    const row = pendingRows[targetIndex];
    setReceiveSerialInput("");

    try {
      setSaving(true);
      const response = await AxiosInstance.post("/warehouse-receives", {
        action: "DRAFT",
        serial_no: rawSerial,
        resend_date: null,
      });
      setPendingRows((current) => current.filter((item) => normalizeSerialText(item.serial_no) !== serial));
      setScannedRows((current) => (current.some((item) => normalizeSerialText(item.serial_no) === serial) ? current : [...current, row]));
      setInfo(response.data?.message || `เพิ่ม SN ${row.serial_no} ในรายการรอยืนยันแล้ว`);
      playSound("success");
    } catch (err: any) {
      setError(err?.response?.data?.message || "ไม่สามารถบันทึกรับเข้าคลังได้");
      playSound("error");
    } finally {
      setSaving(false);
      focusReceiveInput();
    }
  };

  const handleSave = async () => {
    if (!scannedRows.length) {
      setError("ยังไม่มีรายการรอยืนยัน");
      focusReceiveInput();
      return;
    }

    try {
      setSaving(true);
      setError(null);
      const receivedCount = scannedRows.length;
      const response = await AxiosInstance.post("/warehouse-receives", {
        action: "CONFIRM",
        resend_date: null,
      });
      await fetchSerials();
      setInfo(response.data?.message || `บันทึกรับเข้าคลังสำเร็จ ${formatThaiNumber(receivedCount)} รายการ`);
      playSound("success");
    } catch (err: any) {
      setError(err?.response?.data?.message || "ไม่สามารถบันทึกรับเข้าคลังได้");
      playSound("error");
    } finally {
      setSaving(false);
      setConfirmSaveOpen(false);
      focusReceiveInput();
    }
  };

  const handleRemoveScan = async (value?: string) => {
    const rawSerial = (value ?? removeSerialInput).trim();
    const serial = normalizeSerialText(rawSerial);

    if (!serial) {
      focusRemoveInput();
      return;
    }

    const row = scannedRows.find((item) => normalizeSerialText(item.serial_no) === serial);
    setRemoveSerialInput("");

    try {
      setSaving(true);
      setError(null);
      const response = await AxiosInstance.post("/warehouse-receives", {
        action: "REMOVE",
        serial_no: rawSerial,
      });
      if (row) {
        setScannedRows((current) => current.filter((item) => normalizeSerialText(item.serial_no) !== serial));
        setPendingRows((current) => (current.some((item) => normalizeSerialText(item.serial_no) === serial) ? current : [...current, row]));
      }
      setInfo(response.data?.message || `นำ SN ${rawSerial} กลับไปรายการรอยิงแล้ว`);
      playSound("success");
    } catch (err: any) {
      setError(err?.response?.data?.message || "ไม่สามารถนำรายการกลับไปรายการรอยิงได้");
      playSound("error");
    } finally {
      setSaving(false);
      focusRemoveInput();
    }
  };

  return (
    <div
      className={`flex ${embedded ? "h-full" : "h-[calc(100vh-61px)]"} w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800 ${
        loading || saving ? "cursor-wait" : ""
      }`}
    >
      <header className="mb-3 flex shrink-0 items-end justify-between gap-4">
        <h1 className="text-lg font-bold text-slate-900">รับสินค้าเข้าคลัง</h1>
        <ReceiveSaveButton count={scannedRows.length} disabled={saving || loading || scannedRows.length === 0} onClick={() => setConfirmSaveOpen(true)} />
      </header>

      <section className="mb-3 shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-[420px] lg:w-[520px]">
            <label className="mb-1 block text-xs font-medium text-slate-600">เจ้าของงาน</label>

            <div className={loading || saving ? "pointer-events-none opacity-70" : ""}>
              <CustomerDropdown
                value={customerText}
                onChange={(customer: Customer | null, inputText?: string) => {
                  setCustomerText(inputText || "");
                  setCustomerFilter(customer ? String(customer.id) : "");
                  setError(null);
                  setInfo(null);
                }}
              />
            </div>
          </div>

        </div>

        <div className="mt-2.5 grid gap-x-4 gap-y-2 border-t border-slate-100 pt-2.5 lg:grid-cols-2">
          <ScanInput
            label="ยิงรับสินค้า"
            value={receiveSerialInput}
            onChange={setReceiveSerialInput}
            onScan={(value) => void handleReceiveScan(value)}
            inputRef={receiveInputRef}
            disabled={loading}
            preventSpaces
            placeholder="ยิง SN เพื่อเพิ่มในรายการรอยืนยัน"
          />

          <ScanInput
            label="ยิงลบรายการ"
            value={removeSerialInput}
            onChange={setRemoveSerialInput}
            onScan={(value) => void handleRemoveScan(value)}
            inputRef={removeInputRef}
            disabled={loading || scannedRows.length === 0}
            preventSpaces
            placeholder="ยิง SN ฝั่งขวาเพื่อส่งกลับฝั่งซ้าย"
            tone="amber"
          />
        </div>
      </section>

      {error && <div className="mb-3 shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {info && <div className="mb-3 shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{info}</div>}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-2">
        <ReceiveTable rows={pendingRows} variant="warehouse" pending loading={loading} />
        <ReceiveTable rows={scannedRows} variant="warehouse" pending={false} />
      </div>

      <ConfirmModal
        open={confirmSaveOpen}
        title="ยืนยันรับสินค้าเข้าคลัง"
        description={<>ต้องการรับสินค้าเข้าคลัง <strong className="text-slate-800">{formatThaiNumber(scannedRows.length)} รายการ</strong> ใช่หรือไม่</>}
        confirmLabel="ยืนยันบันทึก"
        loading={saving}
        success
        closeOnBackdrop={false}
        closeOnEscape={false}
        onClose={() => setConfirmSaveOpen(false)}
        onConfirm={() => void handleSave()}
      />
    </div>
  );
}
