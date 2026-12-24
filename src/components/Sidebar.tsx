import { NavLink } from "react-router-dom";
import { X } from "lucide-react";
import logo from "../assets/logo-l.png";
import { useAuth } from "../store/authStore";
import { NAV_GROUPS } from "./navigation";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const Sidebar = ({ isOpen, onClose }: SidebarProps) => {
  const { role } = useAuth();
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(role)),
  })).filter((group) => group.items.length);

  return (
    <>
      {/* Mobile overlay */}
      <div
        onClick={onClose}
        aria-hidden
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-300 lg:hidden ${
          isOpen ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
      />

      <aside
        dir="rtl"
        aria-label="القائمة الرئيسية"
        className={`fixed inset-y-0 right-0 w-65 z-50 flex flex-col text-white bg-gradient-to-b from-[#10225a] via-[#0d1a45] to-[#0a1330] shadow-xl lg:shadow-none transition-transform duration-300 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        } lg:translate-x-0`}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-5 border-b border-white/10 shrink-0">
          <NavLink to="/home" onClick={onClose} aria-label="Insurify - الرئيسية">
            <img src={logo} alt="Insurify" className="h-10 w-auto" />
          </NavLink>
          <button
            onClick={onClose}
            aria-label="إغلاق القائمة"
            className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </div>

        {/* Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {groups.map((group, i) => (
            <div key={group.label ?? i}>
              {group.label && (
                <p className="px-3 mb-2 text-[11px] font-semibold text-white/40">
                  {group.label}
                </p>
              )}
              <ul className="space-y-1 m-0 p-0 list-none">
                {group.items.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-3 px-3 h-10 rounded-lg text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#31e5b7] ${
                          isActive
                            ? "bg-white/10 text-white"
                            : "text-white/70 hover:bg-white/5 hover:text-white"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              aria-hidden
                              className="absolute right-0 inset-y-2 w-1 rounded-l-full bg-gradient-to-b from-[#31e5b7] to-[#1c46a2]"
                            />
                          )}
                          <Icon
                            size={18}
                            className={
                              isActive
                                ? "text-[#31e5b7]"
                                : "text-white/50 group-hover:text-white/80"
                            }
                          />
                          {label}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <p className="px-5 py-3 m-0 text-[11px] text-white/30 border-t border-white/10 shrink-0">
          Powered by BFI Insurance Brokerage
        </p>
      </aside>
    </>
  );
};

export default Sidebar;
