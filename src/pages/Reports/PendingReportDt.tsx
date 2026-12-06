import Input from "../../components/tms/form/Input";
import Select from "../../components/tms/form/Select";
import { useEffect, useMemo, useState } from "react";
import type { GridColDef } from "@mui/x-data-grid";
import DatePicker from "../../components/tms/form/DatePicker";
import { Search, Truck } from "lucide-react";
import { exportExcelRecords } from "../../utils/exportExcel";
import RefreshButton from "../../components/tms/button/RefreshButton";
import ExportExcelButton from "../../components/tms/button/ExportExcelButton";

import DataGrid from "../../components/tms/table/DataGrid";
import AxiosInstance from "../../services/apiClient";
import { formatReportDateTime } from "../../utils/dateTime";
import { formatThaiNumber } from "../../utils/textSanitizer";

type DeliveryDtRow = {
  idx: number;
  truck_code: string;
  route_code?: string;
  route_name?: string;
  driver_type?: string;
  driver_name?: string;
  user_truck_id?: number;
  username?: string;
  license_plate?: string;
  license_plate_province?: string;
  total_sn?: number;
  delivered_sn?: number;
  returned_sn?: number;
  pending_sn?: number;
  created_date?: string;
};

const getDriverTypeLabel = (driverType?: string) => {
  if (driverType === "EMPLOYEE") return "รถประจำ";
  if (driverType === "CONTRACTOR") return "รถเสริม";
  return driverType || "-";
};

