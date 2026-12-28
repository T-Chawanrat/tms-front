import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/apiClient";
import { formatDate } from "../../utils/dateTime";
import type { Pagination, ReceiveReportRow } from "../../types/receiveReport";
import AddonForm, { newDraft, type Draft } from "./AddonForm";
import AddonPrint from "./AddonPrint";

const steps = ["เลือกบิลอ้างอิง", "เพิ่มค่าใช้จ่าย", "ตรวจสอบและพิมพ์"];
const billKey = (bill: ReceiveReportRow) => JSON.stringify([bill.source_type, bill.receive_business_id, bill.receive_code]);
const input = "h-9 min-w-0 rounded-md border border-slate-300 bg-white px-3 text-xs focus:border-blue-500 focus:outline-none";

export default function SelectAddonBill() {
  const [bill, setBill] = useState<ReceiveReportRow | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const preview = location.pathname.endsWith("/print");
  const [loadingBill, setLoadingBill] = useState(false);
  const [warning, setWarning] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [filters, setFilters] = useState({ receive_code: "", receive_date_from: "", receive_date_to: "" });
  const [query, setQuery] = useState({ ...filters, page: 1 });
  const [rows, setRows] = useState<ReceiveReportRow[]>([]);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const step = preview ? 2 : bill ? 1 : 0;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    api.get<{ data: ReceiveReportRow[]; pagination: Pagination }>("/receive-report", {
      params: { ...query, limit: 15 }, signal: controller.signal,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setRows(data.data);
      setPages(Math.max(1, data.pagination.totalPages));
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [query]);

  const choose = async (row: ReceiveReportRow) => {
    const key = billKey(row);
    setWarning("");
    if (!drafts[key]) {
      const draft = newDraft(row, user?.warehouse_name || "");
      if (row.receive_business_id) {
        setLoadingBill(true);
        try {
          const { data } = await api.get("/receive-report/print/" + row.receive_business_id);
          const header = data.data.header;
          if (header.receive_code !== row.receive_code) throw new Error("Bill mismatch");
          draft.recipient = header.recipient_detail_name || draft.recipient;
          draft.tel = header.tel || "";
          draft.tax = header.recipient_tax_id || "";
          draft.address = [header.address, header.subdistrict_name, header.district_name, header.province_name, header.zip_code].filter(Boolean).join(" ");
        } catch {
          setWarning("โหลดรายละเอียดผู้รับไม่ครบ กรุณาตรวจสอบข้อมูลก่อนพิมพ์");
        } finally {
          setLoadingBill(false);
        }
      }
      setDrafts((prev) => ({ ...prev, [key]: draft }));
    }
    setBill(row);
  };

  return (
    <main className="space-y-3 px-1 py-2 text-sm text-slate-800">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base font-semibold">ค่าใช้จ่ายเพิ่มเติม</h1>
        <span className="rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">
          ทดลองใช้งาน · ร่างจะหายเมื่อออกจากหมวดหรือรีเฟรช
        </span>
      </header>
      <ol className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 sm:gap-5">
        {steps.map((name, i) => (
          <li key={name} aria-current={step === i ? "step" : undefined}
            className={"flex items-center gap-2 text-xs font-semibold sm:text-sm " + (i === step ? "text-blue-700" : "text-slate-500")}>
            {i > 0 && <ChevronRight size={15} className="text-slate-300" />}
            <span className={"grid size-6 shrink-0 place-items-center rounded-full text-xs " +
              (i <= step ? "bg-blue-600 text-white" : "bg-slate-100")}>
              {i < step ? <Check size={14} /> : i + 1}
            </span>
            <span className={i === step ? "" : "hidden sm:inline"}>{name}</span>
          </li>
        ))}
      </ol>

      {preview ? (
        <AddonPrint drafts={Object.values(drafts)} initial={location.state?.key}
          onEdit={(draft) => { setBill(draft?.bill ?? null); setWarning(""); navigate("/bill-addons"); }}
          getKey={billKey} />
      ) : bill ? (
        <>
          {warning && <p className="text-amber-700">{warning}</p>}
          <AddonForm draft={drafts[billKey(bill)]}
            onChange={(draft) => setDrafts({ ...drafts, [billKey(bill)]: draft })}
            onBack={() => setBill(null)}
            onPreview={() => { navigate("/bill-addons/print", { state: { key: billKey(bill) } }); setBill(null); }} />
        </>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <form className="flex flex-wrap items-end gap-3 p-3 text-xs" onSubmit={(e) => {
            e.preventDefault();
            setQuery({ ...filters, receive_code: filters.receive_code.trim(), page: 1 });
          }}>
            <label className="grid min-w-0 flex-1 basis-56 gap-1">ค้นหาบิล
              <input className={input} placeholder="เลขบิล / SN / เลขอ้างอิง" value={filters.receive_code}
                onChange={(e) => setFilters({ ...filters, receive_code: e.target.value })} />
            </label>
            <label className="grid gap-1">วันที่บิล ตั้งแต่
              <input type="date" className={input} value={filters.receive_date_from} max={filters.receive_date_to || undefined}
                onChange={(e) => setFilters({ ...filters, receive_date_from: e.target.value })} />
            </label>
            <label className="grid gap-1">ถึง
              <input type="date" className={input} value={filters.receive_date_to} min={filters.receive_date_from}
                onChange={(e) => setFilters({ ...filters, receive_date_to: e.target.value })} />
            </label>
            <button className="flex h-9 items-center gap-2 rounded-md bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700">
              <Search size={15} /> ค้นหา
            </button>
          </form>
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-xs">
              <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
                <tr>{["วันที่บิล", "เลขบิล / อ้างอิง", "ลูกค้า", "ผู้รับ", "ปลายทาง", ""].map((name) =>
                  <th key={name} className="px-4 py-2 font-semibold">{name}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading || error || !rows.length ? (
                  <tr><td colSpan={6} className="p-10 text-center text-slate-500">
                    {loading ? "กำลังโหลดรายการบิล…" : error ? "โหลดบิลไม่ได้ กรุณากดค้นหาอีกครั้ง" : "ไม่พบบิลตามเงื่อนไข"}
                  </td></tr>
                ) : rows.map((row) => (
                  <tr key={billKey(row)} className="hover:bg-blue-50/50">
                    <td className="px-4 py-2">{formatDate(row.receive_date)}</td>
                    <td className="px-4 py-2 font-semibold">{row.receive_code}
                      <div className="max-w-52 truncate font-normal text-slate-500">{row.reference_no || "–"}</div>
                    </td>
                    <td className="px-4 py-2">{row.customer_name || "–"}</td>
                    <td className="px-4 py-2">{row.recipient_name || "–"}</td>
                    <td className="px-4 py-2">{[row.district_name, row.province_name].filter(Boolean).join(" ") || "–"}</td>
                    <td className="px-4 py-2 text-right">
                      {row.is_deleted === "Y" ? <span className="text-red-600">ยกเลิกแล้ว</span> :
                        <button disabled={loadingBill || !row.receive_code} onClick={() => choose(row)}
                          className="inline-flex items-center gap-2 rounded-md bg-blue-50 px-3 py-2 font-semibold text-blue-700 hover:bg-blue-100">
                          {loadingBill ? "กำลังโหลด…" : drafts[billKey(row)] ? "แก้ไขร่าง" : "เลือกบิล"} <ArrowRight size={14} />
                        </button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!loading && !error && pages > 1 && (
            <div className="flex items-center justify-end gap-3 border-t border-slate-200 p-3 text-xs">
              <button aria-label="หน้าก่อนหน้า" disabled={query.page === 1} className="disabled:opacity-30" onClick={() => setQuery({ ...query, page: query.page - 1 })}><ChevronLeft size={18} /></button>
              หน้า {query.page} / {pages}
              <button aria-label="หน้าถัดไป" disabled={query.page >= pages} className="disabled:opacity-30" onClick={() => setQuery({ ...query, page: query.page + 1 })}><ChevronRight size={18} /></button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
