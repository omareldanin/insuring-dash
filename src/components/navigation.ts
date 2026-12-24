import {
  Building2,
  Car,
  FileText,
  Layers,
  LayoutDashboard,
  RefreshCcw,
  ShieldAlert,
  Tag,
  Ticket,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  roles: string[];
};
export type NavGroup = { label?: string; items: NavItem[] };

/** Single source for the sidebar and the navbar page titles. */
export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      {
        to: "/home",
        label: "الرئيسية",
        icon: LayoutDashboard,
        roles: ["ADMIN", "PARTNER"],
      },
    ],
  },
  {
    label: "العمليات",
    items: [
      {
        to: "/documents",
        label: "الوثائق",
        icon: FileText,
        roles: ["ADMIN", "PARTNER"],
      },
      {
        to: "/renews",
        label: "طلبات التجديد",
        icon: RefreshCcw,
        roles: ["ADMIN", "PARTNER"],
      },
      {
        to: "/refunds",
        label: "التعويضات",
        icon: ShieldAlert,
        roles: ["ADMIN", "PARTNER"],
      },
      { to: "/payments", label: "المدفوعات", icon: Wallet, roles: ["ADMIN"] },
    ],
  },
  {
    label: "الإدارة",
    items: [
      {
        to: "/users",
        label: "المستخدمين",
        icon: Users,
        roles: ["ADMIN", "PARTNER"],
      },
      { to: "/companies", label: "الشركات", icon: Building2, roles: ["ADMIN"] },
      { to: "/plans", label: "باقات التأمين", icon: Layers, roles: ["ADMIN"] },
      { to: "/cars", label: "السيارات", icon: Car, roles: ["ADMIN"] },
    ],
  },
  {
    label: "التسويق",
    items: [
      { to: "/cards", label: "كروت الخصم", icon: Ticket, roles: ["ADMIN"] },
      { to: "/offers", label: "العروض", icon: Tag, roles: ["ADMIN"] },
    ],
  },
];

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "مدير النظام",
  PARTNER: "شريك (معرض)",
  SALES: "مبيعات",
  CLIENT: "عميل",
};

/** Sub-pages that are not menu items, matched before the menu sections. */
const SUB_PAGES: Array<[RegExp, string]> = [
  [/^\/documents\/edit\/[^/]+$/, "تعديل الوثيقة"],
  [/^\/documents\/[^/]+$/, "تفاصيل الوثيقة"],
  [/^\/(users|plans|cars|companies)\/add$/, "إضافة"],
  [/^\/(users|plans|cars|companies)\/edit\/[^/]+$/, "تعديل"],
  [/^\/companies\/[^/]+\/filters/, "قواعد التسعير"],
  [/^\/cards\/features$/, "مزايا الكروت"],
];

/** Section (menu item) and optional sub-page title for a path, for the navbar breadcrumb. */
export function pageTitle(pathname: string) {
  const section = NAV_GROUPS.flatMap((g) => g.items).find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
  const sub = SUB_PAGES.find(([pattern]) => pattern.test(pathname))?.[1];
  return { section, sub };
}
