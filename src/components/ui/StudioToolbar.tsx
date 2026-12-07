"use client";

import React, { useState, useEffect } from "react";
import { signOut, useSession } from "next-auth/react";
import { useStudioStore } from "@/store/useStudioStore";
import { EnvironmentType, CameraMode } from "@/types";
import { useHoverPinMenu } from "@/lib/useHoverPinMenu";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { CurrencySwitcher } from "@/components/ui/CurrencySwitcher";
import { StudioHelpOverlay } from "@/components/ui/StudioHelpOverlay";
import {
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Undo2,
  Redo2,
  Orbit,
  Eye,
  Scan,
  Compass,
  Trophy,
  Tag,
  History,
  Save,
  Box,
  Layers,
  Wrench,
  Building2,
  Globe,
  Sparkles,
  Truck,
  BookOpen,
  LogOut,
  ShieldCheck,
  User as UserIcon,
  PiggyBank,
  Thermometer,
  Zap,
  Target,
  QrCode,
  Ruler,
  PackageOpen,
  Store,
  Plus,
} from "lucide-react";

interface StudioToolbarProps {
  onOpenEquipmentPicker: () => void;
  onOpenSaveModal: () => void;
  onOpenQrArModal?: () => void;
}

export const StudioToolbar: React.FC<StudioToolbarProps> = ({
  onOpenEquipmentPicker,
  onOpenSaveModal,
  onOpenQrArModal,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [isCurrencyOpen, setIsCurrencyOpen] = useState(false);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");
  const { data: session } = useSession();
  const authUser =
    (session?.user as {
      name?: string;
      email?: string;
      role?: string;
      image?: string;
    } | undefined) || null;

  const environment = useStudioStore((state) => state.environment);
  const setEnvironment = useStudioStore((state) => state.setEnvironment);
  const dayNight = useStudioStore((state) => state.dayNight);
  const toggleDayNight = useStudioStore((state) => state.toggleDayNight);

  const cameraMode = useStudioStore((state) => state.cameraMode);
  const setCameraMode = useStudioStore((state) => state.setCameraMode);
  const showDimensions = useStudioStore((state) => state.showDimensions);
  const toggleDimensions = useStudioStore((state) => state.toggleDimensions);
  const showExploded = useStudioStore((state) => state.showExploded);
  const toggleExploded = useStudioStore((state) => state.toggleExploded);

  const isMuted = useStudioStore((state) => state.isMuted);
  const toggleMute = useStudioStore((state) => state.toggleMute);

  const undo = useStudioStore((state) => state.undo);
  const redo = useStudioStore((state) => state.redo);
  const historyIndex = useStudioStore((state) => state.historyIndex);
  const history = useStudioStore((state) => state.history);

  const addCabin = useStudioStore((state) => state.addCabin);
  const cabins = useStudioStore((state) => state.cabins);
  const catalogElements = useStudioStore((state) => state.catalogElements);

  const activeDrawer = useStudioStore((state) => state.activeDrawer);
  const setActiveDrawer = useStudioStore((state) => state.setActiveDrawer);
  const setShowPurposePicker = useStudioStore((state) => state.setShowPurposePicker);
  const getBom = useStudioStore((state) => state.getBom);
  const getScores = useStudioStore((state) => state.getScores);
  const targetBudget = useStudioStore((state) => state.targetBudget);
  const setTargetBudget = useStudioStore((state) => state.setTargetBudget);
  const logistics = useStudioStore((state) => state.logistics);
  const { currency, convertAmount, formatFromInr } = useCurrency();

  const bom = getBom();
  const scores = getScores();
  const budgetPct = Math.min(100, Math.round((bom.totalCost / (targetBudget || 1)) * 100));
  const isOverBudget = bom.totalCost > targetBudget;

  const handleBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(budgetInput.replace(/[^\d.]/g, ""));
    if (!isNaN(val) && val > 0) {
      const inrVal = Math.round(convertAmount(val, currency, "INR"));
      if (inrVal > 50000) {
        setTargetBudget(inrVal);
      }
    }
    setIsEditingBudget(false);
  };

  const cabinOptions = catalogElements.filter((el) => el.category === "CABIN");

  const environments: { id: EnvironmentType; label: string; icon: string }[] = [
    { id: "forest", label: "Garden Lawn", icon: "🏡" },
    { id: "urban", label: "House Rooftop", icon: "🏢" },
    { id: "beach", label: "Beach / Farm", icon: "🏖️" },
    { id: "desert", label: "Sunny Plot", icon: "☀️" },
  ];

  const cameraModes: { id: CameraMode; label: string; icon: any }[] = [
    { id: "orbit", label: "3D View", icon: Orbit },
    { id: "cutaway", label: "Open Roof", icon: Eye },
    { id: "firstperson", label: "Look Inside", icon: Compass },
  ];

  const initials = (authUser?.name || authUser?.email || "")
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const {
    onPointerEnter: handleMenuPointerEnter,
    onPointerLeave: handleMenuPointerLeave,
    onTriggerClick: handleTriggerClick,
    clearMenu,
  } = useHoverPinMenu(openMenu, setOpenMenu);

  useEffect(() => {
    if (!openMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") clearMenu();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openMenu, clearMenu]);

  const flyoutClass = (id: string, alignBottom = false) =>
    `absolute ${alignBottom ? "bottom-0" : "top-0"} left-full pl-2 z-50 transition-[opacity,transform,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] origin-left ${
      openMenu === id
        ? "visible opacity-100 translate-x-0 scale-100 pointer-events-auto"
        : "invisible opacity-0 -translate-x-1.5 scale-95 pointer-events-none"
    }`;

  return (
    <>
      {openMenu && (
        <div
          className="fixed inset-0 z-[35]"
          onClick={clearMenu}
          aria-hidden="true"
        />
      )}

      {/* Left-Side Unified Navigation Rail */}
      <aside
        aria-label="Portal Controls"
        onBlur={(e) => {
          if (openMenu && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) {
            clearMenu();
          }
        }}
        className="fixed top-3 left-3 z-40 flex flex-col items-center gap-0.5 sm:gap-1.5 p-1 sm:p-1.5 bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-lg text-slate-800"
      >
        {/* 1. Brand / Ideas & Guides */}
        <div
          className="relative"
          onPointerEnter={(e) => handleMenuPointerEnter("brand", e)}
          onPointerLeave={(e) => handleMenuPointerLeave("brand", e)}
        >
          <button
            type="button"
            onClick={() => handleTriggerClick("brand")}
            aria-expanded={openMenu === "brand"}
            aria-label="MyPrefabRoom — Pick a Model"
            className={`w-10 h-10 flex items-center justify-center rounded-xl transition ${
              openMenu === "brand" ? "bg-emerald-50 ring-1 ring-emerald-200" : "hover:bg-slate-100"
            }`}
          >
            <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-white font-black text-xs shadow-sm">
              M
            </div>
          </button>

          <div className={flyoutClass("brand")} aria-hidden={openMenu !== "brand"}>
              <div className="w-52 max-w-[calc(100vw-5.5rem)] max-h-[min(420px,calc(100dvh-2rem))] overflow-y-auto bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl p-1.5 space-y-0.5 text-xs text-slate-700">
                <div className="px-3 py-1 text-[10px] font-bold text-slate-600 uppercase">MyPrefabRoom</div>
                <button
                  type="button"
                  onClick={() => {
                    setShowPurposePicker(true);
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-emerald-700 hover:bg-slate-100 transition text-left"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Ready Room Ideas</span>
                </button>
                <a title="Read Cost & Permit Guides"
                  href="/guides"
                  onClick={() => setOpenMenu(null)}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-100 transition"
                >
                  <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Cost &amp; Permit Guides</span>
                </a>
              </div>
          </div>
        </div>

        {/* 2. Marketplace (Readymade, Used & Pre-Design) */}
        <div
          className="relative"
          onPointerEnter={(e) => handleMenuPointerEnter("marketplace", e)}
          onPointerLeave={(e) => handleMenuPointerLeave("marketplace", e)}
        >
          <a
            href="/marketplace"
            onClick={() => setOpenMenu(null)}
            aria-expanded={openMenu === "marketplace"}
            aria-label="Porta Cabin Marketplace — Readymade, Used & Pre-Design"
            title="Porta Cabin Marketplace (Readymade, Used & Pre-Design)"
            className={`w-10 h-10 flex items-center justify-center rounded-xl transition ${
              openMenu === "marketplace"
                ? "bg-violet-50 text-violet-700 ring-1 ring-violet-200"
                : "text-violet-700 hover:bg-slate-100"
            }`}
          >
            <Store className="w-4 h-4" />
          </a>

          <div className={flyoutClass("marketplace")} aria-hidden={openMenu !== "marketplace"}>
            <div className="w-56 max-w-[calc(100vw-5.5rem)] max-h-[min(420px,calc(100dvh-2rem))] overflow-y-auto bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl p-1.5 space-y-0.5 text-xs text-slate-700">
              <div className="px-3 py-1 text-[10px] font-bold text-slate-600 uppercase">
                Porta Marketplace
              </div>
              <a
                href="/marketplace"
                onClick={() => setOpenMenu(null)}
                className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-violet-800 hover:bg-violet-50 transition font-bold"
              >
                <Store className="w-3.5 h-3.5" />
                <span>All Marketplace Products</span>
              </a>
              <a
                href="/marketplace?type=READYMADE"
                onClick={() => setOpenMenu(null)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 transition"
              >
                <span>Readymade New</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold">New</span>
              </a>
              <a
                href="/marketplace?type=USED"
                onClick={() => setOpenMenu(null)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 transition"
              >
                <span>Used / 2nd Hand</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-bold">2nd Hand</span>
              </a>
              <a
                href="/marketplace?type=PRE_DESIGN"
                onClick={() => setOpenMenu(null)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 transition"
              >
                <span>Pre-Design 3D (Get Quotes)</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-800 font-bold">3D</span>
              </a>
              <div className="my-1 border-t border-slate-200" />
              <a
                href="/marketplace?post=1"
                onClick={() => setOpenMenu(null)}
                className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-emerald-700 hover:bg-emerald-50 transition font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Sell / Post Listing</span>
              </a>
            </div>
          </div>
        </div>

        {/* 3. Environment & Day/Night */}
        <div
          className="relative"
          onPointerEnter={(e) => handleMenuPointerEnter("env", e)}
          onPointerLeave={(e) => handleMenuPointerLeave("env", e)}
        >
          <button
            type="button"
            onClick={() => handleTriggerClick("env")}
            aria-expanded={openMenu === "env"}
            aria-label="Site & Lighting"
            className={`w-10 h-10 flex items-center justify-center rounded-xl transition ${
              openMenu === "env"
                ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                : "text-amber-600 hover:bg-slate-100"
            }`}
          >
            {dayNight === "night" ? <Moon className="w-4 h-4 text-indigo-600" /> : <Sun className="w-4 h-4" />}
          </button>

          <div className={flyoutClass("env")} aria-hidden={openMenu !== "env"}>
              <div className="w-52 max-w-[calc(100vw-5.5rem)] max-h-[min(420px,calc(100dvh-2rem))] overflow-y-auto bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl p-1.5 space-y-0.5 text-xs text-slate-700">
                <div className="px-3 py-1 text-[10px] font-bold text-slate-600 uppercase">Site &amp; Lighting</div>
                {environments.map((env) => (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => {
                      setEnvironment(env.id);
                      setOpenMenu(null);
                    }}
                    className={`w-full flex items-center space-x-2 px-3 py-2 rounded-xl transition text-left ${
                      environment === env.id
                        ? "bg-emerald-50 text-emerald-700 font-semibold"
                        : "hover:bg-slate-100"
                    }`}
                  >
                    <span>{env.icon}</span>
                    <span>{env.label}</span>
                  </button>
                ))}
                <div className="my-1 border-t border-slate-200" />
                <button
                  type="button"
                  onClick={() => {
                    toggleDayNight();
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition text-left"
                >
                  {dayNight === "night" ? (
                    <Sun className="w-3.5 h-3.5 text-amber-600" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-indigo-600" />
                  )}
                  <span>{dayNight === "night" ? "Switch to Daylight" : "Switch to Night Lights"}</span>
                </button>
              </div>
          </div>
        </div>

        {/* 3. Build (Rooms, 2nd Floor, Furniture, Transport) */}
        <div
          className="relative"
          onPointerEnter={(e) => handleMenuPointerEnter("build", e)}
          onPointerLeave={(e) => handleMenuPointerLeave("build", e)}
        >
          <button
            type="button"
            onClick={() => handleTriggerClick("build")}
            aria-expanded={openMenu === "build"}
            aria-label="Build & Add Rooms"
            className={`w-10 h-10 flex items-center justify-center rounded-xl transition ${
              openMenu === "build"
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : "text-emerald-600 hover:bg-slate-100"
            }`}
          >
            <Box className="w-4 h-4" />
          </button>

          <div className={flyoutClass("build")} aria-hidden={openMenu !== "build"}>
              <div className="w-56 max-w-[calc(100vw-5.5rem)] max-h-[min(420px,calc(100dvh-7.5rem))] overflow-y-auto bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl p-1.5 space-y-0.5 text-xs text-slate-700">
                <div className="px-3 py-1 text-[10px] font-bold text-slate-600 uppercase">Add Structure</div>
                {(cabinOptions.length > 0
                  ? cabinOptions
                  : [
                      { code: "CABIN_20FT", friendlyName: "+ 160 sq.ft Room", iconUrl: null },
                      { code: "CABIN_40FT", friendlyName: "+ 320 sq.ft Hall", iconUrl: null },
                    ]
                ).map((cab, idx) => (
                  <button
                    key={cab.code}
                    type="button"
                    onClick={() => {
                      addCabin(cab.code);
                      setOpenMenu(null);
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition text-left font-medium"
                  >
                    {cab.iconUrl ? (
                      <img title={cab.friendlyName || cab.code} loading="eager" src={cab.iconUrl} alt={cab.friendlyName || cab.code} className="w-4 h-4 rounded object-cover" />
                    ) : (
                      <Box className={`w-3.5 h-3.5 ${idx % 2 === 0 ? "text-emerald-600" : "text-cyan-600"}`} />
                    )}
                    <span className="truncate">
                      {cab.friendlyName
                        ? cab.friendlyName.startsWith("+")
                          ? cab.friendlyName
                          : `+ ${cab.friendlyName}`
                        : `+ ${cab.code}`}
                    </span>
                  </button>
                ))}
                {cabins.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const last = cabins[cabins.length - 1];
                      addCabin(last?.type || cabinOptions[0]?.code || "CABIN_20FT", 1, "top");
                      setOpenMenu(null);
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-indigo-700 hover:bg-indigo-50 transition text-left font-medium"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>+ 2nd Floor</span>
                  </button>
                )}
                <div className="my-1 border-t border-slate-200" />
                <button
                  type="button"
                  onClick={() => {
                    onOpenEquipmentPicker();
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-amber-700 hover:bg-amber-50 transition text-left font-semibold"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>+ Furniture &amp; AC</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer(activeDrawer === "logistics" ? null : "logistics");
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-cyan-700 hover:bg-cyan-50 transition text-left font-semibold"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>2nd Hand &amp; Transport</span>
                </button>
              </div>
          </div>
        </div>

        {/* 4. View & Tools */}
        <div
          className="relative"
          onPointerEnter={(e) => handleMenuPointerEnter("view", e)}
          onPointerLeave={(e) => handleMenuPointerLeave("view", e)}
        >
          <button
            type="button"
            onClick={() => handleTriggerClick("view")}
            aria-expanded={openMenu === "view"}
            aria-label="Camera & Tools"
            className={`w-10 h-10 flex items-center justify-center rounded-xl transition ${
              openMenu === "view"
                ? "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200"
                : "text-cyan-600 hover:bg-slate-100"
            }`}
          >
            <Orbit className="w-4 h-4" />
          </button>

          <div className={flyoutClass("view")} aria-hidden={openMenu !== "view"}>
              <div className="w-56 max-w-[calc(100vw-5.5rem)] max-h-[min(460px,calc(100dvh-10rem))] sm:max-h-[min(460px,calc(100dvh-2rem))] overflow-y-auto bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl p-1.5 space-y-0.5 text-xs text-slate-700">
                <div className="px-3 py-1 text-[10px] font-bold text-slate-600 uppercase">Camera &amp; Views</div>
                {cameraModes.map((cm) => {
                  const Icon = cm.icon;
                  return (
                    <button
                      key={cm.id}
                      type="button"
                      onClick={() => {
                        setCameraMode(cm.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full flex items-center space-x-2 px-3 py-2 rounded-xl transition text-left ${
                        cameraMode === cm.id ? "bg-cyan-50 text-cyan-700 font-semibold" : "hover:bg-slate-100"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{cm.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setCameraMode("xray");
                    setOpenMenu(null);
                  }}
                  className={`w-full flex items-center space-x-2 px-3 py-2 rounded-xl transition text-left ${
                    cameraMode === "xray" ? "bg-cyan-50 text-cyan-700 font-semibold" : "hover:bg-slate-100"
                  }`}
                >
                  <Scan className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Steel Structure X-Ray</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleDimensions();
                  }}
                  className={`w-full flex items-center space-x-2 px-3 py-2 rounded-xl transition text-left ${
                    showDimensions ? "bg-cyan-50 text-cyan-700 font-semibold" : "hover:bg-slate-100"
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5 text-cyan-600" />
                  <span>3D Dimensions (m/ft)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleExploded();
                  }}
                  className={`w-full flex items-center space-x-2 px-3 py-2 rounded-xl transition text-left ${
                    showExploded ? "bg-amber-50 text-amber-800 font-semibold" : "hover:bg-slate-100"
                  }`}
                >
                  <PackageOpen className="w-3.5 h-3.5 text-amber-600" />
                  <span>Flat-Pack Kit Explode</span>
                </button>
                {onOpenQrArModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenQrArModal();
                      setOpenMenu(null);
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-emerald-700 hover:bg-emerald-50 transition text-left font-semibold"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>AR Tabletop QR &amp; VR</span>
                  </button>
                )}
                <div className="my-1 border-t border-slate-200" />
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer(activeDrawer === "versions" ? null : "versions");
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition text-left"
                >
                  <History className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Watch Build Steps</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer(activeDrawer === "challenges" ? null : "challenges");
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition text-left"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-600" />
                  <span>Design Challenges</span>
                </button>
                <div className="my-1 border-t border-slate-200" />
                <div className="flex items-center justify-between px-2 py-1">
                  <button
                    type="button"
                    onClick={undo}
                    disabled={historyIndex <= 0}
                    aria-label="Undo"
                    title="Undo"
                    className="p-2 rounded-xl hover:bg-slate-100 disabled:opacity-30 transition"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={redo}
                    disabled={historyIndex >= history.length - 1}
                    aria-label="Redo"
                    title="Redo"
                    className="p-2 rounded-xl hover:bg-slate-100 disabled:opacity-30 transition"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? "Unmute sound" : "Mute sound"}
                    title={isMuted ? "Turn Sound On" : "Mute Sound"}
                    className="p-2 rounded-xl hover:bg-slate-100 transition"
                  >
                    {isMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-red-500" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                  </button>
                </div>
              </div>
          </div>
        </div>

        {/* 5. Money Pot: Price, Budget, Comfort & Item List */}
        <div
          className="relative"
          onPointerEnter={(e) => handleMenuPointerEnter("budget", e)}
          onPointerLeave={(e) => handleMenuPointerLeave("budget", e)}
        >
          <button
            type="button"
            onClick={() => handleTriggerClick("budget")}
            aria-expanded={openMenu === "budget"}
            aria-label="Budget, Price & Item List"
            title={
              cabins.length === 0
                ? "Pick a room to see price"
                : `${formatFromInr(bom.totalCost)} • Item List (${bom.items.length})`
            }
            className={`w-10 h-10 flex items-center justify-center rounded-xl transition relative ${
              activeDrawer === "bom" || openMenu === "budget"
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : "text-emerald-600 hover:bg-slate-100"
            }`}
          >
            <PiggyBank className="w-4 h-4" />
            {bom.items.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-700 text-white text-[9px] font-bold flex items-center justify-center shadow-sm">
                {bom.items.length}
              </span>
            )}
          </button>

          <div className={flyoutClass("budget")} aria-hidden={openMenu !== "budget"}>
            <div className="w-72 max-w-[calc(100vw-5.5rem)] max-h-[min(460px,calc(100dvh-12.5rem))] sm:max-h-[min(460px,calc(100dvh-2rem))] overflow-y-auto bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl p-3.5 text-slate-800 space-y-2.5">
              {cabins.length === 0 ? (
                <div className="space-y-2 text-center py-1">
                  <div className="text-xs font-semibold text-slate-600">No room placed yet</div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPurposePicker(true);
                      setOpenMenu(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition"
                  >
                    Pick a room to see price
                  </button>
                </div>
              ) : (
                <>
                  <div className="border-b border-slate-200 pb-2">
                    <div className="text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                      True Landed Price (Incl. Tax + Transport)
                    </div>
                    <div className="flex items-baseline justify-between gap-2 mt-0.5">
                      <span className="text-lg font-black font-mono tracking-tight text-emerald-600">
                        {formatFromInr(bom.totalCost)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDrawer("bom");
                          setOpenMenu(null);
                        }}
                        className="text-[11px] font-semibold text-cyan-700 hover:text-cyan-900 underline"
                      >
                        Item List ({bom.items.length})
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDrawer("logistics");
                        setOpenMenu(null);
                      }}
                      className="mt-1.5 inline-flex items-center space-x-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100 transition"
                    >
                      <span>
                        {logistics.condition === "NEW"
                          ? "Brand New"
                          : logistics.condition === "REFURB_READY"
                          ? "2nd Hand (-38%)"
                          : "Used Shell (-55%)"}
                      </span>
                      <span>•</span>
                      <span>
                        {logistics.deliveryMode === "SELF_PICKUP"
                          ? "Self-Pickup"
                          : logistics.deliveryMode === "KNOCK_DOWN"
                          ? "Flat-Pack"
                          : logistics.placementLevel === "TERRACE"
                          ? "Terrace"
                          : logistics.placementLevel === "MID_FLOOR"
                          ? "1st/2nd Flr"
                          : "Ground"}
                      </span>
                      <span>•</span>
                      <span>
                        {logistics.deliveryMode === "SELF_PICKUP"
                          ? `${formatFromInr(0)} Delivery`
                          : `${formatFromInr(bom.transportCost + bom.craneOrAssemblyCost, { compact: true })} Delivery`}
                      </span>
                    </button>
                  </div>

                  {/* Target Budget Bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="flex items-center space-x-1 text-slate-600 font-medium">
                        <Target className="w-3 h-3 text-amber-600" />
                        <span>My Budget ({currency})</span>
                      </span>
                      {isEditingBudget ? (
                        <form
                          onSubmit={handleBudgetSubmit}
                          toolname="update_target_budget_toolbar"
                          tooldescription="Set your target prefab room budget in the active currency."
                          className="flex items-center space-x-1"
                        >
                          <input
                            type="text"
                            name="targetBudget"
                            aria-label={`Target budget in ${currency}`}
                            toolparamdescription={`Numeric target budget amount in ${currency}.`}
                            value={budgetInput}
                            onChange={(e) => setBudgetInput(e.target.value)}
                            className="w-24 px-1.5 py-0.5 text-[10px] bg-slate-50 border border-slate-300 rounded text-right font-mono text-slate-900"
                            autoFocus
                          />
                          <button type="submit" className="text-[10px] text-emerald-700 font-bold">
                            Save
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setBudgetInput(String(Math.round(convertAmount(targetBudget, "INR"))));
                            setIsEditingBudget(true);
                          }}
                          className="font-mono text-slate-700 hover:text-emerald-700 transition underline decoration-dotted"
                          title="Tap to change your budget"
                        >
                          {formatFromInr(targetBudget, { compact: true })}
                        </button>
                      )}
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden border border-slate-200">
                      <div
                        className={`h-full transition-all duration-500 rounded-full ${
                          isOverBudget ? "bg-amber-500" : "bg-emerald-500"
                        }`}
                        style={{ width: `${Math.min(100, budgetPct)}%` }}
                      />
                    </div>
                  </div>

                  {/* 3 Comfort Gauges */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-200">
                    <div className="bg-slate-50 p-2 rounded-xl text-center border border-slate-200/80">
                      <div className="flex items-center justify-center space-x-1 text-slate-600 mb-0.5">
                        <Thermometer className="w-3 h-3 text-cyan-600" />
                        <span className="text-[10px] font-semibold">Coolness</span>
                      </div>
                      <div className="text-xs font-black font-mono text-cyan-700">{scores.thermalComfort}%</div>
                      <div className="w-full bg-slate-200 h-1 rounded-full mt-1 overflow-hidden">
                        <div className="bg-cyan-500 h-full rounded-full" style={{ width: `${scores.thermalComfort}%` }} />
                      </div>
                    </div>

                    <div className="bg-slate-50 p-2 rounded-xl text-center border border-slate-200/80">
                      <div className="flex items-center justify-center space-x-1 text-slate-600 mb-0.5">
                        <Sun className="w-3 h-3 text-amber-500" />
                        <span className="text-[10px] font-semibold">Sunlight</span>
                      </div>
                      <div className="text-xs font-black font-mono text-amber-700">{scores.naturalDaylight}%</div>
                      <div className="w-full bg-slate-200 h-1 rounded-full mt-1 overflow-hidden">
                        <div className="bg-amber-500 h-full rounded-full" style={{ width: `${scores.naturalDaylight}%` }} />
                      </div>
                    </div>

                    <div className="bg-slate-50 p-2 rounded-xl text-center border border-slate-200/80">
                      <div className="flex items-center justify-center space-x-1 text-slate-600 mb-0.5">
                        <Zap className="w-3 h-3 text-emerald-600" />
                        <span className="text-[10px] font-semibold">Power Save</span>
                      </div>
                      <div className="text-xs font-black font-mono text-emerald-700">{scores.ecoSolar}%</div>
                      <div className="w-full bg-slate-200 h-1 rounded-full mt-1 overflow-hidden">
                        <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${scores.ecoSolar}%` }} />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 6. Save & Quotes */}
        <div
          className="relative"
          onPointerEnter={(e) => handleMenuPointerEnter("save", e)}
          onPointerLeave={(e) => handleMenuPointerLeave("save", e)}
        >
          <button
            type="button"
            onClick={() => handleTriggerClick("save")}
            aria-expanded={openMenu === "save"}
            aria-label="Save & Get Quotes"
            className="w-10 h-10 flex items-center justify-center rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white shadow-sm transition active:scale-95"
          >
            <Save className="w-4 h-4" />
          </button>

          <div className={flyoutClass("save", true)} aria-hidden={openMenu !== "save"}>
              <div className="w-48 max-w-[calc(100vw-5.5rem)] max-h-[min(360px,calc(100dvh-2rem))] overflow-y-auto bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl p-1.5 space-y-0.5 text-xs text-slate-700">
                <div className="px-3 py-1 text-[10px] font-bold text-slate-600 uppercase">Export &amp; Pricing</div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenSaveModal();
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-emerald-700 hover:bg-emerald-50 transition text-left font-semibold"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save &amp; Share</span>
                </button>
                {onOpenQrArModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenQrArModal();
                      setOpenMenu(null);
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-cyan-700 hover:bg-cyan-50 transition text-left font-semibold"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>AR QR &amp; 3D Export</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer(activeDrawer === "quotes" ? null : "quotes");
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition text-left font-medium"
                >
                  <Tag className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Get Quotes</span>
                </button>
              </div>
          </div>
        </div>

        <div className="w-6 h-px bg-slate-200 my-0.5" />

        {/* 7. Currency & Region Switcher */}
        <div
          className="relative"
          onPointerEnter={(e) => {
            if (!isCurrencyOpen) handleMenuPointerEnter("currency", e);
          }}
          onPointerLeave={(e) => handleMenuPointerLeave("currency", e)}
        >
          <CurrencySwitcher
            variant="rail"
            onOpenChange={(isOpen) => {
              setIsCurrencyOpen(isOpen);
              if (isOpen) setOpenMenu(null);
            }}
          />
          {!isCurrencyOpen && (
            <div className={flyoutClass("currency")} aria-hidden={openMenu !== "currency"}>
              <div className="whitespace-nowrap bg-white/95 backdrop-blur-xl border border-slate-200 rounded-xl shadow-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 pointer-events-none">
                Currency ({currency}) — Click to switch
              </div>
            </div>
          )}
        </div>

        {/* 8. 3D Controls & Shortcuts */}
        <div
          className="relative"
          onPointerEnter={(e) => handleMenuPointerEnter("controls", e)}
          onPointerLeave={(e) => handleMenuPointerLeave("controls", e)}
        >
          <StudioHelpOverlay
            variant="rail"
            onBeforeOpen={() => setOpenMenu(null)}
          />
          <div className={flyoutClass("controls", true)} aria-hidden={openMenu !== "controls"}>
            <div className="whitespace-nowrap bg-white/95 backdrop-blur-xl border border-slate-200 rounded-xl shadow-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 pointer-events-none">
              3D Controls &amp; Shortcuts
            </div>
          </div>
        </div>

        <div className="w-6 h-px bg-slate-200 my-0.5" />

        {/* 9. Profile Picture Avatar */}
        <div
          className="relative"
          onPointerEnter={(e) => handleMenuPointerEnter("profile", e)}
          onPointerLeave={(e) => handleMenuPointerLeave("profile", e)}
        >
          <button
            type="button"
            onClick={() => handleTriggerClick("profile")}
            aria-expanded={openMenu === "profile"}
            aria-label="Account Profile"
            className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-slate-100 transition"
          >
            {authUser?.image ? (
              <img title={authUser.name || "Profile"} loading="eager"
                src={authUser.image}
                alt={authUser.name || "Profile"}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-emerald-400 shadow-sm"
              />
            ) : authUser ? (
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-emerald-600 to-cyan-600 text-white text-[11px] font-black flex items-center justify-center shadow-sm">
                {initials || "U"}
              </div>
            ) : (
              <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center">
                <UserIcon className="w-4 h-4" />
              </div>
            )}
          </button>

          <div className={flyoutClass("profile", true)} aria-hidden={openMenu !== "profile"}>
              <div className="w-56 max-w-[calc(100vw-5.5rem)] max-h-[min(420px,calc(100dvh-2rem))] overflow-y-auto bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl p-1.5 space-y-0.5 text-xs text-slate-700">
                {authUser ? (
                  <>
                    <div className="px-3 py-2 flex items-center gap-2.5 border-b border-slate-200 mb-1">
                      {authUser.image ? (
                        <img title={authUser.name || "Profile"} loading="eager"
                          src={authUser.image}
                          alt={authUser.name || "Profile"}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-emerald-300 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-600 to-cyan-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                          {initials || "U"}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{authUser.name || authUser.email}</div>
                        <div className="text-[10px] font-mono text-emerald-700">{authUser.role}</div>
                      </div>
                    </div>
                    <a title="Open My Profile & Saved Designs"
                      href="/profile"
                      onClick={() => setOpenMenu(null)}
                      className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-emerald-700 hover:bg-emerald-50 transition font-semibold"
                    >
                      <UserIcon className="w-3.5 h-3.5" />
                      <span>My Profile</span>
                    </a>
                    <a title="Open Maker / Vendor Portal"
                      href="/vendor"
                      onClick={() => setOpenMenu(null)}
                      className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition"
                    >
                      <Building2 className="w-3.5 h-3.5 text-amber-600" />
                      <span>Maker / Vendor Portal</span>
                    </a>
                    {authUser.role === "ADMIN" && (
                      <a title="Open Admin Console"
                        href="/admin"
                        onClick={() => setOpenMenu(null)}
                        className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-cyan-700 hover:bg-slate-100 transition"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Admin Console</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        signOut({ callbackUrl: "/" });
                      }}
                      className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 transition text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </>
                ) : (
                  <>
                    <a title="Open My Profile & Saved Designs"
                      href="/profile"
                      onClick={() => setOpenMenu(null)}
                      className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-emerald-700 hover:bg-emerald-50 transition font-semibold"
                    >
                      <UserIcon className="w-3.5 h-3.5" />
                      <span>My Profile</span>
                    </a>
                    <a title="Open Maker / Vendor Portal"
                      href="/vendor"
                      onClick={() => setOpenMenu(null)}
                      className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl hover:bg-slate-100 transition"
                    >
                      <Building2 className="w-3.5 h-3.5 text-amber-600" />
                      <span>Maker / Vendor Portal</span>
                    </a>
                    <a title="Sign In or Register"
                      href="/auth/signin"
                      onClick={() => setOpenMenu(null)}
                      className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-emerald-700 hover:bg-emerald-50 transition font-semibold"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Sign In / Register</span>
                    </a>
                  </>
                )}
              </div>
          </div>
        </div>
      </aside>
    </>
  );
};
