import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, PackageSearch } from "lucide-react";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import AxiosInstance from "../../services/apiClient";
import Input from "../../components/tms/form/Input";
import { TrackingTimeline, type TrackingEvent } from "./TrackingTimeline";
import DeliveryProofs, { type DeliveryProof } from "./DeliveryProofs";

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
  delivery: DeliveryProof | null;
};
type Response = { data: Parcel[]; page: number; has_more: boolean };

export default function TrackingPage() {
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

  useEffect(() => {
    if (value.trim()) void search(type, value.trim(), 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="font-thai w-full min-w-0 space-y-3 p-3 sm:p-4 text-[13px]">
      <h1 className="text-base font-semibold text-slate-900">เช็กสถานะพัสดุ</h1>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <FormControl component="fieldset" sx={{ "& .MuiFormControlLabel-label": { fontFamily: "inherit", fontSize: 14 }, "& .MuiRadio-root": { p: 0.875 } }}>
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
            className="min-w-0 flex-1 !h-[38px] !text-[13px]"
          />
          <button
            disabled={loading || !value.trim()}
            className="flex h-[38px] shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-[13px] font-semibold text-white disabled:opacity-50"
          >
            <Search size={15} />
            {loading ? "กำลังค้นหา..." : "ค้นหา"}
          </button>
        </div>
      </form>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-[13px] text-red-700">
          {error}
        </p>
      )}
      {!error && !items.length && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-9 text-center text-slate-500">
          <PackageSearch className="mx-auto mb-2.5 text-slate-400" size={28} />
          <p>{searched ? "ไม่พบข้อมูลที่ค้นหา" : "เลือกประเภทและกรอกข้อมูลเพื่อค้นหาพัสดุ"}</p>
        </div>
      )}
      {groups.map(([groupKey, parcels]) => {
        const item = parcels.find((parcel) => parcel.serial_id === selectedSerials[groupKey]) || parcels[0];
        return (
          <article key={groupKey} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="mt-0.5 break-all text-[15px] font-semibold text-slate-900">{item.receive_code}</h2>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                  {parcels.length} SN ในบิลนี้
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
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
              <div className="min-w-0 border-b border-slate-100 p-3 lg:border-b-0 lg:border-r">
                <p className="mb-2 px-2 text-xs font-semibold text-slate-500">รายการ SN</p>
                <List disablePadding component="div" aria-label={`รายการ SN ของบิล ${item.receive_code}`}
                  sx={{
                    maxHeight: { xs: "min(40dvh, 320px)", lg: "min(60dvh, 560px)" },
                    overflowY: "auto", display: "grid", gap: 0.5,
                  }}>
                  {parcels.map((parcel) => (
                    <ListItemButton
                      key={`${parcel.serial_id}-${parcel.serial_no}`}
                      selected={parcel === item}
                      aria-pressed={parcel === item}
                      onClick={() => setSelectedSerials((current) => ({ ...current, [groupKey]: parcel.serial_id }))}
                      sx={{
                        minWidth: 0, borderRadius: 2, px: 1.25, py: 0.75, color: "#475569",
                        "&.Mui-selected": { bgcolor: "#eff6ff", color: "#1d4ed8", boxShadow: "inset 3px 0 #2563eb" },
                        "&.Mui-selected:hover": { bgcolor: "#dbeafe" },
                      }}
                    >
                      <ListItemText
                        sx={{ my: 0 }}
                        primary={parcel.serial_no}
                        secondary={parcel.latest_status?.status_message || "ไม่มีสถานะล่าสุด"}
                        slotProps={{
                          primary: { sx: { fontFamily: "inherit", fontSize: 13, fontWeight: parcel === item ? 600 : 400, overflowWrap: "anywhere" } },
                          secondary: { sx: { fontFamily: "inherit", fontSize: 12, color: "#64748b", mt: 0.25 } },
                        }}
                      />
                    </ListItemButton>
                  ))}
                </List>
              </div>
              <div className="min-w-0 p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">ประวัติของ SN</p>
                    <p className="mt-0.5 break-all text-sm font-semibold text-slate-800">{item.serial_no}</p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                    {item.latest_status?.status_message || "ไม่มีสถานะล่าสุด"}
                  </span>
                </div>
                <TrackingTimeline events={item.history} />
                {item.delivery && (
                  <DeliveryProofs key={item.serial_id} delivery={item.delivery} serial={item.serial_no} bill={item.receive_code} />
                )}
              </div>
            </div>
          </article>
        );
      })}
      {activeSearch && (page > 1 || hasMore) && (
        <div className="flex items-center justify-center gap-3 text-[13px]">
          <button
            disabled={loading || page === 1}
            onClick={() => void search(activeSearch.type, activeSearch.value, page - 1)}
            className="rounded-lg border px-3.5 py-1.5 disabled:opacity-40"
          >
            ก่อนหน้า
          </button>
          <span>หน้า {page}</span>
          <button
            disabled={loading || !hasMore}
            onClick={() => void search(activeSearch.type, activeSearch.value, page + 1)}
            className="rounded-lg border px-3.5 py-1.5 disabled:opacity-40"
          >
            ถัดไป
          </button>
        </div>
      )}
    </div>
  );
}
