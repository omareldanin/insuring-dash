import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";

type Props = {
  children: ReactNode;
};

const AppLayout = ({ children }: Props) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  // Mobile drawer: close on navigation and Escape, and stop the page scrolling behind it.
  useEffect(() => setIsSidebarOpen(false), [pathname]);
  useEffect(() => {
    if (!isSidebarOpen) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setIsSidebarOpen(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [isSidebarOpen]);

  return (
    <div className="flex min-h-screen w-full bg-[#F5F7FB]">
      <Navbar toggleSidebar={() => setIsSidebarOpen((open) => !open)} />
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <main className="flex-1 min-w-0 w-full mt-16 p-4 sm:p-6 pb-8 lg:mr-65">
        {children}
      </main>
    </div>
  );
};

export default AppLayout;
