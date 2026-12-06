export function searchRows<T>(rows: T[], query: string, getValues: (row: T) => unknown[]): T[] {
  const keyword = query.trim().toLocaleLowerCase();
  if (!keyword) return rows;
  return rows.filter((row) => getValues(row).some((value) => String(value ?? "").toLocaleLowerCase().includes(keyword)));
}
