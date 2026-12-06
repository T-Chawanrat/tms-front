import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Truck } from "lucide-react";
import TablePagination from "@mui/material/TablePagination";
import { exportExcelRecords } from "../../utils/exportExcel";
import RefreshButton from "../../components/tms/button/RefreshButton";
import ExportExcelButton from "../../components/tms/button/ExportExcelButton";

import AxiosInstance from "../../services/apiClient";
import ResizableColumns from "../../components/tms/table/ResizableColumns";
import { formatThaiNumber } from "../../utils/textSanitizer";
import { formatThaiDateTime } from "../../utils/dateTime";

type ProductTruckRow = {
  receive_code?: string | null;
  customer_id?: number | null;
  customer_name?: string | null;
  pickup_name?: string | null;
  product_truck_id: number;
  serial_id: string;
  serial_no: string;
  created_by: number | null;
  user_truck_id: number | null;
  truck_id: number | null;
  product_status: string | null;
  resend_date: string | null;
  truck_load_id: number;
  created_date: string | null;
  truck_code: string | null;
  truck_create_date: string | null;
  driver_type: "EMPLOYEE" | "CONTRACTOR" | null;
  truck_status: string | null;
  warehouse_id: number | null;
  to_warehouse_id: number | null;
  route_code: string | null;
  route_name: string | null;
  is_close: "Y" | "N" | null;
  is_go: "Y" | "N" | null;
  driver_name: string | null;
  driver_username: string | null;
  license_plate: string | null;
  license_plate_province: string | null;
  vehicle_model: string | null;
  warehouse_name: string | null;
  to_warehouse_name: string | null;
  created_name: string | null;
};

type ProductTruckResponse = {
  success?: boolean;
  message?: string;
  data?: ProductTruckRow[];
  summary?: {
    total_items?: number;
  };
};

type AxiosLikeError = {
  response?: { data?: { message?: string } };
  message?: string;
};

type TruckScope = "INBOUND" | "TRANSFER" | "DELIVERY" | "PICKUP";

const truckScopeTabs: { value: TruckScope; label: string }[] = [
  { value: "INBOUND", label: "รถขนย้ายขาเข้า" },
  { value: "TRANSFER", label: "รถขนย้ายขาออก" },
  { value: "DELIVERY", label: "รถกระจาย" },
  { value: "PICKUP", label: "รถรับจากลูกค้า" },
];

const getErrorMessage = (error: unknown) => {
  if (typeof error !== "object" || error === null) return "ไม่สามารถโหลดสินค้าบนรถได้";

  const axiosError = error as AxiosLikeError;
  return axiosError.response?.data?.message || axiosError.message || "ไม่สามารถโหลดสินค้าบนรถได้";
};

const getDriverTypeLabel = (driverType: ProductTruckRow["driver_type"]) => {
  const normalizedType = String(driverType || "")
    .trim()
    .toUpperCase();
  if (normalizedType === "EMPLOYEE") return "รถปกติ";
  if (normalizedType === "CONTRACTOR") return "รถเสริม";
  return driverType || "-";
};