export default function PendingReportDt() {
  const [rows, setRows] = useState<DeliveryDtRow[]>([]);
  const [search, setSearch] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState("PENDING");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadReport = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await AxiosInstance.get<{ data?: DeliveryDtRow[] }>("/delivery-reports/dt", {
          params: {
            search: search || undefined,
            delivery_status: deliveryStatus,
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
          },
        });
        if (active) setRows(Array.isArray(response.data.data) ? response.data.data.map((row, index) => ({ ...row, idx: index + 1 })) : []);
      } catch (requestError) {
        const message = requestError as { response?: { data?: { message?: string } }; message?: string };
        if (active) setError(message.response?.data?.message || message.message || "ไม่สามารถโหลดรายงานงานค้างส่งได้");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadReport();
    return () => {
      active = false;
    };
  }, [search, deliveryStatus, dateFrom, dateTo, refreshKey]);

  const summary = useMemo(
    () => ({
      trucks: rows.length,
      serials: rows.reduce((sum, row) => sum + Number(row.total_sn || 0), 0),
      delivered: rows.reduce((sum, row) => sum + Number(row.delivered_sn || 0), 0),
      returned: rows.reduce((sum, row) => sum + Number(row.returned_sn || 0), 0),
      pending: rows.reduce(
        (sum, row) =>
          sum +
          Number(
            row.pending_sn ?? Math.max(Number(row.total_sn || 0) - Number(row.delivered_sn || 0) - Number(row.returned_sn || 0), 0),
          ),
        0,
      ),
    }),
    [rows],
  );

  const columns = useMemo<GridColDef<DeliveryDtRow>[]>(
    () => [
      { field: "idx", headerName: "ลำดับ", width: 60, align: "center", headerAlign: "center" },
      { field: "truck_code", headerName: "เลขใบรถกระจาย", width: 155, valueGetter: (value) => value || "-" },
      {
        field: "route_name",
        headerName: "สายรถ",
        minWidth: 180,
        flex: 1,
        valueGetter: (_value, row) => [row.route_code, row.route_name].filter(Boolean).join(" - ") || "-",
      },
      { field: "driver_type", headerName: "ประเภทคนขับ", width: 115, valueGetter: (value) => getDriverTypeLabel(value) },
      { field: "driver_name", headerName: "คนขับ", minWidth: 180, flex: 1, valueGetter: (value) => value || "-" },
      {
        field: "license_plate",
        headerName: "ทะเบียนรถ",
        width: 180,
        valueGetter: (_value, row) => [row.license_plate, row.license_plate_province].filter(Boolean).join(" ") || "-",
      },
      { field: "username", headerName: "Username", width: 145, valueGetter: (value) => value || "-" },
      {
        field: "total_sn",
        headerName: "ทั้งหมด",
        width: 85,
        align: "right",
        headerAlign: "right",
        valueGetter: (value) => (value == null ? "-" : formatThaiNumber(value)),
      },
      { field: "delivered_sn", headerName: "ส่งสำเร็จ", width: 95, align: "right", headerAlign: "right", valueGetter: (value) => formatThaiNumber(value || 0) },
      { field: "returned_sn", headerName: "คืนคลัง", width: 85, align: "right", headerAlign: "right", valueGetter: (value) => formatThaiNumber(value || 0) },
      {
        field: "pending_sn",
        headerName: "ค้างส่ง",
        width: 85,
        align: "right",
        headerAlign: "right",
        valueGetter: (_value, row) =>
          formatThaiNumber(row.pending_sn ?? Math.max(Number(row.total_sn || 0) - Number(row.delivered_sn || 0) - Number(row.returned_sn || 0), 0)),
      },
      { field: "created_date", headerName: "วันที่สร้าง", width: 155, valueFormatter: (value) => formatReportDateTime(value) },
    ],
    [],
  );

  const exportExcel = () => {
    const exportRows = (
      rows.map((row) => ({
        ลำดับ: row.idx,
        เลขใบรถกระจาย: row.truck_code,
        สายรถ: [row.route_code, row.route_name].filter(Boolean).join(" - "),
        ประเภทคนขับ: getDriverTypeLabel(row.driver_type),
        คนขับ: row.driver_name || "",
        ทะเบียนรถ: [row.license_plate, row.license_plate_province].filter(Boolean).join(" "),
        Username: row.username || "",
        "จำนวน SN ทั้งหมด": row.total_sn || 0,
        "ส่งสำเร็จ": row.delivered_sn || 0,
        "คืนคลัง": row.returned_sn || 0,
        "ค้างส่ง": row.pending_sn ?? Math.max(Number(row.total_sn || 0) - Number(row.delivered_sn || 0) - Number(row.returned_sn || 0), 0),
        วันที่สร้าง: formatReportDateTime(row.created_date),
      }))
    );
    exportExcelRecords(exportRows, "delivery-pending-report-dt.xlsx", "รายงานตาม DT");
  };

  return (
    <div className="flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
      <section className="mb-3 grid shrink-0 grid-cols-2 gap-2 lg:grid-cols-5">
        {[
          ["ใบรถกระจาย", summary.trucks],
          ["จำนวน SN", summary.serials],
          ["ส่งสำเร็จ", summary.delivered],
          ["คืนคลัง", summary.returned],
          ["SN ค้างส่ง", summary.pending],
        ].map(([label, value]) => (
          <div key={String(label)} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <Truck size={18} />
            </span>
            <span>
              <span className="block text-lg font-bold leading-none">{formatThaiNumber(Number(value))}</span>
              <span className="mt-1 block text-xs font-medium text-slate-500">{label}</span>
            </span>
          </div>
        ))}
      </section>

      <section className="mb-3 shrink-0 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(160px,0.7fr)_150px_170px_170px_auto] lg:items-end">
          <label className="block text-xs font-medium text-slate-600">
            ค้นหา
            <span className="relative mt-1 block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="DT, คนขับ, Username หรือทะเบียนรถ"
                className="!h-9 !rounded-md !pl-9"
              />
            </span>
          </label>
          <label className="block text-xs font-medium text-slate-600">
            สถานะจัดส่ง
            <Select value={String(deliveryStatus)} onChange={(next) => setDeliveryStatus(next)} options={[{ value: "ALL", label: "ทั้งหมด" }, { value: "PENDING", label: "ค้างส่ง" }, { value: "DELIVERED", label: "สำเร็จ / คืนคลัง" }]} className="mt-1 !h-9 !rounded-md" />
          </label>
          <div className="text-xs font-medium text-slate-600">
            <div className="flex justify-between"><span>วันที่จัดส่ง ตั้งแต่</span>{dateFrom && <button type="button" onClick={() => setDateFrom("")} className="text-slate-500 hover:text-slate-700">ล้าง</button>}</div>
            <div className="mt-1 [&_.MuiOutlinedInput-root]:!rounded-md [&_fieldset]:!rounded-md">
              <DatePicker variant="compact" value={dateFrom} onChange={setDateFrom} placeholder="วันที่จัดส่ง ตั้งแต่" />
            </div>
          </div>
          <div className="text-xs font-medium text-slate-600">
            <div className="flex justify-between"><span>ถึงวันที่</span>{dateTo && <button type="button" onClick={() => setDateTo("")} className="text-slate-500 hover:text-slate-700">ล้าง</button>}</div>
            <div className="mt-1 [&_.MuiOutlinedInput-root]:!rounded-md [&_fieldset]:!rounded-md">
              <DatePicker variant="compact" value={dateTo} onChange={setDateTo} placeholder="ถึงวันที่" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <RefreshButton onClick={() => setRefreshKey((value) => value + 1)} iconSize={15} className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50" />
            <ExportExcelButton onClick={exportExcel} iconSize={15} className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-100" />
          </div>
        </div>
      </section>

      <section className="min-h-0 flex-1 overflow-hidden">
        {error ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-4 text-sm text-rose-700">
            {error}
          </div>
        ) : loading ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-slate-200 bg-white text-sm text-slate-400">
            กำลังโหลดรายงาน...
          </div>
        ) : (
          <DataGrid
            rows={rows}
            columns={columns}
            getRowId={(row) => row.truck_code}
            getRowClassName={(params) => (params.indexRelativeToCurrentPage % 2 === 1 ? "bg-slate-50" : "")}
            rowHoverColor="#dbeafe"
            height="100%"
          />
        )}
      </section>
    </div>
  );
}
