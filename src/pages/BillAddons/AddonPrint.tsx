import { useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, Plus, Printer } from "lucide-react";
import { formatDate } from "../../utils/dateTime";
import { amount, money, payments, ready, total, type Draft } from "./AddonForm";

function thaiNumber(value: number): string {
  if (value >= 1000000) return thaiNumber(Math.floor(value / 1000000)) + "ล้าน" + thaiNumber(value % 1000000);
  const digits = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  const units = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
  return Array.from(String(value)).reverse().reduceRight((text, digit, i) => {
    const n = Number(digit);
    if (!n) return text;
    let word = digits[n];
    if (i === 1 && n <= 2) word = n === 2 ? "ยี่" : "";
    if (i === 0 && n === 1 && value > 1) word = "เอ็ด";
    return text + word + units[i];
  }, "");
}

function amountText(satang: number) {
  const baht = Math.floor(satang / 100);
  return (baht ? thaiNumber(baht) + "บาท" : "") + (satang % 100 ? thaiNumber(satang % 100) + "สตางค์" : "ถ้วน");
}

const styles = `
.addon-receipt { box-sizing:border-box; display:flex; flex-direction:column; width:210mm; min-height:147mm; padding:7mm 9mm; font: 10pt/1.35 Sarabun, Tahoma, sans-serif; color:#111; background:white; overflow-wrap:anywhere; break-inside:avoid; border-bottom:1px dashed #888 }
.addon-receipt header {display:flex; align-items:center; gap:3mm; border-bottom:1.5px solid #222; padding-bottom:2mm; font-size:9pt}
.addon-receipt .party {display:grid; grid-template-columns: 3fr 2fr; gap:2mm; margin:2mm 0}
.addon-receipt dl {display:grid;grid-template-columns:23mm 1fr;align-content:start;border:1px solid #888;border-radius:4px;padding:1.5mm; font-size:9pt}
.addon-receipt table {border-collapse:collapse;table-layout:fixed;width:100%;font-size:9.5pt}
.addon-receipt th,.addon-receipt td {border:1px solid #666; padding:1mm 1.5mm; vertical-align:top}
.addon-receipt tr {break-inside:avoid}
.addon-receipt .payment {display:flex;gap:4mm;flex-wrap:wrap;margin-top:1.5mm;font-size:9pt}
.addon-receipt footer {margin-top:auto;display:flex;justify-content:space-around;text-align:center;padding-top:12mm;font-size:9pt;break-inside:avoid}
.addon-receipt footer div {border-top:1px dotted #444;width:68mm;padding-top:1mm}
.addon-output {display:none}
@media print {
  @page {size:A4 portrait;margin:0}
  body:has(> .addon-output) > :not(.addon-output) {display:none!important}
  html, body {margin:0!important;padding:0!important;height:auto!important;overflow:visible!important;background:white!important}
  .addon-output {display:block!important}
}
`;

