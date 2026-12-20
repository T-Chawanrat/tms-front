import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, PackageSearch } from "lucide-react";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import AxiosInstance from "../../services/apiClient";
import Input from "../../components/tms/form/Input";
import { HorizontalTimeline, VerticalTimeline, type TrackingEvent } from "./TrackingTimeline";

type SearchType = "receive_code" | "serial_no" | "reference_no";
type Parcel = {
  receive_code: string;
  receive_business_id: number | null;
  receive_walkin_id: number | null;
  source_type: string | null;
  serial_id: string;
  serial_no: string;
  shipper_name: string | null;
  recipient_name: string | null;
  latest_status: TrackingEvent | null;
  history: TrackingEvent[];
};
type Response = { data: Parcel[]; page: number; has_more: boolean };

export default function TrackingPage({ orientation }: { orientation: "vertical" | "horizontal" }) {
  const [params] = useSearchParams();
  const initialType = params.get("type");
  const [type, setType] = useState<SearchType>(initialType === "serial_no" || initialType === "reference_no" ? initialType : "receive_code");
  const [value, setValue] = useState(params.get("value") || "");
  const [items, setItems] = useState<Parcel[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeSearch, setActiveSearch] = useState<{ type: SearchType; value: string } | null>(null);
  const [selectedSerials, setSelectedSerials] = useState<Record<string, string>>({});
  const groups = useMemo(() => {
    const result = new Map<string, Parcel[]>();
    for (const item of items) {
      const key = JSON.stringify([item.source_type, item.receive_business_id, item.receive_walkin_id, item.receive_code]);
      const group = result.get(key) || [];
      group.push(item);
      result.set(key, group);
    }
    return [...result.entries()];
  }, [items]);

  const search = async (searchType: SearchType, searchValue: string, nextPage: number) => {
    setLoading(true);
    setError("");
    try {
      const response = await AxiosInstance.get<Response>("/parcel-tracking", { params: { type: searchType, value: searchValue, page: nextPage } });
      setItems(response.data.data);
      setSelectedSerials({});
      setPage(response.data.page);
      setHasMore(response.data.has_more);
      setSearched(true);
      setActiveSearch({ type: searchType, value: searchValue });
    } catch {
      setItems([]);
      setHasMore(false);
      setSearched(false);
      setError("ไม่สามารถค้นหาสถานะพัสดุได้ กรุณาลองอีกครั้ง");
    } finally {
      setLoading(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value.trim()) void search(type, value.trim(), 1);
  };
  const query = new URLSearchParams({ type, value }).toString();

  useEffect(() => {
    if (value.trim()) void search(type, value.trim(), 1);
    // Search the values passed when navigating between the two preview pages.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="font-thai w-full min-w-0 space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">เช็กสถานะพัสดุ</h1>
        <div className="inline-flex gap-1 rounded-lg bg-slate-100 p-1 text-sm font-semibold">
          <Link
            to={`/parcel-tracking/vertical?${query}`}
            className={`rounded-lg px-4 py-2 ${orientation === "vertical" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}
          >
            แบบแนวตั้ง
          </Link>
          <Link
            to={`/parcel-tracking/horizontal?${query}`}
            className={`rounded-lg px-4 py-2 ${orientation === "horizontal" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}
          >
            แบบแนวนอน
          </Link>
        </div>
      </div>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <FormControl component="fieldset" sx={{ "& .MuiFormControlLabel-label": { fontFamily: "inherit" } }}>
          <RadioGroup
            row
            aria-label="ประเภทการค้นหา"
            name="tracking-search-type"
            value={type}
            onChange={(event) => setType(event.target.value as SearchType)}
          >
            <FormControlLabel value="receive_code" control={<Radio size="small" />} label="เลขบิล" />
            <FormControlLabel value="serial_no" control={<Radio size="small" />} label="SN" />
            <FormControlLabel value="reference_no" control={<Radio size="small" />} label="เลขอ้างอิง" />
          </RadioGroup>
        </FormControl>
        <div className="flex min-w-0 flex-1 items-center gap-2 max-sm:basis-full">
          <Input
            aria-label={type === "receive_code" ? "เลขบิล" : type === "serial_no" ? "เลข SN" : "เลขอ้างอิง"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={type === "receive_code" ? "กรอกเลขบิล" : type === "serial_no" ? "กรอกเลข SN" : "กรอกเลขอ้างอิง"}
            className="min-w-0 flex-1"
          />
          <button
            disabled={loading || !value.trim()}
            className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Search size={17} />
            {loading ? "กำลังค้นหา..." : "ค้นหา"}
          </button>
        </div>
      </form>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {!error && !items.length && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center text-slate-500">
          <PackageSearch className="mx-auto mb-3 text-slate-400" size={32} />
          <p>{searched ? "ไม่พบข้อมูลที่ค้นหา" : "เลือกประเภทและกรอกข้อมูลเพื่อค้นหาพัสดุ"}</p>
        </div>
      )}
      {groups.map(([groupKey, parcels]) => {
        const item = parcels.find((parcel) => parcel.serial_id === selectedSerials[groupKey]) || parcels[0];
        return (
          <article key={groupKey} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="mt-1 break-all text-base font-bold text-slate-900">{item.receive_code}</h2>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                  {parcels.length} SN ในบิลนี้
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="text-slate-500">
                  ผู้ส่ง <span className="font-medium text-slate-700">{item.shipper_name || "-"}</span>
                </span>
                <span aria-hidden="true" className="text-slate-400">
                  →
                </span>
                <span className="text-slate-500">
                  ผู้รับ <span className="font-medium text-slate-700">{item.recipient_name || "-"}</span>
                </span>
              </div>
            </div>
            <div className="grid lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)]">
              <div className="min-w-0 border-b border-slate-100 p-4 lg:border-b-0 lg:border-r">
                <p className="mb-2 px-2 text-xs font-semibold text-slate-500">รายการ SN</p>
                <div className="max-h-56 space-y-1 overflow-y-auto">
                  {parcels.map((parcel) => (
                    <button
                      type="button"
                      key={`${parcel.serial_id}-${parcel.serial_no}`}
                      onClick={() => setSelectedSerials((current) => ({ ...current, [groupKey]: parcel.serial_id }))}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm ${parcel === item ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-600 hover:bg-slate-50"}`}
                    >
                      <span className="block overflow-x-auto whitespace-nowrap">{parcel.serial_no}</span>
                      <span className="mt-0.5 block text-xs font-normal text-slate-500">
                        {parcel.latest_status?.status_message || "ไม่มีสถานะล่าสุด"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="min-w-0 p-5">
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">ประวัติของ SN</p>
                    <p className="mt-1 break-all font-bold text-slate-800">{item.serial_no}</p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                    {item.latest_status?.status_message || "ไม่มีสถานะล่าสุด"}
                  </span>
                </div>
                {orientation === "vertical" ? <VerticalTimeline events={item.history} /> : <HorizontalTimeline events={item.history} />}
              </div>
            </div>
          </article>
        );
      })}
      {activeSearch && (page > 1 || hasMore) && (
        <div className="flex items-center justify-center gap-4 text-sm">
          <button
            disabled={loading || page === 1}
            onClick={() => void search(activeSearch.type, activeSearch.value, page - 1)}
            className="rounded-lg border px-4 py-2 disabled:opacity-40"
          >
            ก่อนหน้า
          </button>
          <span>หน้า {page}</span>
          <button
            disabled={loading || !hasMore}
            onClick={() => void search(activeSearch.type, activeSearch.value, page + 1)}
            className="rounded-lg border px-4 py-2 disabled:opacity-40"
          >
            ถัดไป
          </button>
        </div>
      )}
    </div>
  );
}
