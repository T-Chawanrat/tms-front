import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ChartNoAxesCombined, CircleHelp, ClipboardList, Database, File, History, LayoutDashboard, LogOut, Map, Warehouse } from "lucide-react";
import { ChevronDownIcon, HorizontaLDots } from "../icons";
import { useSidebar } from "../context/SidebarContext";
import { useAuth } from "../context/AuthContext";
import { canAccessPath, permissionForPath } from "../routes/permissions";

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path?: string;
  subItems?: {
    name: string;
    path: string;
    icon?: React.ReactNode;
  }[];
};

const navItems: NavItem[] = [
  {
    icon: <LayoutDashboard />,
    name: "ข้อมูลวันนี้",
    subItems: [
      { name: "ประกาศและราคาน้ำมัน", path: "/dashboard", icon: <File size={20} /> },
      { name: "จัดการประกาศ", path: "/manage/announcements", icon: <File size={20} /> },
    ],
  },
  {
    icon: <Database />,
    name: "จัดการข้อมูลหลัก",
    subItems: [
      { name: "จัดการผู้ใช้งาน", path: "/manage/users", icon: <File size={20} /> },
      { name: "จัดการลูกค้า", path: "/manage/customers", icon: <File size={20} /> },
      { name: "จัดการรถ", path: "/manage/vehicles", icon: <File size={20} /> },
      { name: "จัดการผู้ส่ง", path: "/manage/shippers", icon: <File size={20} /> },
      { name: "จัดการผู้รับ", path: "/manage/recipients", icon: <File size={20} /> },
      { name: "จัดการแพ็กเกจ", path: "/manage/packages", icon: <File size={20} /> },
      { name: "จัดการวันหยุด", path: "/manage/holidays", icon: <File size={20} /> },
      { name: "จัดการสายรถ", path: "/manage/routes", icon: <File size={20} /> },
      { name: "สร้างรถเสริม", path: "/contractor-create", icon: <File size={20} /> },
      { name: "ย้ายสินค้า", path: "/move", icon: <File size={20} /> },
      { name: "แก้ไขรูปปิดงาน", path: "/delivery-close-media", icon: <File size={20} /> },
    ],
  },
  {
    icon: <ClipboardList />,
    name: "จัดการบิล",
    subItems: [
      { name: "สร้างบิล", path: "/create", icon: <File size={20} /> },
      { name: "นำเข้าบิล", path: "/import", icon: <File size={20} /> },
      { name: "รายการบิล", path: "/receive-report", icon: <File size={20} /> },
      { name: "เช็กสถานะพัสดุ", path: "/parcel-tracking/vertical", icon: <File size={20} /> },
      { name: "พิมพ์สติกเกอร์", path: "/label-print", icon: <File size={20} /> },
      { name: "ปิดงานจัดส่ง", path: "/delivery-close", icon: <File size={20} /> },
      { name: "แชทแจ้งปัญหา", path: "/delivery-issue-chat", icon: <File size={20} /> },
    ],
  },
  {
    icon: <Warehouse />,
    name: "คลังสินค้าและขนส่ง",
    subItems: [
      { name: "ยิงรับเข้าคลัง", path: "/dc-receive", icon: <File size={20} /> },
      { name: "ใบรถขนย้าย", path: "/truck-create", icon: <File size={20} /> },
      { name: "ใบรถกระจาย", path: "/delivery-truck-create", icon: <File size={20} /> },
      { name: "ใบรถเข้ารับ", path: "/pickup-trucks", icon: <File size={20} /> },
    ],
  },
  {
    icon: <ChartNoAxesCombined />,
    name: "รายงาน",
    subItems: [
      { name: "พัสดุในคลัง", path: "/product-warehouse", icon: <File size={20} /> },
      { name: "พัสดุบนรถ", path: "/product-truck", icon: <File size={20} /> },
      { name: "รถเข้ารับพัสดุ", path: "/pickup", icon: <File size={20} /> },
      { name: "เปิด–ปิดไมล์", path: "/reports/driver-mileage", icon: <File size={20} /> },
      { name: "ตามเลขที่บิล", path: "/pending-report/receive", icon: <File size={20} /> },
      { name: "ตาม S/N", path: "/pending-report/sn", icon: <File size={20} /> },
      { name: "ตามใบรถกระจาย", path: "/pending-report/dt", icon: <File size={20} /> },
    ],
  },
  {
    icon: <History />,
    name: "Logs",
    subItems: [
      { name: "ประวัติการพิมพ์ Label", path: "/logs/label-print", icon: <File size={20} /> },
      { name: "ประวัติบนรถขนย้าย", path: "/logs/product-trucks", icon: <File size={20} /> },
      { name: "ประวัติบนรถกระจาย", path: "/logs/delivery-trucks", icon: <File size={20} /> },
      { name: "ประวัติดึงสินค้าลงจากรถ", path: "/logs/move-unload", icon: <File size={20} /> },
      { name: "ประวัติคนขับคืนคลัง", path: "/logs/driver-returns", icon: <File size={20} /> },
      { name: "ประวัติสินค้าในคลัง", path: "/logs/product-warehouses", icon: <File size={20} /> },
      { name: "ประวัติการสร้างบิล", path: "/logs/receive-create", icon: <File size={20} /> },
      { name: "ประวัติการยกเลิกบิล", path: "/logs/receive-cancel", icon: <File size={20} /> },
      { name: "ประวัติการแก้ไขบิล", path: "/logs/receive-edit", icon: <File size={20} /> },
      { name: "ประวัติงานเข้ารับ", path: "/logs/pickup", icon: <File size={20} /> },
      { name: "ประวัติการนำเข้าข้อมูล", path: "/logs/receive-imports", icon: <File size={20} /> },
    ],
  },
  {
    icon: <Map />,
    name: "แผนที่",
    subItems: [{ name: "แผนที่", path: "/map", icon: <File size={20} /> }],
  },
  {
    icon: <CircleHelp />,
    name: "ช่วยเหลือระบบ",
    subItems: [
      // { name: "แจ้งปัญหาโปรแกรม", path: "/program-issues", icon: <File size={20} /> },
      // { name: "เวอร์ชันโปรแกรม", path: "/program-versions", icon: <File size={20} /> },
    ],
  },
];

