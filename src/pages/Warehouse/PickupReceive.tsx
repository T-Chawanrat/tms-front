import { useCallback, useEffect, useRef, useState } from "react";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";

import errorSound from "../../../assets/sounds/error.mp3";
import successSound from "../../../assets/sounds/success.mp3";
import AxiosInstance from "../../services/apiClient";
import { connectSocket } from "../../services/socket";
import { formatThaiNumber, normalizeSerialText } from "../../utils/textSanitizer";
import ScanInput from "../../components/tms/scan/ScanInput";
import ReceiveTable from "../../components/tms/table/ReceiveTable";
import ReceiveSaveButton from "../../components/tms/button/ReceiveSaveButton";

type PickupReceiveRow = {
  serial_id: string;
  serial_no: string;
  movement_date: string | null;
  truck_load_id: number;
  truck_code: string;
  driver_name: string | null;
  license_plate: string | null;
  license_province: string | null;
};

type PickupReceiveResponse = {
  data?: PickupReceiveRow[];
  draft?: PickupReceiveRow[];
};

export default function PickupReceive({ embedded = false }: { embedded?: boolean }) {
  const receiveInputRef = useRef<HTMLInputElement>(null);
  const removeInputRef = useRef<HTMLInputElement>(null);
  const successAudioRef = useRef<HTMLAudioElement | null>(null);
  const errorAudioRef = useRef<HTMLAudioElement | null>(null);
  const [pendingRows, setPendingRows] = useState<PickupReceiveRow[]>([]);
  const [scannedRows, setScannedRows] = useState<PickupReceiveRow[]>([]);
  const [receiveInput, setReceiveInput] = useState("");
  const [removeInput, setRemoveInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    successAudioRef.current = new Audio(successSound);
    errorAudioRef.current = new Audio(errorSound);
    return () => {
      successAudioRef.current?.pause();
      errorAudioRef.current?.pause();
    };
  }, []);

  const playSound = (type: "success" | "error") => {
    const audio = type === "success" ? successAudioRef.current : errorAudioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => undefined);
  };

  const loadSerials = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await AxiosInstance.get<PickupReceiveResponse>("/pickup-receives/serials", {});
      const rows = Array.isArray(response.data?.data) ? response.data.data : [];
      const draftRows = Array.isArray(response.data?.draft) ? response.data.draft : [];
      const draftSerials = new Set(draftRows.map((row) => normalizeSerialText(row.serial_no)));
      setPendingRows(rows.filter((row) => !draftSerials.has(normalizeSerialText(row.serial_no))));
      setScannedRows(draftRows);
    } catch (requestError: any) {
      setPendingRows([]);
      setError(requestError?.response?.data?.message || "ไม่สามารถโหลดรายการรอรับจากรถ Pickup ได้");
    } finally {
      setLoading(false);
      window.setTimeout(() => receiveInputRef.current?.focus(), 0);
    }
  }, []);

  useEffect(() => {
    void loadSerials();
  }, [loadSerials]);

  useEffect(() => {
    const socket = connectSocket();
    const join = () => socket.emit("pickup-receive:join");
    const refresh = () => void loadSerials();
    socket.on("connect", join);
    if (socket.connected) join();
    socket.on("pickup-receive:updated", refresh);
    return () => {
      socket.off("connect", join);
      socket.off("pickup-receive:updated", refresh);
    };
  }, [loadSerials]);

  const scanToRight = async (value?: string) => {
    const rawSerial = (value ?? receiveInput).trim();
    const normalized = normalizeSerialText(rawSerial);
    if (!normalized) return;
    setReceiveInput("");
    const index = pendingRows.findIndex((row) => normalizeSerialText(row.serial_no) === normalized);
    if (index < 0) {
      setError(`ไม่พบ Serial No ${rawSerial} ในรายการรอรับจากรถ Pickup`);
      playSound("error");
    } else {
      const row = pendingRows[index];
      try {
        setSaving(true);
        setError("");
        const response = await AxiosInstance.post("/pickup-receives", {
          action: "DRAFT",
          serial_no: row.serial_no,
        });
        setPendingRows((current) => current.filter((item) => normalizeSerialText(item.serial_no) !== normalized));
        setScannedRows((current) => (current.some((item) => normalizeSerialText(item.serial_no) === normalized) ? current : [...current, row]));
        setMessage(response.data?.message || `เพิ่ม SN ${row.serial_no} ในรายการรอยืนยันแล้ว`);
        playSound("success");
      } catch (requestError: any) {
        setError(requestError?.response?.data?.message || "ไม่สามารถรับสินค้าจากรถ Pickup ได้");
        playSound("error");
      } finally {
        setSaving(false);
      }
    }
    window.setTimeout(() => receiveInputRef.current?.focus(), 0);
  };

  const savePickupReceive = async () => {
    if (!scannedRows.length) {
      setError("ยังไม่มีรายการรอยืนยัน");
      return;
    }

    try {
      setSaving(true);
      setError("");
      const response = await AxiosInstance.post("/pickup-receives", {
        action: "CONFIRM",
      });
      setMessage(response.data?.message || `บันทึกรับสินค้าจากรถ Pickup สำเร็จ ${formatThaiNumber(scannedRows.length)} รายการ`);
      playSound("success");
      await loadSerials();
    } catch (requestError: any) {
      setError(requestError?.response?.data?.message || "ไม่สามารถบันทึกรับสินค้าจากรถ Pickup ได้");
      playSound("error");
    } finally {
      setSaving(false);
      setConfirmSaveOpen(false);
      window.setTimeout(() => receiveInputRef.current?.focus(), 0);
    }
  };

  const removeFromDraft = async (value?: string) => {
    const rawSerial = (value ?? removeInput).trim();
    const normalized = normalizeSerialText(rawSerial);
    if (!normalized) return;
    setRemoveInput("");

    const row = scannedRows.find((item) => normalizeSerialText(item.serial_no) === normalized);

    try {
      setSaving(true);
      setError("");
      const response = await AxiosInstance.post("/pickup-receives", {
        action: "REMOVE",
        serial_no: rawSerial,
      });
      if (row) {
        setScannedRows((current) => current.filter((item) => normalizeSerialText(item.serial_no) !== normalized));
        setPendingRows((current) => (current.some((item) => normalizeSerialText(item.serial_no) === normalized) ? current : [...current, row]));
      }
      setMessage(response.data?.message || `นำ SN ${rawSerial} กลับไปรายการรอยิงแล้ว`);
      playSound("success");
    } catch (requestError: any) {
      setError(requestError?.response?.data?.message || "ไม่สามารถนำรายการกลับไปรายการรอยิงได้");
      playSound("error");
    } finally {
      setSaving(false);
      window.setTimeout(() => removeInputRef.current?.focus(), 0);
    }
  };

  return (
    <div className={`flex ${embedded ? "h-full" : "h-[calc(100vh-61px)]"} flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800`}>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">รับสินค้าเข้าคลังจากรถ Pickup</h1>
        </div>
        <ReceiveSaveButton count={scannedRows.length} disabled={saving || !scannedRows.length} onClick={() => setConfirmSaveOpen(true)} />
      </div>
      <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-2">
          <ScanInput
            label="ยิงสินค้าเข้าคลังจากรถ Pickup"
            value={receiveInput}
            onChange={setReceiveInput}
            onScan={(value) => void scanToRight(value)}
            inputRef={receiveInputRef}
            disabled={loading}
            preventSpaces
            placeholder="ยิง SN เพื่อเพิ่มในรายการรอยืนยัน"
          />
          <ScanInput
            label="ยิงลบรายการ"
            value={removeInput}
            onChange={setRemoveInput}
            onScan={(value) => void removeFromDraft(value)}
            inputRef={removeInputRef}
            disabled={loading || !scannedRows.length}
            preventSpaces
            placeholder="ยิง SN ฝั่งขวาเพื่อส่งกลับฝั่งซ้าย"
            tone="amber"
          />
        </div>
      </div>
      {error && <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {message && !error && (
        <div className="mb-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>
      )}
      <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-2">
        <ReceiveTable rows={pendingRows} variant="truck" hideDate pending loading={loading && !pendingRows.length} />
        <ReceiveTable rows={scannedRows} variant="truck" hideDate pending={false} loading={loading && !scannedRows.length} />
      </div>
      <ConfirmModal
        open={confirmSaveOpen}
        title="ยืนยันรับสินค้าเข้าคลังจากรถ Pickup"
        description={
          <>
            ต้องการรับสินค้าจากรถ Pickup <strong className="text-slate-800">{formatThaiNumber(scannedRows.length)} รายการ</strong> ใช่หรือไม่
          </>
        }
        confirmLabel="ยืนยันบันทึก"
        loading={saving}
        success
        closeOnBackdrop={false}
        closeOnEscape={false}
        onClose={() => setConfirmSaveOpen(false)}
        onConfirm={() => void savePickupReceive()}
      />
    </div>
  );
}
