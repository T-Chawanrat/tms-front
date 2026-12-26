import { useEffect, useState } from "react";
import BaseModal from "../../components/tms/modal/BaseModal";
import { isAxiosError } from "axios";
import { ChevronLeft, ChevronRight, Save, Search } from "lucide-react";
import Input from "../../components/tms/form/Input";
import RequiredLabel from "../../components/tms/form/RequiredLabel";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";
import Select from "../../components/tms/form/Select";
import DatePicker from "../../components/tms/form/DatePicker";
import api from "../../services/apiClient";
import type { RecipientOption, ShipperOption } from "../../types/receive";
import type { ReceiveReportRow } from "../../types/receiveReport";

type Props = { bill: ReceiveReportRow; onClose: () => void; onSaved: () => void };
type Header = {
  customer_id: number;
  from_warehouse_id: number | null;
  shipper_id: number;
  recipient_detail_id: number | null;
  recipient_name: string;
  address: string;
  tel: string;
  payment_type_id: number | null;
  delivery_date: string;
  reference_no: string;
  remark: string;
  is_cod: "Y" | "N";
  cod: string;
};
type FormData = {
  header: Header;
  payments: { id: number; name: string }[];
  version: number;
  shipperLocked: boolean;
};
type Party = ShipperOption | RecipientOption;
type Picker = "shippers" | "recipients";
const button = "rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const iconButton = "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-600 transition-colors enabled:hover:bg-blue-50 enabled:hover:text-blue-700 disabled:opacity-40";
const pageButton = `${iconButton} border border-slate-200 enabled:hover:border-blue-300`;
const input = "!h-10 !rounded-md !text-sm";
const errorText = (error: unknown) => isAxiosError(error) && error.response?.data?.message || "ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง";

