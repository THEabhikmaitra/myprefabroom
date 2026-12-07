"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { Box, Building2, LogOut, ShieldCheck, User } from "lucide-react";
import { useHoverPinMenu } from "@/lib/useHoverPinMenu";

interface SessionUser {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role?: string | null;
}

export const HeaderProfileButton: React.FC = () => {
  const { data: session } = useSession();
  const user = (session?.user as SessionUser | undefined) || null;
  const [openKey, setOpenKey] = useState<"profile" | null>(null);
  const open = openKey === "profile";
  const containerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const {
    onPointerEnter,
    onPointerLeave,
    onTriggerClick,
    clearMenu,
  } = useHoverPinMenu(openKey, setOpenKey);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") clearMenu();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        clearMenu();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, clearMenu]);

  if (!user) {
    return (
      <Link
        href="/auth/signin"
        rel="nofollow"
        prefetch={false}
        title="Sign in or view profile"
        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-semibold text-xs inline-flex items-center space-x-1.5 transition"
      >
        <User className="w-3.5 h-3.5 text-emerald-800" />
        <span className="hidden sm:inline">Sign In</span>
      </Link>
    );
  }

  const initials = (user.name || user.email || "U")
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

  return (
    <div
      ref={containerRef}
      className="relative"
      onPointerEnter={(e) => onPointerEnter("profile", e)}
      onPointerLeave={(e) => onPointerLeave("profile", e)}
      onBlur={(e) => {
        if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) {
          clearMenu();
        }
      }}
    >
      <button
        type="button"
        onClick={() => onTriggerClick("profile")}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label="Account Profile"
        title={`Signed in as ${user.name || user.email}`}
        className="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-semibold text-xs inline-flex items-center space-x-2 transition"
      >
        {user.image ? (
          <img title={user.name || "Profile"} loading="eager"
            src={user.image}
            alt={user.name || "Profile"}
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-full object-cover border border-emerald-400"
          />
        ) : (
          <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-500 text-slate-950 text-[10px] font-black flex items-center justify-center">
            {initials || "U"}
          </div>
        )}
        <span className="hidden sm:inline max-w-[100px] truncate">
          {user.name ? user.name.split(" ")[0] : "Profile"}
        </span>
      </button>

      {open && (
        <div id={menuId} className="absolute right-0 top-full pt-1.5 z-50">
          <div className="w-60 bg-white border border-slate-300 rounded-2xl shadow-2xl p-2 space-y-1 text-xs text-slate-800">
            <div className="px-2.5 py-2 flex items-center gap-2.5 border-b border-slate-200 mb-1">
              {user.image ? (
                <img title={user.name || "Profile"} loading="eager"
                  src={user.image}
                  alt={user.name || "Profile"}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-emerald-400 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-500 text-slate-950 text-xs font-black flex items-center justify-center shrink-0">
                  {initials || "U"}
                </div>
              )}
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">{user.name || user.email}</div>
                {user.email && <div className="text-[10px] text-slate-600 truncate">{user.email}</div>}
                {user.role && <div className="text-[10px] font-mono text-emerald-800">{user.role}</div>}
              </div>
            </div>

            <Link
              href="/profile"
              prefetch={false}
              title="Open My Saved Designs & Profile"
              onClick={clearMenu}
              className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-xl hover:bg-slate-100 text-emerald-800 font-semibold transition"
            >
              <User className="w-3.5 h-3.5" />
              <span>My Profile</span>
            </Link>

            <Link
              href="/"
              prefetch={false}
              title="Open 3D Prefab Studio Portal"
              onClick={clearMenu}
              className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-xl hover:bg-slate-100 transition"
            >
              <Box className="w-3.5 h-3.5 text-cyan-800" />
              <span>3D Studio Portal</span>
            </Link>

            {(user.role === "VENDOR" || user.role === "ADMIN") && (
              <Link
                href="/vendor"
                prefetch={false}
                title="Open Maker / Vendor Quote Portal"
                onClick={clearMenu}
                className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-xl hover:bg-slate-100 transition"
              >
                <Building2 className="w-3.5 h-3.5 text-amber-800" />
                <span>Maker / Vendor Portal</span>
              </Link>
            )}

            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                prefetch={false}
                title="Open Admin Console"
                onClick={clearMenu}
                className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-xl hover:bg-slate-100 transition"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-800" />
                <span>Admin Console</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                clearMenu();
                signOut({ callbackUrl: "/" });
              }}
              className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-xl hover:bg-red-50 text-red-700 font-semibold transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
