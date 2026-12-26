import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Image, Maximize2, X } from "lucide-react";
import { CircleMarker, MapContainer, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import Dialog from "@mui/material/Dialog";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Lightbox from "yet-another-react-lightbox";
import Inline from "yet-another-react-lightbox/plugins/inline";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import BaseModal from "../../components/tms/modal/BaseModal";
import { getUploadUrl } from "../../services/uploadUrl";
import { formatThaiDateTime } from "../../utils/dateTime";

export type DeliveryProof = {
  delivered_datetime: string | null;
  lat: number | string | null;
  lng: number | string | null;
  accuracy_m: number | string | null;
  proof_images: string[];
  signature_images: string[];
};

type Props = { delivery: DeliveryProof; serial: string; bill: string };

export default function DeliveryProofs({ delivery, serial, bill }: Props) {
  const [open, setOpen] = useState(false);
  const { lat, lng, accuracy_m, delivered_datetime, proof_images, signature_images = [] } = delivery;
  const point: [number, number] | null =
    lat != null && lng != null && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180
      ? [Number(lat), Number(lng)] : null;


  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[13px] font-semibold text-blue-700 hover:bg-blue-100">
        <Image size={16} /> หลักฐานการจัดส่ง
      </button>
      {open && (
        <BaseModal open size={920} title="หลักฐานการจัดส่ง" onClose={() => setOpen(false)}>
          <div className="space-y-4 text-sm text-slate-700">
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              <span>เลขบิล <b>{bill}</b></span>
              <span>SN <b>{serial}</b></span>
              {delivered_datetime && <span>เวลาส่ง <b>{formatThaiDateTime(delivered_datetime)}</b></span>}
            </div>
            <div className="grid gap-5 md:gap-y-2 md:grid-cols-[minmax(0,1.35fr)_minmax(260px,1fr)]">
              <ProofGallery photos={proof_images} signatures={signature_images} />
              <section className="grid min-w-0 gap-2 md:row-span-3 md:grid-rows-subgrid">
                <h3 className="self-center font-semibold">ตำแหน่งที่บันทึกตอนจัดส่ง</h3>
                {point ? (
                  <>
                    <MapContainer center={point} zoom={16} className="h-[clamp(180px,32dvh,280px)] rounded-xl" scrollWheelZoom={false}>
                      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
                      <CircleMarker center={point} radius={8} pathOptions={{ color: "#fff", fillColor: "#2563eb", fillOpacity: 1 }} />
                    </MapContainer>
                    <div>
                      <p>{point.join(", ")} {accuracy_m != null && `(±${Math.round(Number(accuracy_m))} ม.)`}</p>
                      <a href={`https://www.google.com/maps/search/?api=1&query=${point.join(",")}`}
                        target="_blank" rel="noopener noreferrer" className="text-blue-700">
                        เปิดใน Google Maps <ExternalLink className="inline" size={14} />
                      </a>
                    </div>
                  </>
                ) : <p>ไม่มีข้อมูลพิกัด</p>}
              </section>
            </div>
          </div>
        </BaseModal>
      )}
    </>
  );
}

