import { formatThaiDateTime } from "../../../utils/dateTime";
import { formatThaiNumber } from "../../../utils/textSanitizer";

type ReceiveRow = {
  serial_no: string;
  serial_id?: string;
  customer_name?: string | null;
  to_warehouse_name?: string | null;
  movement_date?: string | null;
  truck_load_id?: number;
  truck_code?: string;
  driver_name?: string | null;
  license_plate?: string | null;
  license_province?: string | null;
};

type ReceiveTableProps = {
  rows: ReceiveRow[];
  variant: "warehouse" | "truck";
  pending: boolean;
  loading?: boolean;
  hideDate?: boolean;
};

export default function ReceiveTable({ rows, variant, pending, loading = false, hideDate = false }: ReceiveTableProps) {
  const truckCount = new Set(rows.map((row) => row.truck_load_id).filter(Boolean)).size;
  const badge = pending ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-700";
  const serialBadge = pending ? "border-red-300 bg-red-50 text-red-600" : "border-emerald-300 bg-emerald-50 text-emerald-700";
  const hover = pending ? "hover:bg-blue-50/50" : "hover:bg-emerald-50/50";
  const truck = variant === "truck";

  return (
    <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-2.5">
        <span className="text-sm font-semibold text-slate-700">{pending ? "รายการรอยิง" : "รายการรอยืนยัน"}</span>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge}`}>
          {formatThaiNumber(rows.length)} รายการ{truck && ` · ${formatThaiNumber(truckCount)} ใบปิดบรรทุก`}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className={`w-full table-fixed border-collapse text-xs ${truck ? "min-w-[1050px]" : ""}`}>
          <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600">
            {truck ? (
              <tr>
                <th className="w-[330px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">SERIAL NO</th>
                {!hideDate && <th className="w-[180px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">วันที่</th>}
                <th className="w-[200px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">เลขใบปิดบรรทุก</th>
                <th className="w-[170px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">คนขับ</th>
                <th className="w-[170px] whitespace-nowrap border-b border-slate-200 px-3 py-2 text-left">ทะเบียนรถ</th>
              </tr>
            ) : (
              <tr>
                <th className="w-[45%] border-b border-slate-200 px-3 py-2 text-left">SN</th>
                <th className="w-[35%] border-b border-slate-200 px-3 py-2 text-left">เจ้าของงาน</th>
                <th className="w-[20%] border-b border-slate-200 px-3 py-2 text-right">คลังปลายทาง</th>
              </tr>
            )}
          </thead>
          <tbody>
            {loading || !rows.length ? (
              <tr><td colSpan={truck ? (hideDate ? 4 : 5) : 3} className="px-3 py-10 text-center text-sm text-slate-500">{loading ? "กำลังโหลดรายการ..." : pending ? "ไม่มีรายการรอยิง" : "ยังไม่มีรายการรอยืนยัน"}</td></tr>
            ) : rows.map((row, index) => (
              <tr key={`${row.truck_load_id ?? ""}-${row.serial_id ?? ""}-${row.serial_no}-${index}`} className={`${index % 2 === 0 ? "bg-white" : "bg-slate-50/70"} ${hover}`}>
                <td title={row.serial_no} className={`border-b border-slate-100 px-3 py-2 align-top ${truck ? "whitespace-nowrap" : ""}`}>
                  <span className={`inline-block rounded-lg border px-2.5 py-1 font-mono text-sm font-semibold leading-5 ${truck ? "whitespace-nowrap" : "max-w-full break-all whitespace-normal"} ${serialBadge}`}>{row.serial_no}</span>
                </td>
                {truck ? <>
                  {!hideDate && <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2">{formatThaiDateTime(row.movement_date)}</td>}
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2">{row.truck_code || "-"}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2">{row.driver_name || "-"}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-2">{[row.license_plate, row.license_province].filter(Boolean).join(" ") || "-"}</td>
                </> : <>
                  <td title={row.customer_name || "-"} className="truncate border-b border-slate-100 px-3 py-2">{row.customer_name || "-"}</td>
                  <td title={row.to_warehouse_name || "-"} className="truncate border-b border-slate-100 px-3 py-2 text-right">{row.to_warehouse_name || "-"}</td>
                </>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
