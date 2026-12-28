import { ArrowLeft, FileText, Plus, Trash2 } from "lucide-react";
import type { ReceiveReportRow } from "../../types/receiveReport";
import { formatDate } from "../../utils/dateTime";

const charges = ["ค่าบริการจัดส่งสินค้าต่างอำเภอ", "ค่ายกของ", "ค่าข้ามเกาะ", "ค่ารอสินค้า", "ค่าจัดส่งซ้ำ"];
const field = "min-w-0 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const newLine = () => ({ name: "", qty: "1", unit: "ครั้ง", price: "" });
export function newDraft(bill: ReceiveReportRow, branch: string) {
  const today = new Date();
  return {
    bill, branch, number: "", date: new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    recipient: bill.recipient_detail_name || bill.recipient_name || bill.customer_name || "",
    address: [bill.address, bill.subdistrict_name, bill.district_name, bill.province_name, bill.zip_code].filter(Boolean).join(" "),
    tel: bill.tel || "", tax: "", payment: "", lines: [newLine()],
  };
}
export type Draft = ReturnType<typeof newDraft>;
type Line = Draft["lines"][number];
export const amount = (line: Line) => Math.round(Number(line.price) * 100) * Number(line.qty);
export const total = (draft: Draft) => draft.lines.reduce((sum, line) => sum + amount(line), 0);
export const money = (satang: number) => (satang / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const payments = ["เงินสด", "พร้อมเพย์", "โอนเข้าบัญชีบริษัท"];
export const ready = (draft: Draft) => Boolean(draft.recipient.trim() && draft.date && draft.lines.length &&
  draft.lines.every((line) => line.name.trim() && line.unit.trim() && /^[1-9]\d{0,4}$/.test(line.qty) &&
    /^\d{1,8}(\.\d{1,2})?$/.test(line.price) && amount(line) > 0) && Number.isSafeInteger(total(draft)));

type Props = { draft: Draft; onChange: (draft: Draft) => void; onBack: () => void; onPreview: () => void };

export default function AddonForm({ draft, onChange, onBack, onPreview }: Props) {
  const { bill, lines } = draft;
  const change = (fields: Partial<Draft>) => onChange({ ...draft, ...fields });
  const update = (index: number, patch: Partial<Line>) =>
    change({ lines: lines.map((line, i) => i === index ? { ...line, ...patch } : line) });
  const info = [
    ["number", "เลขที่เอกสาร"], ["date", "วันที่ออกเอกสาร"], ["branch", "สาขา"],
    ["recipient", "ผู้รับสินค้า / ผู้จ่ายเงิน"], ["tel", "โทรศัพท์"], ["tax", "เลขประจำตัวผู้เสียภาษี"],
    ["address", "ที่อยู่"],
  ] as const;

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ready(draft)) onPreview(); }}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs">
        <button type="button" onClick={onBack} className="flex items-center gap-1 font-semibold text-blue-700"><ArrowLeft size={15} /> เลือกบิลอื่น</button>
        <strong className="text-sm">{bill.receive_code}</strong>
        <span>วันที่เปิดบิล {formatDate(bill.receive_date)}</span>
        <span>{bill.customer_name}</span><span>{bill.total_serial} SN</span>
      </div>
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 font-semibold">ข้อมูลใบส่งของ / ใบรับเงิน</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {info.map(([key, label]) => (
            <label key={key} className={"grid gap-1 text-xs text-slate-600 " + (key === "address" ? "sm:col-span-2" : "")}>
              {label}
              <input className={field} type={key === "date" ? "date" : "text"} value={draft[key]}
                placeholder={key === "number" ? "เว้นว่างได้สำหรับฉบับร่าง" : label}
                required={key === "recipient" || key === "date"} onChange={(e) => change({ [key]: e.target.value })} />
            </label>
          ))}
          <label className="grid gap-1 text-xs text-slate-600">ชำระโดย
            <select className={field} value={draft.payment} onChange={(e) => change({ payment: e.target.value })}>
              <option value="">เว้นไว้ระบุภายหลัง</option>
              {payments.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">รายการค่าใช้จ่ายเพิ่มเติม</h2>
          <button type="button" className="flex items-center gap-1 rounded-md border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700"
            onClick={() => change({ lines: [...lines, newLine()] })}><Plus size={15} /> เพิ่มรายการ</button>
        </div>
        <datalist id="addon-types">{charges.map((name) => <option key={name} value={name} />)}</datalist>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-600"><tr>
              {["รายการ", "จำนวน", "หน่วย", "ราคา / หน่วย", "จำนวนเงิน (บาท)", ""].map((name) =>
                <th key={name} className="p-2 font-medium">{name}</th>)}
            </tr></thead>
            <tbody>{lines.map((line, i) => (
              <tr key={i} className="border-b border-slate-100">
                <td className="p-1">
                  <input className={field} required list="addon-types" placeholder="เลือกหรือพิมพ์รายการ" aria-label="รายการ" value={line.name}
                    onChange={(e) => update(i, { name: e.target.value })} />
                  {Number(bill.total_serial) > 0 && (
                    <button type="button" className="mt-1 text-xs text-blue-700 hover:underline"
                      onClick={() => update(i, { qty: String(bill.total_serial), unit: "กล่อง" })}>
                      ใช้จำนวนตามบิล ({bill.total_serial} กล่อง)
                    </button>
                  )}
                </td>
                <td className="w-24 p-1"><input className={field} required type="number" min={1} max={99999} aria-label="จำนวน" value={line.qty}
                  onChange={(e) => update(i, { qty: e.target.value })} /></td>
                <td className="w-24 p-1"><input className={field} required aria-label="หน่วย" value={line.unit}
                  onChange={(e) => update(i, { unit: e.target.value })} /></td>
                <td className="w-32 p-1"><input className={field + " text-right"} required type="number" step="0.01" min="0.01" max="99999999.99"
                  aria-label="ราคาต่อหน่วย" placeholder="0.00" value={line.price} onChange={(e) => update(i, { price: e.target.value })} /></td>
                <td className="w-32 px-2 text-right text-sm font-semibold tabular-nums">{money(amount(line))}</td>
                <td className="w-10 text-center"><button type="button" className="text-slate-400 hover:text-red-600 disabled:opacity-30"
                  aria-label={"ลบรายการ " + (i + 1)} disabled={lines.length === 1}
                  onClick={() => change({ lines: lines.filter((_, j) => i !== j) })}><Trash2 size={16} /></button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">คิดเฉพาะค่าใช้จ่ายเพิ่มเติม ยอดบิลขนส่งเดิมไม่เปลี่ยน</p>
          <div>รวมทั้งสิ้น <b className="mx-2 text-xl tabular-nums text-blue-700">{money(total(draft))}</b> บาท</div>
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {!ready(draft) && <span className="text-xs text-slate-500">กรอกผู้รับ วันที่ รายการ จำนวนเต็มบวก หน่วย และราคามากกว่า 0 ไม่เกิน 2 ตำแหน่งทศนิยม</span>}
        <button disabled={!ready(draft)} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-40">
          <FileText size={16} /> ตรวจสอบและพิมพ์
        </button>
      </div>
    </form>
  );
}