function PartyPicker({ kind, customerId, originId, onSelect, onBack, onClose }: {
  kind: Picker; customerId: number; originId: number | null; onSelect: (item: Party) => void;
  onBack: () => void; onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [{ total, totalPages }, setPagination] = useState({ total: 0, totalPages: 0 });
  const [items, setItems] = useState<Party[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setMessage("กำลังค้นหา...");
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(`/receives/options/${kind}/${customerId}`, {
          params: { search: search.trim(), page, limit: 20, from_warehouse_id: kind === "shippers" ? originId : undefined },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setItems(data.data);
        setPagination(data.pagination);
        setMessage(data.data.length ? "" : "ไม่พบข้อมูล");
      } catch (err) {
        if (!controller.signal.aborted) setMessage(errorText(err));
      }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [customerId, kind, originId, page, search]);

  return (
    <BaseModal
      open
      title={kind === "shippers" ? "เลือกผู้ส่ง" : "เลือกผู้รับและที่อยู่"}
      onBack={onBack}
      onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-between">
          <span className="text-sm text-slate-600">ทั้งหมด {total.toLocaleString("th-TH")} รายการ</span>
          <div className="flex items-center gap-2">
            <button className={pageButton} aria-label="หน้าก่อนหน้า" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm tabular-nums text-slate-700">{page} / {totalPages || 1}</span>
            <button className={pageButton} aria-label="หน้าถัดไป" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      }
    >
      <div className="relative">
        <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <Input autoFocus className="!pl-9" placeholder={kind === "shippers" ? "ค้นหารหัสหรือชื่อผู้ส่ง" : "ค้นหารหัส ชื่อ ที่อยู่ หรือเบอร์โทรผู้รับ"}
          value={search} onChange={e => { setSearch(e.target.value); setPage(1); setPagination({ total: 0, totalPages: 0 }); }} />
      </div>
      <div className="mt-3 h-80 divide-y divide-slate-200 overflow-auto text-sm">
        {message || items.map(item => {
          const shipper = "shipper_id" in item;
          const name = shipper ? `${item.shipper_code} · ${item.shipper_name}`
            : `${item.recipient_code} · ${item.recipient_name} · ${item.recipient_detail_name || "ไม่มีชื่อที่อยู่"}`;
          return (
            <button key={shipper ? item.shipper_id : `${item.recipient_id}-${item.recipient_detail_id}`}
              disabled={!shipper && !item.recipient_detail_id} onClick={() => onSelect(item)}
              className="block w-full p-2 text-left hover:bg-blue-50 disabled:opacity-50">
              <b>{name}</b>
              <div className="text-slate-600">{[item.address, item.subdistrict_name, item.district_name, item.province_name, item.zip_code, item.tel].filter(Boolean).join(" ")}</div>
            </button>
          );
        })}
      </div>
    </BaseModal>
  );
}

export default function EditReceiveModal({ bill, onClose, onSaved }: Props) {
  const [data, setData] = useState<FormData | null>(null);
  const [form, setForm] = useState<Header | null>(null);
  const [shipper, setShipper] = useState(bill.shipper_name);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const endpoint = `/receive-report/${bill.receive_business_id}/edit`;
  const { source_type, receive_code } = bill;

  useEffect(() => {
    const controller = new AbortController();
    api.get<FormData>(endpoint, { params: { source_type, receive_code }, signal: controller.signal })
      .then(({ data }) => {
        setData(data);
        const h = data.header;
        setForm({ ...h, reference_no: h.reference_no || "", remark: h.remark || "", delivery_date: h.delivery_date || "",
          tel: h.tel || "", is_cod: h.is_cod || "N", cod: String(h.cod || 0) });
      })
      .catch(err => { if (!controller.signal.aborted) setError(errorText(err)); });
    return () => controller.abort();
  }, [endpoint, source_type, receive_code]);

  const update = (values: Partial<Header>) => {
    setForm(prev => prev && { ...prev, ...values });
    setError("");
  };

  const selectParty = (item: Party) => {
    if ("shipper_id" in item) {
      setShipper(item.shipper_name);
      update({ shipper_id: item.shipper_id });
    } else if (item.recipient_detail_id) {
      update({ recipient_detail_id: item.recipient_detail_id, recipient_name: item.recipient_detail_name || item.recipient_name,
        address: [item.address, item.subdistrict_name, item.district_name, item.province_name, item.zip_code].filter(Boolean).join(" "), tel: item.tel || "" });
    }
    setPicker(null);
  };

  const requestSave = () => {
    if (!form || !data || saving) return;
    if (!form.payment_type_id) return setError("กรุณาเลือกประเภทการจ่าย");
    if (!reason.trim()) return setError("กรุณาระบุเหตุผลการแก้ไขบิล");
    setError("");
    setConfirmOpen(true);
  };

  const save = async () => {
    if (!confirmOpen || !form || !data || saving) return;
    const { delivery_date, payment_type_id, shipper_id, recipient_detail_id, tel, reference_no, remark, cod, is_cod } = form;
    setSaving(true);
    try {
      await api.patch(endpoint, { source_type, receive_code, version: data.version, delivery_date, payment_type_id,
        shipper_id, recipient_detail_id, tel, reference_no, remark, is_cod, cod: is_cod === "Y" ? cod : "0", reason: reason.trim() });
      onSaved();
    } catch (err) {
      setConfirmOpen(false);
      setError(errorText(err));
      setSaving(false);
    }
  };

  if (picker && form) {
    return (
      <PartyPicker
        kind={picker}
        customerId={form.customer_id}
        originId={form.from_warehouse_id}
        onSelect={selectParty}
        onBack={() => setPicker(null)}
        onClose={onClose}
      />
    );
  }

  return (
    <BaseModal
      open
      title={`แก้ไขบิล ${receive_code}`}
      loading={saving}
      onClose={onClose}
      footer={
        <button className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50" disabled={!form || saving} onClick={requestSave}>
          <Save size={16} aria-hidden />
          {saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
        </button>
      }
    >
      {form && data ? (
        <fieldset disabled={saving} className="grid min-w-0 gap-3 text-sm text-slate-800 sm:grid-cols-2">
          <p className="rounded-md border border-slate-200 bg-slate-50 p-2 sm:col-span-2">{bill.customer_name} · {bill.bill_serial_count} SN</p>
          <div>วันที่กำหนดส่ง<DatePicker variant="form" value={form.delivery_date} onChange={delivery_date => update({ delivery_date })} /></div>
          <div>
            <RequiredLabel required>ประเภทการจ่าย</RequiredLabel>
            <Select value={String(form.payment_type_id || "")} className={input} onChange={v => update({ payment_type_id: Number(v) })}
              options={data.payments.map(p => ({ value: String(p.id), label: p.name }))} />
          </div>
          <div className="sm:col-span-2">ผู้ส่ง
            <button className={`${button} flex w-full items-center justify-between text-left`} disabled={data.shipperLocked || !form.from_warehouse_id} onClick={() => setPicker("shippers")}>
              {shipper || "เลือกผู้ส่ง"}<Search size={16} />
            </button>
            {data.shipperLocked && <p className="text-xs text-amber-700">สร้างงานเข้ารับแล้ว จึงเปลี่ยนผู้ส่งไม่ได้</p>}
          </div>
          <div className="sm:col-span-2">ผู้รับและที่อยู่
            <button className={`${button} flex w-full items-center justify-between text-left`} onClick={() => setPicker("recipients")}>
              <span>{form.recipient_name}<span className="block text-xs text-slate-500">{form.address}</span></span><Search size={16} className="shrink-0" />
            </button>
          </div>
          <label>เบอร์โทรผู้รับ<Input className={input} maxLength={50} value={form.tel} onChange={e => update({ tel: e.target.value })} /></label>
          <label>เลขอ้างอิง<Input className={input} maxLength={200} value={form.reference_no} onChange={e => update({ reference_no: e.target.value })} /></label>
          <label><input type="checkbox" checked={form.is_cod === "Y"} onChange={e => update({ is_cod: e.target.checked ? "Y" : "N" })} /> ยอด COD (บาท)
            <Input className={input} disabled={form.is_cod !== "Y"} type="number" min="0" max="999999.99" step="0.01"
              value={form.is_cod === "Y" ? form.cod : "0"} onChange={e => update({ cod: e.target.value })} />
          </label>
          <label>เงื่อนไขการจัดส่ง<Input className={input} value={form.remark} onChange={e => update({ remark: e.target.value })} /></label>
          <div className="sm:col-span-2">
            <RequiredLabel required>เหตุผลการแก้ไขบิล</RequiredLabel>
            <Input aria-label="เหตุผลการแก้ไขบิล" className={input} required maxLength={500} value={reason} onChange={e => { setReason(e.target.value); setError(""); }} />
          </div>
        </fieldset>
      ) : !error && "กำลังโหลดข้อมูลบิล..."}
      {error && <p role="alert" className="mt-2 rounded-md bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      <ConfirmModal
        open={confirmOpen}
        title="ยืนยันการแก้ไขบิล"
        description={`ต้องการบันทึกการแก้ไขบิล ${receive_code} ใช่ไหม?`}
        confirmLabel="ยืนยันบันทึก"
        cancelLabel="กลับไปแก้ไข"
        loading={saving}
        onClose={() => setConfirmOpen(false)}
        onConfirm={save}
      />
    </BaseModal>
  );
}
