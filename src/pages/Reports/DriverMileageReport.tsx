import { useMemo, useState } from "react";
import type { GridColDef } from "@mui/x-data-grid";
import { Image, MapPin } from "lucide-react";
import { CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import BaseModal from "../../components/tms/modal/BaseModal";
import LogGridPage from "../../components/tms/table/LogGridPage";
import { getUploadUrl } from "../../services/uploadUrl";
import { formatThaiDateTime } from "../../utils/dateTime";

type Reading = number | string | null;
type Mileage = {
  driver_name: string;
  license_plate: string;
  license_plate_province: string | null;
  status: "OPEN" | "CLOSED";
  distance: number | null;
} & Record<`${"open" | "close"}_${"mileage" | "latitude" | "longitude" | "accuracy_m"}`, Reading>
  & Record<"open_datetime" | "close_datetime", string | null>
  & Record<"open_images" | "close_images", string[]>;

function statusText(row: Mileage) {
  if (row.status === "OPEN") return "รอปิดไมล์";
  if (row.open_mileage == null || row.close_mileage == null) return "ปิดแล้ว · เลขไมล์ไม่ครบ";
  return row.distance == null ? "ตรวจสอบเลขไมล์" : "ปิดไมล์แล้ว";
}

const reading = (value: unknown) => value == null ? null : Number(value);
const fields = [
  { field: "status", headerName: "สถานะ", width: 160, valueGetter: (_: unknown, row: Record<string, unknown>) => statusText(row as Mileage) },
  { field: "driver_name", headerName: "คนขับ", minWidth: 160, flex: 1 },
  { field: "license_plate", headerName: "ทะเบียนรถ", width: 110 },
  { field: "license_plate_province", headerName: "จังหวัดทะเบียน", width: 125 },
  { field: "open_datetime", headerName: "วันเวลาเปิดไมล์", width: 178, date: true },
  { field: "open_mileage", headerName: "ไมล์เปิด", width: 100, type: "number" as const, valueGetter: reading },
  { field: "close_datetime", headerName: "วันเวลาปิดไมล์", width: 178, date: true },
  { field: "close_mileage", headerName: "ไมล์ปิด", width: 100, type: "number" as const, valueGetter: reading },
  { field: "distance", headerName: "ระยะทาง (กม.)", width: 125, type: "number" as const },
];

function mileagePoint(row: Mileage, side: "open" | "close"): [number, number] | null {
  if (side === "close" && row.status === "OPEN") return null;
  const lat = row[`${side}_latitude`];
  const lng = row[`${side}_longitude`];
  if (lat == null || lng == null || !String(lat).trim() || !String(lng).trim()) return null;
  return Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180 ? [Number(lat), Number(lng)] : null;
}

function MileageMap({ point, side }: { point: [number, number]; side: "open" | "close" }) {
  const opening = side === "open";
  return (
    <MapContainer center={point} zoom={17} scrollWheelZoom={false} className="mt-3 h-[200px] rounded-lg">
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
      <CircleMarker center={point} radius={8}
        pathOptions={{ color: "#fff", weight: 2, fillColor: opening ? "#2563eb" : "#ea580c", fillOpacity: 1 }}>
        <Tooltip direction="top" offset={[0, -8]}>{opening ? "จุดเปิดไมล์" : "จุดปิดไมล์"}</Tooltip>
      </CircleMarker>
    </MapContainer>
  );
}

function MileageDetails({ row, onClose }: { row: Mileage; onClose: () => void }) {
  return (
    <BaseModal open size="md" title="รายละเอียดเปิด–ปิดไมล์" onClose={onClose}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <b>{row.driver_name}</b>
        <span>{row.license_plate} {row.license_plate_province}</span>
        <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">{statusText(row)}</span>
        {row.distance != null && <b className="ml-auto">ระยะทาง {row.distance.toLocaleString("th-TH")} กม.</b>}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {(["open", "close"] as const).map((side) => {
          const title = side === "open" ? "เปิดไมล์" : "ปิดไมล์";
          const pending = side === "close" && row.status === "OPEN";
          const point = mileagePoint(row, side);
          const accuracy = row[`${side}_accuracy_m`];
          const value = row[`${side}_mileage`];
          const images = row[`${side}_images`];
          return (
            <section key={side} className="min-w-0 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
              <h3 className="flex items-center justify-between font-semibold">
                {title}
                {!pending && <span>{value == null ? "ไม่ระบุเลขไมล์" : Number(value).toLocaleString("th-TH") + " กม."}</span>}
              </h3>
              {pending ? <p className="py-12 text-center text-slate-500">ยังไม่ปิดไมล์</p> : (
                <>
                  <p className="mb-3 text-xs text-slate-500">{formatThaiDateTime(row[`${side}_datetime`])}</p>
                  <div className="grid h-[160px] auto-cols-fr grid-flow-col gap-2">
                    {images.map((path, i) => (
                      <a key={path} href={getUploadUrl(path)} target="_blank" rel="noopener noreferrer">
                        <img src={getUploadUrl(path)} alt={title + " รูปที่ " + (i + 1)}
                          className="h-[160px] w-full rounded-lg bg-slate-50 object-contain" />
                      </a>
                    ))}
                    {!images.length && <p className="grid place-items-center rounded-lg bg-slate-50 text-slate-500">ไม่มีรูปถ่าย</p>}
                  </div>
                  {point && <MileageMap point={point} side={side} />}
                  {point ? (
                    <a href={`https://www.google.com/maps/search/?api=1&query=${point.join(",")}`} target="_blank" rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs text-blue-700">
                      <MapPin size={14} /> ดูจุด{title}ใน Google Maps {accuracy != null && `(±${Math.round(Number(accuracy))} ม.)`}
                    </a>
                  ) : <p className="mt-3 text-xs text-slate-500">ไม่มีข้อมูลพิกัด</p>}
                </>
              )}
            </section>
          );
        })}
      </div>
    </BaseModal>
  );
}

export default function DriverMileageReport() {
  const [selected, setSelected] = useState<Mileage | null>(null);
  const detailColumn = useMemo<GridColDef>(() => ({
    field: "proof", headerName: "หลักฐาน", width: 80, align: "center", headerAlign: "center",
    sortable: false, filterable: false,
    renderCell: ({ row, tabIndex }) => (
      <button type="button" tabIndex={tabIndex} onClick={() => setSelected(row as Mileage)}
        aria-label={"ดูหลักฐานเปิด–ปิดไมล์ " + row.driver_name}
        className="inline-flex size-8 items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100">
        <Image size={16} />
      </button>
    ),
  }), []);

  return (
    <>
      <LogGridPage title="รายงานเปิด–ปิดไมล์" endpoint="/logs/driver-mileage"
        fields={fields} detailColumn={detailColumn} dateFilterField="open_datetime"
        searchPlaceholder="ค้นหาคนขับ ทะเบียนรถ จังหวัด หรือสถานะ" />
      {selected && <MileageDetails row={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
