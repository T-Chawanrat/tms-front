import { useCallback, useEffect, useMemo, useState } from "react";
import type { GridColDef } from "@mui/x-data-grid";
import dayjs from "dayjs";
import Box from "@mui/material/Box";

import AxiosInstance from "../../../services/apiClient";
import { formatThaiDateTime } from "../../../utils/dateTime";
import { searchRows } from "../../../utils/searchRows";
import { exportExcel } from "../../../utils/exportExcel";
import DataGrid from "./DataGrid";
import Input from "../form/Input";
import DatePicker from "../form/DatePicker";
import ExportExcelButton from "../button/ExportExcelButton";
import RefreshButton from "../button/RefreshButton";

const dateRangeSx = {
  "&& .MuiPickersInputBase-root": { backgroundColor: "#fff" },
  "&& .MuiInputBase-root, && .MuiPickersInputBase-root, && .MuiInputBase-input, && .MuiInputAdornment-root": {
    height: 32, minHeight: 32, maxHeight: 32, boxSizing: "border-box",
  },
  "&& .MuiInputBase-input, && .MuiPickersSectionList-root": {
    paddingBlock: 0, fontSize: "12px", lineHeight: "32px",
  },
};

type LogColumn = {
  field: string;
  headerName: string;
  width?: number;
  minWidth?: number;
  flex?: number;
  date?: boolean;
  type?: "number";
  valueGetter?: (value: unknown, row: Record<string, unknown>) => string | number;
};
type LogRow = Record<string, unknown> & { __logRowId: number; __rowNumber: number };

const displayValue = (column: LogColumn, row: Record<string, unknown>) => {
  const rawValue = row[column.field];
  const value = column.valueGetter ? column.valueGetter(rawValue, row) : rawValue;
  if (column.type === "number" && typeof value === "number") return value;
  return column.date ? formatThaiDateTime(value as string | null) : value == null || value === "" ? "-" : String(value);
};

type LogGridPageProps = {
  title: string;
  endpoint: string;
  fields: LogColumn[];
  searchPlaceholder?: string;
  detailColumn?: GridColDef;
  dateFilterField?: string;
  getSearchValues?: (row: Record<string, unknown>) => unknown[];
};

export default function LogGridPage({
  title, endpoint, fields, detailColumn, getSearchValues, searchPlaceholder = "ค้นหาข้อมูลในตาราง",
  dateFilterField = fields.find(column => column.date && ["created_date", "created_at"].includes(column.field))?.field,
}: LogGridPageProps) {
  const [rows, setRows] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await AxiosInstance.get<{ data: Record<string, unknown>[] }>(endpoint);
      setRows(
        (Array.isArray(response.data.data) ? response.data.data : []).map((row, index) => ({
          ...row,
          __logRowId: index,
          __rowNumber: index + 1,
        })),
      );
    } catch {
      setRows([]);
      setError("ไม่สามารถโหลดข้อมูลได้ กรุณาลองอีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filteredRows = useMemo(() => {
    const matches = searchRows(rows, search, getSearchValues ?? (row => fields.map(field => displayValue(field, row))));
    const filtered = dateFilterField && (from || to) ? matches.filter(row => {
      const value = row[dateFilterField];
      if (typeof value !== "string") return false;
      const date = dayjs(value).format("YYYY-MM-DD");
      return (!from || date >= from) && (!to || date <= to);
    }) : matches;
    return filtered.map((row, index) => ({ ...row, __rowNumber: index + 1 }));
  }, [rows, search, fields, getSearchValues, dateFilterField, from, to]);

  const handleExport = () => {
    try {
      setError("");
      exportExcel({
        headers: ["#", ...fields.map((field) => field.headerName)],
        rows: filteredRows.map((row) => [row.__rowNumber, ...fields.map((field) => displayValue(field, row))]),
        fileName: `${title}.xlsx`,
      });
    } catch (exportError) {
      console.error("export logs error:", exportError);
      setError("ไม่สามารถส่งออก Excel ได้ กรุณาลองอีกครั้ง");
    }
  };

  const columns = useMemo<GridColDef[]>(
    () => [
      { field: "__rowNumber", headerName: "#", width: 75, align: "center", headerAlign: "center", sortable: false, filterable: false },
      ...(detailColumn ? [detailColumn] : []),
      ...fields.map(
        ({ field, headerName, width, date, valueGetter, ...options }): GridColDef => ({
          ...options,
          field,
          headerName: headerName
            .split("_")
            .map((word) => (word === "id" ? "ID" : word.charAt(0).toUpperCase() + word.slice(1)))
            .join(" "),
          width: width ?? 160,
          valueGetter,
          valueFormatter: (value) => (date ? formatThaiDateTime(value as string | null) : value == null || value === "" ? "-" : String(value)),
        }),
      ),
    ],
    [fields, detailColumn],
  );

  return (
    <div className="flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-3">
        <h1 className="text-base font-semibold text-slate-900">{title}</h1>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <Input aria-label={searchPlaceholder} value={search} onChange={event => setSearch(event.target.value)}
            placeholder={searchPlaceholder} className="!h-8 !w-[520px] max-w-full !rounded-md !text-xs" />
          {dateFilterField && (
            <Box sx={dateRangeSx} className="flex h-8 max-w-full items-center gap-2 text-xs text-slate-600">
              <div className="w-40 min-w-0" title="วันที่เริ่มต้น">
                <DatePicker variant="compact" value={from} onChange={setFrom} maxDate={to} placeholder="วันที่เริ่มต้น" />
              </div>
              <span>-</span>
              <div className="w-40 min-w-0" title="วันที่สิ้นสุด">
                <DatePicker variant="compact" value={to} onChange={setTo} minDate={from} placeholder="วันที่สิ้นสุด" />
              </div>
            </Box>
          )}
          <ExportExcelButton onClick={handleExport} disabled={loading || filteredRows.length === 0} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50" />
          <RefreshButton onClick={() => void loadLogs()} loading={loading} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50" />
        </div>
      </div>
      {error && (
        <p role="alert" className="mb-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="min-h-0 flex-1">
        <DataGrid
          rows={filteredRows}
          columns={columns}
          loading={loading}
          getRowId={(row: LogRow) => row.__logRowId}
          height="100%"
          pageSize={100}
          striped
          headerTextTransform="none"
        />
      </div>
    </div>
  );
}