const othersItems: NavItem[] = [];
const supportPaths = new Set(["/program-issues", "/program-versions"]);

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen } = useSidebar();
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user, permissions, isSuperAdmin } = useAuth();
  const canSee = (path: string) => supportPaths.has(path) || isSuperAdmin || Boolean(permissionForPath(path) && canAccessPath(path, permissions));

  const [openSubmenu, setOpenSubmenu] = useState<{
    type: "main" | "others";
    index: number;
  } | null>(null);
  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>({});
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const isActive = useCallback(
    (path: string) => location.pathname === path || (path === "/move" && location.pathname.startsWith("/move/")),
    [location.pathname],
  );

  useEffect(() => {
    let submenuMatched = false;
    ["main", "others"].forEach((menuType) => {
      const items = menuType === "main" ? navItems : othersItems;
      items.forEach((nav, index) => {
        if (nav.subItems) {
          nav.subItems.forEach((subItem) => {
            if (isActive(subItem.path)) {
              setOpenSubmenu({
                type: menuType as "main" | "others",
                index,
              });
              submenuMatched = true;
            }
          });
        }
      });
    });

    if (!submenuMatched) {
      setOpenSubmenu(null);
    }
  }, [location, isActive]);

  useEffect(() => {
    if (openSubmenu !== null) {
      const key = `${openSubmenu.type}-${openSubmenu.index}`;
      if (subMenuRefs.current[key]) {
        setSubMenuHeight((prevHeights) => ({
          ...prevHeights,
          [key]: subMenuRefs.current[key]?.scrollHeight || 0,
        }));
      }
    }
  }, [openSubmenu]);

  const handleSubmenuToggle = (index: number, menuType: "main" | "others") => {
    setOpenSubmenu((prevOpenSubmenu) => {
      if (prevOpenSubmenu && prevOpenSubmenu.type === menuType && prevOpenSubmenu.index === index) {
        return null;
      }
      return { type: menuType, index };
    });
  };

  const renderMenuItems = (items: NavItem[], menuType: "main" | "others") => (
    <ul className="flex flex-col gap-4">
      {items.map((nav, index) =>
        nav.subItems && !nav.subItems.some((item) => canSee(item.path)) ? null : (
          <li key={nav.name} className="relative">
            {nav.subItems ? (
              <>
                <button
                  onClick={() => handleSubmenuToggle(index, menuType)}
                  className={`menu-item group outline-none focus:outline-none focus-visible:outline-none ${
                    openSubmenu?.type === menuType && openSubmenu?.index === index ? "menu-item-active" : "menu-item-inactive"
                  } cursor-pointer ${!isExpanded ? "lg:justify-center" : "lg:justify-start"}`}
                >
                  <span
                    className={`menu-item-icon-size  ${
                      openSubmenu?.type === menuType && openSubmenu?.index === index ? "menu-item-icon-active" : "menu-item-icon-inactive"
                    }`}
                  >
                    {nav.icon}
                  </span>
                  {(isExpanded || isMobileOpen) && <span className="menu-item-text">{nav.name}</span>}
                  {(isExpanded || isMobileOpen) && (
                    <ChevronDownIcon
                      className={`ml-auto w-5 h-5 transition-transform duration-200 ${
                        openSubmenu?.type === menuType && openSubmenu?.index === index ? "rotate-180 text-brand-500" : ""
                      }`}
                    />
                  )}
                </button>

                {/* ← แสดง subItems เมื่อ sidebar ย่อ (แสดงเฉพาะไอคอน) */}
                {nav.subItems && !isExpanded && !isMobileOpen && openSubmenu?.type === menuType && openSubmenu?.index === index && (
                  <div className="mt-2 space-y-2 overflow-hidden transition-all duration-300">
                    {nav.subItems
                      .filter((subItem) => canSee(subItem.path))
                      .map((subItem) => (
                        <Link
                          key={subItem.name}
                          to={subItem.path}
                          className={`flex h-10 w-full items-center justify-center rounded-md outline-none transition-colors focus:outline-none focus-visible:outline-none ${
                            isActive(subItem.path) ? "bg-brand-50 text-brand-500" : "text-gray-600 hover:bg-gray-100"
                          }`}
                          title={subItem.name}
                        >
                          <span className={`${isActive(subItem.path) ? "text-brand-500" : "text-gray-600"}`}>{subItem.icon}</span>
                        </Link>
                      ))}
                  </div>
                )}

                {nav.subItems && (isExpanded || isMobileOpen) && (
                  <div
                    ref={(el) => {
                      subMenuRefs.current[`${menuType}-${index}`] = el;
                    }}
                    className="overflow-hidden transition-all duration-300"
                    style={{
                      height: openSubmenu?.type === menuType && openSubmenu?.index === index ? `${subMenuHeight[`${menuType}-${index}`]}px` : "0px",
                    }}
                  >
                    <ul className="mt-2 space-y-1 ml-9">
                      {nav.subItems
                        .filter((subItem) => canSee(subItem.path))
                        .map((subItem) => (
                          <li key={subItem.name}>
                            <Link
                              to={subItem.path}
                              className={`menu-dropdown-item outline-none focus:outline-none focus-visible:outline-none ${
                                isActive(subItem.path) ? "menu-dropdown-item-active" : "menu-dropdown-item-inactive"
                              }`}
                            >
                              {subItem.name}
                            </Link>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              nav.path && (
                <Link
                  to={nav.path}
                  className={`menu-item group outline-none focus:outline-none focus-visible:outline-none ${
                    isActive(nav.path) ? "menu-item-active" : "menu-item-inactive"
                  }`}
                >
                  <span className={`menu-item-icon-size ${isActive(nav.path) ? "menu-item-icon-active" : "menu-item-icon-inactive"}`}>
                    {nav.icon}
                  </span>
                  {(isExpanded || isMobileOpen) && <span className="menu-item-text">{nav.name}</span>}
                </Link>
              )
            )}
          </li>
        ),
      )}
    </ul>
  );

  const handleLogout = () => {
    logout();
    navigate("/signin", { replace: true });
  };

  return (
    <aside
      className={`
    font-thai fixed top-0 left-0 z-50
    mt-[48px] lg:mt-0
    h-screen
    bg-white text-slate-800
    border-r border-slate-200 shadow-sm
    dark:bg-slate-900 dark:text-slate-100 dark:border-slate-800
    transition-all duration-300 ease-in-out
    ${isExpanded || isMobileOpen ? "w-[280px]" : "w-[90px]"}
    ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
    lg:translate-x-0
  `}
    >
      <div className={`py-8 px-4 flex ${!isExpanded ? "lg:justify-center" : "justify-start"}`}>
        {/* <Link to="/"> */}
        {isExpanded || isMobileOpen ? (
          <>
            <img className="dark:hidden" src="/images/logo/logo.png" alt="Logo" width={130} height={40} />
            <img className="hidden dark:block" src="/images/logo/--logo-dark.svg" alt="Logo" width={130} height={40} />
          </>
        ) : (
          <img src="/images/logo/logo-icon.png" alt="Logo" width={32} height={32} />
        )}
        {/* </Link> */}
      </div>

      <div className="flex flex-col flex-1 overflow-y-auto no-scrollbar duration-300 ease-linear">
        <nav className="mb-6">
          <div className="flex flex-col gap-4">
            <div>
              {user && (
                <>
                  <h2 className={`mb-4 uppercase flex leading-[20px] text-slate-400 ${!isExpanded ? "lg:justify-center" : "justify-start"}`}>
                    {isExpanded || isMobileOpen ? "Menu" : <HorizontaLDots className="size-6" />}
                  </h2>
                  {renderMenuItems(navItems, "main")}
                </>
              )}
            </div>
          </div>
        </nav>

        {user && (
          <div className="mt-auto pb-8 flex flex-col items-center w-full">
            <button
              onClick={handleLogout}
              className="
            menu-item menu-item-inactive group
            outline-none focus:outline-none focus-visible:outline-none
            cursor-pointer w-full text-left
            py-1
            hover:bg-slate-50
          "
            >
              <span className="w-5 h-5 flex items-center justify-center">
                <LogOut className="text-brand-500" size={20} />
              </span>
              {(isExpanded || isMobileOpen) && <span className="menu-item-text text-brand-500">Logout</span>}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export default AppSidebar;