function Receipt({ draft }: { draft: Draft }) {
  const { bill } = draft;
  const serials = bill.serials?.map((s) => s.serial_no).filter(Boolean) ?? [];
  const sum = total(draft);
  return (
    <article className="addon-receipt">
      <header>
        <img src="/logo.jpg" alt="Trantech" style={{ width: "29mm", height: "auto" }} />
        <div>
          <b>Trantech Management Groups CO., LTD.</b><br />
          <b>บริษัท ทรานเทค แมนเนจเม้นท์ กรุ๊ป จำกัด (สำนักงานใหญ่)</b><br />
          19/13 หมู่ 2 ต.คลองข่อย อ.ปากเกร็ด จ.นนทบุรี 11120<br />
          เลขประจำตัวผู้เสียภาษี 0105560067074
        </div>
        <div style={{ marginLeft: "auto", textAlign: "right" }}>
          <strong style={{ fontSize: "15pt" }}>ใบส่งของ / ใบรับเงิน</strong><br />
          DELIVERY NOTE / RECEIPT<br />
          <b style={{ border: "1px solid", padding: "0 8px", borderRadius: 3 }}>ฉบับร่าง</b>
        </div>
      </header>
      <div className="party">
        <dl>
          <dt>ผู้รับสินค้า</dt><dd><b>{draft.recipient}</b></dd>
          <dt>ที่อยู่</dt><dd>{draft.address || "–"}</dd>
          <dt>โทร</dt><dd>{draft.tel || "–"}</dd>
          <dt>เลขผู้เสียภาษี</dt><dd>{draft.tax || "–"}</dd>
        </dl>
        <dl>
          <dt>เลขที่</dt><dd><b>{draft.number || ".............................."}</b></dd>
          <dt>วันที่</dt><dd>{formatDate(draft.date)}</dd>
          <dt>วันเปิดบิล</dt><dd>{formatDate(bill.receive_date)}</dd>
          <dt>สาขา</dt><dd>{draft.branch || "–"}</dd>
        </dl>
      </div>
      <table>
        <thead><tr><th style={{ width: "12mm" }}>ลำดับ</th><th>รายการ</th><th style={{ width: "28mm" }}>จำนวน</th><th style={{ width: "32mm" }}>จำนวนเงิน</th></tr></thead>
        <tbody>
          {draft.lines.map((line, i) => (
            <tr key={i}>
              <td className="text-center">{i + 1}</td>
              <td>{line.name}
                {i === 0 && <div style={{ fontSize: "8pt", marginTop: "1mm" }}>
                  <b>{bill.receive_code}</b> ({bill.total_serial} กล่อง)　{serials.join(" · ")}
                </div>}
              </td>
              <td className="text-center">{line.qty} {line.unit}</td>
              <td className="text-right">{money(amount(line))}</td>
            </tr>
          ))}
          <tr className="font-bold"><td colSpan={2} className="text-center">({amountText(sum)})</td>
            <td className="text-right">รวมเงิน</td><td className="text-right">{money(sum)}</td></tr>
        </tbody>
      </table>
      <div className="payment"><b>ชำระโดย</b>{payments.map((name) => (
        <span key={name}><span style={{ display: "inline-block", border: "1px solid", width: "3mm", height: "3mm", textAlign: "center", lineHeight: "3mm" }}>{draft.payment === name ? "×" : ""}</span> {name}</span>
      ))}</div>
      <footer>
        <div><b>ผู้รับสินค้า / ผู้จ่ายเงิน</b><br />วันที่ ........ / ........ / ........</div>
        <div><b>ผู้ส่งสินค้า / ผู้รับเงิน</b><br />วันที่ ........ / ........ / ........</div>
      </footer>
      <small>ออกโดยระบบ TMS · {draft.branch}</small>
    </article>
  );
}

type Props = { drafts: Draft[]; initial?: string; onEdit: (draft?: Draft) => void; getKey: (bill: Draft["bill"]) => string };

export default function AddonPrint({ drafts, initial, onEdit, getKey }: Props) {
  const [selected, setSelected] = useState(() => drafts.filter((d) => ready(d) && (!initial || getKey(d.bill) === initial)).map((d) => getKey(d.bill)));
  const picked = drafts.filter((d) => selected.includes(getKey(d.bill)) && ready(d));
  const receipts = picked.map((draft) => <Receipt draft={draft} key={getKey(draft.bill)} />);
  const print = async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>(".addon-output img"), (image) => image.decode().catch(() => null)));
    window.print();
  };

  return (
    <>
      <style>{styles}</style>
      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <button onClick={() => onEdit()} className="inline-flex items-center gap-1 text-blue-700"><Plus size={16} /> เลือกบิลเพิ่ม</button>
          <button disabled={!picked.length} onClick={print} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-40">
            <Printer size={16} /> พิมพ์ / บันทึก PDF ({picked.length} ใบ)
          </button>
        </div>
        {!drafts.length && <p className="py-8 text-center text-slate-500">ยังไม่มีร่าง เลือกบิลเพื่อเพิ่มค่าใช้จ่าย</p>}
        {drafts.map((draft) => {
          const key = getKey(draft.bill);
          return (
            <div key={key} className="flex flex-wrap items-center gap-3 border-t border-slate-100 py-2 text-xs">
              <label className="flex flex-1 items-center gap-2">
                <input type="checkbox" disabled={!ready(draft)} checked={selected.includes(key)}
                  onChange={(e) => setSelected(e.target.checked ? [...selected, key] : selected.filter((id) => id !== key))} />
                <b>{draft.bill.receive_code}</b> {draft.recipient}
              </label>
              <span>{ready(draft) ? money(total(draft)) + " บาท" : "ข้อมูลยังไม่ครบ"}</span>
              <button onClick={() => onEdit(draft)} className="inline-flex items-center gap-1 text-blue-700"><Pencil size={13} /> แก้ไข</button>
            </div>
          );
        })}
      </div>
      {!!picked.length && (
        <>
          <p className="text-xs text-slate-500">ตัวอย่าง A4 · สำหรับ PDF เลือกบันทึกเป็น PDF ขนาดจริง 100% และปิดหัวกระดาษกับท้ายกระดาษ</p>
          <div className="overflow-auto rounded-xl bg-slate-200 p-3">
            <div className="mx-auto w-fit shadow-sm">{receipts}</div>
          </div>
          {createPortal(<div className="addon-output">{receipts}</div>, document.body)}
        </>
      )}
    </>
  );
}
