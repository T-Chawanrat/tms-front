import { matchPath } from "react-router-dom";

const paths: Record<string, string> = {
  "/": "DASHBOARD",
  "/dashboard": "DASHBOARD",
  "/manage/announcements": "MANAGE_ANNOUNCEMENTS",
  "/manage/recipients": "MANAGE_RECIPIENTS",
  "/manage/routes": "MANAGE_ROUTES",
  "/contractor-create": "CONTRACTOR_CREATE",
  "/create": "CREATE_RECEIVE",
  "/import": "IMPORT_RECEIVE",
  "/pickup": "RECEIVE_REPORT",
  "/receive-report": "RECEIVE_REPORT",
  "/bill-addons": "RECEIVE_REPORT",
  "/bill-addons/print": "RECEIVE_REPORT",
  "/parcel-tracking/vertical": "RECEIVE_REPORT",
  "/receive-report-print/:receiveBusinessId": "RECEIVE_REPORT",
  "/label-print": "LABEL_PRINT",
  "/delivery-close": "DELIVERY_CLOSE",
  "/delivery-issue-chat": "DELIVERY_ISSUES",
  "/wh-receive": "WAREHOUSE_RECEIVE",
  "/product-warehouse": "PRODUCT_WAREHOUSE",
  "/product-warehouse/serials": "PRODUCT_WAREHOUSE",
  "/product-truck": "PRODUCT_TRUCK",
  "/truck-create": "TRUCK_LOAD",
  "/truck-scan": "TRUCK_LOAD",
  "/truck-scan/:truckLoadId": "TRUCK_LOAD",
  "/truck-print/:truckLoadId": "TRUCK_LOAD",
  "/delivery-truck-create": "TRUCK_DELIVERY",
  "/pickup-trucks": "TRUCK_DELIVERY",
  "/pickup-trucks/:truckId": "TRUCK_DELIVERY",
  "/pickup-trucks/:truckLoadId/print": "TRUCK_DELIVERY",
  "/delivery-truck-scan/:truckLoadId": "TRUCK_DELIVERY",
  "/delivery-truck-print/:truckLoadId": "TRUCK_DELIVERY",
  "/dc-receive": "DC_RECEIVE",
  "/pending-report/receive": "PENDING_REPORT_RECEIVE",
  "/pending-report/sn": "PENDING_REPORT_SN",
  "/pending-report/dt": "PENDING_REPORT_DT",
  "/reports/driver-mileage": "DRIVER_MILEAGE_REPORT",
  "/manage/users": "MANAGE_USERS",
  "/manage/permissions": "MANAGE_USERS",
  "/manage/role-permissions": "MANAGE_USERS",
  "/manage/customers": "MANAGE_CUSTOMERS",
  "/manage/vehicles": "MANAGE_VEHICLES",
  "/manage/shippers": "MANAGE_SHIPPERS",
  "/manage/packages": "MANAGE_PACKAGES",
  "/manage/holidays": "MANAGE_HOLIDAYS",
  "/move": "MOVE",
  "/move/tk/:sourceTruckLoadId/to/:targetTruckLoadId": "MOVE",
  "/move/dt/:sourceTruckLoadId/to/:targetTruckLoadId": "MOVE",
  "/delivery-close-media": "DELIVERY_CLOSE_MEDIA",
  "/logs/label-print": "LOG_LABEL_PRINT",
  "/logs/product-trucks": "LOG_PRODUCT_TRUCK",
  "/logs/move-unload": "LOG_MOVE_UNLOAD",
  "/logs/driver-returns": "LOG_DRIVER_RETURN",
  "/logs/delivery-trucks": "LOG_DELIVERY_TRUCK",
  "/logs/product-warehouses": "LOG_PRODUCT_WAREHOUSE",
  "/logs/receive-create": "LOG_RECEIVE_CREATE",
  "/logs/receive-cancel": "LOG_RECEIVE_CANCEL",
  "/logs/receive-edit": "LOG_RECEIVE_EDIT",
  "/logs/receive-imports": "LOG_RECEIVE_IMPORT",
  "/logs/pickup": "LOG_RECEIVE_CREATE",
  "/map": "MAP",
};

export function permissionForPath(pathname: string): string | undefined {
  return Object.entries(paths).find(([path]) => matchPath({ path, end: true }, pathname))?.[1];
}

export function canAccessPath(pathname: string, permissions: string[]): boolean {
  if (pathname === "/dc-receive") {
    return ["DC_RECEIVE", "WAREHOUSE_RECEIVE", "PICKUP_RECEIVE"].some((permission) => permissions.includes(permission));
  }
  const permission = permissionForPath(pathname);
  return !permission || permissions.includes(permission);
}
