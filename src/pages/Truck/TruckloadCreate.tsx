import Input from "../../components/tms/form/Input";
import RefreshButton from "../../components/tms/button/RefreshButton";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";

import { FolderOpen, PackageCheck, Plus, Printer, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

import DataGrid from "../../components/tms/table/DataGrid";
import SearchableSelect from "../../components/tms/form/SearchableSelect";
import DatePicker from "../../components/tms/form/DatePicker";
import Select from "../../components/tms/form/Select";
import DeleteRequestBadge from "../../components/tms/table/DeleteRequestBadge";
import AxiosInstance from "../../services/apiClient";
import { formatCodeNameOption, formatThaiNumber } from "../../utils/textSanitizer";
import { formatThaiDateTime } from "../../utils/dateTime";
import type {
  ContractorVehicle,
  ContractorVehiclesResponse,
  CreateTruckLoadResponse,
  DriverUsersResponse,
  TruckLoadResponse,
  TruckLoadRow,
  TruckloadDriverUser as DriverUser,
  TruckloadOption as Option,
  TruckloadVehicle as Vehicle,
  TruckType,
  VehiclesResponse,
} from "../../types/truckload";

const truckTypeLabels: Record<string, string> = {
  DC_TRUCK_DC: "ขนสินค้าระหว่าง DC",
};

type ConfirmAction = {
  row: TruckLoadRow;
};

type CompletionFilter = "ALL" | "PENDING" | "COMPLETED";

type AxiosLikeError = {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
};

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

const getErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error === "object" && error !== null) {
    const axiosError = error as AxiosLikeError;

    return axiosError.response?.data?.message || axiosError.message || fallback;
  }

  return fallback;
};

const getDriverLabel = (driver: DriverUser) => {
  const fullName = [driver.first_name, driver.last_name].filter(Boolean).join(" ").trim();
  const userCode = driver.employee_code || driver.id || driver.user_id || "User";

  return fullName ? `${userCode} - ${fullName}` : String(userCode);
};

const getVehicleLabel = (vehicle: Vehicle) => {
  const detail = [vehicle.license_plate_province, vehicle.model].filter(Boolean).join(" - ");

  return detail ? `${vehicle.license_plate} - ${detail}` : vehicle.license_plate;
};

const getContractorLabel = (contractor: ContractorVehicle) => {
  const driverName = [contractor.first_name, contractor.last_name].filter(Boolean).join(" ").trim();
  const vehicle = [contractor.license_plate, contractor.license_plate_province].filter(Boolean).join(" - ");

  return `${contractor.employee_code || contractor.user_truck_id} - ${driverName || "ไม่ระบุชื่อ"} | ${vehicle}`;
};

