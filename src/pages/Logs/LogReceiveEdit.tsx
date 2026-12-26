import { useMemo, useState } from "react";
import { Eye } from "lucide-react";
import BaseModal from "../../components/tms/modal/BaseModal";
import type { GridColDef } from "@mui/x-data-grid";
import LogGridPage from "../../components/tms/table/LogGridPage";
import { formatThaiDateTime } from "../../utils/dateTime";

const fields = [
  { field: "receive_code", headerName: "เลขบิล", width: 225 },
  { field: "created_date", headerName: "วันที่แก้ไข", date: true, width: 180 },
  { field: "created_name", headerName: "ผู้แก้ไข", width: 190 },
  { field: "reason", headerName: "เหตุผลการแก้ไข", width: 350 },
  { field: "source_type", headerName: "แหล่งที่มา", width: 110 },
];
const labels: Record<string, string> = {
  delivery_date: "วันที่กำหนดส่ง", payment_type_id: "รหัสประเภทการจ่าย", shipper_id: "ID ผู้ส่ง",
  recipient_id: "ID ผู้รับ", recipient_detail_id: "ID ที่อยู่ผู้รับ", recipient_name: "ชื่อผู้รับ",
  address: "ที่อยู่", province_id: "ID จังหวัด", district_id: "ID อำเภอ", subdistrict_id: "ID ตำบล",
  zip_code: "รหัสไปรษณีย์", tel: "เบอร์โทร", reference_no: "เลขอ้างอิง", remark: "เงื่อนไขการจัดส่ง",
  is_cod: "เก็บเงินปลายทาง (COD)", cod: "ยอด COD", to_warehouse_id: "ID คลังปลายทาง",
};
type Snapshot = Record<string, string | number | null>;
type EditLog = {
  receive_code: string; created_date: string; created_name: string; reason: string;
  before_data: Snapshot; after_data: Snapshot;
};

export default function LogReceiveEdit() {
  const [entry, setEntry] = useState<EditLog | null>(null);
  const detailColumn = useMemo<GridColDef>(() => ({
    field: "details", headerName: "ดู", width: 80, align: "center", headerAlign: "center",
    sortable: false, filterable: false,
    renderCell: ({ row, tabIndex }) => (
      <button type="button" tabIndex={tabIndex} onClick={() => setEntry(row as EditLog)}
        title="ดูรายละเอียด" aria-label={`ดูรายละเอียดการแก้ไขบิล ${row.receive_code}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100">
        <Eye size={16} aria-hidden />
      </button>
    ),
  }), []);
  return (
    <>
      <LogGridPage title="ประวัติการแก้ไขบิล" endpoint="/logs/receive-edit" fields={fields}
        detailColumn={detailColumn} searchPlaceholder="ค้นหาเลขบิล ผู้แก้ไข หรือเหตุผล" />
      {entry && (
        <BaseModal open size="md" title={`รายละเอียดการแก้ไข ${entry.receive_code}`} onClose={() => setEntry(null)}>
          <div className="space-y-3 text-sm">
            <p>แก้ไขโดย {entry.created_name} · {formatThaiDateTime(entry.created_date)}</p>
            <p className="break-words"><b>เหตุผล</b> {entry.reason}</p>
            <table className="w-full table-fixed text-left">
              <thead className="bg-slate-100"><tr><th className="p-2">ข้อมูล</th><th>ก่อนแก้ไข</th><th>หลังแก้ไข</th></tr></thead>
              <tbody>
                {Object.keys(entry.after_data).filter(k => entry.before_data[k] !== entry.after_data[k]).map(k => (
                  <tr key={k} className="border-b border-slate-200 align-top">
                    <td className="p-2 font-medium">{labels[k] || k}</td>
                    <td className="whitespace-pre-wrap break-words p-2 text-slate-500">{entry.before_data[k] ?? "-"}</td>
                    <td className="whitespace-pre-wrap break-words bg-blue-50 p-2 text-blue-800">{entry.after_data[k] ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </BaseModal>
      )}
    </>
  );
}
