import Input from "../../components/tms/form/Input";
import FormError from "../../components/tms/form/FormError";
import Select from "../../components/tms/form/Select";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import StatusModal from "../../components/tms/modal/StatusModal";
import { showErrorToast } from "../../utils/toast";
import SearchableSelect from "../../components/tms/form/SearchableSelect";
import AxiosInstance from "../../services/apiClient";
import { useAuth } from "../../context/AuthContext";
import AddressSearchDropdown from "../../components/tms/dropdown/AddressSearchDropdown";
import { FileImage, Pencil, Trash2, X } from "lucide-react";
import { cleanCodeInput, cleanNameInput, cleanNumberInput } from "../../utils/textSanitizer";
import DataGrid from "../../components/tms/table/DataGrid";
import RequiredLabel from "../../components/tms/form/RequiredLabel";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";
import type {
  ROGridRow,
  RORow,
  ShipperAddressSearchRow as AddressSearchRow,
  ShipperCustomer as Customer,
  ShipperForm,
  ShipperGridRow,
  ShipperId as Id,
  ShipperRow,
  ShipperSelectedStatus as SelectedStatus,
  ShipperStatusValue as StatusValue,
} from "../../types/shipper";

type GridCellParams<T> = {
  value?: string | number | null;
  row: T;
};

type ColumnDef<T> = {
  field: string;
  headerName: string;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  sortable?: boolean;
  filterable?: boolean;
  resizable?: boolean;
  align?: "left" | "right" | "center";
  headerAlign?: "left" | "right" | "center";
  renderCell?: (params: GridCellParams<T>) => ReactNode;
};

type AxiosLikeError = {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
};

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === "object" && err !== null) {
    const error = err as AxiosLikeError;
    return error.response?.data?.message || error.message || fallback;
  }

  return fallback;
};

