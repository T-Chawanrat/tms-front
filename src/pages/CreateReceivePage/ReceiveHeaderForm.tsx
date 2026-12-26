import dayjs from "dayjs";
import { useEffect } from "react";
import DatePicker from "../../components/tms/form/DatePicker";
import Input from "../../components/tms/form/Input";
import RequiredLabel from "../../components/tms/form/RequiredLabel";
import SearchableSelect from "../../components/tms/form/SearchableSelect";
import Select from "../../components/tms/form/Select";
import {
  buttonInputClass,
  checkboxInputClass,
  datePickerWrapClass,
  disabledButtonInputClass,
  iconButtonClass,
  labelClass,
} from "./createReceiveConfig";
import type { PaymentOption, ReceiveForm, ShipperROCodeOption, UpdateReceiveForm, WarehouseOption } from "../../types/receive";

type ReceiveHeaderFormProps = {
  form: ReceiveForm;
  payments: PaymentOption[];
  warehouses: WarehouseOption[];
  roCodes: ShipperROCodeOption[];
  loadingCustomers: boolean;
  loadingOptions: boolean;
  loadingROCodes: boolean;
  updateForm: UpdateReceiveForm;
  setForm: React.Dispatch<React.SetStateAction<ReceiveForm>>;
  onOpenCustomerModal: () => void;
  onOpenShipperModal: () => void;
  onOpenRecipientModal: () => void;

  recipientServiceDayIds?: number[];
  recipientTransitDays?: number | null;
  holidayDates?: string[];
};

