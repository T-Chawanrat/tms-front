import type { PackageRow, ReceiveForm } from "../../types/receive";

export const emptyReceiveForm: ReceiveForm = {
  receive_code: "",
  reference_no: "",
  customer_id: "",
  customer_code: "",
  customer_name: "",
  assigned_warehouse_id: "",
  shipper_id: "",
  shipper_code: "",
  shipper_name: "",
  shipper_address: "",
  shipper_subdistrict_id: "",
  shipper_district_id: "",
  shipper_province_id: "",
  shipper_subdistrict_name: "",
  shipper_district_name: "",
  shipper_province_name: "",
  shipper_zip_code: "",
  shipper_tel: "",
  recipient_id: "",
  recipient_code: "",
  recipient_detail_id: "",
  recipient_name: "",
  recipient_detail_name: "",
  address: "",
  province_id: "",
  district_id: "",
  subdistrict_id: "",
  province_name: "",
  district_name: "",
  subdistrict_name: "",
  zip_code: "",
  tel: "",
  delivery_date: "",
  payment_type_id: "",
  remark: "",
  is_cod: "N",
  cod: "",
  is_document_return: "N",
  document_return: "",
  is_pickup_customer: "N",
  is_pickup_shipper: "N",
};

export const emptyPackageRow: PackageRow = {
  package_id: "",
  package_code: "",
  package_name: "",
  package_detail_id: "",
  package_detail_code: "",
  package_detail_type: "",
  package_size_name: "",
  barcode: "",
  width: "",
  length: "",
  height: "",
  q: "",
  weight: "",
  qty: "1",
  unit_price: "0",
};

export const money = (value: number) =>
  new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0);

export const labelClass = "text-[12px] font-medium text-slate-700";
export const buttonInputClass =
  "flex h-9 min-h-9 w-full items-center rounded-md border border-slate-300 bg-white px-3 text-left text-[13px] leading-normal text-slate-700 hover:bg-slate-50";
export const disabledButtonInputClass =
  "flex h-9 min-h-9 w-full items-center rounded-md border border-slate-300 bg-white px-3 text-left text-[13px] leading-normal text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";
export const iconButtonClass =
  "flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";
export const checkboxInputClass = "h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500";
export const datePickerWrapClass = "w-full";
