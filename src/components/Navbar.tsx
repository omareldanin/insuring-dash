import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, ChevronLeft, LogOut, Menu, Phone } from "lucide-react";
import { useAuth } from "../store/authStore";
import { baseURL } from "../api/api";
import { ROLE_LABELS, pageTitle } from "./navigation";

interface NavbarProps {
  toggleSidebar: () => void;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "") || "؟";
}

function Avatar({ name, avatar }: { name: string; avatar?: string }) {
  const [broken, setBroken] = useState(false);
  const src = avatar
    ? baseURL.replace(/\/$/, "") + "/" + avatar.replace(/^\//, "")
    : null;
  return src && !broken ? (
    <img
      src={src}
      alt=""
      onError={() => setBroken(true)}
      className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-sm"
    />
  ) : (
    <span
      aria-hidden
      className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white bg-gradient-to-br from-[#1c46a2] to-[#31e5b7] ring-2 ring-white shadow-sm"
    >
      {initials(name)}
    </span>
  );
}

export default function Navbar({ toggleSidebar }: NavbarProps) {
  const { name, phone, avatar, role, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { section, sub } = pageTitle(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the user menu on outside click, Escape, or navigation.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);
  useEffect(() => setMenuOpen(false), [pathname]);

  const signOut = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <header
      dir="rtl"
      className="fixed top-0 left-0 right-0 lg:right-65 h-16 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 bg-white/90 backdrop-blur border-b border-gray-200"
    >
      {/* Start: menu (mobile) + page title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={toggleSidebar}
          aria-label="فتح القائمة"
          className="lg:hidden p-2 -mr-2 rounded-lg text-gray-700 hover:bg-gray-100"
        >
          <Menu size={22} />
        </button>
        <nav aria-label="مسار الصفحة" className="min-w-0">
          <ol className="flex items-center gap-1.5 m-0 p-0 list-none text-sm min-w-0">
            {section && sub ? (
              <>
                <li className="hidden sm:block shrink-0">
                  <Link
                    to={section.to}
                    className="text-gray-500 hover:text-[#1c46a2]"
                  >
                    {section.label}
                  </Link>
                </li>
                <li aria-hidden className="hidden sm:block text-gray-300">
                  <ChevronLeft size={16} />
                </li>
                <li className="truncate">
                  <h1 className="m-0 text-base font-bold text-[#121E2C] truncate">
                    {sub}
                  </h1>
                </li>
              </>
            ) : (
              <li className="truncate">
                <h1 className="m-0 text-base font-bold text-[#121E2C] truncate">
                  {section?.label ?? "لوحة التحكم"}
                </h1>
              </li>
            )}
          </ol>
        </nav>
      </div>

      {/* End: user menu */}
      <div ref={menuRef} className="relative shrink-0">
        <button
          onClick={() => setMenuOpen((open) => !open)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="flex items-center gap-2.5 p-1 pl-2 rounded-full hover:bg-gray-100 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1c46a2]"
        >
          <Avatar name={name} avatar={avatar} />
          <span className="hidden sm:block text-right leading-tight">
            <span className="block text-sm font-semibold text-gray-900 max-w-[160px] truncate">
              {name}
            </span>
            <span className="block text-xs text-gray-500">
              {ROLE_LABELS[role] ?? role}
            </span>
          </span>
          <ChevronDown
            size={16}
            className={`text-gray-400 transition-transform ${menuOpen ? "rotate-180" : ""}`}
          />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute left-0 top-full mt-2 w-64 bg-white rounded-xl border border-gray-100 shadow-lg overflow-hidden text-right"
          >
            <div className="flex items-center gap-3 p-4 border-b border-gray-100">
              <Avatar name={name} avatar={avatar} />
              <div className="min-w-0">
                <p className="m-0 text-sm font-semibold text-gray-900 truncate">
                  {name}
                </p>
                <p className="m-0 text-xs text-gray-500">
                  {ROLE_LABELS[role] ?? role}
                </p>
                {phone && (
                  <p className="m-0 mt-1 flex items-center gap-1 text-xs text-gray-400">
                    <Phone size={12} />
                    <bdi dir="ltr">{phone}</bdi>
                  </p>
                )}
              </div>
            </div>
            <button
              role="menuitem"
              onClick={signOut}
              className="w-full flex items-center gap-2 px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50 transition"
            >
              <LogOut size={16} />
              تسجيل الخروج
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