export default function ManageShippers() {
  const [error, setError] = useState("");
  const { user } = useAuth();


  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState("");

  const [rows, setRows] = useState<ShipperRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const [statusModal, setStatusModal] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<SelectedStatus | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ShipperRow | null>(null);

  const [roModal, setRoModal] = useState(false);
  const [selectedShipper, setSelectedShipper] = useState<ShipperRow | null>(null);

  const [roEditing, setRoEditing] = useState<RORow | null>(null);
  const [roCode, setRoCode] = useState("");
  const [roName, setRoName] = useState("");
  const [roImages, setRoImages] = useState<File[]>([]);

  const [roRows, setRoRows] = useState<RORow[]>([]);
  const [roLoading, setRoLoading] = useState(false);
  const [roSaving, setRoSaving] = useState(false);
  const [deleteROTarget, setDeleteROTarget] = useState<RORow | null>(null);
  const [deletingRO, setDeletingRO] = useState(false);

  const roFileInputRef = useRef<HTMLInputElement | null>(null);

  const emptyForm: ShipperForm = {
    shipper_code: "",
    shipper_type_id: "1",
    shipper_name: "",
    address: "",

    subdistrict_id: "",
    district_id: "",
    province_id: "",

    subdistrict_name: "",
    district_name: "",
    province_name: "",

    zip_code: "",
    tax_id: "",
    tel: "",
    fax: "",
  };

  const [form, setForm] = useState<ShipperForm>(emptyForm);

  const selectedCustomer = customers.find((c) => String(c.id) === String(customerId));

  const handleChange = (key: keyof ShipperForm, value: string) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditing(null);
  };

  const closeModal = () => {
    setError("");
    setShowModal(false);
    resetForm();
  };

  const resetROForm = () => {
    setRoEditing(null);
    setRoCode("");
    setRoName("");
    setRoImages([]);

    if (roFileInputRef.current) {
      roFileInputRef.current.value = "";
    }
  };

  const closeROModal = () => {
    setError("");
    setRoModal(false);
    setSelectedShipper(null);
    setRoRows([]);
    resetROForm();
  };

  const clearAddress = () => {
    setForm((prev) => ({
      ...prev,
      subdistrict_id: "",
      district_id: "",
      province_id: "",
      subdistrict_name: "",
      district_name: "",
      province_name: "",
      zip_code: "",
    }));
  };

  const handleSelectAddress = (row: AddressSearchRow) => {
    setForm((prev) => ({
      ...prev,

      subdistrict_id: row.subdistrict_id ? String(row.subdistrict_id) : "",
      district_id: row.district_id ? String(row.district_id) : "",
      province_id: row.province_id ? String(row.province_id) : "",

      subdistrict_name: row.subdistrict_name || "",
      district_name: row.district_name || "",
      province_name: row.province_name || "",

      zip_code: row.zip_code || "",
    }));
  };

  const fetchCustomers = async () => {
    try {
      const res = await AxiosInstance.get("/customers");
      const data: Customer[] = res.data || [];

      setCustomers(data);
    } catch (err) {
      showErrorToast(getErrorMessage(err, "ไม่สามารถโหลดข้อมูลเจ้าของงานได้"));
    }
  };

  const fetchData = async () => {
    if (!customerId) return;

    try {
      setLoading(true);

      const res = await AxiosInstance.get(`/manage/shippers/${customerId}`, {
        params: {
          search: search || undefined,
        },
      });

      setRows(res.data || []);
    } catch (err) {
      showErrorToast(getErrorMessage(err, "ไม่สามารถโหลดข้อมูลผู้ส่งได้"));
    } finally {
      setLoading(false);
    }
  };

  const fetchRODocuments = async (shipperId: Id) => {
    if (!customerId || !shipperId) return;

    try {
      setRoLoading(true);

      const res = await AxiosInstance.get(`/manage/shippers/${customerId}/${shipperId}/ro-codes`);

      setRoRows(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err, "ไม่สามารถโหลดเอกสารรับกลับได้"));
      setRoRows([]);
    } finally {
      setRoLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;

    fetchCustomers();
  }, [user]);

  useEffect(() => {
    if (!customerId) {
      setRows([]);
      return;
    }

    fetchData();
  }, [customerId]);

  const openCreate = () => {
    setError("");
    if (!customerId) {
      showErrorToast("กรุณาเลือกเจ้าของงานก่อน");
      return;
    }

    resetForm();
    setShowModal(true);
  };

  const openEdit = (row: ShipperRow) => {
    setError("");
    setEditing(row);

    setForm({
      shipper_code: row.shipper_code || "",
      shipper_type_id: row.shipper_type_id ? String(row.shipper_type_id) : "1",
      shipper_name: row.shipper_name || "",
      address: row.address || "",

      subdistrict_id: row.subdistrict_id ? String(row.subdistrict_id) : "",
      district_id: row.district_id ? String(row.district_id) : "",
      province_id: row.province_id ? String(row.province_id) : "",

      subdistrict_name: row.subdistrict_name || "",
      district_name: row.district_name || "",
      province_name: row.province_name || "",

      zip_code: row.zip_code || "",
      tax_id: row.tax_id || "",
      tel: row.tel || "",
      fax: row.fax || "",
    });

    setShowModal(true);
  };

  const openROModal = (row: ShipperRow) => {
    setError("");
    if (!customerId) {
      showErrorToast("กรุณาเลือกเจ้าของงานก่อน");
      return;
    }

    setSelectedShipper(row);
    resetROForm();
    setRoRows([]);
    setRoModal(true);
    fetchRODocuments(row.shipper_id);
  };

  const handleROImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.currentTarget.files || []);

    if (files.length > 5) {
      setError("อัปโหลดรูปได้สูงสุด 5 รูป");
      e.currentTarget.value = "";
      setRoImages([]);
      return;
    }

    if (roEditing) {
      const oldCount = roEditing.images?.length || 0;

      if (oldCount + files.length > 5) {
        setError(`RO นี้มีรูปเดิม ${oldCount} รูป เพิ่มได้อีกไม่เกิน ${5 - oldCount} รูป`);
        e.currentTarget.value = "";
        setRoImages([]);
        return;
      }
    }

    setRoImages(files);
  };

  const getImageSrc = (url?: string | null) => {
    if (!url) return "";

    if (url.startsWith("http://") || url.startsWith("https://")) {
      return url;
    }

    const baseURL = AxiosInstance.defaults.baseURL || "";

    return `${baseURL}${url}`;
  };

  const uploadROImages = async (roCodeId: Id) => {
    if (roImages.length === 0 || !selectedShipper) return;

    const formData = new FormData();

    roImages.forEach((file) => {
      formData.append("images", file);
    });

    await AxiosInstance.post(`/manage/shippers/${customerId}/${selectedShipper.shipper_id}/ro-codes/${roCodeId}/images`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  };

  const handleSaveRO = async () => {
    setError("");
    if (!customerId) {
      setError("กรุณาเลือกเจ้าของงานก่อน");
      return;
    }

    if (!selectedShipper?.shipper_id) {
      setError("ไม่พบข้อมูลผู้ส่ง");
      return;
    }

    const cleanROCode = cleanCodeInput(roCode);
    const cleanROName = roName.trim();

    if (!cleanROCode) {
      setError("กรุณากรอกรหัสเอกสารรับกลับ");
      return;
    }

    if (!cleanROName) {
      setError("กรุณากรอกชื่อเอกสารรับกลับ");
      return;
    }

    if (!roEditing && roImages.length === 0) {
      setError("กรุณาเลือกรูปเอกสารรับกลับอย่างน้อย 1 รูป");
      return;
    }

    if (roImages.length > 5) {
      setError("อัปโหลดรูปได้สูงสุด 5 รูป");
      return;
    }

    try {
      setRoSaving(true);

      if (roEditing) {
        await AxiosInstance.patch(`/manage/shippers/${customerId}/${selectedShipper.shipper_id}/ro-codes/${roEditing.ro_code_id}`, {
          ro_code: cleanROCode,
          ro_name: cleanROName,
        });

        if (roImages.length > 0) {
          await uploadROImages(roEditing.ro_code_id);
        }

        alert("แก้ไขเอกสารรับกลับสำเร็จ");
      } else {
        const createRes = await AxiosInstance.post(`/manage/shippers/${customerId}/${selectedShipper.shipper_id}/ro-codes`, {
          ro_code: cleanROCode,
          ro_name: cleanROName,
        });

        const roCodeId = createRes.data?.ro_code_id;

        if (!roCodeId) {
          throw new Error("ไม่พบ ro_code_id");
        }

        await uploadROImages(roCodeId);

        alert("บันทึกเอกสารรับกลับสำเร็จ");
      }

      resetROForm();
      await fetchRODocuments(selectedShipper.shipper_id);
    } catch (err) {
      setError(getErrorMessage(err, "ไม่สามารถบันทึกเอกสารรับกลับได้"));
    } finally {
      setRoSaving(false);
    }
  };

  const handleEditRO = (row: RORow) => {
    setRoEditing(row);
    setRoCode(row.ro_code || "");
    setRoName(row.ro_name || "");
    setRoImages([]);

    if (roFileInputRef.current) {
      roFileInputRef.current.value = "";
    }
  };

  const handleCancelEditRO = () => {
    resetROForm();
  };

  const handleDeleteRO = async () => {
    const row = deleteROTarget;
    if (!customerId || !selectedShipper?.shipper_id || !row?.ro_code_id) return;

    try {
      setDeletingRO(true);
      await AxiosInstance.delete(`/manage/shippers/${customerId}/${selectedShipper.shipper_id}/ro-codes/${row.ro_code_id}`);
      setDeleteROTarget(null);

      if (roEditing?.ro_code_id === row.ro_code_id) {
        resetROForm();
      }

      await fetchRODocuments(selectedShipper.shipper_id);

      alert("ลบ RO สำเร็จ");
    } catch (err) {
      setError(getErrorMessage(err, "ไม่สามารถลบเอกสารรับกลับได้"));
    } finally {
      setDeletingRO(false);
    }
  };

  const handleSave = async () => {
    setError("");
    if (!customerId) {
      setError("กรุณาเลือกเจ้าของงานก่อน");
      return;
    }

    const shipper_code = cleanCodeInput(form.shipper_code);
    const shipper_name = cleanNameInput(form.shipper_name);
    const tel = cleanNumberInput(form.tel);
    const fax = cleanNumberInput(form.fax);

    if (tel && !tel.startsWith("0")) {
      setError("เบอร์โทรต้องขึ้นต้นด้วย 0");
      return;
    }

    if (!shipper_code || !shipper_name) {
      setError("กรุณากรอกรหัสผู้ส่งและชื่อผู้ส่ง");
      return;
    }

    if (!form.subdistrict_id || !form.district_id || !form.province_id) {
      setError("กรุณาเลือกตำบล / อำเภอ / จังหวัดจากรายการ");
      return;
    }

    const payload = {
      shipper_code,
      shipper_type_id: form.shipper_type_id || null,
      shipper_name,
      address: form.address || null,

      subdistrict_id: form.subdistrict_id || null,
      district_id: form.district_id || null,
      province_id: form.province_id || null,

      zip_code: form.zip_code || null,
      tax_id: form.tax_id || null,
      tel: tel || null,
      fax: fax || null,
    };

    try {
      if (editing) {
        await AxiosInstance.patch(`/manage/shippers/${customerId}/${editing.shipper_id}`, payload);
      } else {
        await AxiosInstance.post(`/manage/shippers/${customerId}`, payload);
      }

      setShowModal(false);
      resetForm();
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err, "ไม่สามารถบันทึกข้อมูลผู้ส่งได้"));
    }
  };

  const openStatusModal = (row: ShipperRow) => {
    setError("");
    setSelectedStatus({
      shipper_id: row.shipper_id,
      current: row.is_deleted === "N" ? "ACTIVE" : "INACTIVE",
    });

    setStatusModal(true);
  };

  const changeStatus = async (status: StatusValue) => {
    if (!selectedStatus || !customerId) return;

    try {
      await AxiosInstance.patch(`/manage/shippers/${customerId}/${selectedStatus.shipper_id}/status`, {
        is_deleted: status === "ACTIVE" ? "N" : "Y",
      });

      setStatusModal(false);
      setSelectedStatus(null);
      fetchData();
    } catch (err) {
      setError(getErrorMessage(err, "ไม่สามารถเปลี่ยนสถานะผู้ส่งได้"));
    }
  };

  const gridRows = useMemo<ShipperGridRow[]>(() => {
    return rows.map((r, i) => ({
      ...r,
      id: r.shipper_id,
      no: i + 1,
    }));
  }, [rows]);

  const roGridRows = useMemo<ROGridRow[]>(() => {
    return roRows.map((r, i) => ({
      ...r,
      id: r.ro_code_id,
      no: i + 1,
      image_count: r.images?.length || 0,
    }));
  }, [roRows]);

  const shipperColumns = useMemo<ColumnDef<ShipperGridRow>[]>(
    () => [
      {
        field: "no",
        headerName: "#",
        width: 70,
        minWidth: 60,
        sortable: false,
        filterable: false,
        resizable: false,
        align: "center",
        headerAlign: "center",
      },
      {
        field: "shipper_code",
        headerName: "รหัสผู้ส่ง",
        width: 150,
        minWidth: 120,
      },
      {
        field: "shipper_name",
        headerName: "ชื่อผู้ส่ง",
        width: 240,
        minWidth: 180,
        renderCell: (params) => (
          <div title={String(params.value || "")} className="truncate">
            {params.value || "-"}
          </div>
        ),
      },
      {
        field: "tel",
        headerName: "เบอร์โทร",
        width: 140,
        minWidth: 120,
        renderCell: (params) => params.value || "-",
      },
      {
        field: "address",
        headerName: "ที่อยู่",
        width: 360,
        minWidth: 240,
        maxWidth: 3000,
        renderCell: (params) => (
          <div title={String(params.value || "")} className="truncate">
            {params.value || "-"}
          </div>
        ),
      },
      {
        field: "subdistrict_name",
        headerName: "ตำบล",
        width: 160,
        minWidth: 130,
        renderCell: (params) => params.value || "-",
      },
      {
        field: "district_name",
        headerName: "อำเภอ",
        width: 160,
        minWidth: 130,
        renderCell: (params) => params.value || "-",
      },
      {
        field: "province_name",
        headerName: "จังหวัด",
        width: 160,
        minWidth: 130,
        renderCell: (params) => params.value || "-",
      },
      {
        field: "zip_code",
        headerName: "รหัสไปรษณีย์",
        width: 120,
        minWidth: 100,
        renderCell: (params) => params.value || "-",
      },
      {
        field: "is_deleted",
        headerName: "สถานะ",
        width: 130,
        minWidth: 120,
        sortable: false,
        filterable: false,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <button type="button" onClick={() => openStatusModal(params.row)} className="inline-block" title="คลิกเพื่อเปลี่ยนสถานะ">
            {params.row.is_deleted === "N" ? (
              <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-600 font-medium hover:bg-green-200 cursor-pointer border border-green-200">Active</span>
            ) : (
              <span className="px-2 py-1 text-xs rounded-full bg-red-100 text-red-500 font-medium hover:bg-red-200 cursor-pointer border border-red-200">Inactive</span>
            )}
          </button>
        ),
      },
      {
        field: "actions",
        headerName: "จัดการ",
        width: 150,
        minWidth: 140,
        sortable: false,
        filterable: false,
        resizable: false,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <div className="flex h-full w-full items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => openEdit(params.row)}
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100"
              title="แก้ไขผู้ส่ง"
            >
              <Pencil size={14} />
            </button>

            <button
              type="button"
              onClick={() => openROModal(params.row)}
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-purple-50 text-purple-600 border border-purple-200 hover:bg-purple-100"
              title="เอกสารรับกลับ"
            >
              <FileImage size={14} />
            </button>
          </div>
        ),
      },
    ],
    [customerId],
  );

  const roColumns = useMemo<ColumnDef<ROGridRow>[]>(
    () => [
      {
        field: "no",
        headerName: "#",
        width: 52,
        minWidth: 50,
        sortable: false,
        filterable: false,
        resizable: false,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => <div className="h-full w-full flex items-center justify-center text-sm">{params.value}</div>,
      },
      {
        field: "ro_code",
        headerName: "RO Code",
        width: 115,
        minWidth: 105,
        renderCell: (params) => (
          <div className="h-full w-full flex items-center">
            <span title={String(params.value || "")} className="truncate text-sm">
              {params.value || "-"}
            </span>
          </div>
        ),
      },
      {
        field: "ro_name",
        headerName: "ชื่อ RO",
        width: 170,
        minWidth: 145,
        renderCell: (params) => (
          <div className="h-full w-full flex items-center">
            <span title={String(params.value || "")} className="truncate text-sm">
              {params.value || "-"}
            </span>
          </div>
        ),
      },
      {
        field: "images",
        headerName: "รูปเอกสาร",
        width: 225,
        minWidth: 215,
        sortable: false,
        filterable: false,
        renderCell: (params) => {
          const images = params.row.images || [];

          if (images.length === 0) {
            return (
              <div className="h-full w-full flex items-center">
                <span className="text-xs text-slate-400">ไม่มีรูป</span>
              </div>
            );
          }

          return (
            <div className="h-full w-full flex items-center gap-1 overflow-hidden">
              {images.slice(0, 5).map((img, index) => (
                <a
                  key={img.ro_image_id || `${params.row.ro_code_id}-${index}`}
                  href={getImageSrc(img.image_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="w-7 h-7 rounded border border-slate-200 overflow-hidden bg-slate-100 shrink-0 hover:border-blue-300"
                  title={`เปิดรูปที่ ${img.image_order || index + 1}`}
                >
                  <img src={getImageSrc(img.image_url)} alt={`${params.row.ro_code}-${index + 1}`} className="w-full h-full object-cover" />
                </a>
              ))}
            </div>
          );
        },
      },
      {
        field: "actions",
        headerName: "จัดการ",
        width: 95,
        minWidth: 90,
        sortable: false,
        filterable: false,
        resizable: false,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <div className="h-full w-full flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => handleEditRO(params.row)}
              className="w-6 h-6 flex items-center justify-center rounded-md bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100"
              title="แก้ไข RO"
            >
              <Pencil size={12} />
            </button>

            <button
              type="button"
              onClick={() => setDeleteROTarget(params.row)}
              className="w-6 h-6 flex items-center justify-center rounded-md bg-red-50 text-red-500 border border-red-200 hover:bg-red-100"
              title="ลบ RO"
            >
              <Trash2 size={12} />
            </button>
          </div>
        ),
      },
    ],
    [roEditing],
  );

  return (
    <div className="w-full h-[calc(100vh-61px)] px-1 py-4 bg-slate-50 overflow-hidden flex flex-col">
      <div className="flex justify-between items-center mt-[-15px] mb-2 shrink-0">
        <div>
          <h2 className="text-xl font-semibold mb-1 text-slate-800">Shipper Management</h2>

          <p className="text-sm text-slate-500">
              <>
                จัดการผู้ส่งของลูกค้า
                {selectedCustomer ? <span className="font-medium text-slate-700"> {selectedCustomer.name}</span> : null}
              </>
          </p>
        </div>

        <button type="button" onClick={openCreate} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white shadow hover:bg-blue-700 transition">
          + เพิ่มผู้ส่ง
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 mb-2 flex gap-3 flex-wrap shrink-0">
          <SearchableSelect value={customerId} onChange={setCustomerId} placeholder="เลือกเจ้าของงาน" className="lg:!w-[32rem] lg:shrink-0" options={[{ value: "", label: "เลือกเจ้าของงาน" }, ...customers.map((c) => ({ value: String(c.id), label: `${c.id} ${c.code} - ${c.name}` }))]} />

        <Input
          placeholder="ค้นหา Code / ชื่อผู้ส่ง / เบอร์โทร"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="lg:!w-[360px]"
          onKeyDown={(e) => {
            if (e.key === "Enter") fetchData();
          }}
        />

        <button type="button" onClick={fetchData} className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700">
          ค้นหา
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        <DataGrid
          rows={gridRows}
          columns={shipperColumns}
          loading={loading}
          getRowId={(row: ShipperGridRow) => row.shipper_id}
          height="100%"
          pageSize={100}
          striped
          rowHoverColor="#dbeafe"
        />
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div
            className="relative bg-white p-6 rounded-2xl shadow-xl w-[560px] max-h-[90vh] overflow-auto animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={closeModal} className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700" aria-label="ปิด">
              <X size={18} />
            </button>
            <h3 className="text-lg font-semibold text-slate-800 mb-5">{editing ? "แก้ไขผู้ส่ง" : "เพิ่มผู้ส่ง"}</h3>
            <FormError message={error} className="mb-4" />

            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <RequiredLabel required>รหัสผู้ส่ง</RequiredLabel>
                  <Input
                    placeholder="รหัสผู้ส่ง"
                    value={form.shipper_code}
                    onChange={(e) => handleChange("shipper_code", cleanCodeInput(e.target.value))}
                  />
                </div>

                <div>
                  <RequiredLabel>ประเภทผู้ส่ง</RequiredLabel>
                  <Select value={String(form.shipper_type_id)} onChange={(next) => handleChange("shipper_type_id", next)} options={[{ value: "1", label: "บุคคลธรรมดา" }, { value: "2", label: "นิติบุคคล" }]} />
                </div>
              </div>

              <div>
                <RequiredLabel required>ชื่อผู้ส่ง</RequiredLabel>
                <Input
                  placeholder="ชื่อผู้ส่ง"
                  value={form.shipper_name}
                  onChange={(e) => handleChange("shipper_name", cleanNameInput(e.target.value))}
                />
              </div>

              <div>
                <RequiredLabel>ที่อยู่</RequiredLabel>
                <textarea
                  className="input-modern w-full min-h-[80px]"
                  placeholder="ที่อยู่"
                  value={form.address}
                  onChange={(e) => handleChange("address", e.target.value)}
                />
              </div>

              <div>
                <RequiredLabel required>ค้นหาตำบล / อำเภอ / จังหวัด / รหัสไปรษณีย์</RequiredLabel>

                <AddressSearchDropdown
                  value={form.subdistrict_name ? `${form.subdistrict_name} • ${form.district_name} • ${form.province_name} • ${form.zip_code}` : ""}
                  onChange={() => {
                    clearAddress();
                  }}
                  onSelect={handleSelectAddress}
                />
              </div>

              <div>
                <RequiredLabel>เลขประจำตัวผู้เสียภาษี</RequiredLabel>
                <Input
                  placeholder="เลขประจำตัวผู้เสียภาษี"
                  inputMode="numeric"
                  maxLength={13}
                  value={form.tax_id}
                  onChange={(e) => handleChange("tax_id", cleanNumberInput(e.target.value))}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <RequiredLabel>เบอร์โทร</RequiredLabel>
                  <Input
                    placeholder="เบอร์โทร"
                    value={form.tel}
                    onChange={(e) => handleChange("tel", cleanNumberInput(e.target.value))}
                  />
                </div>

                <div>
                  <RequiredLabel>Fax</RequiredLabel>
                  <Input
                    placeholder="Fax"
                    value={form.fax}
                    onChange={(e) => handleChange("fax", cleanNumberInput(e.target.value))}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200"
              >
                ยกเลิก
              </button>

              <button type="button" onClick={handleSave} className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700">
                บันทึก
              </button>
            </div>
          </div>
        </div>
      )}

      {roModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div
            className="bg-white p-4 rounded-2xl shadow-xl w-[760px] max-h-[88vh] overflow-auto animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-800">เอกสารรับกลับ</h3>
                <p className="text-slate-500 mt-1 text-sm">
                  ผู้ส่ง: {selectedShipper?.shipper_code || "-"} - {selectedShipper?.shipper_name || "-"}
                </p>
              </div>

              <button
                type="button"
                onClick={closeROModal}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-gray-100 hover:bg-gray-200 text-slate-600"
              >
                <X size={16} />
              </button>
            </div>
            {!deleteROTarget && <FormError message={error} className="mb-4" />}
            <div className="rounded-xl border border-slate-200 p-2.5 bg-slate-50 mb-3">
              <div className="flex items-center justify-between gap-3 mb-2">
                <h4 className="font-medium text-slate-700 text-sm">{roEditing ? "แก้ไขเอกสารรับกลับ" : "เพิ่มเอกสารรับกลับ"}</h4>

                {roEditing && (
                  <button
                    type="button"
                    onClick={handleCancelEditRO}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs"
                  >
                    ยกเลิกแก้ไข
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <div className="w-full sm:w-[180px] shrink-0">
                  <RequiredLabel required>RO Code</RequiredLabel>
                  <Input
                    placeholder="รหัสเอกสารรับกลับ"
                    value={roCode}
                    onChange={(e) => setRoCode(cleanCodeInput(e.target.value))}
                  />
                </div>

                <div className="w-full sm:flex-1 sm:min-w-[220px]">
                  <RequiredLabel required>ชื่อ RO</RequiredLabel>
                  <Input
                    placeholder="ชื่อเอกสารรับกลับ"
                    value={roName}
                    onChange={(e) => setRoName(e.target.value)}
                  />
                </div>

                <div className="w-[105px] shrink-0">
                  <RequiredLabel required={!roEditing}>{roEditing ? "เพิ่มรูป" : "รูปเอกสาร"}</RequiredLabel>

                  <input
                    ref={roFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={handleROImageChange}
                  />

                  <button
                    type="button"
                    onClick={() => roFileInputRef.current?.click()}
                    className="w-full h-9 rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 text-xs px-2 whitespace-nowrap"
                  >
                    เลือกรูป
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSaveRO}
                  disabled={roSaving}
                  className="w-[70px] h-9 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:bg-blue-300 text-xs shrink-0"
                >
                  {roSaving ? "..." : roEditing ? "อัปเดต" : "บันทึก"}
                </button>
              </div>

              <div className="flex items-center justify-between mt-2 gap-3">
                <p className="text-[11px] text-slate-500">
                  {roEditing ? "ถ้าไม่เพิ่มรูปใหม่ ไม่ต้องเลือกไฟล์ รวมได้ไม่เกิน 5 รูป" : "สูงสุด 5 รูป รองรับ JPG, PNG, WEBP"}
                </p>

                {roImages.length > 0 && (
                  <span className="text-[11px] text-blue-600 bg-blue-50 border border-blue-100 rounded-full px-2 py-0.5 shrink-0">
                    เลือกแล้ว {roImages.length} รูป
                  </span>
                )}
              </div>
            </div>

            {roImages.length > 0 && (
              <div className="mt-2 rounded-lg border border-slate-200 bg-white px-2 py-1">
                <div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-slate-500">
                  {roImages.map((file, index) => (
                    <span
                      key={`${file.name}-${index}`}
                      className="max-w-[135px] truncate bg-slate-50 border border-slate-100 rounded px-1.5 py-0.5"
                      title={file.name}
                    >
                      {index + 1}. {file.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="font-medium text-slate-700 mb-2 text-sm">รายการเอกสารรับกลับ</h4>

              {roLoading ? (
                <div className="text-sm text-slate-500 py-5 text-center border rounded-xl">กำลังโหลด...</div>
              ) : roRows.length === 0 ? (
                <div className="text-sm text-slate-500 py-5 text-center border rounded-xl">ยังไม่มีเอกสารรับกลับ</div>
              ) : (
                <div className="h-[320px] overflow-hidden border border-slate-200 rounded-xl">
                  <DataGrid
                    rows={roGridRows}
                    columns={roColumns}
                    loading={roLoading}
                    getRowId={(row) => row.ro_code_id}
                    height="100%"
                    pageSize={10}
                    striped
                    rowHoverColor="#dbeafe"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <StatusModal open={statusModal} error={error} current={selectedStatus?.current ?? null} onClose={() => { setError(""); setStatusModal(false); setSelectedStatus(null); }} onChange={(status) => void changeStatus(status === "ACTIVE" ? "ACTIVE" : "INACTIVE")} />
      <ConfirmModal open={Boolean(deleteROTarget)} error={error} title="ยืนยันลบ RO" description={<>ต้องการลบ RO <strong className="text-slate-800">{deleteROTarget?.ro_code || "-"}</strong> ใช่ไหม?</>} confirmLabel="ลบ" loadingLabel="กำลังลบ..." loading={deletingRO} danger onClose={() => { setError(""); setDeleteROTarget(null); }} onConfirm={() => void handleDeleteRO()} />
    </div>
  );
}
