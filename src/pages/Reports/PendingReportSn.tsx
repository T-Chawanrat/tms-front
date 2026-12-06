import Input from "../../components/tms/form/Input";
import Select from "../../components/tms/form/Select";
import { useEffect, useMemo, useState } from "react";
import type { GridColDef } from "@mui/x-data-grid";
import DatePicker from "../../components/tms/form/DatePicker";
import { Barcode, Search } from "lucide-react";
import { exportExcelRecords } from "../../utils/exportExcel";
import RefreshButton from "../../components/tms/button/RefreshButton";
import ExportExcelButton from "../../components/tms/button/ExportExcelButton";

import DataGrid from "../../components/tms/table/DataGrid";
import AxiosInstance from "../../services/apiClient";
import SearchableSelect from "../../components/tms/form/SearchableSelect";
import { formatReportDate } from "../../utils/dateTime";
import { formatThaiNumber } from "../../utils/textSanitizer";

type Warehouse = { warehouse_id?: number; id?: number; warehouse_name?: string; name?: string };
type Customer = { id: number; code?: string; name: string };
type DeliverySnRow = {
  idx: number;
  receive_business_id: number;
  serial_id: number;
  serial_no: string;
  receive_code?: string;
  reference_no?: string;
  payment_type_name?: string;
  receive_date?: string;
  delivery_date?: string;
  customer_name?: string;
  shipper_code?: string;
  shipper_name?: string;
  recipient_code?: string;
  recipient_name?: string;
  address?: string;
  subdistrict_name?: string;
  district_name?: string;
  province_name?: string;
  zip_code?: string;
  package_name?: string;
  width?: number;
  length?: number;
  height?: number;
  weight?: number;
  cost?: number;
  cod?: number;
  source_type?: string;
  remark?: string;
  created_name?: string;
  status_message?: string;
};

