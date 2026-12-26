import { useMemo, useState } from "react";
import BaseModal from "../../components/tms/modal/BaseModal";
import type { GridColDef } from "@mui/x-data-grid";
import { ExternalLink, Image } from "lucide-react";
import { CircleMarker, MapContainer, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";

import LogGridPage from "../../components/tms/table/LogGridPage";
import api from "../../services/apiClient";
import { formatThaiDateTime } from "../../utils/dateTime";

type ReturnBatch = {
  id: string;
  returned_at: string | null;
  driver_name: string;
  warehouse_name: string | null;
  photo: string | null;
  latitude: string | number | null;
  longitude: string | number | null;
  accuracy: number | null;
  items: { serial_no: string; receive_code: string | null; return_type: "DOCUMENT" | "FAILED_DELIVERY" }[];
};

const title = "ประวัติคนขับคืนคลัง";
const typeName = { DOCUMENT: "เอกสารรับกลับ", FAILED_DELIVERY: "พัสดุส่งไม่สำเร็จ" };

function ReturnDetails({ batch, onClose }: { batch: ReturnBatch; onClose: () => void }) {
  const [imageError, setImageError] = useState(false);
  const photo = batch.photo ? api.getUri({ url: batch.photo }) : null;
  const point: [number, number] | null = batch.latitude != null && batch.longitude != null
    ? [Number(batch.latitude), Number(batch.longitude)] : null;

  return (
    <BaseModal open size="md" title="หลักฐานการคืนคลัง" onClose={onClose}>
      <div className="space-y-4 text-sm text-slate-700">
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          <span>คนขับ <b>{batch.driver_name}</b></span>
          <span>คลัง <b>{batch.warehouse_name || "-"}</b></span>
          <span>เวลาคืน <b>{formatThaiDateTime(batch.returned_at)}</b></span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 font-semibold">รูปยืนยันการคืนคลัง</h3>
            {photo && !imageError ? (
              <a href={photo} target="_blank" rel="noopener noreferrer" className="block text-blue-700">
                <img src={photo} alt="พัสดุที่คนขับคืนคลัง" onError={() => setImageError(true)}
                  className="mb-2 h-60 w-full rounded-lg border border-slate-200 bg-slate-50 object-contain" />
                เปิดรูปเต็มขนาด <ExternalLink className="inline" size={14} />
              </a>
            ) : <p>{imageError ? "โหลดรูปไม่สำเร็จ" : "ไม่มีรูปถ่าย"}</p>}
          </div>
          <div>
            <h3 className="mb-2 font-semibold">ตำแหน่งที่คนขับบันทึก</h3>
            {point ? (
              <>
                <MapContainer center={point} zoom={16} className="mb-2 h-60 rounded-lg" scrollWheelZoom={false}>
                  <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
                  <CircleMarker center={point} radius={8} pathOptions={{ color: "#fff", fillColor: "#2563eb", fillOpacity: 1 }} />
                </MapContainer>
                <p>{point.join(", ")} {batch.accuracy != null && `(±${Math.round(batch.accuracy)} ม.)`}</p>
                <a href={`https://www.google.com/maps/search/?api=1&query=${point.join(",")}`} target="_blank" rel="noopener noreferrer" className="text-blue-700">
                  เปิดใน Google Maps <ExternalLink className="inline" size={14} />
                </a>
              </>
            ) : <p>ไม่มีข้อมูลพิกัด</p>}
          </div>
        </div>
        <h3 className="font-semibold">รายการคืนคลัง {batch.items.length} SN</h3>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-slate-50"><tr>{["SN", "เลขบิล", "ประเภทการคืน"].map(label => <th key={label} className="p-2">{label}</th>)}</tr></thead>
            <tbody>{batch.items.map(item => (
              <tr key={item.serial_no} className="border-t border-slate-200">
                <td className="p-2">{item.serial_no}</td>
                <td className="p-2">{item.receive_code || "-"}</td>
                <td className="p-2">{typeName[item.return_type]}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </BaseModal>
  );
}

const fields = [
  { field: "returned_at", headerName: "วันเวลาที่คืน", width: 190, date: true },
  { field: "driver_name", headerName: "คนขับ", minWidth: 190, flex: 1 },
  { field: "warehouse_name", headerName: "คลังที่รับคืน", minWidth: 160, flex: 1 },
  {
    field: "count", headerName: "จำนวน SN", width: 110, type: "number" as const,
    valueGetter: (_: unknown, row: Record<string, unknown>) => (row as ReturnBatch).items.length,
  },
];

function getSearchValues(row: Record<string, unknown>) {
  const batch = row as ReturnBatch;
  return [batch.driver_name, batch.warehouse_name, ...batch.items.flatMap(item => [item.serial_no, item.receive_code])];
}

export default function LogDriverReturn() {
  const [selected, setSelected] = useState<ReturnBatch | null>(null);
  const detailColumn = useMemo<GridColDef>(() => ({
    field: "proof", headerName: "หลักฐาน", width: 80, align: "center", headerAlign: "center",
    sortable: false, filterable: false,
    renderCell: ({ row, tabIndex }) => (
      <button type="button" tabIndex={tabIndex} onClick={() => setSelected(row as ReturnBatch)}
        title="ดูรายละเอียด" aria-label={`ดูหลักฐานการคืนคลังของ ${row.driver_name}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100">
        <Image size={16} aria-hidden />
      </button>
    ),
  }), []);

  return (
    <>
      <LogGridPage
        title={title}
        endpoint="/logs/driver-returns"
        fields={fields}
        detailColumn={detailColumn}
        dateFilterField="returned_at"
        getSearchValues={getSearchValues}
        searchPlaceholder="ค้นหา SN เลขบิล คนขับ หรือคลัง"
      />
      {selected && <ReturnDetails batch={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
