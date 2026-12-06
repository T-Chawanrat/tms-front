import { ArrowLeft, Maximize2, Printer, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import AxiosInstance from "../../services/apiClient";
import type { DeliveryTruckPrintHeader } from "../../types/deliveryTruck";

type PickupPoint = {
  pickup_type: "CUSTOMER" | "SHIPPER" | null;
  customer_id: number | null;
  shipper_id: number | null;
  pickup_name: string | null;
  pickup_address: string | null;
  pickup_phone: string | null;
  pickup_subdistrict_name: string | null;
  pickup_district_name: string | null;
  pickup_province_name: string | null;
  pickup_zip_code: string | null;
  serial_count: number;
};

const getText = (value: unknown) => String(value ?? "").trim();

const formatShortDateTime = (value: string | null | undefined) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return getText(value);
  const dateText = date.toLocaleDateString("th-TH", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timeText = date.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${dateText} ${timeText} น.`;
};

export default function TruckPickupPrint() {
  const { truckLoadId } = useParams<{ truckLoadId: string }>();
  const navigate = useNavigate();
  const [truck, setTruck] = useState<DeliveryTruckPrintHeader | null>(null);
  const [summary, setSummary] = useState({ bill_count: 0, serial_count: 0 });
  const [pickupCounts, setPickupCounts] = useState<PickupPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState(1);

  const changePreviewZoom = (amount: number) => {
    setPreviewZoom((current) => Math.min(1.5, Math.max(0.5, Number((current + amount).toFixed(2)))));
  };

  const fitPreviewToScreen = () => {
    const availableWidth = document.documentElement.clientWidth - 56;
    setPreviewZoom(Math.min(1, Math.max(0.5, Number((availableWidth / 1123).toFixed(2)))));
  };

  useEffect(() => {
    if (!truckLoadId) return;

    const fetchPrintData = async () => {
      try {
        setLoading(true);
        setError(null);
        const { data } = await AxiosInstance.get<{ data: { truck: DeliveryTruckPrintHeader; points: PickupPoint[]; summary: { bill_count: number; serial_count: number } } }>(`/pickup-trucks/${truckLoadId}/print`);
        setTruck(data.data.truck);
        setPickupCounts(Array.isArray(data.data.points) ? data.data.points : []);
        setSummary({ bill_count: Number(data.data.summary.bill_count), serial_count: Number(data.data.summary.serial_count) });
      } catch (requestError) {
        console.error("fetch pickup truck print error:", requestError);
        setError("ไม่สามารถโหลดข้อมูลใบรถเข้ารับสำหรับพิมพ์ได้");
      } finally {
        setLoading(false);
      }
    };

    void fetchPrintData();
  }, [truckLoadId]);

  return (
    <div className="min-h-[calc(100vh-61px)] bg-slate-100 px-2 py-3 text-black">
      <style>{`
        #pickup-truck-print-area, #pickup-truck-print-area * { color: #000 !important; border-color: #000 !important; }
        #pickup-truck-print-area .pickup-truck-print-logo {
          display: block !important;
          width: 40mm !important;
          max-width: 40mm !important;
          height: auto !important;
          max-height: none !important;
          object-fit: contain !important;
          object-position: left top !important;
        }
        @media print {
          @page { size: A4 landscape; margin: 0; }
          html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
          body * { visibility: hidden !important; }
          #pickup-truck-print-area, #pickup-truck-print-area * { visibility: visible !important; }
          .pickup-truck-print-preview { zoom: 1 !important; }
          #pickup-truck-print-area { position: fixed; top: 0; left: 0; width: 297mm !important; min-height: 210mm !important; margin: 0 !important; padding: 12mm !important; box-sizing: border-box !important; box-shadow: none !important; zoom: 1 !important; }
          #pickup-truck-print-area .pickup-truck-print-header { display: grid !important; visibility: visible !important; }
          #pickup-truck-print-area .pickup-truck-print-logo { display: block !important; visibility: visible !important; }
          .pickup-truck-print-row, .pickup-truck-print-footer { break-inside: avoid; page-break-inside: avoid; }
        }
      `}</style>

      <div className="mx-auto mb-3 flex max-w-[297mm] items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={16} /> กลับ
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => changePreviewZoom(-0.1)}
            disabled={previewZoom <= 0.5}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
            title="ซูมออก"
          >
            <ZoomOut size={16} />
          </button>
          <span className="min-w-[52px] text-center text-xs font-medium text-slate-600">{Math.round(previewZoom * 100)}%</span>
          <button
            type="button"
            onClick={() => changePreviewZoom(0.1)}
            disabled={previewZoom >= 1.5}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
            title="ซูมเข้า"
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            onClick={fitPreviewToScreen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700"
            title="พอดีกับหน้าจอ"
          >
            <Maximize2 size={16} />
          </button>
          <button
            type="button"
            onClick={() => setPreviewZoom(1)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700"
            title="ขนาดจริง"
          >
            <RotateCcw size={16} />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!truck || loading || !summary.serial_count}
            className="ml-1 inline-flex h-9 items-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300"
          >
            <Printer size={16} /> Print
          </button>
        </div>
      </div>

      {error && <div className="mx-auto max-w-[297mm] rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="pickup-truck-print-preview mx-auto w-fit max-w-none" style={{ zoom: previewZoom } as CSSProperties}>
        <main id="pickup-truck-print-area" className="min-h-[210mm] w-[297mm] bg-white px-[7mm] pb-[7mm] pt-[8mm] font-sans shadow-sm">
          {loading ? (
            <div className="py-20 text-center text-sm text-slate-500">กำลังโหลดข้อมูล...</div>
          ) : truck ? (
            <>
              <header className="pickup-truck-print-header grid grid-cols-[1fr_58mm] items-start gap-[5mm] border-b border-black pb-[3mm] text-[11px] leading-[1.4]">
                <div className="-mt-3">
                  <img src="/logo.jpg" alt="Trantech" className="pickup-truck-print-logo" />
                  <div className="mt-[3mm] text-[11px] leading-[1.4]">
                    <div className="font-bold">บริษัท ทรานเทค แมนเนจเม้นท์ กรุ๊ป จำกัด</div>
                    <div>เลขที่ 19/13 หมู่2 ตำบลคลองข่อย อำเภอปากเกร็ด จังหวัดนนทบุรี 11120</div>
                    <div>เลขประจำตัวผู้เสียภาษี 0105560067074</div>
                  </div>
                </div>
                <div className="justify-self-end space-y-[1.2mm] text-right">
                  <div>
                    เอกสารใบรถเข้ารับ เลขที่: <strong>{getText(truck.truck_code)}</strong>
                  </div>
                  <div>วันที่ {formatShortDateTime(truck.create_date)}</div>
                  <div>
                    สายรถ: <strong>{[truck.route_code, truck.route_name].filter(Boolean).join(" - ") || "-"}</strong>
                  </div>
                  <div>
                    เวลาปิดบรรทุก: <strong>{formatShortDateTime(truck.close_datetime)}</strong>
                  </div>
                </div>
              </header>

              <section className="mt-[5mm] flex justify-between text-[12px] leading-[1.5]">
                <div>
                  พนักงานขับรถ <strong>{getText(truck.driver_name) || "-"}</strong>
                </div>
                <div>รับเข้าคลัง <strong>{truck.warehouse_name || "-"}</strong></div>
                <div className="text-right">
                  ทะเบียนรถ <strong>{[truck.license_plate, truck.license_province].filter(Boolean).join(" ") || "-"}</strong>
                </div>
              </section>

              <table className="mt-[2mm] w-full table-fixed border-collapse text-[10px] leading-[1.35]">
                <colgroup>
                  <col className="w-[8%]" /><col className="w-[42%]" />
                  <col className="w-[38%]" /><col className="w-[7%]" /><col className="w-[5%]" />
                </colgroup>
                <thead>
                  <tr className="align-middle text-center font-normal">
                    {["รับจาก", "ชื่อจุดรับ", "ที่อยู่จุดรับ", "เบอร์โทร", "จำนวน SN"].map((label) => (
                      <th key={label} className="border border-black px-[0.8mm] py-[1.5mm]">{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-[10px]">
                  {pickupCounts.map((point) => (
                    <tr key={`${point.pickup_type}-${point.customer_id}-${point.shipper_id}`} className="pickup-truck-print-row align-top">
                      <td className="border border-black px-[0.8mm] py-[1.2mm] text-center">{point.pickup_type === "CUSTOMER" ? "เจ้าของงาน" : point.pickup_type === "SHIPPER" ? "ผู้ส่ง" : "-"}</td>
                      <td className="break-words border border-black px-[0.8mm] py-[1.2mm]">{point.pickup_name || "ไม่พบจุดรับ"}</td>
                      <td className="break-words border border-black px-[0.8mm] py-[1.2mm]">{[point.pickup_address, point.pickup_subdistrict_name, point.pickup_district_name, point.pickup_province_name, point.pickup_zip_code].filter(Boolean).join(" ") || "-"}</td>
                      <td className="border border-black px-[0.8mm] py-[1.2mm] text-center">{point.pickup_phone || "-"}</td>
                      <td className="border border-black px-[0.8mm] py-[1.2mm] text-center">{point.serial_count}</td>
                    </tr>
                  ))}
                  {!pickupCounts.length && (
                    <tr><td colSpan={5} className="h-[22mm] border border-black text-center text-slate-500">ไม่มีข้อมูลจุดรับสินค้า</td></tr>
                  )}
                </tbody>
              </table>

              <footer className="pickup-truck-print-footer mt-[5mm] pt-[3mm] text-[11px] leading-[1.5]">
                <div className="grid grid-cols-2 gap-[8mm] px-[65mm] text-center font-bold">
                  <div className="border border-black py-[1mm]">รวมบิลทั้งสิ้น {summary.bill_count.toLocaleString("th-TH")} บิล</div>
                  <div className="border border-black py-[1mm]">
                    จำนวน SN {summary.serial_count.toLocaleString("th-TH")} รายการ
                  </div>
                </div>
                <div className="mt-[9mm] font-bold">พนักงานขับรถได้ทำการตรวจสอบสินค้าตามเอกสารชุดนี้แล้ว</div>
                <div className="mt-[6mm] grid grid-cols-2 gap-x-[15mm] gap-y-[6mm] whitespace-nowrap">
                  <div className="flex items-end gap-x-[3mm]">
                    <span>พนักงานขับรถ ลงชื่อ</span>
                    <span className="inline-block flex-1 border-b border-black">&nbsp;</span>
                  </div>
                  <div className="flex items-end gap-x-[3mm]">
                    <span>พนักงานปล่อยรถ ลงชื่อ</span>
                    <span className="inline-block flex-1 border-b border-black">&nbsp;</span>
                  </div>
                  <div className="flex items-end gap-x-[3mm]">
                    <span>พนักงานคลังสินค้า ลงชื่อ</span>
                    <span className="inline-block flex-1 border-b border-black">&nbsp;</span>
                  </div>
                  <div className="flex items-end gap-x-[3mm]">
                    <span>วันที่</span>
                    <span className="inline-block w-[25mm] border-b border-black">&nbsp;</span>
                    <span className="ml-[3mm]">เวลา</span>
                    <span className="inline-block w-[25mm] border-b border-black">&nbsp;</span>
                  </div>
                </div>
              </footer>
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
