import * as XLSX from "xlsx";

export function exportExcel({ headers, rows, fileName, sheetName = "ข้อมูล" }: {
  headers: string[];
  rows: (string | number | boolean | null)[][];
  fileName: string;
  sheetName?: string;
}) {
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName);
}

export function exportExcelRecords(rows: Record<string, unknown>[], fileName: string, sheetName: string) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName);
}