export default function TruckLoadCreate() {
  const navigate = useNavigate();

  const [warehouses, setWarehouses] = useState<Option[]>([]);

  const [drivers, setDrivers] = useState<DriverUser[]>([]);

  const [contractors, setContractors] = useState<ContractorVehicle[]>([]);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const [rows, setRows] = useState<TruckLoadRow[]>([]);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const [truckType, setTruckType] = useState<TruckType>("MAIN");

  const [selectedDriver, setSelectedDriver] = useState("");

  const [selectedContractor, setSelectedContractor] = useState("");

  const [selectedVehicle, setSelectedVehicle] = useState("");

  const [selectedToWarehouse, setSelectedToWarehouse] = useState("");

  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [completionFilter, setCompletionFilter] = useState<CompletionFilter>("PENDING");

  const [loadingOptions, setLoadingOptions] = useState(false);

  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const [error, setError] = useState<string | null>(null);

  const [info, setInfo] = useState<string | null>(null);

  const resetCreateForm = () => {
    setTruckType("MAIN");

    setSelectedDriver("");
    setSelectedContractor("");
    setSelectedVehicle("");
    setSelectedToWarehouse("");

  };

  const fetchOptions = useCallback(async () => {
    try {
      setLoadingOptions(true);
      setError(null);

      const [warehouseResponse, driverResponse, contractorResponse, vehicleResponse] = await Promise.all([
        AxiosInstance.get<Option[]>("/warehouses"),

        AxiosInstance.get<DriverUsersResponse>("/truck-loads/drivers"),

        AxiosInstance.get<ContractorVehiclesResponse>("/contractors/available"),

        AxiosInstance.get<VehiclesResponse>("/vehicles"),

      ]);

      setWarehouses(Array.isArray(warehouseResponse.data) ? warehouseResponse.data : []);

      setDrivers(Array.isArray(driverResponse.data?.data) ? driverResponse.data.data : []);

      setContractors(Array.isArray(contractorResponse.data?.data) ? contractorResponse.data.data : []);

      setVehicles(Array.isArray(vehicleResponse.data?.data) ? vehicleResponse.data.data : []);

    } catch (err) {
      console.error("fetch truck load options error:", err);

      setWarehouses([]);
      setDrivers([]);
      setContractors([]);
      setVehicles([]);

      setError(getErrorMessage(err, "ไม่สามารถโหลดข้อมูลคนขับ รถ และคลังปลายทางได้"));
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  const fetchTruckLoads = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await AxiosInstance.get<TruckLoadResponse>("/truck-loads/get-truck", {
        params: {
          truck_code: search || undefined,

          create_date_from: dateFrom || undefined,

          create_date_to: dateTo || undefined,

          completion_status: completionFilter,

          page: 1,
          limit: 100,
        },
      });

      setRows(Array.isArray(response.data?.data) ? response.data.data : []);

    } catch (err) {
      console.error("fetch truck loads error:", err);

      setRows([]);

      setError(getErrorMessage(err, "ไม่สามารถโหลดรายการใบปิดบรรทุกได้"));
    } finally {
      setLoading(false);
    }
  }, [completionFilter, dateFrom, dateTo, search]);

  useEffect(() => {
    void fetchTruckLoads();
  }, [fetchTruckLoads]);

  const openCreateModal = () => {
    setError(null);
    setInfo(null);

    resetCreateForm();

    setIsCreateModalOpen(true);

    void fetchOptions();
  };

  const closeCreateModal = () => {
    if (creating) return;

    setIsCreateModalOpen(false);

    resetCreateForm();
  };

  const handleTruckTypeChange = (value: TruckType) => {
    setTruckType(value);
    setError(null);

    setSelectedDriver("");
    setSelectedContractor("");
    setSelectedVehicle("");

  };

  const handleSearch = () => {
    setInfo(null);

    void fetchTruckLoads();
  };

  const handleCreate = async () => {
    if (!selectedToWarehouse) {
      setError("กรุณาเลือกคลังปลายทาง");
      return;
    }

    if (truckType === "MAIN") {
      if (!selectedDriver) {
        setError("กรุณาเลือกพนักงานขับรถ");
        return;
      }

      if (!selectedVehicle) {
        setError("กรุณาเลือกทะเบียนรถ");
        return;
      }
    }

    if (truckType === "EXTRA") {
      if (!selectedContractor) {
        setError("กรุณาเลือกคนขับและรถเสริม");
        return;
      }
    }

    const selectedDriverData =
      truckType === "MAIN" ? drivers.find((driver) => String(driver.id ?? driver.user_id ?? "") === selectedDriver) : undefined;

    const selectedVehicleData = truckType === "MAIN" ? vehicles.find((vehicle) => vehicle.license_plate === selectedVehicle) : undefined;

    const selectedContractorData =
      truckType === "EXTRA"
        ? contractors.find((contractor) => String(contractor.vehicle_contractor_id) === selectedContractor)
        : undefined;

    if (truckType === "MAIN" && !selectedDriverData) {
      setError("ไม่พบข้อมูลพนักงานขับรถที่เลือก");
      return;
    }

    if (truckType === "MAIN" && !selectedVehicleData) {
      setError("ไม่พบข้อมูลรถที่เลือก");
      return;
    }

    if (truckType === "EXTRA" && !selectedContractorData) {
      setError("ไม่พบข้อมูลคนขับและรถเสริมที่เลือก");
      return;
    }

    const userTruckId =
      truckType === "MAIN"
        ? (selectedDriverData?.id ?? selectedDriverData?.user_id ?? null)
        : (selectedContractorData?.user_truck_id ?? null);

    if (userTruckId === null) {
      setError("ข้อมูลคนขับไม่มี user id");
      return;
    }

    try {
      setCreating(true);
      setError(null);
      setInfo(null);

      const response = await AxiosInstance.post<CreateTruckLoadResponse>("/truck-loads/create-truck", {
        truck_type: truckType,

        user_truck_id: userTruckId,

        vehicle_id: truckType === "MAIN" ? (selectedVehicleData?.id ?? selectedVehicleData?.vehicle_id ?? null) : null,

        vehicle_contractor_id: truckType === "EXTRA" ? selectedContractorData?.vehicle_contractor_id : null,

        to_warehouse_id: Number(selectedToWarehouse),
      });

      setInfo(response.data?.message || "สร้างใบปิดบรรทุกสำเร็จ");

      setIsCreateModalOpen(false);

      resetCreateForm();

      const createdTruckLoadId = response.data?.data?.truck_load_id;

      if (createdTruckLoadId) {
        navigate(`/truck-scan/${createdTruckLoadId}`);
        return;
      }

      await fetchTruckLoads();
    } catch (err) {
      console.error("create truck load error:", err);

      setError(getErrorMessage(err, "ไม่สามารถสร้างใบปิดบรรทุกได้"));
    } finally {
      setCreating(false);
    }
  };

  const handleCloseAndGoTruckLoad = useCallback(
    async (row: TruckLoadRow) => {
      if (row.is_close === "Y" && row.is_go === "Y") return;

      try {
        setActionLoadingId(row.truck_load_id);
        setError(null);
        setInfo(null);

        const response = await AxiosInstance.patch(`/truck-loads/${row.truck_load_id}/close-and-go`);
        setInfo(response.data?.message || "ปิดบรรทุกและปล่อยรถสำเร็จ");
        await fetchTruckLoads();
      } catch (err) {
        console.error("close and go truck load error:", err);
        setError(getErrorMessage(err, "ไม่สามารถปิดบรรทุกและปล่อยรถได้"));
      } finally {
        setActionLoadingId(null);
      }
    },
    [fetchTruckLoads],
  );

  const columns = useMemo<ColumnDef<TruckLoadRow>[]>(
    () => [
      {
        field: "row_number",
        headerName: "#",
        width: 56,
        sortable: false,
        filterable: false,
        align: "center",
        headerAlign: "center",
        renderCell: (params: any) => formatThaiNumber(params.api.getRowIndexRelativeToVisibleRows(params.id) + 1),
      },
      {
        field: "create_date",
        headerName: "วันที่",
        width: 155,
        minWidth: 145,
        renderCell: (params) => <div className="flex h-full w-full items-center text-slate-700">{formatThaiDateTime(params.row.create_date)}</div>,
      },
      {
        field: "truck_code",
        headerName: "เลขใบปิดบรรทุก",
        width: 260,
        minWidth: 175,
        renderCell: (params) => <div className="flex h-full w-full items-center gap-2 font-semibold text-blue-700"><span>{params.row.truck_code || "-"}</span><DeleteRequestBadge requested={params.row.is_delete_req} /></div>,
      },
      {
        field: "warehouse_name",
        headerName: "รับที่",
        width: 165,
        minWidth: 150,
        renderCell: (params) => (
          <div className="flex h-full w-full items-center text-slate-700">
            {params.row.warehouse_name || (params.row.warehouse_id ? `Warehouse ${params.row.warehouse_id}` : "-")}
          </div>
        ),
      },
      {
        field: "to_warehouse_name",
        headerName: "ส่งที่",
        width: 165,
        minWidth: 150,
        renderCell: (params) => (
          <div className="flex h-full w-full items-center text-slate-700">
            {params.row.to_warehouse_name || (params.row.to_warehouse_id ? `Warehouse ${params.row.to_warehouse_id}` : "-")}
          </div>
        ),
      },
      {
        field: "status",
        headerName: "สถานะ",
        width: 145,
        minWidth: 130,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <div className="flex h-full w-full items-center justify-center">
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
              {truckTypeLabels[params.row.status || ""] || params.row.status || "-"}
            </span>
          </div>
        ),
      },
      {
        field: "driver_type",
        headerName: "ประเภทรถ",
        width: 105,
        minWidth: 95,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <div className="flex h-full w-full items-center justify-center text-slate-700">
            {params.row.driver_type === "CONTRACTOR" ? "รถเสริม" : params.row.driver_type === "EMPLOYEE" ? "รถปกติ" : "-"}
          </div>
        ),
      },
      {
        field: "driver_vehicle",
        headerName: "คนขับ / ทะเบียนรถ",
        width: 220,
        minWidth: 200,
        sortable: false,
        filterable: false,
        renderCell: (params) => (
          <div className="flex h-full w-full flex-col justify-center leading-5">
            <span className="truncate font-medium text-slate-800">
              {params.row.driver_name || params.row.employee_code || params.row.user_truck_id || "-"}
            </span>

            <span className="truncate text-xs text-slate-500">
              {[params.row.license_plate, params.row.license_province].filter(Boolean).join(" - ") || "-"}
            </span>
          </div>
        ),
      },
      {
        field: "tel",
        headerName: "เบอร์โทรคนขับ",
        width: 135,
        minWidth: 125,
        renderCell: (params) => <div className="flex h-full w-full items-center text-slate-700">{params.row.tel || "-"}</div>,
      },
      {
        field: "count_box",
        headerName: "จำนวนกล่อง",
        width: 105,
        minWidth: 95,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <div className="flex h-full w-full items-center justify-center font-semibold text-slate-700">{formatThaiNumber(params.row.count_box)}</div>
        ),
      },
      {
        field: "actions",
        headerName: "จัดการ",
        width: 155,
        minWidth: 150,
        sortable: false,
        filterable: false,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <div className="flex h-full w-full items-center justify-center gap-1.5">
            <button
              type="button"
              title={params.row.is_arrived === "Y" ? "ใบปิดบรรทุกถึงคลังปลายทางแล้ว" : "เข้าสู่ใบปิดบรรทุก"}
              onClick={() => navigate(`/truck-scan/${params.row.truck_load_id}`)}
              disabled={params.row.is_arrived === "Y"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <FolderOpen size={16} />
            </button>

            <button
              type="button"
              title={
                Number(params.row.serial_count || 0) <= 0
                  ? "ยังไม่มี Serial No"
                  : params.row.is_close === "Y" && params.row.is_go === "Y"
                    ? "ปิดบรรทุกและปล่อยรถแล้ว"
                    : "ปิดบรรทุกและปล่อยรถ"
              }
              onClick={() => setConfirmAction({ row: params.row })}
              disabled={
                actionLoadingId === params.row.truck_load_id ||
                (params.row.is_close === "Y" && params.row.is_go === "Y") ||
                Number(params.row.serial_count || 0) <= 0
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <PackageCheck size={16} />
            </button>

            <button
              type="button"
              title="ปริ๊น"
              onClick={() => navigate(`/truck-print/${params.row.truck_load_id}`)}
              disabled={params.row.is_close !== "Y" || Number(params.row.serial_count || 0) <= 0}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300"
            >
              <Printer size={16} />
            </button>
          </div>
        ),
      },
    ],
    [actionLoadingId, navigate],
  );

  const isCreateDisabled =
    loadingOptions ||
    creating ||
    !selectedToWarehouse ||
    (truckType === "MAIN" && (!selectedDriver || !selectedVehicle)) ||
    (truckType === "EXTRA" && !selectedContractor);

  return (
    <div className="flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
      <section className="mb-3 shrink-0 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-800">ใบปิดบรรทุก</h1>

            <p className="mt-0.5 text-xs text-slate-500">สร้างใบปิดบรรทุกใหม่และตรวจสอบรายการที่ผ่านมา</p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200 sm:w-auto"
          >
            <Plus size={17} />
            สร้างใบปิดบรรทุก
          </button>
        </div>
      </section>

      <section className="mb-3 shrink-0 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_.75fr_.75fr_.75fr_auto]">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">ค้นหาเลขใบปิดบรรทุก</label>

            <Input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  handleSearch();
                }
              }}
              placeholder="กรอกเลขใบปิดบรรทุก"
                          />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">วันที่เริ่มต้น</label>

            <DatePicker value={dateFrom} onChange={setDateFrom} placeholder="เลือกวันที่เริ่มต้น" variant="form" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">วันที่สิ้นสุด</label>

            <DatePicker value={dateTo} onChange={setDateTo} placeholder="เลือกวันที่สิ้นสุด" variant="form" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">สถานะใบรถ</label>
            <Select
              value={completionFilter}
              onChange={(value) => setCompletionFilter(value as CompletionFilter)}
              options={[
                { value: "ALL", label: "ทั้งหมด" },
                { value: "PENDING", label: "กำลังดำเนินการ" },
                { value: "COMPLETED", label: "เสร็จสิ้น" },
              ]}
              
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSearch}
              disabled={loading}
              className="h-9 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              ค้นหา
            </button>

            <RefreshButton
              onClick={handleSearch}
              disabled={loading}
              className="h-9 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100"
             iconSize={14} />
          </div>
        </div>
      </section>

      {error && <div className="mb-3 shrink-0 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {info && <div className="mb-3 shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{info}</div>}

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="min-h-0 flex-1 overflow-hidden">
          <DataGrid
            rows={rows}
            columns={columns}
            loading={loading}
            framed={false}
            getRowId={(row: TruckLoadRow) => row.truck_load_id}
            height="100%"
            pageSize={100}
            getRowClassName={(params: { row: TruckLoadRow }) => {
              if (Number(params.row.serial_count || 0) <= 0) return "truck-empty-row";
              return params.row.is_close === "Y" && params.row.is_go === "Y" ? "truck-active-row" : "";
            }}
          />
        </div>
      </section>

      {isCreateModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl animate-scaleIn">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-800">สร้างใบปิดบรรทุก</h2>

                <p className="mt-0.5 text-xs text-slate-500">ระบุประเภทรถ คนขับ ทะเบียนรถ และคลังปลายทาง</p>
              </div>

              <button
                type="button"
                onClick={closeCreateModal}
                disabled={creating}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-5">
              <section>
                <label className="mb-2 block text-sm font-semibold text-slate-700">ประเภทรถ</label>
                <div className="grid grid-cols-2 gap-3">
                  {(["MAIN", "EXTRA"] as TruckType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      disabled={creating}
                      onClick={() => handleTruckTypeChange(type)}
                      className={`h-11 rounded-lg border px-4 text-left text-sm font-semibold transition disabled:cursor-not-allowed ${truckType === type ? "border-blue-600 bg-blue-600 text-white shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"}`}
                    >
                      {type === "MAIN" ? "รถปกติ" : "รถเสริม"}
                    </button>
                  ))}
                </div>
              </section>

              {truckType === "MAIN" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <ModalSelect label="พนักงานขับรถ" value={selectedDriver} onChange={setSelectedDriver} disabled={loadingOptions || creating} options={drivers.map((driver) => ({ value: String(driver.id ?? driver.user_id ?? ""), label: getDriverLabel(driver) }))} />
                  <ModalSelect label="ทะเบียนรถ" value={selectedVehicle} onChange={setSelectedVehicle} disabled={loadingOptions || creating} options={vehicles.map((vehicle) => ({ value: vehicle.license_plate, label: getVehicleLabel(vehicle) }))} />
                </div>
              ) : (
                <ModalSelect
                  label="คนขับ / รถเสริม"
                  value={selectedContractor}
                  onChange={setSelectedContractor}
                  disabled={loadingOptions || creating}
                  options={contractors.map((contractor) => ({ value: String(contractor.vehicle_contractor_id), label: getContractorLabel(contractor) }))}
                />
              )}

              <section className="rounded-lg border border-blue-100 bg-blue-50/70 p-4">
                <ModalSelect label="คลังปลายทาง" value={selectedToWarehouse} onChange={setSelectedToWarehouse} disabled={loadingOptions || creating} options={warehouses.map((warehouse) => ({ value: String(warehouse.id), label: formatCodeNameOption(warehouse) }))} />
              </section>

              {loadingOptions && (
                <div className="rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-700">
                  กำลังโหลดข้อมูลคนขับ รถ และคลังปลายทาง...
                </div>
              )}

              {!loadingOptions && truckType === "MAIN" && drivers.length === 0 && <p className="text-xs text-red-600">ไม่พบข้อมูลพนักงานขับรถ</p>}

              {!loadingOptions && truckType === "MAIN" && vehicles.length === 0 && <p className="text-xs text-red-600">ไม่พบข้อมูลทะเบียนรถ</p>}

              {!loadingOptions && truckType === "EXTRA" && contractors.length === 0 && (
                <p className="text-xs text-red-600">ไม่พบข้อมูลคนขับและรถเสริมที่พร้อมใช้งาน</p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4">
              <button
                type="button"
                onClick={closeCreateModal}
                disabled={creating}
                className="h-9 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                ยกเลิก
              </button>

              <button
                type="button"
                onClick={() => void handleCreate()}
                disabled={isCreateDisabled}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Plus size={16} />

                {creating ? "กำลังสร้าง..." : "สร้างใบปิดบรรทุก"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal open={Boolean(confirmAction)} title="ยืนยันปิดบรรทุกและปล่อยรถ" description={`ต้องการปิดบรรทุกและปล่อยรถของใบ ${confirmAction?.row.truck_code || ""} ใช่หรือไม่`} cancelLabel="ไม่" confirmLabel="ใช่" closeOnBackdrop={false} closeOnEscape={false} onClose={() => setConfirmAction(null)} onConfirm={() => { if (!confirmAction) return; const action = confirmAction; setConfirmAction(null); void handleCloseAndGoTruckLoad(action.row); }} />
    </div>
  );
}

type ModalSelectProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  options: { value: string; label: string }[];
};

function ModalSelect({ label, value, onChange, disabled = false, options }: ModalSelectProps) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>

      <SearchableSelect value={value} onChange={onChange} disabled={disabled} options={options} placeholder={`เลือก${label}`} className="[&>div]:h-10" portal />
    </div>
  );
}

