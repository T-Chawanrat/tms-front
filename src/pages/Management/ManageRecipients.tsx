import Input from "../../components/tms/form/Input";
import FormError from "../../components/tms/form/FormError";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import StatusModal from "../../components/tms/modal/StatusModal";
import { showErrorToast } from "../../utils/toast";
import SearchableSelect from "../../components/tms/form/SearchableSelect";
import { DataGrid, type GridColDef, type GridPaginationModel, type GridSortModel } from "@mui/x-data-grid";
import { ChevronDown, ChevronRight, LoaderCircle, Pencil, Plus, X } from "lucide-react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import AxiosInstance from "../../services/apiClient";
import { useAuth } from "../../context/AuthContext";
import AddressSearchDropdown from "../../components/tms/dropdown/AddressSearchDropdown";
import RequiredLabel from "../../components/tms/form/RequiredLabel";
import { cleanNumberInput, removeSpaces } from "../../utils/textSanitizer";
import type {
  AddressSearchRow,
  ApiRecipientRow,
  Customer,
  DisplayRow,
  Id,
  ModalMode,
  Recipient,
  RecipientDetail,
  RecipientForm,
  RecipientType,
  SelectedStatus,
  StatusValue,
} from "../../types/recipient";

type RecipientDetailsInlinePanelProps = {
  recipient: Recipient;
  onCreateDetail: (recipient: Recipient) => void;
  onEditDetail: (recipient: Recipient, detail: RecipientDetail) => void;
  onOpenStatus: (recipient: Recipient, detail: RecipientDetail) => void;
  page: number;
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
};

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === "object" && err !== null && "response" in err) {
    const axiosError = err as {
      response?: {
        data?: {
          message?: string;
        };
      };
    };

    return axiosError.response?.data?.message || fallback;
  }

  return fallback;
};

const DEFAULT_MAP_POSITION: [number, number] = [13.7563, 100.5018];

