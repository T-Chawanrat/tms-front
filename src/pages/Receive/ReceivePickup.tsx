import RefreshButton from "../../components/tms/button/RefreshButton";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileTextIcon, X } from "lucide-react";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import DataGrid from "../../components/tms/table/DataGrid";
import DatePicker from "../../components/tms/form/DatePicker";
import Select from "../../components/tms/form/Select";
import AxiosInstance from "../../services/apiClient";
import { formatThaiDateTime } from "../../utils/dateTime";
import { formatThaiNumber } from "../../utils/textSanitizer";

type PickupJob = {
  pickup_job_id: number;
  accepted_at: string | null;
  pickup_type: "CUSTOMER" | "SHIPPER" | null;
  pickup_name: string | null;
  pickup_address: string | null;
  pickup_phone: string | null;
  pickup_subdistrict_name: string | null;
  pickup_district_name: string | null;
  pickup_province_name: string | null;
  pickup_zip_code: string | null;
  driver_name: string | null;
  truck_code: string | null;
  license_plate: string | null;
  license_plate_province: string | null;
  warehouse_name: string | null;
  route_code: string | null;
  route_name: string | null;
  assigned_count: number | string;
  loaded_count: number | string;
  received_count: number | string;
  close_datetime: string | null;
  last_received_at: string | null;
  report_status: string | null;
};
type SerialRow = { id: number; serial_no: string; serial_status: string; loaded_at: string | null; receive_date: string | null };
type Pagination = { total: number };
const initialPagination: Pagination = { total: 0 };
const initialFilters = { search: "", date_from: "", date_to: "", pickup_type: "", completion_status: "PENDING" };
const serialStatuses: Record<string, string> = {
  PENDING: "รอเข้ารับ",
  LOADED: "ยิงขึ้นรถแล้ว",
  RECEIVED: "เข้าคลังแล้ว",
  NOT_PICKED_UP: "ไม่ได้เข้ารับ",
  CANCELLED: "ยกเลิก",
};
const text = (value: unknown) => (value === null || value === undefined || value === "" ? "-" : String(value));
const pickupType = (value: string | null) => (value === "CUSTOMER" ? "เจ้าของงาน" : value === "SHIPPER" ? "ผู้ส่ง" : "-");
const reportStatuses: Record<string, { label: string; style: string }> = {
  IN_PROGRESS: { label: "กำลังเข้ารับ", style: "border-blue-200 bg-blue-50 text-blue-700" },
  PICKED_UP: { label: "รับพัสดุมาแล้ว", style: "border-amber-200 bg-amber-50 text-amber-700" },
  PARTIALLY_RECEIVED: { label: "เข้าคลังบางส่วน", style: "border-orange-200 bg-orange-50 text-orange-700" },
  RECEIVED: { label: "เข้าคลังครบแล้ว", style: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  CANCELLED: { label: "ยกเลิก", style: "border-red-200 bg-red-100 text-red-600" },
};

export default function ReceivePickup() {
  const [rows, setRows] = useState<PickupJob[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);
  const [filters, setFilters] = useState(initialFilters);
  const [applied, setApplied] = useState(initialFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [totalLoaded, setTotalLoaded] = useState(0);
  const [target, setTarget] = useState<PickupJob | null>(null);
  const [serials, setSerials] = useState<SerialRow[]>([]);
  const [serialLoading, setSerialLoading] = useState(false);
  const [serialError, setSerialError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await AxiosInstance.get<{ data: PickupJob[]; pagination: Pagination; summary: { loaded_count: number } }>("/pickup", {
        params: { page, limit, ...applied },
      });
      setRows(data.data || []);
      setPagination(data.pagination);
      setTotalLoaded(data.summary.loaded_count);
    } catch {
      setRows([]);
      setPagination(initialPagination);
      setTotalLoaded(0);
      setError("ไม่สามารถโหลดรายงานงานเข้ารับได้");
    } finally {
      setLoading(false);
    }
  }, [page, limit, applied]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!target) return;
    let active = true;
    setSerials([]);
    setSerialError("");
    setSerialLoading(true);
    AxiosInstance.get<{ data: SerialRow[] }>(`/pickup/${target.pickup_job_id}/serials`)
      .then(({ data }) => {
        if (active) setSerials(data.data || []);
      })
      .catch(() => {
        if (active) setSerialError("ไม่สามารถโหลดรายการ SN ได้");
      })
      .finally(() => {
        if (active) setSerialLoading(false);
      });
    return () => {
      active = false;
    };
  }, [target]);

  const gridRows = useMemo(() => rows.map((row, index) => ({ ...row, row_number: (page - 1) * limit + index + 1 })), [rows, page, limit]);

  const columns = useMemo<GridColDef<PickupJob>[]>(
    () => [
      { field: "row_number", headerName: "#", width: 60, align: "center", headerAlign: "center", sortable: false },
      {
        field: "report_status",
        headerName: "สถานะ",
        width: 155,
        renderCell: ({ value }) => {
          const status = reportStatuses[String(value)];
          return (
            <span className={`rounded-full border px-2 py-1 text-xs font-medium ${status?.style || "border-slate-200 bg-slate-100 text-slate-600"}`}>
              {status?.label || text(value)}
            </span>
          );
        },
      },
      { field: "accepted_at", headerName: "เวลารับงาน", width: 170, valueGetter: (value) => formatThaiDateTime(value) },
      {
        field: "pickup_name",
        headerName: "จุดรับสินค้า",
        flex: 1,
        minWidth: 190,
        valueGetter: (_value, row) => `${pickupType(row.pickup_type)} · ${text(row.pickup_name)}`,
      },
      { field: "driver_name", headerName: "คนขับ", width: 160, valueGetter: (value) => text(value) },
      { field: "truck_code", headerName: "ใบปิดบรรทุก", width: 180, valueGetter: (value) => text(value) },
      {
        field: "route_name",
        headerName: "สายรถเข้ารับ",
        width: 180,
        valueGetter: (_value, row) => [row.route_code, row.route_name].filter(Boolean).join(" - ") || "-",
      },
      {
        field: "assigned_count",
        headerName: "SN งาน / ใบรถ",
        width: 265,
        sortable: false,
        renderCell: ({ row }) => (
          <span className="text-xs text-slate-700" title="รับงานนับตามงาน ส่วนขึ้นรถและเข้าคลังนับรวมทั้งใบรถ">
            รับงาน <b>{formatThaiNumber(row.assigned_count)}</b> · ขึ้นรถ <b>{formatThaiNumber(row.loaded_count)}</b> · เข้าคลัง <b>{formatThaiNumber(row.received_count)}</b>
          </span>
        ),
      },
      {
        field: "details",
        headerName: "รายละเอียด",
        width: 110,
        align: "center",
        headerAlign: "center",
        sortable: false,
        renderCell: ({ row }) => (
          <button
            type="button"
            title="ดูรายละเอียด"
            aria-label="ดูรายละเอียด"
            onClick={(event) => {
              event.stopPropagation();
              setTarget(row);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
          >
            <FileTextIcon size={16} />
          </button>
        ),
      },
    ],
    [],
  );
  const serialColumns = useMemo<GridColDef<SerialRow>[]>(
    () => [
      {
        field: "row_number",
        headerName: "#",
        width: 60,
        align: "center",
        headerAlign: "center",
        sortable: false,
        filterable: false,
        renderCell: (params) => params.api.getRowIndexRelativeToVisibleRows(params.id) + 1,
      },
      { field: "serial_no", headerName: "SN", flex: 1, minWidth: 220 },
      { field: "serial_status", headerName: "สถานะ", width: 160, valueGetter: (value) => serialStatuses[String(value)] || text(value) },
      { field: "loaded_at", headerName: "เวลาขึ้นรถ", width: 170, valueGetter: (value) => formatThaiDateTime(value) },
      { field: "receive_date", headerName: "เวลาเข้าคลัง", width: 170, valueGetter: (value) => formatThaiDateTime(value) },
    ],
    [],
  );
  const onPagination = (model: GridPaginationModel) => {
    if (model.pageSize !== limit) {
      setLimit(model.pageSize);
      setPage(1);
    } else setPage(model.page + 1);
  };

  return (
    <div className="flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
      <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
        <h1 className="text-base font-semibold text-slate-900">รายงานรถเข้ารับพัสดุ</h1>
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs text-blue-700">
            งาน {loading ? "..." : formatThaiNumber(pagination.total)}
          </span>
          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-700">
            SN ขึ้นรถ {loading ? "..." : formatThaiNumber(totalLoaded)}
          </span>
          <RefreshButton onClick={() => void load()} loading={loading} iconSize={13} clockwise className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium disabled:opacity-60" />
        </div>
      </div>
      <form
        className="mb-3 shrink-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setApplied({ ...filters });
        }}
      >
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-[minmax(150px,1fr)_180px_180px_150px_160px_auto] xl:items-end">
          <label className="block text-xs font-medium text-slate-600">
            ค้นหา
            <input
              className="mt-1 h-9 w-full rounded-md border border-slate-300 px-3 text-sm"
              value={filters.search}
              onChange={(event) => setFilters({ ...filters, search: event.target.value })}
              placeholder="ใบรถ / คนขับ / จุดรับ"
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            วันที่รับงาน
            <span className="mt-1 block">
              <DatePicker variant="compact" value={filters.date_from} onChange={(value) => setFilters({ ...filters, date_from: value })} />
            </span>
          </label>
          <label className="block text-xs font-medium text-slate-600">
            ถึงวันที่
            <span className="mt-1 block">
              <DatePicker variant="compact" value={filters.date_to} onChange={(value) => setFilters({ ...filters, date_to: value })} />
            </span>
          </label>
          <div className="text-xs font-medium text-slate-600">
            รับจาก
            <Select
              className="!mt-1 !h-9 !rounded-md"
              value={filters.pickup_type}
              onChange={(value) => setFilters({ ...filters, pickup_type: value })}
              options={[
                { value: "", label: "ทั้งหมด" },
                { value: "CUSTOMER", label: "เจ้าของงาน" },
                { value: "SHIPPER", label: "ผู้ส่ง" },
              ]}
            />
          </div>
          <div className="text-xs font-medium text-slate-600">
            สถานะงาน
            <Select
              className="!mt-1 !h-9 !rounded-md"
              aria-label="สถานะงาน"
              value={filters.completion_status}
              onChange={(value) => setFilters({ ...filters, completion_status: value })}
              options={[
                { value: "ALL", label: "ทั้งหมด" },
                { value: "PENDING", label: "กำลังดำเนินการ" },
                { value: "COMPLETED", label: "เสร็จสิ้น" },
                { value: "CANCELLED", label: "ยกเลิก" },
              ]}
            />
          </div>
          <button type="submit" className="h-9 rounded-md bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700">
            ค้นหา
          </button>
        </div>
      </form>
      <div className="min-h-0 flex-1 overflow-hidden">
        {error ? (
          <div role="alert" className="flex h-full items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-sm text-rose-700">
            {error}
          </div>
        ) : (
          <DataGrid
            rows={gridRows}
            columns={columns}
            loading={loading}
            getRowId={(row: PickupJob) => row.pickup_job_id}
            height="100%"
            pageSize={limit}
            paginationMode="server"
            rowCount={pagination.total}
            paginationModel={{ page: page - 1, pageSize: limit }}
            onPaginationModelChange={onPagination}
            striped
            rowHoverColor="#dbeafe"
          />
        )}
      </div>
      {target && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="รายการ SN ในงานเข้ารับ"
        >
          <div className="animate-scaleIn motion-reduce:animate-none flex h-[min(78vh,680px)] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="min-w-0">
                <h2 className="break-words text-base font-bold text-slate-900">
                  {text(target.truck_code)} <span className="font-normal text-slate-400">|</span> {text(target.pickup_name)}
                </h2>
              </div>
              <button type="button" onClick={() => setTarget(null)} aria-label="ปิด" className="rounded-md p-2 text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm sm:grid-cols-2">
              <div>
                <p className="font-semibold text-slate-800">จุดรับ · {pickupType(target.pickup_type)}</p>
                <p>{text(target.pickup_name)}</p>
                <p className="text-slate-600">
                  {[
                    target.pickup_address,
                    target.pickup_subdistrict_name,
                    target.pickup_district_name,
                    target.pickup_province_name,
                    target.pickup_zip_code,
                  ]
                    .filter(Boolean)
                    .join(" ") || "-"}
                </p>
                <p className="text-slate-600">โทร {text(target.pickup_phone)}</p>
              </div>
              <div className="space-y-1 text-slate-800">
                <p>
                  <span className="font-semibold">คนขับ </span>
                  {text(target.driver_name)}
                  <span className="mx-2 text-slate-400">|</span>
                  {text(target.license_plate)}
                  {target.license_plate_province ? ` (${target.license_plate_province})` : ""}
                </p>
                <p>
                  <span className="font-semibold">ใบรถ </span>
                  {text(target.truck_code)}
                </p>
                <p>
                  <span className="font-semibold">สายรถ </span>
                  {[target.route_code, target.route_name].filter(Boolean).join(" - ") || "-"}
                  <span className="mx-2 text-slate-400">|</span>
                  <span className="font-semibold">รับมา </span>
                  {text(target.warehouse_name)}
                </p>
                <p>
                  <span className="font-semibold">ปิดบรรทุก </span>
                  {formatThaiDateTime(target.close_datetime)}
                  <span className="mx-2 text-slate-400">|</span>
                  <span className="font-semibold">เข้าคลังล่าสุด </span>
                  {formatThaiDateTime(target.last_received_at)}
                </p>
              </div>
            </div>
            <div className="min-h-0 flex-1 p-4">
              <p className="mb-2 text-sm font-semibold">
                รายการ SN · รับงาน {formatThaiNumber(target.assigned_count)} · ทั้งใบรถ: ขึ้นรถ {formatThaiNumber(target.loaded_count)} · เข้าคลัง{" "}
                {formatThaiNumber(target.received_count)}
              </p>
              {serialError ? (
                <p role="alert" className="text-sm text-red-700">
                  {serialError}
                </p>
              ) : (
                <DataGrid
                  rows={serials}
                  columns={serialColumns}
                  loading={serialLoading}
                  getRowId={(row: SerialRow) => row.id}
                  height="100%"
                  pageSize={50}
                  striped
                  rowHoverColor="#dbeafe"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
