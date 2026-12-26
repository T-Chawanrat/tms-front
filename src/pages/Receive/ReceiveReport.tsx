import Input from "../../components/tms/form/Input";
import RefreshButton from "../../components/tms/button/RefreshButton";
import { useEffect, useMemo, useState } from "react";
import { Ban, Lock, Pencil, Printer, QrCode, Search, X } from "lucide-react";
import EditReceiveModal from "./EditReceiveModal";
import { showErrorToast, showSuccessToast } from "../../utils/toast";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import { useNavigate } from "react-router-dom";
import AxiosInstance from "../../services/apiClient";
import { useAuth } from "../../context/AuthContext";
import CancelReceiveModal from "./CancelReceiveModal";
import DatePicker from "../../components/tms/form/DatePicker";
import SearchableSelect from "../../components/tms/form/SearchableSelect";
import DataGrid from "../../components/tms/table/DataGrid";
import ResizableColumns from "../../components/tms/table/ResizableColumns";
import type { Filters, Option, Pagination, ReceiveReportRow, ReceiveReportSummary, ReceiveSerialRow } from "../../types/receiveReport";
import {
  buildReceiveReportQueryParams,
  defaultReceiveReportFilters,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  getReturnedText,
  getText,
  receiveSerialHeaders,
  receiveSerialMinWidths,
} from "../../utils/receiveReport";

const formatOptionalNumber = (value: number | string | null | undefined, digits = 0) =>
  value === null || value === undefined || value === "" ? "-" : formatNumber(value, digits);

const formatOptionalMoney = (value: number | string | null | undefined) =>
  value === null || value === undefined || value === "" ? "-" : formatMoney(value);

