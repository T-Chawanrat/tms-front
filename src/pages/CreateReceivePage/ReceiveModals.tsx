import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import axios from "axios";
import TablePagination from "@mui/material/TablePagination";
import { X } from "lucide-react";
import AxiosInstance from "../../services/apiClient";
import Input from "../../components/tms/form/Input";
import Select from "../../components/tms/form/Select";
import FormError from "../../components/tms/form/FormError";
import { calculatePackageRate, isWeightFix, moneyValue, toNum } from "../../utils/packageRate";
import type {
  CustomerOption,
  GroupedPackageOption,
  GroupedRecipient,
  PackageOption,
  PackageRow,
  RecipientOption,
  ShipperOption,
  UpdatePackageForm,
} from "../../types/receive";

type ReceiveModalsProps = {
  customerId: string;
  shipperId: string;
  recipientDetailId: string;

  showCustomerModal: boolean;
  showShipperModal: boolean;
  showRecipientModal: boolean;
  showPackageModal: boolean;
  showScanModal: boolean;

  customers: CustomerOption[];
  shippers: ShipperOption[];
  groupedRecipients: GroupedRecipient[];
  shipperPagination: { page: number; limit: number; total: number };
  recipientPagination: { page: number; limit: number; total: number };

  customerSearch: string;
  shipperSearch: string;
  recipientSearch: string;

  packageForm: PackageRow;
  packageRows: PackageRow[];
  scanBarcode: string;

  expandedRecipientIds: Record<string, boolean>;

  setCustomerSearch: Dispatch<SetStateAction<string>>;
  setShipperSearch: Dispatch<SetStateAction<string>>;
  setRecipientSearch: Dispatch<SetStateAction<string>>;
  setExpandedRecipientIds: Dispatch<SetStateAction<Record<string, boolean>>>;
  setScanBarcode: Dispatch<SetStateAction<string>>;
  setShipperPagination: Dispatch<SetStateAction<{ page: number; limit: number; total: number }>>;
  setRecipientPagination: Dispatch<SetStateAction<{ page: number; limit: number; total: number }>>;

  updatePackageForm: UpdatePackageForm;

  selectCustomer: (selected: CustomerOption) => void;
  selectShipper: (selected: ShipperOption) => void;
  selectRecipient: (selected: RecipientOption) => void;

  closeCustomerModal: () => void;
  closeShipperModal: () => void;
  closeRecipientModal: () => void;
  closePackageModal: () => void;
  closeScanModal: () => void;

  handleSavePackage: () => void;
  handleSaveScan: () => void;
};

const paginationSx = {
  borderTop: "1px solid #e2e8f0",
  minHeight: 42,
  "& .MuiTablePagination-toolbar": {
    minHeight: 42,
    paddingLeft: "8px",
    paddingRight: "8px",
    fontSize: 12,
  },
  "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": {
    margin: 0,
    fontSize: 12,
  },
  "& .MuiTablePagination-actions": {
    marginLeft: "8px",
  },
};

