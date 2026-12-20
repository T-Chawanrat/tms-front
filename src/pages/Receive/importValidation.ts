type ImportFlagRow = { NO_BILL: string; IS_COD: string; COD: string; IS_DOCUMENT_RETURN: string; IS_SERIAL_NO: string; SERIAL_NO: string };
type FlagErrors = { duplicate: boolean; amount: boolean; unexpectedAmount: boolean };

export function validateImportFlags(rows: ImportFlagRow[]) {
  const cod: Record<number, FlagErrors> = {};
  const document: Record<number, boolean> = {};
  const invalidCod: Record<number, boolean> = {};
  const invalidDocument: Record<number, boolean> = {};
  const invalidSerial: Record<number, boolean> = {};
  const invalidSerialFlag: Record<number, boolean> = {};
  const codGroups = new Map<string, number[]>();
  const documentGroups = new Map<string, number[]>();

  rows.forEach((row, index) => {
    const bill = row.NO_BILL.trim();
    const serialFlag = row.IS_SERIAL_NO.trim().toUpperCase();
    const hasSerial = Boolean(row.SERIAL_NO.trim());
    if (!["N", "Y"].includes(serialFlag)) invalidSerialFlag[index] = true;
    else if (serialFlag === "Y" ? !hasSerial : hasSerial) invalidSerial[index] = true;
    const codFlag = row.IS_COD.trim().toUpperCase() || "N";
    const documentFlag = row.IS_DOCUMENT_RETURN.trim().toUpperCase() || "N";
    if (!["N", "Y"].includes(codFlag)) invalidCod[index] = true;
    if (!["N", "Y"].includes(documentFlag)) invalidDocument[index] = true;
    const amount = row.COD.trim();
    const normalized = amount.replace(
      /^(\d{1,3}(?:,\d{3})+)(\.\d+)?$/,
      (_, whole: string, decimal: string = "") => whole.replace(/,/g, "") + decimal,
    );
    const number = Number(normalized);
    if (codFlag === "Y") {
      codGroups.set(bill, [...(codGroups.get(bill) || []), index]);
      cod[index] = { duplicate: false, amount: !amount || !Number.isFinite(number) || number <= 0, unexpectedAmount: false };
    } else if (codFlag === "N" && amount && (!Number.isFinite(number) || number !== 0)) {
      cod[index] = { duplicate: false, amount: false, unexpectedAmount: true };
    }
    if (documentFlag === "Y") {
      documentGroups.set(bill, [...(documentGroups.get(bill) || []), index]);
    }
  });
  for (const indexes of codGroups.values())
    if (indexes.length > 1)
      indexes.forEach((index) => {
        cod[index].duplicate = true;
      });
  for (const indexes of documentGroups.values())
    if (indexes.length > 1)
      indexes.forEach((index) => {
        document[index] = true;
      });
  return { cod, document, invalidCod, invalidDocument, invalidSerial, invalidSerialFlag };
}
