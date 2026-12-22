import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import WarehouseReceive from "./WarehouseReceive";
import DcReceive from "./DcReceive";
import CombinedReceivePreview from "./CombinedReceivePreview";

export default function ReceiveTab() {
  const { search } = useLocation();
  const { permissions } = useAuth();
  const canReceiveWarehouse = permissions.includes("WAREHOUSE_RECEIVE");
  const canReceiveDc = permissions.includes("DC_RECEIVE");
  const canReceiveCombined = canReceiveWarehouse && permissions.includes("PICKUP_RECEIVE");
  const requested = new URLSearchParams(search).get("tab");
  const target = requested === "pickup" || requested === "driver-return" ? "combined-preview" : requested;

  const tabs = [
    { id: "warehouse", label: "รับเข้าจากบิล", path: "/dc-receive?tab=warehouse", visible: canReceiveWarehouse },
    { id: "dc", label: "รับจากรถขนย้าย", path: "/dc-receive?tab=dc", visible: canReceiveDc },
    { id: "combined-preview", label: "รับเข้าจากรถ", path: "/dc-receive?tab=combined-preview", visible: canReceiveCombined },
  ].filter(tab => tab.visible);
  const active = tabs.find(tab => tab.id === target)?.id ?? tabs[0]?.id;

  return (
    <div className="flex h-[calc(100vh-61px)] min-h-0 flex-col bg-slate-50">
      <nav aria-label="ประเภทรายการรับเข้าคลัง" className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            to={tab.path}
            aria-current={active === tab.id ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${active === tab.id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <div className="min-h-0 flex-1">
        {!active && (
          <p className="p-6 text-sm text-slate-600">คุณไม่มีสิทธิ์รับสินค้าเข้าคลัง</p>
        )}
        {active === "combined-preview" && <CombinedReceivePreview />}
        {active === "warehouse" && <WarehouseReceive embedded />}
        {active === "dc" && <DcReceive embedded />}
      </div>
    </div>
  );
}