export default function PendingReportSn() {
  const [rows, setRows] = useState<DeliverySnRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [toWarehouseId, setToWarehouseId] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState("PENDING");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void AxiosInstance.get<Warehouse[]>("/warehouses")
      .then((response) => setWarehouses(Array.isArray(response.data) ? response.data : []))
      .catch(() => setWarehouses([]));
  }, []);

  useEffect(() => {
    void AxiosInstance.get<Customer[]>("/customers")
      .then((response) => setCustomers(Array.isArray(response.data) ? response.data : []))
      .catch(() => setCustomers([]));
  }, []);

  useEffect(() => {
    let active = true;
    const loadReport = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await AxiosInstance.get<{ data?: DeliverySnRow[] }>("/delivery-reports/sn", {
          params: {
            search: search || undefined,
            customer_id: customerId || undefined,
            to_warehouse_id: toWarehouseId || undefined,
            delivery_status: deliveryStatus || undefined,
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
  }, [search, customerId, toWarehouseId, deliveryStatus, dateFrom, dateTo, refreshKey]);

  const summary = useMemo(
    () => ({
      serials: rows.length,
      bills: new Set(rows.map((row) => row.receive_code)).size,
      cod: rows.reduce((sum, row) => sum + Number(row.cod || 0), 0),
    }),
    [rows],
  );
  const columns = useMemo<GridColDef<DeliverySnRow>[]>(
    () => [
      { field: "idx", headerName: "ลำดับ", width: 70, align: "center", headerAlign: "center" },
      { field: "receive_code", headerName: "เลขที่บิล", width: 220, valueGetter: (value) => value || "-" },
      { field: "serial_no", headerName: "หมายเลขกล่อง (Serial)", width: 250, valueGetter: (value) => value || "-" },
      { field: "reference_no", headerName: "Reference", width: 125, valueGetter: (value) => value || "-" },
      { field: "payment_type_name", headerName: "ประเภทการจ่าย", width: 120, valueGetter: (value) => value || "-" },
      { field: "receive_date", headerName: "วันที่บิล", width: 115, valueFormatter: (value) => formatReportDate(value) },
      { field: "delivery_date", headerName: "วันที่กำหนดส่ง", width: 125, valueFormatter: (value) => formatReportDate(value) },
      { field: "customer_name", headerName: "เจ้าของงาน", width: 100, valueGetter: (value) => value || "-" },
      { field: "shipper_code", headerName: "รหัสผู้ส่ง", width: 110, valueGetter: (value) => value || "-" },
      { field: "shipper_name", headerName: "ชื่อผู้ส่ง", width: 140, valueGetter: (value) => value || "-" },
      { field: "recipient_code", headerName: "รหัสผู้รับ", width: 110, valueGetter: (value) => value || "-" },
      { field: "recipient_name", headerName: "ชื่อผู้รับ", width: 140, valueGetter: (value) => value || "-" },
      { field: "address", headerName: "ที่อยู่", width: 220, valueGetter: (value) => value || "-" },
      { field: "subdistrict_name", headerName: "ตำบล", width: 120, valueGetter: (value) => value || "-" },
      { field: "district_name", headerName: "อำเภอ", width: 120, valueGetter: (value) => value || "-" },
      { field: "province_name", headerName: "จังหวัด", width: 120, valueGetter: (value) => value || "-" },
      { field: "zip_code", headerName: "รหัสไปรษณีย์", width: 105, valueGetter: (value) => value || "-" },
      { field: "package_name", headerName: "ประเภทสินค้า", width: 130, valueGetter: (value) => value || "-" },
      { field: "width", headerName: "กว้าง", width: 85, align: "right", headerAlign: "right", valueGetter: (value) => (value == null || value === "" ? "-" : value) },
      { field: "length", headerName: "ยาว", width: 85, align: "right", headerAlign: "right", valueGetter: (value) => (value == null || value === "" ? "-" : value) },
      { field: "height", headerName: "สูง", width: 85, align: "right", headerAlign: "right", valueGetter: (value) => (value == null || value === "" ? "-" : value) },
      {
        field: "volume",
        headerName: "ปริมาตร Q",
        width: 125,
        align: "right",
        headerAlign: "right",
        valueGetter: (_value, row) => (row.width == null || row.length == null || row.height == null ? "-" : Number(row.width) * Number(row.length) * Number(row.height)),
      },
      { field: "weight", headerName: "น้ำหนัก (kg)", width: 115, align: "right", headerAlign: "right", valueGetter: (value) => (value == null || value === "" ? "-" : value) },
      { field: "cost", headerName: "ราคา", width: 110, align: "right", headerAlign: "right", valueFormatter: (value) => (value == null || value === "" ? "-" : formatThaiNumber(value, 2)) },
      { field: "remark", headerName: "เงื่อนไขการจัดส่ง", width: 160, valueGetter: (value) => value || "-" },
      { field: "created_name", headerName: "checker", width: 120, valueGetter: (value) => value || "-" },
      { field: "status_message", headerName: "สถานะ", width: 130, valueGetter: (value) => value || "-" },
    ],
    [],
  );
  const exportExcel = () => {
    const exportRows = (
      rows.map((row) => ({
        ลำดับ: row.idx,
        เลขที่บิล: row.receive_code || "",
        "หมายเลขกล่อง (Serial)": row.serial_no,
        Reference: row.reference_no || "",
        ประเภทการจ่าย: row.payment_type_name || "",
        วันที่บิล: formatReportDate(row.receive_date),
        วันที่กำหนดส่ง: formatReportDate(row.delivery_date),
        เจ้าของงาน: row.customer_name || "",
        รหัสผู้ส่ง: row.shipper_code || "",
        ชื่อผู้ส่ง: row.shipper_name || "",
        รหัสผู้รับ: row.recipient_code || "",
        ชื่อผู้รับ: row.recipient_name || "",
        ที่อยู่: row.address || "",
        ตำบล: row.subdistrict_name || "",
        อำเภอ: row.district_name || "",
        จังหวัด: row.province_name || "",
        รหัสไปรษณีย์: row.zip_code || "",
        ประเภทสินค้า: row.package_name || "",
        กว้าง: row.width || "",
        ยาว: row.length || "",
        สูง: row.height || "",
        "ปริมาตร Q": row.width == null || row.length == null || row.height == null ? "" : Number(row.width) * Number(row.length) * Number(row.height),
        "น้ำหนัก (kg)": row.weight || "",
        ราคา: row.cost || 0,
        เงื่อนไขการจัดส่ง: row.remark || "-",
        checker: row.created_name || "",
        สถานะ: row.status_message || "",
      }))
    );
    exportExcelRecords(exportRows, "delivery-pending-report-sn.xlsx", "รายงานตาม SN");
  };

  return (
    <div className="flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
      <section className="mb-3 grid shrink-0 grid-cols-2 gap-2 lg:grid-cols-3">
        {[
          ["จำนวน SN", summary.serials],
          ["จำนวนบิล", summary.bills],
          ["COD", formatThaiNumber(summary.cod, 2)],
        ].map(([label, value]) => (
          <div key={String(label)} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
              <Barcode size={18} />
            </span>
            <span>
              <span className="block text-lg font-bold leading-none">{value}</span>
              <span className="mt-1 block text-xs font-medium text-slate-500">{label}</span>
            </span>
          </div>
        ))}
      </section>
      <section className="mb-3 shrink-0 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(160px,0.7fr)_240px_180px_150px_170px_170px_auto] lg:items-end">
          <label className="block text-xs font-medium text-slate-600">
            ค้นหา
            <span className="relative mt-1 block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
            placeholder="บิล, SN หรือ ref"
                className="!h-9 !rounded-md !pl-9"
              />
            </span>
          </label>
          <div className="block text-xs font-medium text-slate-600">
            เจ้าของงาน
            <SearchableSelect
              value={customerId}
              onChange={setCustomerId}
              placeholder="เลือกเจ้าของงาน"
              autoWidthDropdown
              className="mt-1 [&>div]:h-9"
              controlClassName="!rounded-md"
              options={[{ value: "", label: "ทุกเจ้าของงาน" }, ...customers.map((customer) => ({ value: String(customer.id), label: customer.code ? `${customer.code} - ${customer.name}` : customer.name }))]}
            />
          </div>
          <div className="block text-xs font-medium text-slate-600">
            คลังปลายทาง
            <SearchableSelect
              value={toWarehouseId}
              onChange={setToWarehouseId}
              placeholder="ทุกคลัง"
              className="mt-1 [&>div]:h-9"
              controlClassName="!rounded-md"
              options={[{ value: "", label: "ทุกคลัง" }, ...warehouses.flatMap((warehouse) => {
                const id = warehouse.warehouse_id ?? warehouse.id;
                const name = warehouse.warehouse_name ?? warehouse.name;
                return id ? [{ value: String(id), label: name || `คลัง ${id}` }] : [];
              })]}
            />
          </div>
          <label className="block text-xs font-medium text-slate-600">
            สถานะจัดส่ง
            <Select value={String(deliveryStatus)} onChange={(next) => setDeliveryStatus(next)} options={[{ value: "", label: "ทั้งหมด" }, { value: "PENDING", label: "ค้างส่ง" }, { value: "DELIVERED", label: "จัดส่งสำเร็จ" }]} className="mt-1 !h-9 !rounded-md" />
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
            getRowId={(row) => `${row.receive_business_id}-${row.serial_id}`}
            getRowClassName={(params) => (params.indexRelativeToCurrentPage % 2 === 1 ? "bg-slate-50" : "")}
            rowHoverColor="#dbeafe"
            height="100%"
          />
        )}
      </section>
    </div>
  );
}