function ProofGallery({ photos, signatures }: { photos: string[]; signatures: string[] }) {
  const [showSignature, setShowSignature] = useState(!photos.length && !!signatures.length);
  const [fullscreen, setFullscreen] = useState(false);
  const [positions, setPositions] = useState([0, 0]);
  const [failed, setFailed] = useState<string[]>([]);
  const strip = useRef<HTMLDivElement>(null);
  const slider = useRef<SwiperInstance | null>(null);
  const group = showSignature ? 1 : 0;
  const images = showSignature ? signatures : photos;
  const index = positions[group];
  const active = images[index];
  const label = showSignature ? "ลายเซ็นผู้รับ" : "รูปจัดส่ง";
  const slides = useMemo(() => images.map((path, i) => ({ src: getUploadUrl(path), alt: label + " " + (i + 1) })), [images, label]);
  const select = (next: number) => slider.current?.slideTo(next);
  const remember = (next: number) => {
    if (next !== index && next >= 0 && next < images.length) {
      setPositions((previous) => previous.map((value, i) => i === group ? next : value));
    }
  };

  useEffect(() => {
    const row = strip.current;
    const thumb = row?.children[index] as HTMLElement | undefined;
    if (row && thumb) row.scrollTo({ left: thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2, behavior: "smooth" });
  }, [index, group]);

  return (
    <section className="grid min-w-0 gap-2 md:row-span-3 md:grid-rows-subgrid" aria-label="หลักฐานของบิล"
      onKeyDown={(event) => {
        if (fullscreen) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        select(index + (event.key === "ArrowRight" ? 1 : -1));
      }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleButtonGroup
          exclusive size="small" color="primary" value={group} aria-label="ประเภทหลักฐาน"
          onChange={(_, value) => { if (value !== null) setShowSignature(value === 1); }}
          sx={{ "& .MuiToggleButton-root": { fontFamily: "inherit", fontSize: 12, fontWeight: 600, px: 1.25, py: 0.5 } }}
        >
          <ToggleButton value={0}>รูปจัดส่ง ({photos.length})</ToggleButton>
          <ToggleButton value={1}>ลายเซ็นผู้รับ ({signatures.length})</ToggleButton>
        </ToggleButtonGroup>
        <button type="button" disabled={!active} onClick={() => setFullscreen(true)}
          className="inline-flex items-center gap-1 text-xs text-blue-700 disabled:invisible">
          เปิดรูปเต็มขนาด <Maximize2 size={14} />
        </button>
      </div>
      <div className="grid h-[clamp(180px,32dvh,280px)] grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-1 items-center rounded-xl border border-slate-200 bg-slate-50">
        {images.length > 1 && (
          <button type="button" aria-label="รูปก่อนหน้า" disabled={!index} onClick={() => select(index - 1)}
            className="grid h-full w-9 place-items-center text-slate-600 hover:text-blue-700 disabled:opacity-25">
            <ChevronLeft />
          </button>
        )}
        {active ? (
          <Swiper key={group} initialSlide={index} speed={260} grabCursor={images.length > 1}
            className="col-start-2 row-start-1 h-full min-w-0 w-full"
            onSwiper={(instance) => { slider.current = instance; }}
            onSlideChange={(instance) => remember(instance.activeIndex)}>
            {slides.map(({ src, alt }) => (
              <SwiperSlide key={src}>
                {failed.includes(src) ? (
                  <p className="grid h-full place-items-center text-slate-500">โหลดรูปไม่สำเร็จ</p>
                ) : (
                  <button type="button" onClick={() => setFullscreen(true)} aria-label={"ขยาย" + alt}
                    className="h-full w-full cursor-zoom-in">
                    <img src={src} alt={alt} draggable={false} decoding="async"
                      onError={() => setFailed((prev) => [...prev, src])}
                      className="h-full w-full select-none object-contain" />
                  </button>
                )}
              </SwiperSlide>
            ))}
          </Swiper>
        ) : (
          <p className="col-start-2 row-start-1 text-center text-slate-500">ไม่มี{label}</p>
        )}
        {images.length > 1 && (
          <button type="button" aria-label="รูปถัดไป" disabled={index === images.length - 1} onClick={() => select(index + 1)}
            className="grid h-full w-9 place-items-center text-slate-600 hover:text-blue-700 disabled:opacity-25">
            <ChevronRight />
          </button>
        )}
      </div>
      {Math.max(photos.length, signatures.length) > 1 && (
        <div className="flex h-16 items-center gap-3">
          <div ref={strip} className="relative flex h-full min-w-0 items-start gap-2 overflow-x-auto p-1">
            {images.map((path, i) => (
              <button type="button" key={path} aria-pressed={index === i} onClick={() => select(i)}
                className="shrink-0 rounded-md border border-slate-200 aria-pressed:ring-2 aria-pressed:ring-blue-600">
                <img src={getUploadUrl(path)} alt={label + " " + (i + 1)}
                  className={showSignature ? "h-10 w-16 object-contain" : "size-10 rounded-md object-cover"} />
              </button>
            ))}
          </div>
          {active && <span aria-live="polite" className="ml-auto shrink-0 text-xs font-medium tabular-nums text-slate-600">{index + 1} / {images.length}</span>}
        </div>
      )}
      <Dialog fullScreen open={fullscreen} onClose={() => setFullscreen(false)}
        aria-label={label} slotProps={{ paper: { sx: { bgcolor: "black" } } }}>
        <div className="h-full w-full touch-none" onWheelCapture={(event) => event.stopPropagation()}>
          <Lightbox
            plugins={[Inline, Zoom]}
            slides={slides}
            index={index}
            on={{ view: ({ index: next }) => {
              if (slider.current?.activeIndex !== next) slider.current?.slideTo(next, 0);
            } }}
            animation={{ swipe: 260, navigation: 260 }}
            controller={{ touchAction: "none" }}
            carousel={{ finite: true, padding: 0, preload: 1 }}
            zoom={{ maxZoomPixelRatio: 3, doubleClickMaxStops: 2 }}
            labels={{ Previous: "รูปก่อนหน้า", Next: "รูปถัดไป", "Zoom in": "ซูมเข้า", "Zoom out": "ซูมออก" }}
          />
        </div>
        <button type="button" aria-label="ออกจากเต็มจอ" onClick={() => setFullscreen(false)}
          className="absolute left-2 top-2 z-10 grid size-11 place-items-center rounded-full bg-black/60 text-white">
          <X size={22} />
        </button>
        {images.length > 1 && (
          <span className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">
            {index + 1} / {images.length}
          </span>
        )}
      </Dialog>
    </section>
  );
}