export default function ReceiveHeaderForm({
  form,
  payments,
  warehouses,
  roCodes,
  loadingCustomers,
  loadingOptions,
  loadingROCodes,
  updateForm,
  setForm,
  onOpenCustomerModal,
  onOpenShipperModal,
  onOpenRecipientModal,
  recipientServiceDayIds = [],
  recipientTransitDays = null,
  holidayDates = [],
}: ReceiveHeaderFormProps) {
  useEffect(() => {
    if (!loadingOptions) return;
    document.body.classList.add("receive-options-loading");
    return () => document.body.classList.remove("receive-options-loading");
  }, [loadingOptions]);

  const deliveryMinDate =
    recipientTransitDays === null || recipientTransitDays === undefined
      ? undefined
      : dayjs()
          .add(Number(recipientTransitDays || 0), "day")
          .format("YYYY-MM-DD");

  const normalizedRecipientServiceDayIds = recipientServiceDayIds.map(Number).filter((value) => Number.isFinite(value));
  const isPickupRequested = form.is_pickup_customer === "Y" || form.is_pickup_shipper === "Y";

  return (
    <div className="space-y-2">
      {/* แถวบน */}
      <div className="rounded-md border border-slate-200 bg-white p-2">
        <div className="grid grid-cols-1 gap-2 xl:grid-cols-[88px_minmax(220px,1.05fr)_130px_170px_minmax(130px,0.6fr)_150px]">
          <div>
            <label className={`mb-1 block ${labelClass}`}>เลขที่บิล</label>
            <Input className={"!h-9 !rounded-md !text-[13px] bg-slate-100 text-slate-500"} value={form.receive_code} disabled placeholder="Auto" />
          </div>

          <div>
            <RequiredLabel required className={`mb-1 block ${labelClass}`}>
              เจ้าของงาน
            </RequiredLabel>
            <button type="button" onClick={onOpenCustomerModal} className={buttonInputClass}>
              <span className="truncate">
                {form.customer_name
                  ? `${form.customer_code ? `${form.customer_code} - ` : ""}${form.customer_name}`
                  : loadingCustomers
                    ? "กำลังโหลด..."
                    : "เลือกเจ้าของงาน"}
              </span>
            </button>
          </div>

          <div>
            <label className={`mb-1 block ${labelClass}`}>รถเข้ารับพัสดุ</label>
            <Select
              className="!h-9 !rounded-md !text-[13px]"
              value={form.is_pickup_customer === "Y" ? "CUSTOMER" : form.is_pickup_shipper === "Y" ? "SHIPPER" : ""}
              onChange={(value) =>
                setForm((prev) => ({
                  ...prev,
                  is_pickup_customer: value === "CUSTOMER" ? "Y" : "N",
                  is_pickup_shipper: value === "SHIPPER" ? "Y" : "N",
                }))
              }
              options={[
                { value: "", label: "ไม่เรียกรถ" },
                { value: "CUSTOMER", label: "เจ้าของงาน" },
                { value: "SHIPPER", label: "ผู้ส่ง" },
              ]}
            />
          </div>

          <div>
            <RequiredLabel required={!isPickupRequested} className={`mb-1 block ${labelClass}`}>
              คลังต้นทาง
            </RequiredLabel>
            <SearchableSelect
              value={isPickupRequested ? "" : form.assigned_warehouse_id}
              options={warehouses.map((warehouse) => ({ value: String(warehouse.id), label: warehouse.name }))}
              onChange={(value) => updateForm("assigned_warehouse_id", value)}
              placeholder={isPickupRequested ? "เลือกคลังอัตโนมัติ" : "เลือกคลังต้นทาง"}
              disabled={isPickupRequested}
              compact
            />
          </div>

          <div>
            <label className={`mb-1 block ${labelClass}`}>Reference</label>
            <Input
              className={"!h-9 !rounded-md !text-[13px]"}
              value={form.reference_no}
              onChange={(e) => updateForm("reference_no", e.target.value)}
              placeholder="Reference"
            />
          </div>

          <div>
            <label className={`mb-1 block ${labelClass}`}>วันที่ส่ง</label>
            <div
              className={`${datePickerWrapClass} [&_.MuiFormControl-root]:!border-0 [&_.MuiFormControl-root]:!shadow-none [&_.MuiOutlinedInput-root]:!border-0 [&_.MuiOutlinedInput-notchedOutline]:!border [&_.MuiOutlinedInput-notchedOutline]:!border-slate-200`}
            >
              <DatePicker
                variant="compact"
                value={form.delivery_date}
                onChange={(value) => updateForm("delivery_date", value)}
                placeholder="วันที่ส่ง"
                disabled={!form.recipient_detail_id}
                minDate={deliveryMinDate}
                shouldDisableDate={(day) => {
                  if (!form.recipient_detail_id) return true;

                  const dateKey = day.format("YYYY-MM-DD");

                  if (holidayDates.includes(dateKey)) return true;

                  if (normalizedRecipientServiceDayIds.length === 0) return false;

                  const dayId = day.day();

                  return !normalizedRecipientServiceDayIds.includes(dayId);
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ผู้ส่ง / ผู้รับ */}
      <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">
        {/* ผู้ส่ง */}
        <div className="rounded-md border border-blue-100 bg-blue-50/70 p-2">
          <div className="mb-2 border-b border-blue-100 pb-1.5 text-xs font-semibold text-blue-900">ข้อมูลผู้ส่ง</div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-[74px_1fr_36px] items-center gap-1.5">
              <RequiredLabel required className={labelClass}>
                รหัสผู้ส่ง
              </RequiredLabel>

              <button type="button" disabled={!form.customer_id || loadingOptions} onClick={onOpenShipperModal} className={disabledButtonInputClass}>
                <span className="truncate">
                  {form.shipper_name
                    ? `${form.shipper_code ? `${form.shipper_code}` : ""}`
                    : form.customer_id
                      ? "เลือกผู้ส่ง"
                      : "เลือกเจ้าของงานก่อน"}
                </span>
              </button>

              <button type="button" disabled={!form.customer_id || loadingOptions} onClick={onOpenShipperModal} className={iconButtonClass}>
                🔍
              </button>
            </div>

            <div className="grid grid-cols-[74px_1fr] items-center gap-1.5">
              <RequiredLabel required className={labelClass}>
                ชื่อผู้ส่ง
              </RequiredLabel>
              <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.shipper_name || ""} readOnly />
            </div>

            <div className="grid grid-cols-[74px_1fr] items-center gap-1.5">
              <RequiredLabel required className={labelClass}>
                ที่อยู่
              </RequiredLabel>
              <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.shipper_address} readOnly />
            </div>

            <div className="grid grid-cols-12 gap-1.5">
              <div className="col-span-12 grid grid-cols-[74px_1fr] items-center gap-1.5 md:col-span-6">
                <RequiredLabel required className={labelClass}>
                  ตำบล
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.shipper_subdistrict_name} readOnly />
              </div>

              <div className="col-span-12 grid grid-cols-[58px_1fr] items-center gap-1.5 md:col-span-6">
                <RequiredLabel required className={labelClass}>
                  อำเภอ
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.shipper_district_name} readOnly />
              </div>

              <div className="col-span-12 grid grid-cols-[74px_1fr] items-center gap-1.5 md:col-span-5">
                <RequiredLabel required className={labelClass}>
                  จังหวัด
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.shipper_province_name} readOnly />
              </div>

              <div className="col-span-6 grid grid-cols-[46px_1fr] items-center gap-1.5 md:col-span-3">
                <RequiredLabel required className={labelClass}>
                  รหัส
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.shipper_zip_code} readOnly />
              </div>

              <div className="col-span-6 grid grid-cols-[44px_1fr] items-center gap-1.5 md:col-span-4">
                <RequiredLabel required className={labelClass}>
                  โทร
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.shipper_tel} readOnly />
              </div>
            </div>
          </div>
        </div>

        {/* ผู้รับ */}
        <div className="rounded-md border border-emerald-100 bg-emerald-50/70 p-2">
          <div className="mb-2 border-b border-emerald-100 pb-1.5 text-xs font-semibold text-emerald-900">ข้อมูลผู้รับ</div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-[74px_1fr_36px] items-center gap-1.5">
              <RequiredLabel required className={labelClass}>
                รหัสผู้รับ
              </RequiredLabel>

              <button
                type="button"
                disabled={!form.customer_id || loadingOptions}
                onClick={onOpenRecipientModal}
                className={disabledButtonInputClass}
              >
                <span className="truncate">
                  {form.recipient_name
                    ? `${form.recipient_code ? `${form.recipient_code} - ` : ""}${form.recipient_name}`
                    : form.customer_id
                      ? "เลือกผู้รับ"
                      : "เลือกเจ้าของงานก่อน"}
                </span>
              </button>

              <button type="button" disabled={!form.customer_id || loadingOptions} onClick={onOpenRecipientModal} className={iconButtonClass}>
                🔍
              </button>
            </div>

            <div className="grid grid-cols-[74px_1fr] items-center gap-1.5">
              <RequiredLabel required className={labelClass}>
                ชื่อผู้รับ
              </RequiredLabel>
              <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.recipient_detail_name || ""} readOnly />
            </div>

            <div className="grid grid-cols-[74px_1fr] items-center gap-1.5">
              <RequiredLabel required className={labelClass}>
                ที่อยู่
              </RequiredLabel>
              <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.address} readOnly />
            </div>

            <div className="grid grid-cols-12 gap-1.5">
              <div className="col-span-12 grid grid-cols-[74px_1fr] items-center gap-1.5 md:col-span-6">
                <RequiredLabel required className={labelClass}>
                  ตำบล
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.subdistrict_name} readOnly />
              </div>

              <div className="col-span-12 grid grid-cols-[58px_1fr] items-center gap-1.5 md:col-span-6">
                <RequiredLabel required className={labelClass}>
                  อำเภอ
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.district_name} readOnly />
              </div>

              <div className="col-span-12 grid grid-cols-[74px_1fr] items-center gap-1.5 md:col-span-5">
                <RequiredLabel required className={labelClass}>
                  จังหวัด
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.province_name} readOnly />
              </div>

              <div className="col-span-6 grid grid-cols-[46px_1fr] items-center gap-1.5 md:col-span-3">
                <RequiredLabel required className={labelClass}>
                  รหัส
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.zip_code} readOnly />
              </div>

              <div className="col-span-6 grid grid-cols-[44px_1fr] items-center gap-1.5 md:col-span-4">
                <RequiredLabel required className={labelClass}>
                  โทร
                </RequiredLabel>
                <Input className={"!h-9 !rounded-md !text-[13px] truncate"} value={form.tel} readOnly />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2">
        <div className="grid grid-cols-1 gap-2 xl:grid-cols-[296px_1fr_200px_370px]">
          <div className="grid grid-cols-[100px_190px] items-center gap-1.5">
            <RequiredLabel required className={labelClass}>ประเภทการจ่าย</RequiredLabel>

            <Select
              className="!h-9 !rounded-md !text-[13px]"
              placeholder="เลือกประเภทการจ่าย"
              aria-label="ประเภทการจ่าย"
              value={form.payment_type_id}
              onChange={(value) => updateForm("payment_type_id", value)}
              options={payments.map((item) => ({ value: String(item.id), label: item.name }))}
            />
          </div>

          <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-1.5">
            <label className={`${labelClass} whitespace-nowrap`}>เงื่อนไขการจัดส่ง</label>
            <Input
              className={"!h-9 !rounded-md !text-[13px]"}
              value={form.remark}
              onChange={(e) => updateForm("remark", e.target.value)}
              placeholder="เงื่อนไขการจัดส่ง"
            />
          </div>

          <div className="grid grid-cols-[40px_150px] items-center gap-1.5">
            <label className={labelClass}>COD</label>

            <div className="grid grid-cols-[18px_125px] items-center gap-1.5">
              <input
                type="checkbox"
                className={checkboxInputClass}
                checked={form.is_cod === "Y"}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    is_cod: e.target.checked ? "Y" : "N",
                    cod: e.target.checked ? prev.cod || "0.00" : "",
                  }))
                }
              />

              <Input
                className={`!h-9 !rounded-md !text-[13px] ${form.is_cod === "Y" ? "" : "bg-slate-100 text-slate-500"}`}
                type="number"
                step="0.01"
                min="0"
                value={form.cod}
                disabled={form.is_cod !== "Y"}
                onChange={(e) => updateForm("cod", e.target.value)}
                onBlur={() => {
                  if (form.is_cod !== "Y") return;

                  const value = Number(form.cod || 0);
                  updateForm("cod", value.toFixed(2));
                }}
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="grid grid-cols-[88px_1fr] items-center gap-1.5">
            <label className={labelClass}>เอกสารรับกลับ</label>

            <div className="grid grid-cols-[18px_1fr] items-center gap-1.5">
              <input
                type="checkbox"
                className={checkboxInputClass}
                checked={form.is_document_return === "Y"}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    is_document_return: e.target.checked ? "Y" : "N",
                    document_return: e.target.checked ? prev.document_return : "",
                  }))
                }
              />

              <Select
                className="!h-9 !rounded-md !text-[13px] disabled:!bg-slate-100"
                value={form.document_return}
                disabled={form.is_document_return !== "Y" || loadingROCodes || !form.shipper_id}
                onChange={(value) => updateForm("document_return", value)}
                options={[
                  {
                    value: "",
                    label: loadingROCodes
                      ? "กำลังโหลด..."
                      : !form.shipper_id
                        ? "เลือกผู้ส่งก่อน"
                        : roCodes.length === 0
                          ? "ไม่มีรูปเอกสารรับกลับ"
                          : "เลือกเอกสารรับกลับ",
                  },
                  ...roCodes.map((item) => ({ value: String(item.ro_code_id), label: `${item.ro_code} - ${item.ro_name}` })),
                ]}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
