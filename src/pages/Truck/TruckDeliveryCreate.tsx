import Input from "../../components/tms/form/Input";
import RefreshButton from "../../components/tms/button/RefreshButton";
import { useCallback, useEffect, useMemo, useState } from "react";
import ConfirmModal from "../../components/tms/modal/ConfirmModal";
import { FolderOpen, PackageCheck, Plus, Printer, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

import DataGrid from "../../components/tms/table/DataGrid";
import DatePicker from "../../components/tms/form/DatePicker";
import SearchableSelect from "../../components/tms/form/SearchableSelect";
import Select from "../../components/tms/form/Select";
import DeleteRequestBadge from "../../components/tms/table/DeleteRequestBadge";
import AxiosInstance from "../../services/apiClient";
import { formatThaiNumber } from "../../utils/textSanitizer";
import { formatThaiDateTime } from "../../utils/dateTime";
import type {
  DeliveryContractor as Contractor,
  DeliveryDriver as Driver,
  DeliveryDriverType as DriverType,
  DeliveryRouteOption as RouteOption,
  DeliveryTruckApiRow,
  DeliveryTruckRow,
  DeliveryVehicle as Vehicle,
} from "../../types/deliveryTruck";

const driverTypeLabel: Record<DriverType, string> = {
  EMPLOYEE: "รถปกติ",
  CONTRACTOR: "รถเสริม",
};

const truckStatusLabel: Record<string, string> = {
  DC_TRUCK: "คลังไปหาลูกค้า",
};

type CompletionFilter = "ALL" | "PENDING" | "COMPLETED";

export default function TruckDeliveryCreate() {
  const navigate = useNavigate();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [driverType, setDriverType] = useState<DriverType>("EMPLOYEE");
  const [driverId, setDriverId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [completionFilter, setCompletionFilter] = useState<CompletionFilter>("PENDING");
  const [rows, setRows] = useState<DeliveryTruckRow[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [confirmCloseRow, setConfirmCloseRow] = useState<DeliveryTruckRow | null>(null);

  const fetchDeliveryTrucks = useCallback(async () => {
    try {
      setLoading(true);
      const response = await AxiosInstance.get<{ data?: DeliveryTruckApiRow[] }>("/delivery-trucks", {
        params: { completion_status: completionFilter },
      });
      const data = Array.isArray(response.data?.data) ? response.data.data : [];
      setRows(data.map((row) => ({ ...row, id: String(row.truck_load_id) })));
    } finally {
      setLoading(false);
    }
  }, [completionFilter]);

  const fetchOptions = useCallback(async () => {
    const response = await AxiosInstance.get<{
      data?: { drivers?: Driver[]; vehicles?: Vehicle[]; contractors?: Contractor[]; routes?: RouteOption[] };
    }>("/delivery-trucks/options");
    setDrivers(response.data?.data?.drivers || []);
    setVehicles(response.data?.data?.vehicles || []);
    setContractors(response.data?.data?.contractors || []);
    setRoutes(response.data?.data?.routes || []);
  }, []);

  useEffect(() => {
    void fetchDeliveryTrucks();
  }, [fetchDeliveryTrucks]);

  const filteredRows = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesSearch = [row.truck_code, row.driver_name, row.license_plate].some((value) => value.toLowerCase().includes(keyword));
      const parsedDate = row.create_date ? new Date(row.create_date) : null;
      const date = parsedDate && !Number.isNaN(parsedDate.getTime())
        ? `${parsedDate.getFullYear()}-${String(parsedDate.getMonth() + 1).padStart(2, "0")}-${String(parsedDate.getDate()).padStart(2, "0")}`
        : "";
      if (!date && (dateFrom || dateTo)) return false;
      return matchesSearch && (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo);
    });
  }, [dateFrom, dateTo, rows, search]);

  const handleCloseAndGoDeliveryTruck = useCallback(
    async (row: DeliveryTruckRow) => {
      if (row.is_close === "Y" && row.is_go === "Y") return;

      try {
        setActionLoadingId(row.id);
        await AxiosInstance.patch(`/delivery-trucks/${row.id}/close-and-go`);
        await fetchDeliveryTrucks();
      } catch (error: any) {
        alert(error?.response?.data?.message || "ไม่สามารถปิดบรรทุกและปล่อยรถได้");
      } finally {
        setActionLoadingId(null);
      }
    },
    [fetchDeliveryTrucks],
  );

  const columns = useMemo(
    () => [
      {
        field: "row_number",
        headerName: "#",
        width: 56,
        sortable: false,
        filterable: false,
        align: "center" as const,
        headerAlign: "center" as const,
        renderCell: (params: any) => formatThaiNumber(params.api.getRowIndexRelativeToVisibleRows(params.id) + 1),
      },
      {
        field: "create_date",
        headerName: "วันที่",
        width: 155,
        renderCell: (params: { value?: string }) => <div className="flex h-full items-center">{formatThaiDateTime(params.value)}</div>,
      },
      {
        field: "truck_code",
        headerName: "เลขที่ใบรถกระจาย",
        width: 260,
        renderCell: (params: { value?: string; row: DeliveryTruckRow }) => <div className="flex h-full items-center gap-2 font-semibold text-blue-700"><span>{params.value || "-"}</span><DeleteRequestBadge requested={params.row.is_delete_req} /></div>,
      },
      {
        field: "route_name",
        headerName: "สายรถ",
        width: 190,
        renderCell: (params: { row: DeliveryTruckRow }) => (
          <div className="flex h-full items-center truncate">{[params.row.route_code, params.row.route_name].filter(Boolean).join(" - ") || "-"}</div>
        ),
      },
      {
        field: "status",
        headerName: "สถานะ",
        width: 145,
        align: "center" as const,
        headerAlign: "center" as const,
        renderCell: (params: { value?: string }) => (
          <div className="flex h-full w-full items-center justify-center">
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
              {truckStatusLabel[params.value || ""] || params.value || "รอจัดสินค้า"}
            </span>
          </div>
        ),
      },
      {
        field: "driver_type",
        headerName: "ประเภทรถ",
        width: 130,
        align: "center" as const,
        headerAlign: "center" as const,
        renderCell: (params: { value?: DriverType }) => (
          <div className="flex h-full w-full items-center justify-center">
            <span className="text-sm font-medium text-slate-700">{params.value ? driverTypeLabel[params.value] : "-"}</span>
          </div>
        ),
      },
      {
        field: "driver_name",
        headerName: "คนขับ / ทะเบียนรถ",
        width: 220,
        renderCell: (params: { row: DeliveryTruckRow }) => (
          <div className="flex h-full w-full flex-col justify-center leading-5">
            <span className="truncate font-medium text-slate-800">{params.row.driver_name || "-"}</span>
            <span className="truncate text-xs text-slate-500">{params.row.license_plate || "-"}</span>
          </div>
        ),
      },
      {
        field: "count_box",
        headerName: "จำนวนกล่อง",
        width: 105,
        align: "center" as const,
        headerAlign: "center" as const,
        renderCell: (params: { value?: number }) => (
          <div className="flex h-full w-full items-center justify-center font-semibold">{formatThaiNumber(params.value)}</div>
        ),
      },
      {
        field: "actions",
        headerName: "จัดการ",
        width: 155,
        sortable: false,
        filterable: false,
        align: "center" as const,
        headerAlign: "center" as const,
        renderCell: (params: { row: DeliveryTruckRow }) => (
          <div className="flex h-full w-full items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => navigate(`/delivery-truck-scan/${params.row.id}`)}
              title={params.row.is_completed === "Y" ? "ใบรถกระจายส่งครบแล้ว" : "จัดสินค้าขึ้นรถ"}
              disabled={params.row.is_completed === "Y"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <FolderOpen size={16} />
            </button>
            <button
              type="button"
              onClick={() => setConfirmCloseRow(params.row)}
              disabled={
                actionLoadingId === params.row.id ||
                (params.row.is_close === "Y" && params.row.is_go === "Y") ||
                Number(params.row.count_box || 0) <= 0
              }
              title={
                Number(params.row.count_box || 0) <= 0
                  ? "ยังไม่มี Serial No"
                  : params.row.is_close === "Y" && params.row.is_go === "Y"
                    ? "ปิดบรรทุกและปล่อยรถแล้ว"
                    : "ปิดบรรทุกและปล่อยรถ"
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <PackageCheck size={16} />
            </button>
            <button
              type="button"
              onClick={() => navigate(`/delivery-truck-print/${params.row.id}`)}
              title="ปริ๊น"
              disabled={params.row.is_close !== "Y" || Number(params.row.count_box || 0) <= 0}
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

  const closeModal = () => {
    setIsCreateModalOpen(false);
    setDriverType("EMPLOYEE");
    setDriverId("");
    setVehicleId("");
    setRouteId("");
  };

  const openCreateModal = () => {
    setIsCreateModalOpen(true);
    void fetchOptions();
  };

  const handleCreate = async () => {
    const contractor = contractors.find((item) => String(item.vehicle_contractor_id) === vehicleId);
    const userTruckId = driverType === "CONTRACTOR" ? contractor?.user_truck_id : Number(driverId);

    if (!userTruckId || !vehicleId) {
      alert(driverType === "CONTRACTOR" ? "กรุณาเลือกคนขับและรถเสริม" : "กรุณาเลือกคนขับและรถ");
      return;
    }

    if (!routeId) {
      alert("กรุณาเลือกสายรถ");
      return;
    }

    try {
      setCreating(true);
      await AxiosInstance.post("/delivery-trucks", {
        driver_type: driverType,
        user_truck_id: userTruckId,
        vehicle_id: driverType === "EMPLOYEE" ? Number(vehicleId) : null,
        vehicle_contractor_id: driverType === "CONTRACTOR" ? Number(vehicleId) : null,
        route_id: Number(routeId),
      });
      closeModal();
      await fetchDeliveryTrucks();
    } catch (error) {
      alert(error instanceof Error ? error.message : "ไม่สามารถสร้างใบรถกระจายได้");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-61px)] w-full flex-col overflow-hidden bg-slate-50 px-1 py-2 text-slate-800">
      <section className="mb-3 shrink-0 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-800">ใบรถกระจายสินค้า</h1>
            <p className="mt-0.5 text-xs text-slate-500">สร้างใบรถกระจาย แล้วเลือกสายรถเพื่อจัดสินค้าออกส่งลูกค้า</p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:w-auto"
          >
            <Plus size={17} />
            สร้างใบรถกระจาย
          </button>
        </div>
      </section>

      <section className="mb-3 shrink-0 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_.75fr_.75fr_.75fr_auto]">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">ค้นหาเลขที่ใบรถ</label>
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ค้นหาเลขที่ใบรถ คนขับ หรือทะเบียนรถ"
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
              onClick={() => void fetchDeliveryTrucks()}
              className="h-9 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              ค้นหา
            </button>
            <RefreshButton onClick={() => void fetchDeliveryTrucks()} iconSize={14} className="h-9 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50" />
          </div>
        </div>
      </section>

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="min-h-0 flex-1 overflow-hidden">
          <DataGrid
            rows={filteredRows}
            columns={columns}
            loading={loading}
            framed={false}
            getRowId={(row: DeliveryTruckRow) => row.id}
            height="100%"
            pageSize={100}
            getRowClassName={(params) => {
              if (Number(params.row.count_box || 0) <= 0) return "truck-empty-row";
              return params.row.is_close === "Y" && params.row.is_go === "Y" ? "delivery-truck-closed-row" : "";
            }}
          />
        </div>
      </section>

      {isCreateModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl animate-scaleIn">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-800">สร้างใบรถกระจาย</h2>
                <p className="mt-0.5 text-xs text-slate-500">ระบุประเภทรถ คนขับ ทะเบียนรถ และสายรถ</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={creating}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="ปิด"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-5">
              <section>
                <label className="mb-2 block text-sm font-semibold text-slate-700">ประเภทรถ</label>
                <div className="grid grid-cols-2 gap-3">
                  {(["EMPLOYEE", "CONTRACTOR"] as DriverType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      disabled={creating}
                      onClick={() => {
                        setDriverType(type);
                        setDriverId("");
                        setVehicleId("");
                      }}
                      className={`h-11 rounded-lg border px-4 text-left text-sm font-semibold transition disabled:cursor-not-allowed ${driverType === type ? "border-blue-600 bg-blue-600 text-white shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"}`}
                    >
                      {driverTypeLabel[type]}
                    </button>
                  ))}
                </div>
              </section>

              {driverType === "EMPLOYEE" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <ModalSelect label="พนักงานขับรถ" value={driverId} onChange={setDriverId} disabled={creating} options={drivers.map((driver) => ({ value: String(driver.id), label: [driver.employee_code, driver.first_name, driver.last_name].filter(Boolean).join(" - ") }))} />
                  <ModalSelect label="ทะเบียนรถ" value={vehicleId} onChange={setVehicleId} disabled={creating} options={vehicles.map((vehicle) => ({ value: String(vehicle.id), label: [vehicle.license_plate, vehicle.license_plate_province, vehicle.model].filter(Boolean).join(" - ") }))} />
                </div>
              ) : (
                <ModalSelect label="คนขับ / รถเสริม" value={vehicleId} onChange={setVehicleId} disabled={creating} options={contractors.map((contractor) => ({ value: String(contractor.vehicle_contractor_id), label: `${[contractor.employee_code, contractor.first_name, contractor.last_name].filter(Boolean).join(" ")} - ${[contractor.license_plate, contractor.license_plate_province].filter(Boolean).join(" ")}` }))} />
              )}

              <section className="rounded-lg border border-blue-100 bg-blue-50/70 p-4">
                <ModalSelect label="สายรถ" value={routeId} onChange={setRouteId} disabled={creating} options={routes.map((route) => ({ value: String(route.route_id), label: [route.route_code, route.route_name].filter(Boolean).join(" - ") }))} />
              </section>

              {!creating && driverType === "EMPLOYEE" && drivers.length === 0 && <p className="text-xs text-red-600">ไม่พบข้อมูลพนักงานขับรถ</p>}
              {!creating && driverType === "EMPLOYEE" && vehicles.length === 0 && <p className="text-xs text-red-600">ไม่พบข้อมูลทะเบียนรถ</p>}
              {!creating && driverType === "CONTRACTOR" && contractors.length === 0 && (
                <p className="text-xs text-red-600">ไม่พบข้อมูลคนขับและรถเสริมที่พร้อมใช้งาน</p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4">
              <button
                type="button"
                onClick={closeModal}
                disabled={creating}
                className="h-9 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void handleCreate()}
                disabled={creating || !routeId || !vehicleId || (driverType === "EMPLOYEE" && !driverId)}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Plus size={16} />
                {creating ? "กำลังสร้าง..." : "สร้างใบรถกระจาย"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal open={Boolean(confirmCloseRow)} title="ยืนยันปิดบรรทุกและปล่อยรถ" description={`ต้องการปิดบรรทุกและปล่อยรถของใบ ${confirmCloseRow?.truck_code || ""} ใช่หรือไม่`} cancelLabel="ไม่" confirmLabel="ใช่" success closeOnBackdrop={false} closeOnEscape={false} onClose={() => setConfirmCloseRow(null)} onConfirm={() => { if (!confirmCloseRow) return; const row = confirmCloseRow; setConfirmCloseRow(null); void handleCloseAndGoDeliveryTruck(row); }} />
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