export default function ReceiveModals({
  customerId,
  shipperId,
  recipientDetailId,

  showCustomerModal,
  showShipperModal,
  showRecipientModal,
  showPackageModal,
  showScanModal,

  customers,
  shippers,
  groupedRecipients,
  shipperPagination,
  recipientPagination,

  customerSearch,
  shipperSearch,
  recipientSearch,

  packageForm,
  packageRows,
  scanBarcode,

  expandedRecipientIds,

  setCustomerSearch,
  setShipperSearch,
  setRecipientSearch,
  setExpandedRecipientIds,
  setScanBarcode,
  setShipperPagination,
  setRecipientPagination,

  updatePackageForm,

  selectCustomer,
  selectShipper,
  selectRecipient,

  closeCustomerModal,
  closeShipperModal,
  closeRecipientModal,
  closePackageModal,
  closeScanModal,

  handleSavePackage,
  handleSaveScan,
}: ReceiveModalsProps) {
  const [customerPage, setCustomerPage] = useState(0);
  const [customerRowsPerPage, setCustomerRowsPerPage] = useState(100);

  const [showPackageSelectModal, setShowPackageSelectModal] = useState(false);
  const [packageSearch, setPackageSearch] = useState("");
  const [packageOptions, setPackageOptions] = useState<PackageOption[]>([]);
  const [packageError, setPackageError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const scanBarcodeRef = useRef<HTMLInputElement | null>(null);

  const [modalMode, setModalMode] = useState<"package" | "scan">("package");

  const pagedCustomers = useMemo(() => {
    const start = customerPage * customerRowsPerPage;
    return customers.slice(start, start + customerRowsPerPage);
  }, [customers, customerPage, customerRowsPerPage]);

  const packageGroups = useMemo<GroupedPackageOption[]>(() => {
    const map = new Map<string, GroupedPackageOption>();

    packageOptions.forEach((item) => {
      const packageId = String(item.package_id || "");
      if (!packageId) return;

      if (!map.has(packageId)) {
        map.set(packageId, {
          package_id: packageId,
          package_code: item.package_code || "",
          package_name: item.package_name || "",
          type: item.type || "",
          details: [],
        });
      }

      if (item.package_detail_id) {
        map.get(packageId)?.details.push(item);
      }
    });

    return Array.from(map.values());
  }, [packageOptions]);

  const selectedPackageDetails = useMemo(() => {
    if (!packageForm.package_id) return [];

    return packageGroups.find((item) => item.package_id === packageForm.package_id)?.details || [];
  }, [packageGroups, packageForm.package_id]);

  const selectedPackageHasDetails = selectedPackageDetails.length > 0;
  const selectedPackageIsWeightFix = selectedPackageHasDetails && selectedPackageDetails.every((item) => isWeightFix(item));
  const selectedPackageIsRateCalculate = Boolean(packageForm.package_id && selectedPackageHasDetails && !selectedPackageIsWeightFix);

  const selectedPackageLimits = useMemo(() => {
    if (!selectedPackageDetails.length) {
      return { maxSize: 0, maxWeight: 0 };
    }

    return selectedPackageDetails.reduce(
      (max, item) => ({
        maxSize: Math.max(max.maxSize, toNum(item.size_max)),
        maxWeight: Math.max(max.maxWeight, toNum(item.weight_max)),
      }),
      { maxSize: 0, maxWeight: 0 },
    );
  }, [selectedPackageDetails]);

  const packageValueTooHigh =
    selectedPackageIsRateCalculate &&
    ((selectedPackageLimits.maxSize > 0 && toNum(packageForm.q) > selectedPackageLimits.maxSize) ||
      (selectedPackageLimits.maxWeight > 0 && toNum(packageForm.weight) > selectedPackageLimits.maxWeight));

  const packageBaseReady = Boolean(
    packageForm.package_id &&
    packageForm.package_name.trim() &&
    packageForm.package_detail_id &&
    packageForm.package_size_name.trim() &&
    toNum(packageForm.unit_price) > 0,
  );

  const packageDimensionReady =
    !selectedPackageIsRateCalculate ||
    (toNum(packageForm.width) > 0 &&
      toNum(packageForm.length) > 0 &&
      toNum(packageForm.height) > 0 &&
      toNum(packageForm.q) > 0 &&
      toNum(packageForm.weight) > 0);

  const canSavePackage = Boolean(packageBaseReady && packageDimensionReady && !packageValueTooHigh && toNum(packageForm.qty) > 0);
  const canSaveScan = Boolean(packageBaseReady && packageDimensionReady && !packageValueTooHigh && scanBarcode.trim());

  const clearCalculatedRate = () => {
    updatePackageForm("package_detail_id", "");
    updatePackageForm("package_detail_code", "");
    updatePackageForm("package_detail_type", "");
    updatePackageForm("package_size_name", "");
    updatePackageForm("unit_price", "0");
  };

  const updateCalculatedPackageForm = (field: "width" | "length" | "height" | "weight", value: string) => {
    if (!selectedPackageIsRateCalculate) return;

    if (value === "") {
      setPackageError(null);
      updatePackageForm(field, "");

      if (["width", "length", "height"].includes(field)) {
        updatePackageForm("q", "");
      }

      clearCalculatedRate();
      return;
    }

    const inputNumber = toNum(value);

    if (inputNumber < 0) return;

    if (field === "weight" && selectedPackageLimits.maxWeight > 0 && inputNumber > selectedPackageLimits.maxWeight) {
      setPackageError(`น้ำหนักห้ามเกิน ${moneyValue(selectedPackageLimits.maxWeight)} ก.ก.`);
      clearCalculatedRate();
      return;
    }

    const nextForm = {
      ...packageForm,
      [field]: value,
    };

    const width = toNum(nextForm.width);
    const length = toNum(nextForm.length);
    const height = toNum(nextForm.height);
    const weight = toNum(nextForm.weight);
    const q = width > 0 && length > 0 && height > 0 ? width * length * height : 0;

    if (q > 0 && selectedPackageLimits.maxSize > 0 && q > selectedPackageLimits.maxSize) {
      setPackageError(`Q ห้ามเกิน ${moneyValue(selectedPackageLimits.maxSize)} ลบ.ซม.`);
      clearCalculatedRate();
      return;
    }

    setPackageError(null);
    updatePackageForm(field, value);
    updatePackageForm("q", q > 0 ? moneyValue(q) : "");

    if (q <= 0 || weight <= 0) {
      clearCalculatedRate();
      return;
    }

    const rate = calculatePackageRate(selectedPackageDetails, q, weight);

    if (!rate) {
      clearCalculatedRate();
      setPackageError("ไม่พบเรทราคาที่ตรงกับ Q และน้ำหนักที่กรอก");
      return;
    }

    updatePackageForm("package_detail_id", rate.package_detail_id != null ? String(rate.package_detail_id) : "");
    updatePackageForm("package_detail_code", rate.package_detail_code || "");
    updatePackageForm("package_detail_type", rate.package_detail_type || "");
    updatePackageForm("package_size_name", rate.package_detail_name || "");
    updatePackageForm("unit_price", moneyValue(rate.cost));
  };

  const formatCalculatedPackageField = (field: "width" | "length" | "height" | "weight") => {
    const value = toNum(packageForm[field]);
    if (value <= 0) return;
    updateCalculatedPackageForm(field, moneyValue(value));
  };

  const loadPackages = async (keyword = "") => {
    if (!customerId) {
      setPackageOptions([]);
      setPackageError("กรุณาเลือกเจ้าของงานก่อน");
      return;
    }

    setPackageError(null);

    try {
      const res = await AxiosInstance.get(`/receives/options/packages/${customerId}`, {
        params: {
          shipper_id: shipperId,
          recipient_detail_id: recipientDetailId,
          ...(keyword.trim() ? { search: keyword.trim() } : {}),
        },
      });

      const data = Array.isArray(res.data) ? res.data : Array.isArray(res.data?.data) ? res.data.data : [];

      setPackageOptions(data);
    } catch (err) {
      console.error("LOAD PACKAGES ERROR:", err);

      if (axios.isAxiosError(err)) {
        setPackageError(err.response?.data?.message || "โหลดข้อมูลสินค้าไม่สำเร็จ");
      } else if (err instanceof Error) {
        setPackageError(err.message);
      } else {
        setPackageError("โหลดข้อมูลสินค้าไม่สำเร็จ");
      }
    }
  };

  const openPackageSelectModal = () => {
    if (!customerId) {
      setPackageError("กรุณาเลือกเจ้าของงานก่อน");
      return;
    }

    setPackageSearch("");
    setPackageError(null);
    setScanError(null);
    setShowPackageSelectModal(true);
    loadPackages("");
  };

  const closePackageSelectModal = () => {
    setShowPackageSelectModal(false);
    setPackageSearch("");
    setPackageError(null);
  };

  const selectPackage = (selected: GroupedPackageOption) => {
    updatePackageForm("package_id", selected.package_id);
    updatePackageForm("package_code", selected.package_code || "");
    updatePackageForm("package_name", selected.package_name || "");

    updatePackageForm("package_detail_id", "");
    updatePackageForm("package_detail_code", "");
    updatePackageForm("package_detail_type", "");
    updatePackageForm("package_size_name", "");

    updatePackageForm("width", "");
    updatePackageForm("length", "");
    updatePackageForm("height", "");
    updatePackageForm("q", "");
    updatePackageForm("weight", "");
    updatePackageForm("unit_price", "0");

    setScanError(null);
    closePackageSelectModal();
  };

  const selectPackageDetail = (detailId: string) => {
    if (selectedPackageIsRateCalculate) return;

    setScanError(null);

    if (!detailId) {
      updatePackageForm("package_detail_id", "");
      updatePackageForm("package_detail_code", "");
      updatePackageForm("package_detail_type", "");
      updatePackageForm("package_size_name", "");

      updatePackageForm("width", "");
      updatePackageForm("length", "");
      updatePackageForm("height", "");
      updatePackageForm("q", "");
      updatePackageForm("weight", "");
      updatePackageForm("unit_price", "0");
      return;
    }

    const detail = selectedPackageDetails.find((item) => String(item.package_detail_id) === detailId);
    if (!detail) return;

    updatePackageForm("package_detail_id", detail.package_detail_id != null ? String(detail.package_detail_id) : "");
    updatePackageForm("package_detail_code", detail.package_detail_code || "");
    updatePackageForm("package_detail_type", detail.package_detail_type || "");
    updatePackageForm("package_size_name", detail.package_detail_name || "");

    updatePackageForm("width", "");
    updatePackageForm("length", "");
    updatePackageForm("height", "");

    updatePackageForm("q", detail.size_max != null ? moneyValue(detail.size_max) : "");
    updatePackageForm("weight", detail.weight_max != null ? moneyValue(detail.weight_max) : "");
    updatePackageForm("unit_price", moneyValue(detail.cost));
  };

  const handleSubmitScan = () => {
    setScanError(null);

    if (!packageForm.package_id || !packageForm.package_name.trim()) {
      setScanError("กรุณาเลือกชื่อสินค้า");
      scanBarcodeRef.current?.focus();
      return;
    }

    if (!packageForm.package_detail_id || !packageForm.package_size_name.trim()) {
      setScanError("กรุณาเลือกขนาดสินค้า");
      scanBarcodeRef.current?.focus();
      return;
    }

    if (toNum(packageForm.unit_price) <= 0) {
      setScanError("ไม่พบราคาสินค้า กรุณาตรวจสอบขนาดและน้ำหนัก");
      scanBarcodeRef.current?.focus();
      return;
    }

    if (packageValueTooHigh) {
      setScanError("ขนาดหรือน้ำหนักเกินเงื่อนไขที่กำหนด");
      scanBarcodeRef.current?.focus();
      return;
    }

    const cleanBarcode = scanBarcode.trim();

    if (!cleanBarcode) {
      setScanError("กรุณาสแกนบาร์โค้ด");
      scanBarcodeRef.current?.focus();
      return;
    }

    const isDuplicateSN = packageRows.some(
      (row) =>
        String(row.barcode || "")
          .trim()
          .toLowerCase() === cleanBarcode.toLowerCase(),
    );

    if (isDuplicateSN) {
      setScanError(`SN / Barcode "${cleanBarcode}" ซ้ำในรายการแล้ว`);
      setScanBarcode("");

      setTimeout(() => {
        scanBarcodeRef.current?.focus();
      }, 0);

      return;
    }

    handleSaveScan();
    setScanError(null);

    setTimeout(() => {
      scanBarcodeRef.current?.focus();
    }, 0);
  };

  useEffect(() => {
    const maxPage = Math.max(Math.ceil(customers.length / customerRowsPerPage) - 1, 0);

    if (customerPage > maxPage) {
      setCustomerPage(maxPage);
    }
  }, [customers.length, customerPage, customerRowsPerPage]);

  useEffect(() => {
    if (showScanModal) {
      setModalMode("scan");
    } else if (showPackageModal) {
      setModalMode("package");
    }

    if (!showPackageModal && !showScanModal) return;

    setShowPackageSelectModal(false);
    setPackageSearch("");
    setPackageError(null);
    setScanError(null);
  }, [showPackageModal, showScanModal]);

  const handleCloseModal = () => {
    setScanError(null);
    closePackageModal();
    closeScanModal();
  };

  const showCombinedModal = showPackageModal || showScanModal;

  return (
    <>
      {showCustomerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={closeCustomerModal}>
          <div className="w-full max-w-[640px] rounded-md bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">เลือกเจ้าของงาน</h3>
              <button
                type="button"
                onClick={closeCustomerModal}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="ปิด"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mb-2 grid grid-cols-[54px_1fr] items-center gap-1">
              <label className="text-sm font-semibold text-slate-700 ml-2">ค้นหา</label>
              <Input
                className={`!h-9 !rounded-md !text-[13px]`}
                value={customerSearch}
                onChange={(e) => {
                  setCustomerSearch(e.target.value);
                  setCustomerPage(0);
                }}
                autoFocus
              />
            </div>

            <div className="border border-slate-300">
              <div className="max-h-[500px] overflow-y-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead className="sticky top-0 bg-slate-50">
                    <tr>
                      <th className="border-b border-slate-300 px-2 py-2 text-left text-[12px]">เจ้าของงาน</th>
                      <th className="w-[44px] border-b border-slate-300 px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {pagedCustomers.map((item) => {
                      const selected = String(customerId) === String(item.id);

                      return (
                        <tr
                          key={item.id}
                          onClick={() => selectCustomer(item)}
                          className={`cursor-pointer ${selected ? "bg-blue-50" : "hover:bg-slate-100"}`}
                        >
                          <td className="border-b border-slate-200 px-2 py-2">
                            <div className="font-medium text-slate-700">
                              {item.code} - {item.name}
                            </div>
                          </td>
                          <td className="border-b border-slate-200 px-2 py-2 text-center text-sm font-semibold text-blue-600">
                            {selected ? "✓" : ""}
                          </td>
                        </tr>
                      );
                    })}

                    {!pagedCustomers.length && (
                      <tr>
                        <td colSpan={2} className="py-6 text-center text-xs text-slate-400">
                          ไม่พบข้อมูลเจ้าของงาน
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <TablePagination
                component="div"
                count={customers.length}
                page={customerPage}
                onPageChange={(_, newPage) => setCustomerPage(newPage)}
                rowsPerPage={customerRowsPerPage}
                onRowsPerPageChange={(e) => {
                  setCustomerRowsPerPage(Number(e.target.value));
                  setCustomerPage(0);
                }}
                rowsPerPageOptions={[10, 25, 50, 100]}
                labelRowsPerPage="Rows per page:"
                sx={paginationSx}
              />
            </div>
          </div>
        </div>
      )}

      {showShipperModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={closeShipperModal}>
          <div className="w-full max-w-[640px] rounded-md bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">เลือกผู้ส่ง</h3>
              <button
                type="button"
                onClick={closeShipperModal}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="ปิด"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mb-2 grid grid-cols-[54px_1fr] items-center gap-1">
              <label className="text-sm font-semibold text-slate-700 ml-2">ค้นหา</label>
              <Input
                className={`!h-9 !rounded-md !text-[13px]`}
                value={shipperSearch}
                onChange={(e) => {
                  setShipperSearch(e.target.value);
                  setShipperPagination((prev) => ({ ...prev, page: 0 }));
                }}
                autoFocus
              />
            </div>

            <div className="border border-slate-300">
              <div className="max-h-[500px] overflow-y-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead className="sticky top-0 bg-slate-50">
                    <tr>
                      <th className="border-b border-slate-300 px-2 py-2 text-left text-[12px]">ผู้ส่ง</th>
                      <th className="w-[44px] border-b border-slate-300 px-2 py-2" />
                    </tr>
                  </thead>

                  <tbody>
                    {shippers.map((item) => {
                      const selected = String(shipperId) === String(item.shipper_id);

                      return (
                        <tr
                          key={item.shipper_id}
                          onClick={() => selectShipper(item)}
                          className={`cursor-pointer ${selected ? "bg-blue-50" : "hover:bg-slate-100"}`}
                        >
                          <td className="border-b border-slate-200 px-2 py-2">
                            <div className="font-medium text-slate-700">
                              {item.shipper_code} - {item.shipper_name}
                            </div>
                            <div className="mt-0.5 truncate text-[12px] text-slate-500" title={`${item.address || "-"} Tel.${item.tel || "-"}`}>
                              {item.address || "-"} &nbsp;&nbsp;Tel.{item.tel || "-"}
                            </div>
                          </td>

                          <td className="border-b border-slate-200 px-2 py-2 text-center text-sm font-semibold text-blue-600">
                            {selected ? "✓" : ""}
                          </td>
                        </tr>
                      );
                    })}

                    {!shippers.length && (
                      <tr>
                        <td colSpan={2} className="py-6 text-center text-xs text-slate-400">
                          ไม่พบข้อมูลผู้ส่ง
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <TablePagination
                component="div"
                count={shipperPagination.total}
                page={shipperPagination.page}
                onPageChange={(_, newPage) => setShipperPagination((prev) => ({ ...prev, page: newPage }))}
                rowsPerPage={shipperPagination.limit}
                onRowsPerPageChange={(e) => {
                  setShipperPagination((prev) => ({ ...prev, limit: Number(e.target.value), page: 0 }));
                }}
                rowsPerPageOptions={[10, 25, 50, 100]}
                labelRowsPerPage="Rows per page:"
                sx={paginationSx}
              />
            </div>
          </div>
        </div>
      )}

      {showRecipientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={closeRecipientModal}>
          <div className="w-full max-w-[920px] rounded-md bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">เลือกผู้รับ</h3>
              <button
                type="button"
                onClick={closeRecipientModal}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="ปิด"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mb-2 grid grid-cols-[54px_1fr] items-center gap-1">
              <label className="text-sm font-semibold text-slate-700 ml-2">ค้นหา</label>
              <Input
                className={`!h-9 !rounded-md !text-[13px]`}
                value={recipientSearch}
                onChange={(e) => {
                  setRecipientSearch(e.target.value);
                  setRecipientPagination((prev) => ({ ...prev, page: 0 }));
                }}
                autoFocus
              />
            </div>

            <div className="border border-slate-300">
              <div className="max-h-[500px] overflow-y-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead className="sticky top-0 bg-slate-50">
                    <tr>
                      <th className="w-9 border-b border-slate-300 px-1.5 py-2" />
                      <th className="w-[180px] min-w-[180px] border-b border-slate-300 px-2 py-2 text-left text-[12px]">รหัสผู้รับ</th>
                      <th className="border-b border-slate-300 px-2 py-2 text-left text-[12px]">ชื่อผู้รับ</th>
                      <th className="w-[150px] border-b border-slate-300 px-2 py-2 text-left text-[12px]">รายละเอียด</th>
                    </tr>
                  </thead>

                  <tbody>
                    {groupedRecipients.map(({ recipient_id, recipient, details }) => {
                      const isOpen = !!expandedRecipientIds[String(recipient_id)];

                      return (
                        <Fragment key={recipient_id}>
                          <tr
                            onClick={() =>
                              setExpandedRecipientIds((prev) => ({
                                ...prev,
                                [String(recipient_id)]: !prev[String(recipient_id)],
                              }))
                            }
                            className="cursor-pointer hover:bg-slate-100"
                          >
                            <td className="border-b border-slate-200 px-1.5 py-2 text-center">
                              <button
                                type="button"
                                className="flex h-6 w-6 items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                              >
                                {isOpen ? "⌄" : "›"}
                              </button>
                            </td>

                            <td className="w-[180px] min-w-[180px] border-b border-slate-200 px-2 py-2">
                              <div className="whitespace-nowrap font-medium text-slate-700">{recipient.recipient_code || "-"}</div>
                            </td>

                            <td className="border-b border-slate-200 px-2 py-2">
                              <div className="font-medium text-slate-700">{recipient.recipient_name || "-"}</div>
                            </td>

                            <td className="border-b border-slate-200 px-2 py-2">
                              {details.length ? (
                                <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                                  {details.length} รายการ
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-400">
                                  ไม่มีรายละเอียด
                                </span>
                              )}
                            </td>
                          </tr>

                          {isOpen && (
                            <tr>
                              <td />
                              <td colSpan={3} className="border-b border-slate-300 bg-slate-50 p-0">
                                <div className="max-h-[360px] overflow-y-auto">
                                  <table className="w-full border-collapse text-[12px]">
                                    <thead className="sticky top-0 z-10 bg-white">
                                      <tr>
                                        <th className="border-b border-slate-200 px-2 py-2 text-left">ชื่อผู้รับ</th>
                                        <th className="border-b border-slate-200 px-2 py-2 text-left">ที่อยู่</th>
                                      </tr>
                                    </thead>

                                    <tbody>
                                      {details.map((detail, index) => (
                                        <tr
                                          key={`${detail.recipient_id}-${detail.recipient_detail_id || index}`}
                                          onClick={() => selectRecipient(detail)}
                                          className="cursor-pointer hover:bg-blue-50"
                                        >
                                          <td className="border-b border-slate-200 px-2 py-2">
                                            {detail.recipient_detail_name || detail.recipient_name || "-"}
                                          </td>

                                          <td className="border-b border-slate-200 px-2 py-2">
                                            {[
                                              detail.address,
                                              detail.subdistrict_name,
                                              detail.district_name,
                                              detail.province_name,
                                              detail.zip_code,
                                              detail.tel ? `Tel.${detail.tel}` : "",
                                            ]
                                              .filter(Boolean)
                                              .join(" ") || "-"}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}

                    {!groupedRecipients.length && (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-xs text-slate-400">
                          ไม่พบข้อมูลผู้รับ
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <TablePagination
                component="div"
                count={recipientPagination.total}
                page={recipientPagination.page}
                onPageChange={(_, newPage) => setRecipientPagination((prev) => ({ ...prev, page: newPage }))}
                rowsPerPage={recipientPagination.limit}
                onRowsPerPageChange={(e) => {
                  setRecipientPagination((prev) => ({ ...prev, limit: Number(e.target.value), page: 0 }));
                }}
                rowsPerPageOptions={[10, 25, 50, 100]}
                labelRowsPerPage="Rows per page:"
                sx={paginationSx}
              />
            </div>
          </div>
        </div>
      )}

      {showCombinedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[680px] rounded-md bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">เพิ่มรายการสินค้า</h3>
              <button type="button" onClick={handleCloseModal} className="text-xl leading-none text-slate-400 hover:text-slate-700">
                ×
              </button>
            </div>

            <div className="mb-3 flex gap-1 rounded-md border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setModalMode("package");
                  setScanError(null);
                }}
                className={`flex-1 rounded py-1 text-xs font-semibold transition-colors ${
                  modalMode === "package" ? "bg-white text-blue-700 shadow ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                📦 เพิ่มรายการ
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalMode("scan");
                  setScanError(null);
                }}
                className={`flex-1 rounded py-1 text-xs font-semibold transition-colors ${
                  modalMode === "scan" ? "bg-white text-blue-700 shadow ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                🔍 สแกนบาร์โค้ด
              </button>
            </div>

            <div className="space-y-3">
              <FormError message={packageError} variant="compact" />

              <div className="rounded-md border border-slate-200 bg-white p-2.5">
                <div className="space-y-2">
                  <div className="grid grid-cols-[96px_1fr] items-center gap-2">
                    <label className="text-[11px] font-medium text-slate-700">ชื่อสินค้า</label>
                    <Input
                      className={`!h-9 !rounded-md !text-[13px] cursor-pointer bg-white`}
                      value={packageForm.package_code ? `${packageForm.package_code} - ${packageForm.package_name}` : packageForm.package_name}
                      readOnly
                      placeholder="ค้นหาสินค้า"
                      onClick={openPackageSelectModal}
                    />
                  </div>

                  <div className="grid grid-cols-[96px_1fr] items-center gap-2">
                    <label className="text-[11px] font-medium text-slate-700">รายละเอียด</label>
                    <Select
                      className="!h-9 !rounded-md !text-[13px]"
                      value={packageForm.package_detail_id}
                      onChange={selectPackageDetail}
                      disabled={!packageForm.package_id || selectedPackageIsRateCalculate}
                      options={[
                        { value: "", label: selectedPackageIsRateCalculate ? "ระบบจะคำนวณราคาให้" : "เลือกรายละเอียด" },
                        ...selectedPackageDetails.map((item) => ({ value: String(item.package_detail_id), label: item.package_detail_name || "-" })),
                      ]}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="text-[11px] font-semibold text-slate-700">ข้อมูลขนาด / ราคา</div>

                  {selectedPackageIsRateCalculate && (
                    <div className="text-[10px] text-amber-700">
                      ไม่เกิน{" "}
                      {selectedPackageLimits.maxSize || selectedPackageLimits.maxWeight
                        ? `(${[
                            selectedPackageLimits.maxSize ? `${moneyValue(selectedPackageLimits.maxSize)} ลบ.ซม.` : "",
                            selectedPackageLimits.maxWeight ? `${moneyValue(selectedPackageLimits.maxWeight)} ก.ก.` : "",
                          ]
                            .filter(Boolean)
                            .join(" / ")})`
                        : ""}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-500">กว้าง (ซม.)</label>
                    <Input
                      className={`!h-9 !rounded-md !text-[13px] bg-white text-center`}
                      type="number"
                      min="0"
                      value={packageForm.width}
                      readOnly={!selectedPackageIsRateCalculate}
                      onChange={(e) => updateCalculatedPackageForm("width", e.target.value)}
                      onBlur={() => formatCalculatedPackageField("width")}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] text-slate-500">ยาว (ซม.)</label>
                    <Input
                      className={`!h-9 !rounded-md !text-[13px] bg-white text-center`}
                      type="number"
                      min="0"
                      value={packageForm.length}
                      readOnly={!selectedPackageIsRateCalculate}
                      onChange={(e) => updateCalculatedPackageForm("length", e.target.value)}
                      onBlur={() => formatCalculatedPackageField("length")}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] text-slate-500">สูง (ซม.)</label>
                    <Input
                      className={`!h-9 !rounded-md !text-[13px] bg-white text-center`}
                      type="number"
                      min="0"
                      value={packageForm.height}
                      readOnly={!selectedPackageIsRateCalculate}
                      onChange={(e) => updateCalculatedPackageForm("height", e.target.value)}
                      onBlur={() => formatCalculatedPackageField("height")}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] text-slate-500">Q (ลบ.ซม.)</label>
                    <Input className={`!h-9 !rounded-md !text-[13px] bg-white text-center`} value={packageForm.q} readOnly />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] text-slate-500">น้ำหนัก (ก.ก.)</label>
                    <Input
                      className={`!h-9 !rounded-md !text-[13px] bg-white text-center`}
                      type="number"
                      min="0"
                      max={selectedPackageLimits.maxWeight || undefined}
                      value={packageForm.weight}
                      readOnly={!selectedPackageIsRateCalculate}
                      onChange={(e) => updateCalculatedPackageForm("weight", e.target.value)}
                      onBlur={() => formatCalculatedPackageField("weight")}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] text-slate-500">ราคา</label>
                    <Input className={`!h-9 !rounded-md !text-[13px] bg-white text-right`} value={packageForm.unit_price} readOnly />
                  </div>
                </div>

                {selectedPackageIsRateCalculate && packageForm.package_size_name && (
                  <div className="mt-2 rounded border border-blue-100 bg-blue-50 px-2 py-1 text-[10px] text-blue-700">
                    เรทราคาที่ระบบเลือก: {packageForm.package_size_name}
                  </div>
                )}
              </div>

              {modalMode === "package" && (
                <div className="rounded-md border border-slate-200 bg-white p-2.5">
                  <div className="grid grid-cols-[96px_120px] items-center gap-2">
                    <label className="text-[11px] font-medium text-slate-700">จำนวนรายการ</label>
                    <Input
                      className={`!h-9 !rounded-md !text-[13px]`}
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      value={packageForm.qty}
                      onChange={(e) => {
                        const nextValue = e.target.value;

                        if (nextValue === "") {
                          updatePackageForm("qty", "");
                          return;
                        }

                        const quantity = Number(nextValue);
                        if (Number.isInteger(quantity) && quantity > 0) {
                          updatePackageForm("qty", String(quantity));
                        }
                      }}
                    />
                  </div>
                </div>
              )}

              {modalMode === "scan" && (
                <div className="rounded-md border border-slate-200 bg-white p-2.5">
                  <div className="grid grid-cols-[96px_1fr] items-start gap-2">
                    <label className="pt-1.5 text-[11px] font-medium text-slate-700">บาร์โค้ด</label>

                    <div>
                      <Input
                        ref={scanBarcodeRef}
                        className={`!h-9 !rounded-md !text-[13px] ${scanError ? "!border-red-400 ring-1 ring-red-200" : ""}`}
                        value={scanBarcode}
                        autoFocus
                        placeholder="สแกนหรือกรอกบาร์โค้ด"
                        onChange={(e) => {
                          setScanBarcode(e.target.value);
                          setScanError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSubmitScan();
                          }
                        }}
                      />

                      {scanError && <div className="mt-1 text-[11px] font-medium text-red-600">{scanError}</div>}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex justify-end">
              {modalMode === "package" ? (
                <button
                  type="button"
                  onClick={handleSavePackage}
                  disabled={!canSavePackage}
                  className={`rounded px-5 py-1.5 text-xs font-semibold text-white ${
                    canSavePackage ? "bg-blue-600 hover:bg-blue-700" : "cursor-not-allowed bg-slate-300"
                  }`}
                >
                  บันทึก
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitScan}
                  disabled={!canSaveScan}
                  className={`rounded px-5 py-1.5 text-xs font-semibold text-white ${
                    canSaveScan ? "bg-blue-600 hover:bg-blue-700" : "cursor-not-allowed bg-slate-300"
                  }`}
                >
                  บันทึก
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showPackageSelectModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[640px] rounded-md bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">เลือกสินค้า</h3>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                  ทั้งหมด {packageGroups.length} รายการ
                </span>
                <button
                  type="button"
                  onClick={closePackageSelectModal}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="ปิด"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="mb-2 grid grid-cols-[54px_1fr] items-center gap-1">
              <label className="text-sm font-semibold text-slate-700">ค้นหา</label>
              <Input
                className={`!h-9 !rounded-md !text-[13px]`}
                value={packageSearch}
                onChange={(e) => {
                  const value = e.target.value;
                  setPackageSearch(value);
                  loadPackages(value);
                }}
                autoFocus
                placeholder="ค้นหาชื่อสินค้า / รหัสสินค้า"
              />
            </div>

            <FormError message={packageError} variant="compact" className="mb-2" />

            <div className="max-h-[560px] overflow-y-auto border border-slate-300">
              <table className="w-full border-collapse text-[13px]">
                <thead className="sticky top-0 bg-slate-50">
                  <tr>
                    <th className="border-b border-slate-300 px-2 py-2 text-left text-[12px]">สินค้า</th>
                    <th className="w-[44px] border-b border-slate-300 px-2 py-2" />
                  </tr>
                </thead>

                <tbody>
                  {packageGroups.map((item) => {
                    const itemIsWeightFix = item.details.length > 0 && item.details.every((detail) => isWeightFix(detail));
                    const selected = String(packageForm.package_id) === String(item.package_id);

                    return (
                      <tr
                        key={item.package_id}
                        onClick={() => selectPackage(item)}
                        className={`cursor-pointer ${selected ? "bg-blue-50" : "hover:bg-slate-100"}`}
                      >
                        <td className="border-b border-slate-200 px-2 py-2">
                          <div className="font-medium text-slate-700">
                            {item.package_code ? `${item.package_code} - ${item.package_name}` : item.package_name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                itemIsWeightFix ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"
                              }`}
                            >
                              {itemIsWeightFix ? "Fix" : "Q"}
                            </span>
                            <span>{item.details.length ? `${item.details.length} detail` : "ไม่มี detail"}</span>
                          </div>
                        </td>

                        <td className="border-b border-slate-200 px-2 py-2 text-center text-sm font-semibold text-blue-600">{selected ? "✓" : ""}</td>
                      </tr>
                    );
                  })}

                  {!packageGroups.length && (
                    <tr>
                      <td colSpan={2} className="py-6 text-center text-xs text-slate-400">
                        ไม่พบข้อมูลสินค้า
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