export default function ProductTruck() {
  const [rows, setRows] = useState<ProductTruckRow[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [truckScope, setTruckScope] = useState<TruckScope>("INBOUND");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(100);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchTerm = search.trim();
  const requestedSearch = searchTerm.length >= 3 ? searchTerm : "";
  const searchPending = requestedSearch !== debouncedSearch;
  const showRoute = truckScope === "DELIVERY";
  const showPickup = truckScope === "PICKUP";
  const showTruckCode = truckScope === "INBOUND" || truckScope === "PICKUP";
  const showDestinationWarehouse = truckScope !== "DELIVERY" && truckScope !== "PICKUP";
  const tableHeaders = useMemo(
    () => [
      "#",
      ...(showTruckCode ? ["ใบปิดบรรทุก"] : []),
      "เลขที่บิล",
      "SN",
      ...(!showPickup ? ["เจ้าของงาน"] : []),
      ...(showPickup ? ["จุดรับสินค้า"] : []),
      "Username",
      "ชื่อคนขับรถ",
      "ทะเบียนรถ",
      "ประเภทรถ",
      ...(showRoute ? ["สายรถ"] : []),
      showPickup ? "รับมาเข้าคลัง" : "คลังต้นทาง",
      ...(showDestinationWarehouse ? ["คลังปลายทาง"] : []),
      "วันที่ขึ้นรถ",
    ],
    [showDestinationWarehouse, showRoute, showTruckCode, showPickup],
  );
  const tableDefaultWidths = useMemo(
    () =>
      Object.fromEntries(
        [
          56,
          ...(showTruckCode ? [180] : []),
          210,
          250,
          ...(!showPickup ? [250] : []),
          ...(showPickup ? [220] : []),
          130,
          190,
          250,
          120,
          ...(showRoute ? [190] : []),
          190,
          ...(showDestinationWarehouse ? [190] : []),
          165,
        ].map((width, index) => [index, width]),
      ),
    [showDestinationWarehouse, showRoute, showTruckCode, showPickup],
  );
  const tableMinWidths = useMemo(
    () =>
      Object.fromEntries(
        [
          56,
          ...(showTruckCode ? [150] : []),
          150,
          180,
          ...(!showPickup ? [160] : []),
          ...(showPickup ? [150] : []),
          100,
          140,
          170,
          100,
          ...(showRoute ? [150] : []),
          150,
          ...(showDestinationWarehouse ? [150] : []),
          140,
        ].map((width, index) => [index, width]),
      ),
    [showDestinationWarehouse, showRoute, showTruckCode, showPickup],
  );

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await AxiosInstance.get<ProductTruckResponse>("/product-trucks", {
        params: {
          page: page + 1,
          limit: rowsPerPage,
          search: debouncedSearch || undefined,
          scope: truckScope,
        },
      });
      setRows(Array.isArray(response.data?.data) ? response.data.data : []);
      setTotalItems(Number(response.data?.summary?.total_items || 0));
    } catch (loadError) {
      setRows([]);
      setTotalItems(0);
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, rowsPerPage, truckScope]);

  useEffect(() => {
    if (searchPending) return;
    void loadProducts();
  }, [loadProducts, searchPending]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(requestedSearch), 300);
    return () => window.clearTimeout(timer);
  }, [requestedSearch]);

  useEffect(() => {
    const lastPage = Math.max(Math.ceil(totalItems / rowsPerPage) - 1, 0);
    if (page > lastPage) setPage(lastPage);
  }, [totalItems, page, rowsPerPage]);

  const exportExcel = async () => {
    if (!totalItems) return;

    try {
      const response = await AxiosInstance.get<ProductTruckResponse>("/product-trucks", {
        params: {
          search: search.trim() || undefined,
          scope: truckScope,
          export: 1,
        },
      });
      const exportRows = (response.data?.data || []).map((row) => ({
        ...(showTruckCode ? { ใบปิดบรรทุก: row.truck_code || "" } : {}),
        เลขที่บิล: row.receive_code || "",
        "SN": row.serial_no,
        ...(!showPickup ? { เจ้าของงาน: row.customer_name || "" } : {}),
        ...(showPickup ? { จุดรับสินค้า: row.pickup_name || "" } : {}),
        Username: row.driver_username || "",
        ชื่อคนขับรถ: row.driver_name || "",
        ทะเบียนรถ: [row.vehicle_model ? `(${row.vehicle_model})` : "", row.license_plate, row.license_plate_province].filter(Boolean).join(" "),
        ประเภทรถ: getDriverTypeLabel(row.driver_type),
        ...(showRoute ? { สายรถ: [row.route_code, row.route_name].filter(Boolean).join(" - ") } : {}),
        ...(showPickup ? { รับมาเข้าคลัง: row.warehouse_name || "" } : { "DC ต้นทาง": row.warehouse_name || "" }),
        ...(showDestinationWarehouse ? { "DC ปลายทาง": row.to_warehouse_name || "" } : {}),
        วันที่ขึ้นรถ: formatThaiDateTime(row.created_date),
      }));

      if (!exportRows.length) return;

      const dateText = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      exportExcelRecords(exportRows, `สินค้าบนรถ_${dateText}.xlsx`, "สินค้าบนรถ");
    } catch (exportError) {
      setError(getErrorMessage(exportError));
    }
  };

  return (
    <div className="flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
      <section className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Truck size={18} className="text-blue-600" />
            สินค้าบนรถ
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-500">ตรวจสอบ Serial No ที่อยู่บนรถ</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-md border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs text-blue-700">
            ทั้งหมด <span className="font-bold">{formatThaiNumber(totalItems)}</span> ชิ้น
          </div>
          <ExportExcelButton
            onClick={() => void exportExcel()}
            disabled={loading || totalItems === 0}
            iconSize={13}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          />
          <RefreshButton
            onClick={() => void loadProducts()}
            loading={loading}
            iconSize={13}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
      </section>

      <section className="mb-2 shrink-0 rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full gap-1 overflow-x-auto sm:w-auto">
            {truckScopeTabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setTruckScope(tab.value);
                  setPage(0);
                }}
                className={`h-8 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition ${truckScope === tab.value ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative w-full max-w-2xl">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder="ค้นหา Serial No, เลขใบรถ, ลูกค้า, สายรถ, คนขับ หรือทะเบียนรถ"
              className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>
      </section>

      {error && <div className="mb-2 shrink-0 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[1740px] table-fixed border-collapse text-left text-xs">
            <ResizableColumns
              headers={tableHeaders}
              pageKey={`product-truck-${truckScope}`}
              defaultWidths={tableDefaultWidths}
              minWidths={tableMinWidths}
              headerClassName="sticky top-0 z-0 bg-slate-100 text-[11px] font-semibold uppercase tracking-wide text-slate-600"
              headerCellClassName="relative sticky top-0 z-0 border-b border-slate-200 bg-slate-100 px-3 py-2 select-none"
            />
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={tableHeaders.length} className="px-3 py-12 text-center text-sm text-slate-500">
                    กำลังโหลดข้อมูล...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={tableHeaders.length} className="px-3 py-12 text-center text-sm text-slate-500">
                    ไม่พบสินค้าบนรถ
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.product_truck_id} className={index % 2 === 0 ? "bg-white hover:bg-blue-100" : "bg-slate-50 hover:bg-blue-100"}>
                    <td className="border-b border-slate-100 px-3 py-2 text-center font-semibold text-slate-500">
                      {formatThaiNumber(page * rowsPerPage + index + 1)}
                    </td>
                    {showTruckCode && <td className="border-b border-slate-100 px-3 py-2 font-medium text-slate-700">{row.truck_code || "-"}</td>}
                    <td className="border-b border-slate-100 px-3 py-2 text-slate-700">{row.receive_code || ""}</td>
                    <td className="border-b border-slate-100 px-3 py-2 font-mono font-semibold text-blue-700">{row.serial_no || "-"}</td>
                    {!showPickup && <td className="truncate border-b border-slate-100 px-3 py-2 text-slate-700" title={row.customer_name || ""}>{row.customer_name || ""}</td>}
                    {showPickup && (
                      <td className="truncate border-b border-slate-100 px-3 py-2 text-slate-700" title={row.pickup_name || ""}>
                        {row.pickup_name || "-"}
                      </td>
                    )}
                    <td className="border-b border-slate-100 px-3 py-2 text-slate-700">{row.driver_username || ""}</td>
                    <td className="truncate border-b border-slate-100 px-3 py-2 text-slate-700" title={row.driver_name || ""}>
                      {row.driver_name || ""}
                    </td>
                    <td className="truncate border-b border-slate-100 px-3 py-2 text-slate-700">
                      {[row.vehicle_model ? `(${row.vehicle_model})` : "", row.license_plate, row.license_plate_province].filter(Boolean).join(" ")}
                    </td>
                    <td className="border-b border-slate-100 px-3 py-2 text-slate-700">{getDriverTypeLabel(row.driver_type)}</td>
                    {showRoute && (
                      <td
                        className="truncate border-b border-slate-100 px-3 py-2 text-slate-700"
                        title={[row.route_code, row.route_name].filter(Boolean).join(" - ")}
                      >
                        {[row.route_code, row.route_name].filter(Boolean).join(" - ")}
                      </td>
                    )}
                    <td className="truncate border-b border-slate-100 px-3 py-2 text-slate-700" title={row.warehouse_name || ""}>
                      {row.warehouse_name || ""}
                    </td>
                    {showDestinationWarehouse && (
                      <td className="truncate border-b border-slate-100 px-3 py-2 text-slate-700" title={row.to_warehouse_name || ""}>
                        {row.to_warehouse_name || ""}
                      </td>
                    )}
                    <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2 text-slate-600">{formatThaiDateTime(row.created_date)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="shrink-0 border-t border-slate-200 bg-white">
          <TablePagination
            component="div"
            count={totalItems}
            page={page}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[10, 25, 50, 100]}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
            labelRowsPerPage="Rows per page:"
            disabled={loading}
            sx={{
              color: "#475569",
              "& .MuiTablePagination-toolbar": { minHeight: 52 },
              "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": { margin: 0, fontSize: 13 },
            }}
          />
        </div>
      </section>
    </div>
  );
}
