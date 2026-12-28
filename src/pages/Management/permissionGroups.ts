export const permissionGroups = [
  { name: "ข้อมูลวันนี้", codes: ["DASHBOARD", "MANAGE_ANNOUNCEMENTS"] },
  {
    name: "จัดการข้อมูลหลัก",
    codes: [
      "MANAGE_USERS",
      "MANAGE_CUSTOMERS",
      "MANAGE_VEHICLES",
      "MANAGE_SHIPPERS",
      "MANAGE_RECIPIENTS",
      "MANAGE_PACKAGES",
      "MANAGE_HOLIDAYS",
      "MANAGE_ROUTES",
      "CONTRACTOR_CREATE",
      "MOVE",
      "MOVE_UNLOAD",
      "DELIVERY_CLOSE_MEDIA",
    ],
  },
  { name: "จัดการบิล", codes: ["CREATE_RECEIVE", "IMPORT_RECEIVE", "RECEIVE_REPORT", "RECEIVE_EDIT", "RECEIVE_CANCEL", "LABEL_PRINT", "DELIVERY_CLOSE", "DELIVERY_ISSUES"] },
  { name: "คลังสินค้าและขนส่ง", codes: ["WAREHOUSE_RECEIVE", "DC_RECEIVE", "PICKUP_RECEIVE", "PRODUCT_WAREHOUSE", "PRODUCT_TRUCK", "TRUCK_LOAD", "TRUCK_DELIVERY"] },
  { name: "รายงาน", codes: ["PENDING_REPORT_RECEIVE", "PENDING_REPORT_SN", "PENDING_REPORT_DT", "DRIVER_MILEAGE_REPORT"] },
  {
    name: "Logs",
    codes: ["LOG_LABEL_PRINT", "LOG_PRODUCT_TRUCK", "LOG_DELIVERY_TRUCK", "LOG_MOVE_UNLOAD", "LOG_DRIVER_RETURN", "LOG_PRODUCT_WAREHOUSE", "LOG_RECEIVE_CREATE", "LOG_RECEIVE_EDIT", "LOG_RECEIVE_CANCEL", "LOG_RECEIVE_IMPORT"],
  },
  { name: "แผนที่", codes: ["MAP"] },
];