export default function ReceiveReport() {
  const navigate = useNavigate();
  const { permissions, isSuperAdmin } = useAuth();
  const canCancel = isSuperAdmin || permissions.includes("RECEIVE_CANCEL");
  const canEdit = isSuperAdmin || permissions.includes("RECEIVE_EDIT");
  const [editTarget, setEditTarget] = useState<ReceiveReportRow | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ReceiveReportRow | null>(null);
  const [rows, setRows] = useState<ReceiveReportRow[]>([]);
  const [summary, setSummary] = useState<ReceiveReportSummary | null>(null);

  const [customers, setCustomers] = useState<Option[]>([]);
  const [warehousesTo, setWarehousesTo] = useState<Option[]>([]);

  const [filters, setFilters] = useState<Filters>(defaultReceiveReportFilters);
  const [appliedFilters, setAppliedFilters] = useState<Filters>(defaultReceiveReportFilters);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);

  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 100,
    total: 0,
    totalPages: 1,
  });

  const [serialMap, setSerialMap] = useState<Record<string, ReceiveSerialRow[]>>({});
  const [serialLoadingMap, setSerialLoadingMap] = useState<Record<string, boolean>>({});
  const [serialDetailTarget, setSerialDetailTarget] = useState<(ReceiveReportRow & { _gridId: string }) | null>(null);

  const [loading, setLoading] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [filterLoading, setFilterLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const summaryTotal = summary?.total || null;
  const summaryDaily = summary?.daily || [];

  const reportGridRows = useMemo(
    () =>
      rows.map((row, index) => ({
        ...row,
        _gridId: `${row.receive_business_id || row.receive_code || "receive"}-${index}`,
        row_number: index + 1,
      })),
    [rows],
  );

  const reportColumns = useMemo<GridColDef[]>(
    () => [
      { field: "row_number", headerName: "#", width: 60, minWidth: 60, align: "center", headerAlign: "center" },
      {
        field: "print",
        headerName: "พิมพ์",
        width: 116,
        minWidth: 116,
        sortable: false,
        filterable: false,
        align: "center",
        headerAlign: "center",
        renderCell: ({ row }) => (
          <div className="flex h-full items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                if (!row.receive_business_id) return;
                navigate(`/receive-report-print/${row.receive_business_id}`);
              }}
              disabled={!row.receive_business_id}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
              title="พิมพ์บิลส่งของ"
            >
              <Printer size={16} />
            </button>

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                if (!row.receive_code) return;
                navigate(`/label-print?receive_code=${encodeURIComponent(String(row.receive_code))}`);
              }}
              disabled={!row.receive_code}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
              title="พิมพ์สติกเกอร์ทั้งบิล"
            >
              <QrCode size={16} />
            </button>
          </div>
        ),
      },
      {
        field: "receive_code",
        headerName: "เลขที่บิล",
        width: 295,
        minWidth: 240,
        renderCell: ({ row }) => (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setSerialDetailTarget(row as ReceiveReportRow & { _gridId: string });
            }}
            className="inline-flex max-w-full items-center gap-2 font-semibold text-blue-700 hover:text-blue-900"
            title="กดเพื่อดูรายการ SN"
          >
            <span className="truncate hover:underline">{getText(row.receive_code)}</span>
            {row.is_deleted === "Y" && (
              <span className="shrink-0 rounded-md border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                ยกเลิก
              </span>
            )}
          </button>
        ),
      },
      { field: "reference_no", headerName: "REFERENCE", width: 180, minWidth: 170, valueGetter: (value) => getText(value) },
      {
        field: "receive_date",
        headerName: "วันที่สร้าง",
        width: 165,
        minWidth: 155,
        renderCell: (params) => formatDateTime(params.row.receive_date),
      },
      {
        field: "delivery_date",
        headerName: "วันที่ส่ง",
        width: 140,
        minWidth: 130,
        renderCell: (params) => formatDate(params.row.delivery_date),
      },
      {
        field: "total_serial",
        headerName: "SN",
        width: 100,
        minWidth: 90,
        align: "right",
        headerAlign: "right",
        renderCell: (params) => formatOptionalNumber(params.row.total_serial),
      },
      {
        field: "total_cost",
        headerName: "ราคา",
        width: 115,
        minWidth: 105,
        align: "right",
        headerAlign: "right",
        renderCell: (params) => formatOptionalMoney(params.row.total_cost),
      },
      {
        field: "total_cod",
        headerName: "COD",
        width: 115,
        minWidth: 105,
        align: "right",
        headerAlign: "right",
        renderCell: (params) => formatOptionalMoney(params.row.total_cod),
      },
      { field: "customer_name", headerName: "เจ้าของงาน", width: 200, minWidth: 180, valueGetter: (value) => getText(value) },
      { field: "from_warehouse_name", headerName: "คลังต้นทาง", width: 190, minWidth: 175, valueGetter: (value) => getText(value) },
      { field: "to_warehouse_name", headerName: "คลังปลายทาง", width: 190, minWidth: 175, valueGetter: (value) => getText(value) },
      { field: "shipper_name", headerName: "ผู้ส่ง", width: 180, minWidth: 165, valueGetter: (value) => getText(value) },
      { field: "recipient_name", headerName: "ผู้รับ", width: 200, minWidth: 180, valueGetter: (value) => getText(value) },
      { field: "tel", headerName: "เบอร์โทร", width: 140, minWidth: 130, valueGetter: (value) => getText(value) },
      { field: "province_name", headerName: "จังหวัด", width: 150, minWidth: 140, valueGetter: (value) => getText(value) },
      ...(canEdit ? [{
        field: "edit", headerName: "แก้ไขบิล", width: 90, align: "center", headerAlign: "center",
        sortable: false, filterable: false,
        renderCell: ({ row }) => row.edit_lock !== null ? (
          <span title={row.edit_lock || "กรุณารีเฟรชรายการ"} className="inline-flex p-2 text-slate-400"><Lock size={16} /></span>
        ) : (
          <button type="button" aria-label={`แก้ไขบิล ${row.receive_code}`} title="แก้ไขบิล"
            onClick={event => { event.stopPropagation(); setEditTarget(row); }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100">
            <Pencil size={16} />
          </button>
        ),
      } satisfies GridColDef] : []),
      ...(canCancel ? [{
        field: "cancel",
        headerName: "ยกเลิกบิล",
        width: 100,
        sortable: false,
        filterable: false,
        align: "center",
        headerAlign: "center",
        renderCell: ({ row }) => {
          if (row.is_deleted === "Y" || !row.receive_business_id || !row.receive_code) return null;
          return (
            <button
              type="button"
              title="ยกเลิกบิล"
              aria-label={`ยกเลิกบิล ${row.receive_code}`}
              onClick={(event) => {
                event.stopPropagation();
                setCancelTarget(row);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
            >
              <Ban size={16} />
            </button>
          );
        },
      } satisfies GridColDef] : []),
    ],
    [canCancel, canEdit, navigate],
  );

  const updateFilter = (name: keyof Filters, value: string) => {
    setFilters((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const fetchReceiveSerials = async (row: ReceiveReportRow, rowKey: string) => {
    if (serialMap[rowKey]) return;

    if (Array.isArray(row.serials)) {
      setSerialMap((prev) => ({
        ...prev,
        [rowKey]: row.serials || [],
      }));
      return;
    }

    if (!row.receive_business_id) return;

    try {
      setSerialLoadingMap((prev) => ({
        ...prev,
        [rowKey]: true,
      }));

      const res = await AxiosInstance.get(`/receive-report/${row.receive_business_id}/serials`);

      setSerialMap((prev) => ({
        ...prev,
        [rowKey]: res.data?.data || [],
      }));
    } catch (err) {
      console.error("fetch receive serials error:", err);

      setSerialMap((prev) => ({
        ...prev,
        [rowKey]: [],
      }));
    } finally {
      setSerialLoadingMap((prev) => ({
        ...prev,
        [rowKey]: false,
      }));
    }
  };

  useEffect(() => {
    if (!serialDetailTarget) return;
    void fetchReceiveSerials(serialDetailTarget, serialDetailTarget._gridId);
  }, [serialDetailTarget]);

  const fetchFilterOptions = async () => {
    try {
      setFilterLoading(true);

      const [customersRes, warehousesRes] = await Promise.all([AxiosInstance.get("/customers"), AxiosInstance.get("/warehouses")]);

      setCustomers(customersRes.data || []);
      setWarehousesTo(warehousesRes.data || []);
    } catch (err) {
      console.error("fetch filter options error:", err);
      setCustomers([]);
      setWarehousesTo([]);
    } finally {
      setFilterLoading(false);
    }
  };

  const fetchReport = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = buildReceiveReportQueryParams(appliedFilters, page, limit);
      if (canEdit) params.set("edit_locks", "1");
      const res = await AxiosInstance.get(`/receive-report?${params.toString()}`);

      const nextRows: ReceiveReportRow[] = res.data?.data || [];

      setRows(nextRows);
      setSerialMap({});
      setSerialLoadingMap({});

      setPagination(
        res.data?.pagination || {
          page,
          limit,
          total: 0,
          totalPages: 1,
        },
      );
    } catch (err) {
      console.error("fetch receive report error:", err);
      setRows([]);
      setError("โหลดข้อมูล Receive Report ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async () => {
    try {
      setSummaryLoading(true);

      const params = buildReceiveReportQueryParams(appliedFilters, 1, limit);
      params.delete("page");
      params.delete("limit");

      const res = await AxiosInstance.get(`/receive-report/summary?${params.toString()}`);

      setSummary(res.data?.data || null);
    } catch (err) {
      console.error("fetch receive report summary error:", err);
      setSummary(null);
    } finally {
      setSummaryLoading(false);
    }
  };

  const resetExpandedData = () => {
    setSerialMap({});
    setSerialLoadingMap({});
  };

  const handleSearch = () => {
    if (filters.receive_date_to && filters.receive_date_from > filters.receive_date_to) {
      showErrorToast("วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด");
      return;
    }
    setPage(1);
    resetExpandedData();
    setAppliedFilters(filters);
  };

  const handleRefresh = () => {
    resetExpandedData();
    fetchReport();
    fetchSummary();
  };

  const handleLimitChange = (value: string) => {
    setLimit(Number(value));
    setPage(1);
    resetExpandedData();
  };

  const handleGridPaginationChange = (model: GridPaginationModel) => {
    if (model.pageSize !== limit) {
      handleLimitChange(String(model.pageSize));
      return;
    }

    setPage(model.page + 1);
    resetExpandedData();
  };

  useEffect(() => {
    fetchFilterOptions();
  }, []);

  useEffect(() => {
    fetchReport();
    fetchSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedFilters, page, limit, canEdit]);

  return (
    <div className="flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
      {canEdit && editTarget && (
        <EditReceiveModal bill={editTarget} onClose={() => setEditTarget(null)}
          onSaved={() => { setEditTarget(null); showSuccessToast("แก้ไขบิลเรียบร้อยแล้ว"); handleRefresh(); }} />
      )}
      {canCancel && cancelTarget && (
        <CancelReceiveModal
          bill={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onCancelled={() => {
            setCancelTarget(null);
            void fetchReport();
          }}
        />
      )}
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-slate-900">รายการบิล</h1>
        </div>

        <RefreshButton
          onClick={handleRefresh}
          disabled={loading || summaryLoading}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
         iconSize={13} loading={loading || summaryLoading} />
      </div>

      <div className="mb-3 shrink-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid grid-cols-1 items-center gap-2 md:grid-cols-2 xl:grid-cols-[155px_auto_155px_minmax(160px,1fr)_1.7fr_.7fr_auto]">
          <div className="h-10" title="วันที่สร้างบิลเริ่มต้น">
            <DatePicker
              variant="form"
              value={filters.receive_date_from}
              onChange={(value) => updateFilter("receive_date_from", value)}
              placeholder="วันที่เริ่มต้น"
            />
          </div>

          <span className="hidden text-xs text-slate-500 xl:block">ถึง</span>
          <div className="h-10" title="วันที่สร้างบิลสิ้นสุด">
            <DatePicker variant="form" value={filters.receive_date_to} minDate={filters.receive_date_from || null}
              onChange={value => updateFilter("receive_date_to", value)} placeholder="วันที่สิ้นสุด" />
          </div>
          <FilterInput value={filters.receive_code} onChange={(value) => updateFilter("receive_code", value)} placeholder="DO / SN / Reference" />

          <FilterDropdown
            value={filters.customer_id}
            options={customers}
            onChange={(value) => updateFilter("customer_id", value)}
            placeholder={filterLoading ? "กำลังโหลดเจ้าของงาน..." : "เจ้าของงานทั้งหมด"}
            showCode
          />

          <FilterDropdown
            value={filters.to_warehouse_id}
            options={warehousesTo}
            onChange={(value) => updateFilter("to_warehouse_id", value)}
            placeholder={filterLoading ? "กำลังโหลดคลังปลายทาง..." : "คลังปลายทางทั้งหมด"}
            showCode
          />

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSearch}
              disabled={loading}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
            >
              <Search size={13} />
              ค้นหา
            </button>

          </div>
        </div>
      </div>

      <div className="mb-3 grid shrink-0 grid-cols-2 gap-2 md:grid-cols-4">
        <SummaryCard label="บิล" value={summaryLoading ? "..." : formatOptionalNumber(summaryTotal?.total_receive)} accent />
        <SummaryCard label="SN" value={summaryLoading ? "..." : formatOptionalNumber(summaryTotal?.total_serial)} />
        <SummaryCard label="ค่าส่ง" value={summaryLoading ? "..." : formatOptionalMoney(summaryTotal?.total_cost)} />
        <SummaryCard label="COD" value={summaryLoading ? "..." : formatOptionalMoney(summaryTotal?.total_cod)} />
      </div>

      <div className="mb-3 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-3 py-2">
          <div className="text-xs font-semibold text-slate-800">สรุปรายวัน</div>
        </div>

        <div className="max-h-[150px] overflow-auto">
          <table className="w-full min-w-[640px] table-fixed border-collapse text-left text-xs">
            <colgroup>
              <col className="w-1/5" />
              <col className="w-1/5" />
              <col className="w-1/5" />
              <col className="w-1/5" />
              <col className="w-1/5" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              <tr className="border-b border-slate-200">
                <th className="px-3 py-2">วันที่</th>
                <th className="px-3 py-2 text-right">บิล</th>
                <th className="px-3 py-2 text-right">SN</th>
                <th className="px-3 py-2 text-right">ค่าส่ง</th>
                <th className="px-3 py-2 text-right">COD</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 bg-white">
              {summaryLoading ? (
                <tr>
                  <td colSpan={5} className="px-3 py-5 text-center text-xs text-slate-500">
                    กำลังโหลดข้อมูลสรุป...
                  </td>
                </tr>
              ) : summaryDaily.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-5 text-center text-xs text-slate-500">
                    ไม่พบข้อมูลสรุปรายวัน
                  </td>
                </tr>
              ) : (
                summaryDaily.map((day, index) => (
                  <tr key={String(day.receive_date)} className={index % 2 === 1 ? "bg-slate-50 hover:bg-blue-100" : "hover:bg-blue-100"}>
                    <td className="whitespace-nowrap px-3 py-1.5 font-medium text-slate-800">{formatDate(day.receive_date)}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-right font-semibold text-blue-700">
                      {formatOptionalNumber(day.total_receive)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-right text-slate-700">{formatOptionalNumber(day.total_serial)}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-right text-slate-700">{formatOptionalMoney(day.total_cost)}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-right text-slate-700">{formatOptionalMoney(day.total_cod)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="h-full min-h-0 overflow-hidden">
          {error ? (
            <div className="p-6 text-center text-sm text-red-600">{error}</div>
          ) : (
            <DataGrid
              rows={reportGridRows}
              columns={reportColumns}
              loading={loading}
              getRowId={(row: { _gridId: string }) => row._gridId}
              height="100%"
              pageSize={limit}
              paginationMode="server"
              rowCount={pagination.total}
              paginationModel={{ page: page - 1, pageSize: limit }}
              onPaginationModelChange={handleGridPaginationChange}
              striped
              rowHoverColor="#dbeafe"
            />
          )}
        </div>

      </div>

      {serialDetailTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="flex max-h-[85vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl animate-scaleIn">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-800">รายการ SN ในบิล</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {serialDetailTarget.receive_code} {serialDetailTarget.reference_no ? `• ${serialDetailTarget.reference_no}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSerialDetailTarget(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                aria-label="ปิด"
              >
                <X size={18} />
              </button>
            </div>
            <div className="overflow-auto px-5 py-4">
              <SerialTable loading={Boolean(serialLoadingMap[serialDetailTarget._gridId])} serials={serialMap[serialDetailTarget._gridId] || []} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type SummaryCardProps = {
  label: string;
  value: string;
  accent?: boolean;
};

function SummaryCard({ label, value, accent = false }: SummaryCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className={`mt-1 truncate text-base font-bold ${accent ? "text-blue-700" : "text-slate-800"}`}>{value}</div>
    </div>
  );
}

type SerialTableProps = {
  loading: boolean;
  serials: ReceiveSerialRow[];
};

function SerialTable({ loading, serials }: SerialTableProps) {
  if (loading) {
    return <div className="rounded-md border border-slate-200 bg-white px-3 py-4 text-center text-xs text-slate-500">กำลังโหลด Serial No...</div>;
  }

  if (!serials.length) {
    return (
      <div className="rounded-md border border-slate-200 bg-white px-3 py-4 text-center text-xs text-slate-500">
        ไม่พบ Serial No ใน Receive Code นี้
      </div>
    );
  }

  return (
    <div className="overflow-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-max border-collapse text-left text-xs">
        <ResizableColumns headers={receiveSerialHeaders} pageKey="receive-report-serial" minWidths={receiveSerialMinWidths} />

        <tbody className="divide-y divide-slate-100">
          {serials.map((serial, index) => (
            <tr
              key={`${serial.serial_no || "serial"}-${index}`}
              className={index % 2 === 0 ? "bg-white hover:bg-blue-100" : "bg-slate-50 hover:bg-blue-100"}
            >
              <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2 font-medium text-slate-900">{getText(serial.serial_no)}</td>

              <td className="max-w-[260px] border-b border-slate-100 px-3 py-2 text-slate-700">
                <div className="truncate font-medium" title={`${getText(serial.package_id)} - ${getText(serial.package_name)}`}>
                  {serial.package_id == null && !serial.package_name ? "-" : `#${getText(serial.package_id)} - ${getText(serial.package_name)}`}
                </div>
                <div className="truncate text-[11px] text-slate-400" title={getText(serial.package_detail_name)}>
                  {getText(serial.package_detail_name)}
                </div>
              </td>

              <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2 text-right text-slate-700">{formatOptionalMoney(serial.cost)}</td>
              <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2 text-right text-slate-700">{formatOptionalMoney(serial.cod)}</td>

              <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2 text-right text-slate-700">
                <div>
                  {serial.width == null && serial.length == null && serial.height == null
                    ? "-"
                    : `${formatOptionalNumber(serial.width)} x ${formatOptionalNumber(serial.length)} x ${formatOptionalNumber(serial.height)} ซม.`}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {serial.weight == null && serial.vol == null
                    ? "-"
                    : `${formatOptionalNumber(serial.weight, 2)} กก. • ${formatOptionalNumber(serial.vol, 3)} คิว`}
                </div>
              </td>

              <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2 text-slate-700">{getReturnedText(serial.is_returned)}</td>

              <td className="max-w-[260px] truncate border-b border-slate-100 px-3 py-2 text-slate-700" title={getText(serial.remark)}>
                {getText(serial.remark)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type FilterInputProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

function FilterInput({ value, onChange, placeholder }: FilterInputProps) {
  return (
    <Input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="!text-xs !px-2.5"
    />
  );
}

type FilterDropdownProps = {
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  showCode?: boolean;
};

function FilterDropdown({ value, options, onChange, placeholder = "ทั้งหมด", showCode = false }: FilterDropdownProps) {
  return (
    <SearchableSelect
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      options={[{ value: "", label: placeholder }, ...options.map((option) => ({
        value: String(option.id),
        label: showCode && option.code ? `${option.code} - ${option.name}` : option.name,
      }))]}
      className="[&_input]:text-xs"
    />
  );
}
