import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";
import CancelDeleteRequestButton from "../../components/tms/button/CancelDeleteRequestButton";
import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import alertSound from "../../../assets/sounds/alert.mp3";
import errorSound from "../../../assets/sounds/error.mp3";
import successSound from "../../../assets/sounds/success.mp3";
import AxiosInstance from "../../services/apiClient";
import { connectSocket } from "../../services/socket";
import { formatThaiNumber, normalizeSerialText, preventSpaceKey, removeSpaces } from "../../utils/textSanitizer";
import MismatchModal from "../../components/tms/modal/MismatchModal";
import type {
  DestinationWarning,
  TruckLoadDetail,
  TruckLoadDetailResponse,
  VehicleLoadResponse,
  VehicleLoadRow,
} from "../../types/truckload";

type LoadProductError = {
  response?: {
    data?: {
      code?: string;
      message?: string;
      data?: DestinationWarning;
    };
  };
};

export default function TruckloadScan() {
  const { truckLoadId } = useParams<{ truckLoadId: string }>();
  const navigate = useNavigate();

  const loadInputRef = useRef<HTMLInputElement | null>(null);
  const removeInputRef = useRef<HTMLInputElement | null>(null);

  const successAudioRef = useRef<HTMLAudioElement | null>(null);

  const errorAudioRef = useRef<HTMLAudioElement | null>(null);

  const alertAudioRef = useRef<HTMLAudioElement | null>(null);

  const [truckLoad, setTruckLoad] = useState<TruckLoadDetail | null>(null);

  const [loadSerialInput, setLoadSerialInput] = useState("");

  const [removeSerialInput, setRemoveSerialInput] = useState("");

  const [activeScanSide, setActiveScanSide] = useState<"load" | "remove">("load");

  const [pendingRows, setPendingRows] = useState<VehicleLoadRow[]>([]);

  const [scannedRows, setScannedRows] = useState<VehicleLoadRow[]>([]);

  const [loading, setLoading] = useState(false);

  const [loadingTruckLoad, setLoadingTruckLoad] = useState(false);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [info, setInfo] = useState<string | null>(null);

  const [destinationWarning, setDestinationWarning] = useState<DestinationWarning | null>(null);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    successAudioRef.current = new Audio(successSound);

    errorAudioRef.current = new Audio(errorSound);
    alertAudioRef.current = new Audio(alertSound);

    successAudioRef.current.preload = "auto";
    errorAudioRef.current.preload = "auto";
    alertAudioRef.current.preload = "auto";

    return () => {
      successAudioRef.current?.pause();
      errorAudioRef.current?.pause();
      alertAudioRef.current?.pause();

      successAudioRef.current = null;
      errorAudioRef.current = null;
      alertAudioRef.current = null;
    };
  }, []);

  const playSound = useCallback((type: "success" | "error" | "alert") => {
    const audio = type === "success" ? successAudioRef.current : type === "alert" ? alertAudioRef.current : errorAudioRef.current;

    if (!audio) {
      return;
    }

    audio.pause();
    audio.currentTime = 0;

    void audio.play().catch((playError) => {
      console.warn(`unable to play ${type} sound:`, playError);
    });
  }, []);

  const focusLoadInput = useCallback(() => {
    window.setTimeout(() => {
      loadInputRef.current?.focus();
    }, 0);
  }, []);

  const focusRemoveInput = useCallback(() => {
    window.setTimeout(() => {
      removeInputRef.current?.focus();
    }, 0);
  }, []);

  const loadTruckLoad = useCallback(async () => {
    if (!truckLoadId) {
      setTruckLoad(null);
      setError("กรุณาเข้าสู่หน้านี้จากรายการใบปิดบรรทุก");
      return;
    }

    try {
      setLoadingTruckLoad(true);

      const response = await AxiosInstance.get<TruckLoadDetailResponse>(`/truck-loads/get-truck/${truckLoadId}`);

      const row = response.data?.data;

      setTruckLoad(row);
    } catch (err) {
      console.error("load truck load error:", err);

      setTruckLoad(null);

      setError("ไม่สามารถโหลดข้อมูลใบปิดบรรทุกได้");
    } finally {
      setLoadingTruckLoad(false);
    }
  }, [truckLoadId]);

  const loadSerials = useCallback(async () => {
    if (!truckLoadId) {
      setPendingRows([]);
      setScannedRows([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setInfo(null);

      const response = await AxiosInstance.get<VehicleLoadResponse>(`/truck-loads/${truckLoadId}/products`);

      const rows = (Array.isArray(response.data?.data) ? response.data.data : []).filter(
        (row) => row.warehouse_id === null || row.to_warehouse_id === null || Number(row.warehouse_id) !== Number(row.to_warehouse_id),
      );

      setPendingRows(rows);
      setScannedRows(Array.isArray(response.data?.loaded) ? response.data.loaded : []);
      setLoadSerialInput("");
      setRemoveSerialInput("");
    } catch (err) {
      console.error("fetch vehicle load serials error:", err);

      setPendingRows([]);
      setScannedRows([]);

      setError("ไม่สามารถโหลดรายการ Serial No ได้");
    } finally {
      setLoading(false);
      focusLoadInput();
    }
  }, [truckLoadId, focusLoadInput]);

  useEffect(() => {
    void loadTruckLoad();
  }, [loadTruckLoad]);

  useEffect(() => {
    void loadSerials();
  }, [loadSerials]);

  useEffect(() => {
    if (!truckLoadId) return;
    const socket = connectSocket();
    const join = () => socket.emit("truckload-scan:join", truckLoadId);
    const refresh = () => void loadSerials();
    socket.on("connect", join);
    if (socket.connected) join();
    socket.on("truckload-scan:updated", refresh);
    return () => {
      socket.off("connect", join);
      socket.off("truckload-scan:updated", refresh);
    };
  }, [loadSerials, truckLoadId]);

  useEffect(() => {
    if (destinationWarning || loading || loadingTruckLoad || saving || truckLoad?.is_close === "Y") return;

    if (activeScanSide === "remove" && scannedRows.length > 0) {
      focusRemoveInput();
    } else {
      focusLoadInput();
    }
  }, [
    activeScanSide,
    destinationWarning,
    focusLoadInput,
    focusRemoveInput,
    loading,
    loadingTruckLoad,
    saving,
    scannedRows.length,
    truckLoad?.is_close,
  ]);

  const visiblePendingRows = useMemo(
    () => {
      const warehouseId = truckLoad?.warehouse_id;
      return warehouseId ? pendingRows.filter((row) => Number(row.warehouse_id) === Number(warehouseId)) : pendingRows;
    },
    [pendingRows, truckLoad?.warehouse_id],
  );

  const handleLoadScan = async (value?: string) => {
    const rawSerial = (value ?? loadSerialInput).trim();

    const serial = normalizeSerialText(rawSerial);

    if (!serial) {
      focusLoadInput();
      return;
    }

    setError(null);
    setInfo(null);

    const alreadyScanned = scannedRows.some((row) => normalizeSerialText(row.serial_no) === serial);

    if (alreadyScanned) {
      playSound("error");

      setError(`SN ${rawSerial} อยู่ในรายการที่ยิงขึ้นรถแล้ว`);

      setLoadSerialInput("");
      focusLoadInput();

      return;
    }

    const targetRow = pendingRows.find(
      (row) =>
        normalizeSerialText(row.serial_no) === serial &&
        (!truckLoad?.warehouse_id || Number(row.warehouse_id) === Number(truckLoad.warehouse_id)),
    );

    try {
      setSaving(true);

      await AxiosInstance.post(`/truck-loads/${truckLoadId}/load-product`, {
        serial_id: targetRow?.serial_id,
        serial_no: targetRow?.serial_no || rawSerial,
      });
    } catch (err) {
      console.error("load truck product error:", err);

      const loadError = err as LoadProductError;
      if (loadError.response?.data?.code === "DESTINATION_MISMATCH" && loadError.response.data.data) {
        playSound("alert");
        setDestinationWarning(loadError.response.data.data);
        setLoadSerialInput("");
        return;
      }

      playSound("error");
      setError(loadError.response?.data?.message || "ไม่สามารถยิงพัสดุขึ้นรถได้");
      setLoadSerialInput("");
      focusLoadInput();
      return;
    } finally {
      setSaving(false);
    }

    playSound("success");

    await loadSerials();
    setInfo(`ย้าย SN ${targetRow?.serial_no || rawSerial} ไปยังรายการขึ้นรถแล้ว`);

    setLoadSerialInput("");
    focusLoadInput();
  };

  const handleConfirmDestinationMismatch = async () => {
    if (!destinationWarning || !truckLoadId) return;

    try {
      setSaving(true);
      setError(null);
      setInfo(null);

      await AxiosInstance.post(`/truck-loads/${truckLoadId}/load-product`, {
        serial_id: destinationWarning.serial_id,
        serial_no: destinationWarning.serial_no,
        confirm_destination_mismatch: true,
      });

      const confirmedSerialNo = destinationWarning.serial_no;
      setDestinationWarning(null);
      playSound("success");
      await loadSerials();
      setInfo(`ยืนยันยิง SN ${confirmedSerialNo} ขึ้นรถแล้ว`);
    } catch (err) {
      console.error("confirm destination mismatch error:", err);
      const loadError = err as LoadProductError;
      playSound("error");
      setError(loadError.response?.data?.message || "ไม่สามารถยิงพัสดุขึ้นรถได้");
    } finally {
      setSaving(false);
      focusLoadInput();
    }
  };

  const handleRemoveScan = async (value?: string) => {
    const rawSerial = (value ?? removeSerialInput).trim();

    const serial = normalizeSerialText(rawSerial);

    if (!serial) {
      focusRemoveInput();
      return;
    }

    setError(null);
    setInfo(null);

    const targetIndex = scannedRows.findIndex((row) => normalizeSerialText(row.serial_no) === serial);

    if (targetIndex === -1) {
      playSound("error");

      setError(`ไม่พบ SN ${rawSerial} ในรายการขึ้นรถแล้ว`);

      setRemoveSerialInput("");
      focusRemoveInput();

      return;
    }

    const targetRow = scannedRows[targetIndex];

    try {
      setSaving(true);

      await AxiosInstance.post(`/truck-loads/${truckLoadId}/unload-product`, {
        serial_no: targetRow.serial_no,
      });
    } catch (err) {
      console.error("unload truck product error:", err);
      playSound("error");
      setError("ไม่สามารถนำพัสดุกลับรายการรอยิงได้");
      setRemoveSerialInput("");
      focusRemoveInput();
      return;
    } finally {
      setSaving(false);
    }

    playSound("success");

    setScannedRows((previousRows) => previousRows.filter((_, index) => index !== targetIndex));

    setPendingRows((previousRows) => [targetRow, ...previousRows]);

    setInfo(`นำ SN ${targetRow.serial_no} กลับไปรายการรอยิงแล้ว`);

    setRemoveSerialInput("");
    focusRemoveInput();
  };

  const handleDeleteTruckLoad = async () => {
    if (!truckLoadId) return;

    try {
      setDeleting(true);
      setError(null);
      setInfo(null);

      await AxiosInstance.patch(`/truck-loads/${truckLoadId}/delete`);
      setDeleteConfirmOpen(false);
      navigate("/truck-create", { replace: true });
    } catch (err) {
      console.error("delete truck load error:", err);
      const deleteError = err as LoadProductError;
      setError(deleteError.response?.data?.message || "ไม่สามารถลบใบปิดบรรทุกได้");
      setDeleteConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const disabled = loading || loadingTruckLoad || saving || deleting;

  return (
    <div
      className={`flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800 ${disabled ? "cursor-wait" : ""}`}
    >
      <header className="mb-3 flex shrink-0 items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/truck-create")}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              title="กลับรายการใบปิดบรรทุก"
            >
              <ArrowLeft size={17} />
            </button>
            <div>
              <h1 className="text-lg font-bold text-slate-900">ขนของขึ้นรถ</h1>
              <p className="mt-0.5 text-xs text-slate-500">ยิง Barcode เพื่อตรวจสอบและนำพัสดุขึ้นรถตามใบปิดบรรทุกที่เลือกไว้</p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <CancelDeleteRequestButton key={truckLoadId} requested={truckLoad?.is_delete_req} truckCode={truckLoad?.truck_code} url={`/truck-loads/${truckLoadId}/delete-request`} />
          <button
            type="button"
            onClick={() => setDeleteConfirmOpen(true)}
            disabled={disabled || scannedRows.length > 0}
            title={scannedRows.length > 0 ? "นำสินค้าออกจากรถให้หมดก่อนจึงจะลบใบปิดบรรทุกได้" : undefined}
            className="h-9 shrink-0 rounded-md border border-red-300 bg-red-100 px-2.5 text-sm text-red-700 outline-none transition hover:bg-red-200 focus:border-red-500 focus:ring-2 focus:ring-red-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
          >
            ลบใบปิดบรรทุก
          </button>
        </div>
      </header>

      <section className="mb-3 shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 xl:items-end">
          <div className="min-w-0">
            <label className="mb-1 block text-xs font-medium text-slate-600">คลังปัจจุบัน </label>
            <div className="h-9 truncate rounded-md border border-slate-300 bg-slate-100 px-2.5 leading-9 text-sm text-slate-700" title={truckLoad?.warehouse_name || "ทั้งหมด"}>
              {truckLoad?.warehouse_name || "ทั้งหมด"}
            </div>
          </div>
          <div className="min-w-0">
            <label className="mb-1 block text-xs font-medium text-slate-600">คนขับ</label>
            <div className="h-9 truncate rounded-md border border-slate-300 bg-slate-100 px-2.5 leading-9 text-sm text-slate-700" title={[truckLoad?.employee_code, truckLoad?.driver_name].filter(Boolean).join(" - ")}>
              {[truckLoad?.employee_code, truckLoad?.driver_name].filter(Boolean).join(" - ") || "-"}
            </div>
          </div>

          <div className="min-w-0">
            <label className="mb-1 block text-xs font-medium text-slate-600">รถ</label>
            <div className="h-9 truncate rounded-md border border-slate-300 bg-slate-100 px-2.5 leading-9 text-sm text-slate-700" title={[truckLoad?.license_plate, truckLoad?.license_province, truckLoad?.model].filter(Boolean).join(" - ")}>
              {[truckLoad?.license_plate, truckLoad?.license_province, truckLoad?.model].filter(Boolean).join(" - ") || "-"}
            </div>
          </div>

          <div className="min-w-0">
            <label className="mb-1 block text-xs font-medium text-slate-600">คลังปลายทาง</label>
            <div className="h-9 truncate rounded-md border border-slate-300 bg-slate-100 px-2.5 leading-9 text-sm text-slate-700" title={truckLoad?.to_warehouse_name || "-"}>
              {truckLoad?.to_warehouse_name || "-"}
            </div>
          </div>
        </div>

        <div className="mt-2.5 grid gap-x-4 gap-y-2 border-t border-slate-100 pt-2.5 lg:grid-cols-2">
          <div className="min-w-0">
            <label className="mb-1 block text-xs font-medium text-slate-600">ยิงขึ้นรถ</label>

            <input
              ref={loadInputRef}
              type="text"
              value={loadSerialInput}
              onFocus={() => setActiveScanSide("load")}
              onChange={(event) => setLoadSerialInput(removeSpaces(event.target.value))}
              onKeyDown={(event) => {
                if (preventSpaceKey(event)) return;

                if (event.key === "Enter") {
                  event.preventDefault();

                  handleLoadScan(event.currentTarget.value);
                }
              }}
              disabled={disabled || truckLoad?.is_close === "Y"}
              placeholder={truckLoad?.is_close === "Y" ? "ปิดบรรทุกแล้ว" : "ยิง SN เพื่อย้ายไปฝั่งขวา"}
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
            />
          </div>

          <div className="min-w-0">
            <label className="mb-1 block text-xs font-medium text-slate-600">ยิงลบรายการ</label>

            <input
              ref={removeInputRef}
              type="text"
              value={removeSerialInput}
              onFocus={() => setActiveScanSide("remove")}
              onChange={(event) => setRemoveSerialInput(removeSpaces(event.target.value))}
              onKeyDown={(event) => {
                if (preventSpaceKey(event)) return;

                if (event.key === "Enter") {
                  event.preventDefault();

                  handleRemoveScan(event.currentTarget.value);
                }
              }}
              disabled={disabled || truckLoad?.is_close === "Y" || scannedRows.length === 0}
              placeholder="ยิง SN ฝั่งขวาเพื่อส่งกลับฝั่งซ้าย"
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100 disabled:border-slate-200 disabled:bg-slate-100"
            />
          </div>
        </div>
      </section>

      {truckLoad?.is_close === "Y" && (
        <div className="mb-3 shrink-0 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-600">
          ปิดบรรทุกแล้ว ไม่สามารถยิงเพิ่มหรือนำรายการออกได้
        </div>
      )}

      {error && <div className="mb-3 shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {info && <div className="mb-3 shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{info}</div>}

      <MismatchModal
        open={Boolean(destinationWarning)}
        saving={saving}
        title="แจ้งเตือนปลายทางไม่ตรงกัน"
        description="ของชิ้นนี้ปลายทางไม่ใช่ DC ที่เลือก ยืนยันจะยิงขึ้นรถใช่หรือไม่"
        confirmLabel={saving ? "กำลังบันทึก..." : "ใช่"}
        onConfirm={() => void handleConfirmDestinationMismatch()}
        onCancel={() => {
          setDestinationWarning(null);
          focusLoadInput();
        }}
      >
        {destinationWarning && (
          <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <div>SN: {destinationWarning.serial_no}</div>
            <div>ปลายทางของพัสดุ: {destinationWarning.to_warehouse_name || destinationWarning.to_warehouse_id || "-"}</div>
            <div>DC ที่เลือก: {truckLoad?.to_warehouse_name || truckLoad?.to_warehouse_id || "-"}</div>
          </div>
        )}
      </MismatchModal>

      <ConfirmModal open={deleteConfirmOpen} title="ยืนยันลบใบปิดบรรทุก" description={`ต้องการลบใบปิดบรรทุก ${truckLoad?.truck_code || "นี้"} ใช่หรือไม่`} cancelLabel="ไม่" confirmLabel="ใช่" loadingLabel="กำลังลบ..." loading={deleting} danger closeOnBackdrop={false} closeOnEscape={false} onClose={() => setDeleteConfirmOpen(false)} onConfirm={() => void handleDeleteTruckLoad()} />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-2">
        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <span className="text-sm font-semibold text-slate-700">รายการรอยิงขึ้นรถ</span>

            <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600">
              {formatThaiNumber(visiblePendingRows.length)} รายการ
            </span>
          </div>

          <SerialTable rows={visiblePendingRows} loading={loading} mode="pending" />
        </section>

        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <span className="text-sm font-semibold text-slate-700">รายการที่ยิงขึ้นรถแล้ว</span>

            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              {formatThaiNumber(scannedRows.length)} รายการ
            </span>
          </div>

          <SerialTable rows={scannedRows} loading={false} mode="scanned" />
        </section>
      </div>
    </div>
  );
}

type SerialTableProps = {
  rows: VehicleLoadRow[];
  loading: boolean;
  mode: "pending" | "scanned";
};

function SerialTable({ rows, loading, mode }: SerialTableProps) {
  const isScanned = mode === "scanned";

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full table-fixed border-collapse text-xs">
        <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600">
          <tr>
            <th className="w-[45%] border-b border-slate-200 px-3 py-2 text-left">SN</th>

            <th className="w-[35%] border-b border-slate-200 px-3 py-2 text-left">เจ้าของงาน</th>

            <th className="w-[20%] border-b border-slate-200 px-3 py-2 text-right">คลังปลายทาง</th>
          </tr>
        </thead>

        <tbody>
          {loading ? (
            <tr>
              <td colSpan={3} className="px-3 py-10 text-center text-sm text-slate-500">
                กำลังโหลดรายการ...
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={3} className="px-3 py-10 text-center text-sm text-slate-500">
                {isScanned ? "ยังไม่มีรายการที่ยิงขึ้นรถ" : "ไม่มีรายการรอยิงขึ้นรถ"}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr
                key={`${mode}-${row.serial_no}-${index}`}
                className={
                  index % 2 === 0
                    ? isScanned
                      ? "bg-white hover:bg-emerald-50/50"
                      : "bg-white hover:bg-blue-50/50"
                    : isScanned
                      ? "bg-slate-50/70 hover:bg-emerald-50/50"
                      : "bg-slate-50/70 hover:bg-blue-50/50"
                }
              >
                <td title={row.serial_no} className="border-b border-slate-100 px-3 py-2">
                  <span
                    className={`inline-flex max-w-full rounded-lg border px-2.5 py-1 font-mono text-sm font-semibold ${
                      isScanned ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-red-300 bg-red-50 text-red-600"
                    }`}
                  >
                    <span className="truncate">{row.serial_no}</span>
                  </span>
                </td>

                <td title={row.customer_name || "-"} className="truncate border-b border-slate-100 px-3 py-2">
                  {row.customer_name || "-"}
                </td>

                <td title={row.to_warehouse_name || "-"} className="truncate border-b border-slate-100 px-3 py-2 text-right">
                  {row.to_warehouse_name || "-"}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