const recipientMarkerIcon = L.icon({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const getCoordinates = (latitude: string, longitude: string): [number, number] | null => {
  if (!latitude.trim() || !longitude.trim()) return null;

  const lat = Number(latitude);
  const lng = Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return [lat, lng];
};

function MapClickHandler({ onChange }: { onChange: (latitude: string, longitude: string) => void }) {
  useMapEvents({
    click(event) {
      onChange(event.latlng.lat.toFixed(7), event.latlng.lng.toFixed(7));
    },
  });

  return null;
}

function MapViewport({ position }: { position: [number, number] | null }) {
  const map = useMap();

  useEffect(() => {
    if (position) map.setView(position, Math.max(map.getZoom(), 16));
  }, [map, position]);

  return null;
}

function RecipientLocationPicker({ latitude, longitude, onChange }: { latitude: string; longitude: string; onChange: (latitude: string, longitude: string) => void }) {
  const [locationError, setLocationError] = useState("");
  const selectedPosition = useMemo(() => getCoordinates(latitude, longitude), [latitude, longitude]);

  const requestCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError("อุปกรณ์นี้ไม่รองรับการระบุตำแหน่ง");
      return;
    }

    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      (position) => onChange(position.coords.latitude.toFixed(7), position.coords.longitude.toFixed(7)),
      () => setLocationError("ไม่สามารถอ่านตำแหน่งปัจจุบันได้ กรุณาอนุญาตการเข้าถึงตำแหน่ง หรือตั้งหมุดบนแผนที่"),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, [onChange]);

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-3 py-2 bg-slate-50 border-b border-slate-200">
        <div>
          <div className="text-sm font-medium text-slate-800">พิกัดจุดจัดส่ง</div>
          <div className="text-xs text-slate-500">ใช้ตำแหน่งปัจจุบัน หรือคลิกและลากหมุดเพื่อปรับตำแหน่ง</div>
        </div>
        <button type="button" onClick={requestCurrentLocation} className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700">
          ใช้ตำแหน่งปัจจุบัน
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 p-3 bg-white text-xs text-slate-600">
        <div>Latitude: <span className="font-medium text-slate-800">{latitude || "-"}</span></div>
        <div>Longitude: <span className="font-medium text-slate-800">{longitude || "-"}</span></div>
        {locationError && <div className="col-span-2 text-red-600">{locationError}</div>}
      </div>

      <MapContainer center={selectedPosition || DEFAULT_MAP_POSITION} zoom={selectedPosition ? 16 : 11} className="h-[280px] w-full" scrollWheelZoom>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapClickHandler onChange={onChange} />
        <MapViewport position={selectedPosition} />
        {selectedPosition && (
          <Marker
            position={selectedPosition}
            icon={recipientMarkerIcon}
            draggable
            eventHandlers={{
              dragend: (event) => {
                const position = event.target.getLatLng() as L.LatLng;
                onChange(position.lat.toFixed(7), position.lng.toFixed(7));
              },
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}

function RecipientDetailsInlinePanel({ recipient, onCreateDetail, onEditDetail, onOpenStatus, hasMore, loading, onLoadMore }: RecipientDetailsInlinePanelProps) {
  const loadingMore = useRef(false);
  useEffect(() => { if (!loading) loadingMore.current = false; }, [loading]);
  return (
    <div className="w-full bg-slate-50 px-6 py-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold text-slate-800 truncate">
              รายละเอียดที่อยู่ของ {recipient.recipient_code || "-"} - {recipient.recipient_name || "-"}
            </div>

            <div className="text-xs text-slate-500 mt-0.5">ทั้งหมด {recipient.address_count || recipient.details?.length || 0} ที่อยู่</div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCreateDetail(recipient);
            }}
            className="inline-flex h-9 items-center justify-center gap-1 px-3 rounded-xl bg-green-50 text-green-600 border border-green-200 hover:bg-green-100 text-sm"
          >
            <Plus size={14} />
            เพิ่มที่อยู่
          </button>
        </div>

        <div className="max-h-96 overflow-auto" onScroll={(event) => {
          const element = event.currentTarget;
          if (hasMore && !loading && !loadingMore.current && element.scrollHeight - element.scrollTop - element.clientHeight < 100) {
            loadingMore.current = true;
            onLoadMore();
          }
        }}>
          <div className="min-w-[1680px]">
            <div className="grid grid-cols-[220px_320px_140px_140px_140px_100px_130px_150px_110px_90px] gap-3 px-4 py-2 bg-slate-50 text-xs font-semibold text-slate-500 border-b border-slate-200">
              <div>recipient_detail_name</div>
              <div>address</div>
              <div>subdistrict</div>
              <div>district</div>
              <div>province</div>
              <div>zip_code</div>
              <div>tel1</div>
              <div>line_id</div>
              <div className="text-center">status</div>
              <div className="text-center">edit</div>
            </div>

            {loading && !recipient.details?.length ? (
              <div className="px-4 py-5 text-sm text-slate-500">กำลังโหลดที่อยู่...</div>
            ) : !recipient.details?.length ? (
              <div className="px-4 py-5 text-sm text-slate-400">ยังไม่มีที่อยู่ของผู้รับนี้ กดปุ่ม “เพิ่มที่อยู่” เพื่อเพิ่ม</div>
            ) : (
              recipient.details.map((detail: RecipientDetail, index: number) => (
                <div
                  key={detail.recipient_detail_id}
                  className={`grid grid-cols-[220px_320px_140px_140px_140px_100px_130px_150px_110px_90px] items-center gap-3 border-b border-slate-100 px-4 py-3 text-sm text-slate-700 last:border-b-0 hover:bg-blue-100 ${index % 2 === 1 ? "bg-slate-50" : ""}`}
                >
                  <div className="truncate font-medium">{detail.recipient_detail_name || "-"}</div>

                  <div className="truncate" title={detail.address || ""}>
                    {detail.address || "-"}
                  </div>

                  <div className="truncate">{detail.subdistrict_name || detail.subdistrict_id || "-"}</div>

                  <div className="truncate">{detail.district_name || detail.district_id || "-"}</div>

                  <div className="truncate">{detail.province_name || detail.province_id || "-"}</div>

                  <div className="truncate">{detail.zip_code || "-"}</div>

                  <div className="truncate">{detail.tel1 || "-"}</div>

                  <div className="truncate">{detail.line_id || "-"}</div>

                  <div className="flex items-center justify-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenStatus(recipient, detail);
                      }}
                      className="inline-flex items-center justify-center"
                      title="คลิกเพื่อเปลี่ยนสถานะ"
                    >
                      {detail.detail_is_deleted === "N" ? (
                        <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-600 font-medium hover:bg-green-200 cursor-pointer border border-green-200">
                          Active
                        </span>
                      ) : (
                        <span className="px-2 py-1 text-xs rounded-full bg-red-100 text-red-500 font-medium hover:bg-red-200 cursor-pointer border border-red-200">
                          Inactive
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditDetail(recipient, detail);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100"
                      title="แก้ไขที่อยู่นี้"
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
            {loading && Boolean(recipient.details?.length) && <div className="px-4 py-3 text-sm text-slate-500">กำลังโหลดที่อยู่เพิ่มเติม...</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ManageRecipients() {
  const [error, setError] = useState("");
  const { user } = useAuth();


  const [customers, setCustomers] = useState<Customer[]>([]);
  const [recipientTypes, setRecipientTypes] = useState<RecipientType[]>([]);
  const [customerId, setCustomerId] = useState("");

  const [rows, setRows] = useState<ApiRecipientRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 100,
  });

  const [rowCount, setRowCount] = useState(0);
  const [sortModel, setSortModel] = useState<GridSortModel>([]);
  const [expandedRecipientId, setExpandedRecipientId] = useState<Id | null>(null);
  const [detailsByRecipientId, setDetailsByRecipientId] = useState<Record<string, RecipientDetail[]>>({});
  const [detailPages, setDetailPages] = useState<Record<string, { page: number; hasMore: boolean }>>({});
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const detailRequestId = useRef(0);

  useEffect(() => () => { detailRequestId.current += 1; }, [customerId]);

  const [showModal, setShowModal] = useState(false);

  const [modalMode, setModalMode] = useState<ModalMode>("createRecipient");

  const [editingRecipient, setEditingRecipient] = useState<Recipient | null>(null);
  const [editingDetail, setEditingDetail] = useState<RecipientDetail | null>(null);

  const [statusModal, setStatusModal] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<SelectedStatus | null>(null);

  const emptyForm: RecipientForm = {
    recipient_code: "",
    recipient_type_id: "",
    recipient_name: "",

    recipient_detail_id: "",
    recipient_detail_name: "",
    address: "",
    address_search: "",
    subdistrict_id: "",
    district_id: "",
    province_id: "",
    zip_code: "",
    tax_id: "",
    tel1: "",
    line_id: "",
    longitude: "",
    latitude: "",
  };

  const [form, setForm] = useState<RecipientForm>(emptyForm);

  const selectedCustomer = customers.find((customer) => String(customer.id) === String(customerId));

  const groupedRows = useMemo<Recipient[]>(() => {
    return rows
      .filter((row) => row.recipient_id)
      .map((row) => ({
        recipient_id: row.recipient_id as Id,
        recipient_code: row.recipient_code,
        recipient_type_id: row.recipient_type_id,
        recipient_type_name: row.recipient_type_name,
        recipient_name: row.recipient_name,
        customer_id: row.customer_id,
        recipient_customer_id: row.recipient_customer_id,
        customer_code: row.customer_code,
        customer_name: row.customer_name,
        recipient_is_deleted: row.recipient_is_deleted,
        address_count: Number(row.address_count || 0),
        details: detailsByRecipientId[String(row.recipient_id)] || [],
      }));
  }, [rows, detailsByRecipientId]);

  const displayRows = useMemo<DisplayRow[]>(() => {
    const result: DisplayRow[] = [];

    const sortedRecipients = [...groupedRows];
    const sort = sortModel[0];
    if (sort?.sort) {
      const direction = sort.sort === "asc" ? 1 : -1;
      sortedRecipients.sort((a, b) => {
        if (sort.field === "address_count") return (Number(a.address_count || 0) - Number(b.address_count || 0)) * direction;
        const field = sort.field as keyof Recipient;
        return String(a[field] ?? "").localeCompare(String(b[field] ?? ""), "th", { numeric: true }) * direction;
      });
    }
    sortedRecipients.forEach((recipient) => {
      result.push({
        ...recipient,
        id: `recipient-${recipient.recipient_id}`,
        rowType: "recipient",
      });

      if (String(expandedRecipientId) === String(recipient.recipient_id)) {
        result.push({
          id: `detail-${recipient.recipient_id}`,
          rowType: "detail",
          recipient,
        });
      }
    });

    return result;
  }, [groupedRows, expandedRecipientId, sortModel]);

  const getAddressLabel = (detail: RecipientDetail | null) => {
    if (!detail) return "";

    const parts = [detail.subdistrict_name, detail.district_name, detail.province_name, detail.zip_code].filter(Boolean);

    return parts.join(" • ");
  };

  const getModalTitle = () => {
    if (modalMode === "createRecipient") return "เพิ่มผู้รับ";
    if (modalMode === "editRecipient") return "แก้ไขผู้รับ";
    if (modalMode === "createDetail") return "เพิ่มที่อยู่ผู้รับ";
    if (modalMode === "editDetail") return "แก้ไขที่อยู่ผู้รับ";
    return "ผู้รับ";
  };

  const isRecipientMode = modalMode === "createRecipient" || modalMode === "editRecipient";

  const isDetailMode = modalMode === "createDetail" || modalMode === "editDetail";

  const handleChange = (key: keyof RecipientForm, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleLocationChange = useCallback((latitude: string, longitude: string) => {
    setForm((prev) => ({ ...prev, latitude, longitude }));
  }, []);

  const handleSelectAddress = (row: AddressSearchRow) => {
    setForm((prev) => ({
      ...prev,
      address_search: `${row.subdistrict_name} • ${row.district_name} • ${row.province_name} • ${row.zip_code}`,
      subdistrict_id: row.subdistrict_id ? String(row.subdistrict_id) : "",
      district_id: row.district_id ? String(row.district_id) : "",
      province_id: row.province_id ? String(row.province_id) : "",
      zip_code: row.zip_code || "",
    }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setModalMode("createRecipient");
    setEditingRecipient(null);
    setEditingDetail(null);
  };

  const closeModal = () => {
    setError("");
    setShowModal(false);
    resetForm();
  };

  const closeStatusModal = () => {
    setError("");
    setStatusModal(false);
    setSelectedStatus(null);
  };

  const fetchCustomers = async () => {
    try {
      const res = await AxiosInstance.get("/customers");
      const data = res.data || [];

      setCustomers(data);
    } catch (err) {
      showErrorToast(getErrorMessage(err, "ไม่สามารถโหลดข้อมูลเจ้าของงานได้"));
    }
  };

  const fetchRecipientTypes = async () => {
    try {
      const res = await AxiosInstance.get("/recipient-types");
      setRecipientTypes(res.data || []);
    } catch (err) {
      showErrorToast(getErrorMessage(err, "ไม่สามารถโหลดประเภทผู้รับได้"));
    }
  };

  const fetchData = async (searchValue: string = search, model: GridPaginationModel = paginationModel) => {
    if (!customerId) return;

    try {
      setLoading(true);

      const res = await AxiosInstance.get(`/manage/recipients/${customerId}`, {
        params: {
          search: searchValue || undefined,
          page: model.page + 1,
          pageSize: model.pageSize,
        },
      });

      const responseData = res.data;

      if (Array.isArray(responseData)) {
        setRows(responseData);
        setRowCount(responseData.length);
        return;
      }

      setRows(responseData?.data || []);
      setRowCount(Number(responseData?.pagination?.total || 0));
    } catch (err) {
      showErrorToast(getErrorMessage(err, "ไม่สามารถโหลดข้อมูลผู้รับได้"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;

    fetchRecipientTypes();

    fetchCustomers();
  }, [user]);

  useEffect(() => {
    if (!user) return;

    if (!customerId) {
      setRows([]);
      setRowCount(0);
      setExpandedRecipientId(null);
      setDetailsByRecipientId({});
      return;
    }

    const firstPage = {
      page: 0,
      pageSize: paginationModel.pageSize,
    };

    setPaginationModel(firstPage);
    setExpandedRecipientId(null);
    setDetailsByRecipientId({});
    fetchData(search, firstPage);
  }, [customerId, user]);

  const openCreateRecipient = () => {
    setError("");
    if (!customerId) {
      showErrorToast("กรุณาเลือกเจ้าของงานก่อน");
      return;
    }

    resetForm();
    setModalMode("createRecipient");
    setShowModal(true);
  };

  const openEditRecipient = (recipient: Recipient) => {
    setError("");
    setModalMode("editRecipient");
    setEditingRecipient(recipient);
    setEditingDetail(null);

    setForm({
      ...emptyForm,
      recipient_code: recipient.recipient_code || "",
      recipient_type_id: recipient.recipient_type_id ? String(recipient.recipient_type_id) : "",
      recipient_name: recipient.recipient_name || "",
    });

    setShowModal(true);
  };

  const openCreateDetail = (recipient: Recipient) => {
    setError("");
    setModalMode("createDetail");
    setEditingRecipient(recipient);
    setEditingDetail(null);

    setForm({
      ...emptyForm,
      recipient_detail_name: "",
      address: "",
      address_search: "",
      subdistrict_id: "",
      district_id: "",
      province_id: "",
      zip_code: "",
      tax_id: "",
      tel1: "",
      line_id: "",
    });

    setShowModal(true);
  };

  const openEditDetail = (recipient: Recipient, detail: RecipientDetail) => {
    setError("");
    setModalMode("editDetail");
    setEditingRecipient(recipient);
    setEditingDetail(detail);

    setForm({
      ...emptyForm,
      recipient_detail_id: detail.recipient_detail_id ? String(detail.recipient_detail_id) : "",
      recipient_detail_name: detail.recipient_detail_name || "",
      address: detail.address || "",
      address_search: getAddressLabel(detail),
      subdistrict_id: detail.subdistrict_id ? String(detail.subdistrict_id) : "",
      district_id: detail.district_id ? String(detail.district_id) : "",
      province_id: detail.province_id ? String(detail.province_id) : "",
      zip_code: detail.zip_code || "",
      tax_id: detail.tax_id || "",
      tel1: detail.tel1 || "",
      line_id: detail.line_id || "",
      longitude: detail.longitude || "",
      latitude: detail.latitude || "",
    });

    setShowModal(true);
  };

  const openDetailStatusModal = (recipient: Recipient, detail: RecipientDetail) => {
    setError("");
    setSelectedStatus({
      recipient_id: recipient.recipient_id,
      recipient_detail_id: detail.recipient_detail_id,
      current: detail.detail_is_deleted === "N" ? "ACTIVE" : "INACTIVE",
    });

    setStatusModal(true);
  };

  const validateRecipientForm = () => {
    if (!form.recipient_code || !form.recipient_name) {
      setError("กรุณากรอกรหัสผู้รับและชื่อผู้รับ");
      return false;
    }

    return true;
  };

  const validateDetailForm = () => {
    if (!form.recipient_detail_name || !form.address || !form.tel1) {
      setError("กรุณากรอกชื่อสถานที่ ที่อยู่ และเบอร์โทร");
      return false;
    }

    if (!/^0\d+$/.test(form.tel1)) {
      setError("เบอร์โทรต้องขึ้นต้นด้วย 0");
      return false;
    }

    if (!form.subdistrict_id || !form.district_id || !form.province_id) {
      setError("กรุณาเลือกตำบล / อำเภอ / จังหวัดจากรายการ");
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    setError("");
    if (!customerId) {
      setError("กรุณาเลือกเจ้าของงานก่อน");
      return;
    }

    try {
      if (modalMode === "createRecipient") {
        if (!validateRecipientForm()) return;

        const payload = {
          recipient_code: form.recipient_code,
          recipient_type_id: form.recipient_type_id || null,
          recipient_name: form.recipient_name,
        };

        await AxiosInstance.post(`/manage/recipients/${customerId}`, payload);
      }

      if (modalMode === "editRecipient") {
        if (!editingRecipient) {
          setError("ไม่พบข้อมูลผู้รับที่จะแก้ไข");
          return;
        }

        if (!validateRecipientForm()) return;

        const payload = {
          mode: "recipient",
          recipient_code: form.recipient_code,
          recipient_type_id: form.recipient_type_id || null,
          recipient_name: form.recipient_name,
        };

        await AxiosInstance.patch(`/manage/recipients/${customerId}/${editingRecipient.recipient_id}`, payload);
      }

      if (modalMode === "createDetail") {
        if (!editingRecipient) {
          setError("ไม่พบข้อมูลผู้รับที่จะเพิ่มที่อยู่");
          return;
        }

        if (!validateDetailForm()) return;

        const payload = {
          recipient_detail_name: form.recipient_detail_name,
          address: form.address,
          subdistrict_id: form.subdistrict_id || null,
          district_id: form.district_id || null,
          province_id: form.province_id || null,
          zip_code: form.zip_code || null,
          tax_id: form.tax_id || null,
          tel1: form.tel1,
          line_id: form.line_id || null,
          longitude: form.longitude || null,
          latitude: form.latitude || null,
        };

        await AxiosInstance.post(`/manage/recipients/${customerId}/${editingRecipient.recipient_id}/details`, payload);
      }

      if (modalMode === "editDetail") {
        if (!editingRecipient || !editingDetail) {
          setError("ไม่พบข้อมูลที่อยู่ที่จะแก้ไข");
          return;
        }

        if (!validateDetailForm()) return;

        const payload = {
          mode: "detail",
          detail: {
            recipient_detail_id: form.recipient_detail_id,
            recipient_detail_name: form.recipient_detail_name,
            address: form.address,
            subdistrict_id: form.subdistrict_id || null,
            district_id: form.district_id || null,
            province_id: form.province_id || null,
            zip_code: form.zip_code || null,
            tax_id: form.tax_id || null,
            tel1: form.tel1,
            line_id: form.line_id || null,
            longitude: form.longitude || null,
            latitude: form.latitude || null,
          },
        };

        await AxiosInstance.patch(`/manage/recipients/${customerId}/${editingRecipient.recipient_id}`, payload);
      }

      closeModal();
      setDetailsByRecipientId({});
      setExpandedRecipientId(null);
      fetchData(search, paginationModel);
    } catch (err) {
      setError(getErrorMessage(err, "ไม่สามารถบันทึกข้อมูลผู้รับได้"));
    }
  };

  const changeStatus = async (status: StatusValue) => {
    if (!selectedStatus || !customerId) return;

    try {
      await AxiosInstance.patch(
        `/manage/recipients/${customerId}/${selectedStatus.recipient_id}/details/${selectedStatus.recipient_detail_id}/status`,
        {
          is_deleted: status === "ACTIVE" ? "N" : "Y",
        },
      );

      closeStatusModal();
      setDetailsByRecipientId({});
      setExpandedRecipientId(null);
      fetchData(search, paginationModel);
    } catch (err) {
      setError(getErrorMessage(err, "ไม่สามารถเปลี่ยนสถานะที่อยู่ผู้รับได้"));
    }
  };

  const loadDetailPage = async (recipientId: Id, page: number) => {
    const recipientKey = String(recipientId);
    const requestId = ++detailRequestId.current;
    setLoadingDetailId(recipientKey);
    try {
      const res = await AxiosInstance.get(`/manage/recipients/${customerId}/${recipientId}/details`, { params: { page } });
      if (requestId !== detailRequestId.current) return;
      const details = Array.isArray(res.data?.data) ? res.data.data : [];
      setDetailsByRecipientId((prev) => {
        const existing = page > 1 ? prev[recipientKey] || [] : [];
        const existingIds = new Set(existing.map((detail) => String(detail.recipient_detail_id)));
        return { ...prev, [recipientKey]: [...existing, ...details.filter((detail: RecipientDetail) => !existingIds.has(String(detail.recipient_detail_id)))] };
      });
      setDetailPages((prev) => ({ ...prev, [recipientKey]: { page, hasMore: Boolean(res.data?.pagination?.hasMore) } }));
    } catch (err) {
      if (requestId === detailRequestId.current) showErrorToast(getErrorMessage(err, "ไม่สามารถโหลดที่อยู่ผู้รับได้"));
    } finally {
      if (requestId === detailRequestId.current) setLoadingDetailId(null);
    }
  };

  const toggleExpandedRecipient = (recipient: DisplayRow) => {
    if (!recipient || recipient.rowType === "detail") return;

    detailRequestId.current += 1;
    setLoadingDetailId(null);

    if (String(expandedRecipientId) === String(recipient.recipient_id)) {
      setExpandedRecipientId(null);
      return;
    }

    const recipientKey = String(recipient.recipient_id);

    if (Object.prototype.hasOwnProperty.call(detailsByRecipientId, recipientKey)) {
      setExpandedRecipientId(recipient.recipient_id);
      return;
    }

    setExpandedRecipientId(recipient.recipient_id);
    void loadDetailPage(recipient.recipient_id, 1);
  };

  const columns = useMemo<GridColDef<DisplayRow>[]>(
    () => [
      {
        field: "detailPanel",
        headerName: "",
        width: 56,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        colSpan: (...args: any[]) => {
          const row = args[1] || args[0]?.row;
          return row?.rowType === "detail" ? 999 : undefined;
        },
        renderCell: (params: any) => {
          if (params.row.rowType === "detail") {
            return (
              <div className="w-full">
                <RecipientDetailsInlinePanel
                  recipient={params.row.recipient}
                  onCreateDetail={openCreateDetail}
                  onEditDetail={openEditDetail}
                  onOpenStatus={openDetailStatusModal}
                  page={detailPages[String(params.row.recipient.recipient_id)]?.page ?? 1}
                  hasMore={detailPages[String(params.row.recipient.recipient_id)]?.hasMore ?? false}
                  loading={loadingDetailId === String(params.row.recipient.recipient_id)}
                  onLoadMore={() => void loadDetailPage(params.row.recipient.recipient_id, (detailPages[String(params.row.recipient.recipient_id)]?.page ?? 1) + 1)}
                />
              </div>
            );
          }

          const isExpanded = String(expandedRecipientId) === String(params.row.recipient_id);

          return (
            <div className="w-full h-full flex items-center justify-center">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpandedRecipient(params.row);
                }}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-600"
                title={isExpanded ? "ปิดรายละเอียด" : "ดูรายละเอียดที่อยู่"}
              >
                {loadingDetailId === String(params.row.recipient_id) ? <LoaderCircle size={18} className="animate-spin" /> : isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
              </button>
            </div>
          );
        },
      },
      {
        field: "recipient_code",
        headerName: "รหัสผู้รับ",
        width: 170,
        minWidth: 150,
        renderCell: (params: any) => {
          if (params.row.rowType === "detail") return null;

          return (
            <div className="w-full h-full flex items-center">
              <span className="font-semibold text-slate-800">{params.value || "-"}</span>
            </div>
          );
        },
      },
      {
        field: "recipient_name",
        headerName: "ชื่อผู้รับ",
        flex: 1,
        minWidth: 260,
        renderCell: (params: any) => {
          if (params.row.rowType === "detail") return null;

          return (
            <div className="w-full h-full flex items-center truncate" title={params.value || ""}>
              {params.value || "-"}
            </div>
          );
        },
      },
      {
        field: "recipient_type_name",
        headerName: "ประเภท",
        width: 160,
        minWidth: 140,
        renderCell: (params: any) => {
          if (params.row.rowType === "detail") return null;

          return (
            <div className="w-full h-full flex items-center">
              <span className="px-2 py-1 text-xs rounded-full bg-blue-50 text-blue-600 border border-blue-200">{params.value || "-"}</span>
            </div>
          );
        },
      },
      {
        field: "address_count",
        headerName: "ที่อยู่ทั้งหมด",
        width: 120,
        align: "center",
        headerAlign: "center",
        renderCell: (params: any) => {
          if (params.row.rowType === "detail") return null;

          return (
            <div className="w-full h-full flex items-center justify-center">
              <span className="px-2 py-1 text-xs rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                {params.row.address_count || params.row.details?.length || 0} ที่อยู่
              </span>
            </div>
          );
        },
      },

      {
        field: "actions",
        headerName: "จัดการ",
        width: 180,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        align: "center",
        headerAlign: "center",
        renderCell: (params: any) => {
          if (params.row.rowType === "detail") return null;

          return (
            <div className="w-full h-full flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openCreateDetail(params.row);
                }}
                className="inline-flex h-8 items-center justify-center gap-1 px-3 rounded-lg bg-green-50 text-green-600 border border-green-200 hover:bg-green-100 text-xs"
                title="เพิ่มที่อยู่ให้ผู้รับนี้"
              >
                <Plus size={13} />
                ที่อยู่
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openEditRecipient(params.row);
                }}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100"
                title="แก้ไขข้อมูลผู้รับ"
              >
                <Pencil size={14} />
              </button>
            </div>
          );
        },
      },
    ],
    [customerId, detailsByRecipientId, detailPages, expandedRecipientId, loadingDetailId],
  );

  return (
    <div className="w-full h-[calc(100vh-61px)] px-1 py-4 bg-slate-50 overflow-hidden flex flex-col">
      <div className="flex justify-between items-center mt-[-15px] mb-2 shrink-0">
        <div>
          <h2 className="text-xl font-semibold mb-1 text-slate-800">Recipient Management</h2>

          <p className="text-sm text-slate-500">
              <>
                จัดการผู้รับของลูกค้า
                {selectedCustomer ? (
                  <span className="font-medium text-slate-700">
                    {" "}
                    {selectedCustomer.code} - {selectedCustomer.name}
                  </span>
                ) : null}
              </>
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateRecipient}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white shadow hover:bg-blue-700 transition"
        >
          <Plus size={16} />
          เพิ่มผู้รับ
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 mb-2 shrink-0">
        <div className="flex flex-col lg:flex-row gap-3">
            <SearchableSelect
              value={customerId}
              onChange={(value) => {
                const firstPage = {
                  ...paginationModel,
                  page: 0,
                };

                setCustomerId(value);
                setRows([]);
                setRowCount(0);
                setExpandedRecipientId(null);
                setDetailsByRecipientId({});
                setPaginationModel(firstPage);
              }}
              placeholder="เลือกเจ้าของงาน"
              className="lg:!w-[32rem] lg:shrink-0"
              options={[{ value: "", label: "เลือกเจ้าของงาน" }, ...customers.map((customer: Customer) => ({ value: String(customer.id), label: `${customer.id} ${customer.code} - ${customer.name}` }))]}
            />

          <Input
            placeholder="ค้นหา Code / ชื่อผู้รับ / ที่อยู่ / เบอร์ / รหัสไปรษณีย์"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="lg:!w-[360px]"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const firstPage = {
                  ...paginationModel,
                  page: 0,
                };

                setPaginationModel(firstPage);
                setExpandedRecipientId(null);
                setDetailsByRecipientId({});
                fetchData(e.currentTarget.value, firstPage);
              }
            }}
          />

          <button
            type="button"
            onClick={() => {
              const firstPage = {
                ...paginationModel,
                page: 0,
              };

              setPaginationModel(firstPage);
              setExpandedRecipientId(null);
              setDetailsByRecipientId({});
              fetchData(search, firstPage);
            }}
            className="px-5 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700"
          >
            ค้นหา
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <DataGrid
          rows={displayRows}
          columns={columns}
          getRowId={(row: DisplayRow) => row.id}
          loading={loading}
          rowCount={rowCount}
          paginationMode="server"
          sortingMode="server"
          sortModel={sortModel}
          onSortModelChange={setSortModel}
          paginationModel={paginationModel}
          onPaginationModelChange={(model: GridPaginationModel) => {
            setPaginationModel(model);
            setExpandedRecipientId(null);
            setDetailsByRecipientId({});
            fetchData(search, model);
          }}
          pageSizeOptions={[10, 25, 50, 100]}
          disableRowSelectionOnClick
          columnHeaderHeight={48}
          getRowHeight={(params: any) => {
            if (String(params.id).startsWith("detail-")) {
              const count = params.model.recipient.details?.length || 0;
              return Math.min(500, 160 + count * 56);
            }

            return 52;
          }}
          getRowClassName={(params: any) => {
            if (String(params.id).startsWith("detail-")) return "recipient-detail-row";

            return params.indexRelativeToCurrentPage % 2 === 1 ? "recipient-striped-row" : "";
          }}
          onRowClick={(params: any) => {
            if (params.row.rowType === "detail") return;
            toggleExpandedRecipient(params.row);
          }}
          sx={{
            border: 0,
            fontFamily: "inherit",

            "& .MuiDataGrid-columnHeaders": {
              backgroundColor: "#f8fafc",
              borderBottom: "1px solid #e2e8f0",
            },

            "& .MuiDataGrid-columnHeader": {
              backgroundColor: "#f8fafc",
              paddingLeft: "12px",
              paddingRight: "12px",
            },

            "& .MuiDataGrid-columnHeaderTitle": {
              color: "#64748b",
              fontSize: "12px",
              fontWeight: 600,
              lineHeight: "18px",
            },

            "& .MuiDataGrid-cell": {
              borderBottom: "1px solid #f1f5f9",
              display: "flex",
              alignItems: "center",
            },

            "& .MuiDataGrid-cell:focus, & .MuiDataGrid-cell:focus-within": {
              outline: "none",
            },

            "& .MuiDataGrid-columnHeader:focus, & .MuiDataGrid-columnHeader:focus-within": {
              outline: "none",
            },

            "& .MuiDataGrid-row:hover": {
              backgroundColor: "#dbeafe",
              cursor: "pointer",
            },

            "& .recipient-striped-row": {
              backgroundColor: "#f8fafc",
            },

            "& .recipient-detail-row": {
              backgroundColor: "#f8fafc",
            },

            "& .recipient-detail-row:hover": {
              backgroundColor: "#f8fafc",
              cursor: "default",
            },

            "& .recipient-detail-row .MuiDataGrid-cell": {
              padding: 0,
              borderBottom: "1px solid #e2e8f0",
              alignItems: "stretch",
              lineHeight: "normal",
              whiteSpace: "normal",
              maxHeight: "none !important",
            },

            "& .recipient-detail-row .MuiDataGrid-cellContent": {
              width: "100%",
              maxHeight: "none !important",
            },

            "& .MuiDataGrid-footerContainer": {
              borderTop: "1px solid #e2e8f0",
              backgroundColor: "#ffffff",
            },
          }}
        />
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div
            className="relative bg-white p-6 rounded-2xl shadow-xl w-[min(680px,calc(100vw-2rem))] max-h-[90vh] overflow-auto animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={closeModal} className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700" aria-label="ปิด">
              <X size={18} />
            </button>
            <h3 className="text-lg font-semibold text-slate-800 mb-5">{getModalTitle()}</h3>
            <FormError message={error} className="mb-4" />

            {isDetailMode && editingRecipient && (
              <div className="mb-4 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600">
                เพิ่ม/แก้ไขที่อยู่ของ{" "}
                <span className="font-semibold text-slate-800">
                  {editingRecipient.recipient_code} - {editingRecipient.recipient_name}
                </span>
              </div>
            )}

            <div className="space-y-3">
              {isRecipientMode && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <RequiredLabel required>รหัสผู้รับ</RequiredLabel>
                      <Input
                        placeholder="Recipient Code"
                        value={form.recipient_code}
                        onChange={(e) => handleChange("recipient_code", removeSpaces(e.target.value))}
                      />
                    </div>

                    <div>
                      <RequiredLabel required>ประเภทผู้รับ</RequiredLabel>
                      <SearchableSelect
                        value={form.recipient_type_id}
                        onChange={(value) => handleChange("recipient_type_id", value)}
                        placeholder="เลือกประเภทผู้รับ"
                        options={recipientTypes.map((type: RecipientType) => ({ value: String(type.id), label: type.name }))}
                      />
                    </div>
                  </div>

                  <div>
                    <RequiredLabel required>ชื่อผู้รับ</RequiredLabel>
                    <Input
                      placeholder="Recipient Name"
                      value={form.recipient_name}
                      onChange={(e) => handleChange("recipient_name", e.target.value)}
                    />
                  </div>
                </>
              )}

              {isDetailMode && (
                <>
                  <div>
                    <RequiredLabel required>ชื่อที่อยู่</RequiredLabel>
                    <Input
                      placeholder="เช่น สำนักงานใหญ่ / สาขา"
                      value={form.recipient_detail_name}
                      onChange={(e) => handleChange("recipient_detail_name", e.target.value)}
                    />
                  </div>

                  <div>
                    <RequiredLabel required>ที่อยู่</RequiredLabel>
                    <textarea
                      className="input-modern w-full min-h-[80px]"
                      placeholder="Address"
                      value={form.address}
                      onChange={(e) => handleChange("address", e.target.value)}
                    />
                  </div>

                  <div>
                    <RequiredLabel required>ค้นหาตำบล / อำเภอ / จังหวัด / รหัสไปรษณีย์</RequiredLabel>

                    <AddressSearchDropdown
                      value={form.address_search || ""}
                      onChange={() => {
                        setForm((prev) => ({
                          ...prev,
                          address_search: "",
                          subdistrict_id: "",
                          district_id: "",
                          province_id: "",
                          zip_code: "",
                        }));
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

                  <RecipientLocationPicker
                    latitude={form.latitude}
                    longitude={form.longitude}
                    onChange={handleLocationChange}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <RequiredLabel required>เบอร์โทร</RequiredLabel>
                      <Input
                        placeholder="Tel"
                        value={form.tel1}
                        onChange={(e) => handleChange("tel1", e.target.value)}
                      />
                    </div>

                    <div>
                      <RequiredLabel>Line ID</RequiredLabel>
                      <Input
                        placeholder="Line ID"
                        value={form.line_id}
                        onChange={(e) => handleChange("line_id", e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button type="button" onClick={closeModal} className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200">
                ยกเลิก
              </button>

              <button type="button" onClick={handleSave} className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700">
                บันทึก
              </button>
            </div>
          </div>
        </div>
      )}

      <StatusModal open={statusModal} error={error} current={selectedStatus?.current ?? null} onClose={closeStatusModal} onChange={(status) => void changeStatus(status === "ACTIVE" ? "ACTIVE" : "INACTIVE")} />
    </div>
  );
}
