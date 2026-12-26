import { useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary } from "@mui/material";
import { ChevronDown } from "lucide-react";
import { money } from "./createReceiveConfig";
import type { PackageRow } from "../../types/receive";

type PackageSectionProps = {
  documentOptions?: { sn: string; index: number; value: string }[];
  documentIndex: string;
  onSelectDocument: (value: string) => void;
  packageRows: PackageRow[];
  totalPrice: number;
  packageTotal: (row: PackageRow) => number;
  onAdd: () => void;
  onDelete: (index: number) => void;
  disabled?: boolean;
};

const displayValue = (value?: string | number | null) => {
  if (value === undefined || value === null || value === "") return "-";
  return String(value);
};

const safeNumber = (value?: string | number | null) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : 0;
};

const safeQty = (value?: string | number | null) => {
  const numberValue = safeNumber(value);
  return numberValue > 0 ? numberValue : 1;
};

const actionButtonClass = (disabled: boolean) =>
  `rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
    disabled ? "cursor-not-allowed bg-slate-300 text-slate-500" : "bg-blue-600 text-white hover:bg-blue-700"
  }`;

export default function PackageSection({ documentOptions, documentIndex, onSelectDocument, packageRows, totalPrice, packageTotal, onAdd, onDelete, disabled = false }: PackageSectionProps) {
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const selectSerial = (value: string) => {
    onSelectDocument(value);
    setExpandedRow(null);
  };
  const selected = documentOptions?.[Number(documentIndex) - 1];
  const optionsByRow = packageRows.map((): NonNullable<PackageSectionProps["documentOptions"]> => []);
  documentOptions?.forEach((option) => optionsByRow[option.index].push(option));
  const totalQty = packageRows.reduce((sum, row) => {
    return sum + safeQty(row.qty);
  }, 0);
  return (
    <div className="mt-2 border border-slate-200">
      <div className="flex items-center justify-end gap-3 border-b border-slate-200 px-2 py-1.5">
        {documentOptions && (
          <div className="mr-auto flex min-w-0 flex-wrap items-center gap-2 text-xs" aria-live="polite">
            <strong className="text-slate-800">เอกสารรับกลับ <span className="text-red-600">*</span></strong>
            {selected ? (
              <span className="rounded-md bg-blue-50 px-2 py-1 font-medium text-blue-800 break-all">
                รายการ {selected.index + 1} · {selected.sn}
              </span>
            ) : (
              <span className="text-slate-600">{packageRows.length ? "เลือก 1 SN ในตาราง" : "เพิ่มรายการเพื่อเลือก SN"}</span>
            )}
          </div>
        )}
        <button type="button" onClick={onAdd} disabled={disabled} className={actionButtonClass(disabled)}>
          + เพิ่มรายการ
        </button>
      </div>

      <div className="max-h-[300px] overflow-auto">
        <table className="w-full min-w-[1080px] table-fixed border-collapse text-[11px]">
          <thead>
            <tr className="bg-slate-50 text-left text-[11px] text-slate-600">
              <th className="w-14 border-b border-slate-200 px-2 py-2 text-center">ลำดับ</th>

              <th className="w-64 border-b border-slate-200 px-2 py-2">ชื่อสินค้า</th>

              <th className="w-52 border-b border-slate-200 px-2 py-2">{documentOptions ? "เลือก SN รับกลับ" : "Barcode / SN"}</th>

              <th className="w-30 border-b border-slate-200 px-2 py-2 text-center">กxยxส, Q</th>

              <th className="w-22 border-b border-slate-200 px-2 py-2 text-center">น้ำหนัก</th>

              <th className="w-20 border-b border-slate-200 px-2 py-2 text-center">จำนวน</th>

              <th className="w-24 border-b border-slate-200 px-2 py-2 text-center">ราคา/หน่วย</th>

              <th className="w-24 border-b border-slate-200 px-2 py-2 text-right">ราคา</th>

              <th className="w-20 border-b border-slate-200 px-2 py-2 text-center">จัดการ</th>
            </tr>
          </thead>

          <tbody>
            {!packageRows.length && (
              <tr>
                <td colSpan={9} className="h-48 border-b border-slate-200 text-center text-xs text-slate-400">
                  ยังไม่มีรายการสินค้า
                </td>
              </tr>
            )}

            {packageRows.map((row, index) => {
              const choices = optionsByRow[index];
              const isSelected = selected?.index === index;
              const rowTotal = packageTotal(row);
              const qty = safeQty(row.qty);
              const barcodeText = row.barcode || `SN Auto x ${qty}`;

              const rowKey = `${row.package_id || row.package_code || row.package_name || "package"}-${
                row.package_detail_id || row.package_size_name || "size"
              }-${row.barcode || "auto"}-${index}`;

              return (
                <tr key={rowKey} className={isSelected ? "bg-blue-50" : index % 2 === 0 ? "bg-white" : "bg-slate-50/70"}>
                  <td className="border-b border-slate-200 px-2 py-1 text-center align-middle">{index + 1}</td>

                  <td className="border-b border-slate-200 px-2 py-1 align-middle">
                    <div className="truncate font-medium text-slate-800">{displayValue(row.package_name)}</div>
                    <div className="truncate text-[10px] text-slate-500">{displayValue(row.package_size_name)}</div>
                  </td>

                  <td className="border-b border-slate-200 px-2 py-1 align-middle">
                    {!choices.length ? (
                      <span className="block truncate font-medium text-slate-700">{barcodeText}</span>
                    ) : choices.length === 1 ? (
                      <label className="flex cursor-pointer items-center gap-2 py-1 font-medium hover:text-blue-700">
                        <input type="radio" name="documentSerial" value={choices[0].value}
                          className="h-3.5 w-3.5 shrink-0 accent-blue-600"
                          checked={isSelected}
                          onChange={() => selectSerial(choices[0].value)}
                          aria-label={"เอกสารรับกลับ รายการ " + (index + 1) + " " + choices[0].sn} />
                        <span className={isSelected ? "break-all text-blue-700" : "break-all text-slate-700"}>
                          {choices[0].sn}
                        </span>
                      </label>
                    ) : (
                      <Accordion
                        disableGutters square elevation={0}
                        expanded={expandedRow === rowKey}
                        onChange={(_, open) => setExpandedRow(open ? rowKey : null)}
                        slotProps={{ transition: { unmountOnExit: true } }}
                        sx={{ bgcolor: "transparent", "&:before": { display: "none" } }}
                      >
                        <AccordionSummary
                          id={"sn-toggle-" + index}
                          aria-controls={"sn-list-" + index}
                          expandIcon={<ChevronDown size={15} />}
                          sx={{
                            minHeight: 30, px: 1, borderRadius: 1,
                            color: isSelected ? "#1d4ed8" : "#334155",
                            "&:hover": { bgcolor: "#eff6ff" },
                            "& .MuiAccordionSummary-content": { my: 0.5 },
                          }}
                        >
                          <span className="text-xs font-medium tabular-nums">
                            {isSelected ? selected.sn : choices[0].sn + "–" + choices[choices.length - 1].sn.slice(3)}
                          </span>
                        </AccordionSummary>
                        <AccordionDetails sx={{ p: 0, maxHeight: 152, overflowY: "auto" }}>
                          {choices.map(({ value, sn }) => (
                            <label key={value} className={"flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs tabular-nums hover:bg-blue-50 " +
                              (value === documentIndex ? "bg-blue-100 font-semibold text-blue-800" : "text-slate-700")}>
                              <input type="radio" name="documentSerial" value={value}
                                className="h-3.5 w-3.5 accent-blue-600"
                                checked={value === documentIndex}
                                onChange={() => selectSerial(value)} />
                              {sn}
                            </label>
                          ))}
                        </AccordionDetails>
                      </Accordion>
                    )}
                  </td>

                  <td className="border-b border-slate-200 px-2 py-1 text-center align-middle whitespace-nowrap">
                    {`${displayValue(row.width)}x${displayValue(row.length)}x${displayValue(row.height)}, ${displayValue(row.q)}`}
                  </td>

                  <td className="border-b border-slate-200 px-2 py-1 text-center align-middle">{displayValue(row.weight)}</td>

                  <td className="border-b border-slate-200 px-2 py-1 text-center align-middle">{qty}</td>

                  <td className="border-b border-slate-200 px-2 py-1 text-center align-middle tabular-nums">{money(safeNumber(row.unit_price))}</td>

                  <td className="border-b border-slate-200 px-2 py-1 text-right align-middle font-semibold tabular-nums">{money(rowTotal)}</td>

                  <td className="border-b border-slate-200 px-2 py-1 align-middle">
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => onDelete(index)}
                        className="rounded-full bg-red-500 px-2.5 py-0.5 text-[10px] text-white hover:bg-red-600"
                      >
                        ลบ
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>

        </table>
      </div>

      <div className="flex items-center justify-end gap-8 border-t border-slate-200 px-4 py-2 text-sm">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-800">รวมจำนวน:</span>
          <span className="font-bold text-slate-900 tabular-nums">{totalQty}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-800">รวม:</span>
          <span className="text-base font-bold text-slate-900 tabular-nums">{money(totalPrice)} บาท</span>
        </div>
      </div>
    </div>
  );
}
