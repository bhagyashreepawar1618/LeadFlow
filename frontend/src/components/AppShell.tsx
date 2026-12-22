"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FilePlus2,
  FlaskConical,
  Menu,
  X,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Dashboard",
    description: "All 8 providers & leads",
    icon: LayoutDashboard,
  },
  {
    href: "/request-service",
    label: "Request Service",
    description: "Public enquiry form",
    icon: FilePlus2,
  },
  {
    href: "/test-tools",
    label: "Test Tools",
    description: "Protected admin panel",
    icon: FlaskConical,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, admin, logout } = useAuth();

  return (
    <div className="min-h-screen flex bg-[#f5f6f2] text-[#17261e]">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#17261e]/25 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#e4e8e2] flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:shrink-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#ecefe9]">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5"
            onClick={() => setMobileOpen(false)}
          >
            <div className="w-9 h-9 rounded-xl bg-[#1b4332] text-white flex items-center justify-center font-bold text-sm">
              P
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight text-[#17261e]">
                Prowider
              </p>
              <p className="text-[11px] text-[#707d75] leading-tight">
                Lead Distribution
              </p>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-lg text-[#5d6862] hover:bg-[#f2f4f0]"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1">
          <p className="px-3 pt-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#849089]">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href === "/dashboard" && pathname === "/");

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${
                  active
                    ? "bg-[#1b4332] text-white shadow-sm"
                    : "text-[#404d46] hover:bg-[#f2f4ef]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-[#dcebe3]" : "text-[#6b7871]"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-tight">
                    {item.label}
                  </p>
                  <p
                    className={`text-[11px] truncate ${
                      active ? "text-[#cce0d5]" : "text-[#7a867f]"
                    }`}
                  >
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Info / Admin Session */}
        <div className="p-3 border-t border-[#ecefe9]">
          <div className="rounded-xl bg-[#f5f6f2] p-3">
            {isAuthenticated ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-[#1b4332] font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span className="truncate">{admin?.email || "Admin"}</span>
                </div>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#dfe4dd] text-xs font-medium text-[#404d46] hover:bg-[#f2f4ef] transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <div>
                <p className="text-xs font-medium text-[#1b4332]">
                  Allocation Rules Active
                </p>
                <p className="mt-0.5 text-[11px] text-[#6a766f] leading-relaxed">
                  Every lead routes to 3 providers with persistent rotation &
                  10/month quota cap.
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-20 h-14 px-4 bg-white/95 backdrop-blur border-b border-[#e4e8e2] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="p-1.5 rounded-lg text-[#404d46] hover:bg-[#f2f4f0]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-[#17261e]">
              Prowider
            </span>
          </div>
          <Link
            href="/request-service"
            className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[#1b4332] text-white"
          >
            New Enquiry
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
