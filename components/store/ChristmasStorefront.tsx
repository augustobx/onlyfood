"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronRight,
  Flame,
  Gift,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Snowflake,
  Sparkles,
  Star,
  TreePine,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { useCartStore } from "@/lib/store";
import { getProductOfferSummary, type StoreOffer } from "@/lib/offer-presentation";
import { useQuantityDiscountPreview } from "@/lib/use-quantity-discount";
import { getProductBadgeLabel, isDailyProduct } from "@/lib/weekly-menu";
import { ProductCustomizerModal } from "./ProductCustomizerModal";
import { PromoShowcase } from "./PromoShowcase";
import {
  ChristmasElf,
  ChristmasForestSilhouette,
  ChristmasHangingBaubles,
  ChristmasHollyCorner,
  ChristmasReindeer,
  ChristmasSnowCap,
  ChristmasSnowCanvas,
  ChristmasStringLights,
  SantaHatBadge,
  SantaSleighFlyover,
  triggerChristmasConfetti,
  triggerChristmasSparkleFromEvent,
} from "./ChristmasDecorations";

export type ChristmasMode = "light" | "dark";

interface ChristmasStorefrontProps {
  mode: ChristmasMode;
  categories: any[];
  combos: any[];
  config: any;
  loggedClient: any | null;
  currentPoints: number;
  onOpenAuth: () => void;
  onOpenPointsModal: () => void;
  loyaltyEnabled: boolean;
  offers?: StoreOffer[];
}

function getBaseAvailableQuantity(product: any): number {
  const required = new Map<string, { amount: number; stock: number }>();
  const add = (usage: any, multiplier: number) => {
    const current = required.get(usage.ingredientId);
    required.set(usage.ingredientId, {
      amount: (current?.amount ?? 0) + usage.quantity * multiplier,
      stock: Number(usage.ingredient?.stock ?? 0),
    });
  };

  if (product.isCombo) {
    for (const comboItem of product.comboItemsConfig ?? []) {
      for (const usage of comboItem.product?.ingredients ?? []) {
        add(usage, comboItem.quantity);
      }
    }
  } else {
    for (const usage of product.ingredients ?? []) {
      add(usage, 1);
    }
  }

  if (required.size === 0) return 50;
  return Math.max(
    0,
    Math.min(
      50,
      ...[...required.values()].map((entry) =>
        Math.floor((entry.stock + 0.0001) / entry.amount)
      )
    )
  );
}

function getChristmasPalette(mode: ChristmasMode) {
  if (mode === "dark") {
    return {
      shell: "bg-[#07130f] text-[#faf6ec] selection:bg-red-700 selection:text-white",
      nav: "bg-[#07130f]/92 border-b border-amber-400/20",
      navTitle: "text-[#faf6ec]",
      logoFrame: "border-amber-400/40 bg-gradient-to-br from-red-800 to-emerald-950 text-amber-200",
      openText: "text-emerald-300",
      openDot: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
      closedText: "text-rose-400",
      closedDot: "bg-rose-500",
      vipLogged: "border-amber-400/45 bg-gradient-to-r from-[#231014] to-[#0f2920] text-amber-200 shadow-lg shadow-black/40",
      vipGuest: "border-amber-400/35 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20",
      vipCount: "bg-amber-400/20 text-amber-200 border-amber-400/35",
      profileBtn: "border-amber-400/20 bg-white/[0.05] text-amber-100 hover:bg-white/[0.1]",
      cartBtn: "bg-gradient-to-r from-red-700 via-rose-700 to-red-600 text-white border border-amber-300/35 shadow-lg shadow-red-950/60",
      cartBadge: "bg-amber-300 text-[#0f2920]",
      heroWrap: "border-b border-amber-400/20 bg-[radial-gradient(ellipse_at_top_right,rgba(185,28,28,0.28),transparent_48%),radial-gradient(ellipse_at_bottom_left,rgba(245,158,11,0.12),transparent_45%),linear-gradient(175deg,#0c221a_0%,#07130f_100%)]",
      snowClass: "christmas-snow-layer",
      heroPill: "border-amber-400/35 bg-amber-400/10 text-amber-200",
      heroHeading: "text-[#faf6ec]",
      heroAccent: "text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-300 to-rose-300",
      heroSub: "text-emerald-100/75",
      searchInput: "border-amber-400/25 bg-[#0d2019] text-white placeholder:text-emerald-200/45 focus:border-amber-400/60",
      searchIcon: "text-amber-300/70",
      searchClear: "text-emerald-200/70 hover:text-white",
      vipCard: "border-amber-400/25 bg-gradient-to-r from-[#0e241c] via-[#1b1218] to-[#0e241c] text-white hover:border-amber-300/50",
      vipCardIcon: "bg-gradient-to-br from-red-700 to-amber-500 text-white",
      vipCardSub: "text-amber-200/80",
      vipCardCta: "bg-amber-400/15 border-amber-300/35 text-amber-200",
      railWrap: "bg-[#07130f]/94 border-b border-amber-400/15",
      pillActive: "bg-gradient-to-r from-red-700 to-amber-600 text-white border border-amber-300/45 shadow-md shadow-red-950/50",
      pillComboActive: "bg-gradient-to-r from-amber-500 to-red-700 text-white border border-amber-200/50 shadow-md",
      pillIdle: "border border-emerald-200/15 bg-[#0d2019] text-emerald-100/80 hover:border-amber-400/35 hover:text-white",
      pillComboIdle: "border border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20",
      sectionBorder: "border-amber-400/15",
      sectionTitle: "text-[#faf6ec]",
      sectionSub: "text-emerald-200/65",
      sectionCount: "text-amber-200 bg-amber-500/10 border-amber-400/25",
      card: "border-emerald-200/10 bg-[#0d2019] hover:border-amber-400/40 hover:bg-[#10271f] text-[#faf6ec] shadow-lg shadow-black/35",
      cardPromo: "promo-card-glow border-amber-400/50 bg-gradient-to-b from-[#172821] to-[#1d1417] text-[#faf6ec]",
      comboCard: "border-amber-400/30 bg-gradient-to-br from-[#0f261d] via-[#13221c] to-[#1d1215] hover:border-amber-300/60 text-[#faf6ec] shadow-xl shadow-black/40",
      imgWrap: "bg-[#081611]",
      imgOverlay: "from-[#0d2019]",
      cardDesc: "text-emerald-100/65",
      cardDivider: "border-white/[0.08]",
      priceOld: "text-emerald-200/45",
      priceNew: "text-amber-300",
      addBtn: "bg-gradient-to-r from-red-700 to-amber-600 text-white shadow-md shadow-red-950/50",
      emptyBox: "border-emerald-200/15 bg-[#0d2019] text-emerald-100/80",
      floatCart: "bg-gradient-to-r from-red-700 via-rose-700 to-amber-600 text-white border border-amber-300/45 shadow-2xl shadow-black/70",
      floatCartBadge: "bg-black/35 text-amber-200 border-white/20",
      floatCartCta: "bg-white text-red-900",
    };
  }

  return {
    shell: "bg-[#fbf6ee] text-[#173327] selection:bg-red-700 selection:text-white",
    nav: "bg-[#fbf6ee]/94 border-b border-amber-900/12",
    navTitle: "text-[#173327]",
    logoFrame: "border-amber-700/25 bg-gradient-to-br from-red-700 to-emerald-900 text-amber-100",
    openText: "text-emerald-800",
    openDot: "bg-emerald-600",
    closedText: "text-rose-700",
    closedDot: "bg-rose-600",
    vipLogged: "border-amber-700/25 bg-white text-[#173327] shadow-sm",
    vipGuest: "border-red-700/25 bg-red-50 text-red-800 hover:bg-red-100",
    vipCount: "bg-amber-100 text-amber-900 border-amber-300",
    profileBtn: "border-emerald-900/15 bg-white text-[#173327] hover:bg-emerald-50",
    cartBtn: "bg-gradient-to-r from-[#14532d] to-[#0f3d21] text-white border border-amber-400/40 shadow-md shadow-emerald-950/20",
    cartBadge: "bg-amber-300 text-[#173327]",
    heroWrap: "border-b border-amber-900/12 bg-[radial-gradient(ellipse_at_top_right,rgba(185,28,28,0.11),transparent_48%),radial-gradient(ellipse_at_bottom_left,rgba(20,83,45,0.10),transparent_48%),linear-gradient(175deg,#fffaf2_0%,#f7efe2_100%)]",
    snowClass: "christmas-snow-layer christmas-snow-soft",
    heroPill: "border-red-700/25 bg-red-50 text-red-800",
    heroHeading: "text-[#143326]",
    heroAccent: "text-transparent bg-clip-text bg-gradient-to-r from-red-700 via-rose-700 to-amber-700",
    heroSub: "text-[#425e51]",
    searchInput: "border-emerald-900/15 bg-white text-[#173327] placeholder:text-[#6f857b] shadow-sm focus:border-red-700/50",
    searchIcon: "text-[#587467]",
    searchClear: "text-[#587467] hover:text-[#173327]",
    vipCard: "border-amber-700/20 bg-gradient-to-r from-white via-[#fff8ec] to-[#fef2f2] text-[#173327] shadow-sm hover:border-red-700/35",
    vipCardIcon: "bg-gradient-to-br from-[#14532d] to-[#b91c1c] text-amber-100",
    vipCardSub: "text-[#587467]",
    vipCardCta: "bg-red-700 border-red-800 text-white",
    railWrap: "bg-[#fbf6ee]/95 border-b border-amber-900/10",
    pillActive: "bg-[#14532d] text-amber-50 border border-emerald-950 shadow-md shadow-emerald-950/15",
    pillComboActive: "bg-gradient-to-r from-red-700 to-amber-600 text-white border border-red-800 shadow-md",
    pillIdle: "border border-emerald-900/15 bg-white text-[#2f4f41] hover:border-red-700/35 hover:text-red-800",
    pillComboIdle: "border border-red-700/25 bg-red-50 text-red-800 hover:bg-red-100",
    sectionBorder: "border-emerald-900/12",
    sectionTitle: "text-[#143326]",
    sectionSub: "text-[#587467]",
    sectionCount: "text-[#14532d] bg-emerald-900/8 border-emerald-900/15",
    card: "border-emerald-900/12 bg-white hover:border-amber-700/40 hover:shadow-md text-[#173327] shadow-xs",
    cardPromo: "promo-card-glow border-red-600/35 bg-gradient-to-b from-white to-[#fff5f5] text-[#173327] shadow-sm",
    comboCard: "border-amber-700/30 bg-gradient-to-br from-white via-[#fffaf2] to-[#fef2f2] hover:border-red-700/45 text-[#173327] shadow-sm",
    imgWrap: "bg-[#f3ebe0]",
    imgOverlay: "from-black/25",
    cardDesc: "text-[#587467]",
    cardDivider: "border-emerald-900/10",
    priceOld: "text-[#8ca096]",
    priceNew: "text-red-700",
    addBtn: "bg-gradient-to-r from-red-700 to-rose-700 text-white shadow-sm",
    emptyBox: "border-emerald-900/15 bg-white text-[#425e51]",
    floatCart: "bg-gradient-to-r from-[#14532d] via-[#166534] to-[#0f3d21] text-white border border-amber-300/45 shadow-2xl shadow-emerald-950/35",
    floatCartBadge: "bg-amber-300 text-[#143326] border-amber-200",
    floatCartCta: "bg-amber-300 text-[#143326]",
  };
}

export function ChristmasStorefront({
  mode,
  categories,
  combos,
  config,
  loggedClient,
  currentPoints,
  onOpenAuth,
  onOpenPointsModal,
  loyaltyEnabled,
  offers = [],
}: ChristmasStorefrontProps) {
  const { items, getTotal } = useCartStore();
  const quantityDiscount = useQuantityDiscountPreview(items);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);

  const p = getChristmasPalette(mode);
  const themeId = mode === "dark" ? "NAVIDAD_OSCURO" : "NAVIDAD_CLARO";
  const totalItemsCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const cartTotal = Math.max(0, getTotal() - (quantityDiscount?.amount || 0));

  const allProducts = useMemo(
    () => [
      ...combos.map((c) => ({ ...c, isCombo: true })),
      ...categories.flatMap((c) => c.products || []),
    ],
    [categories, combos]
  );

  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return null;
    return allProducts.filter(
      (prod) =>
        prod.name.toLowerCase().includes(term) ||
        (prod.description && prod.description.toLowerCase().includes(term))
    );
  }, [allProducts, searchTerm]);

  const handleSelectProduct = (prod: any, e?: { clientX?: number; clientY?: number }) => {
    if (getBaseAvailableQuantity(prod) < 1) {
      toast.error("Este producto está temporalmente agotado");
      return;
    }
    triggerChristmasSparkleFromEvent(e);
    setSelectedProduct(prod);
  };

  const appName = config?.appName || "Mesa Navideña";

  return (
    <div className={`min-h-[100dvh] font-sans pb-32 ${p.shell}`}>
      <ChristmasSnowCanvas variant={mode} />

      {/* ═══ TOP GARLAND LIGHTS & NAVBAR ═══ */}
      <nav className={`sticky top-0 z-50 w-full backdrop-blur-xl ${p.nav}`}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2.5 px-3.5 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 group">
            <span className="relative shrink-0">
              <SantaHatBadge className="absolute -top-3 left-1/2 -translate-x-[54%] w-9 h-auto -rotate-12 z-20" />
              {config?.logoUrl ? (
                <span className={`relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full christmas-globe-shell p-0.5 shadow-sm ${p.logoFrame}`}>
                  <img
                    src={config.logoUrl}
                    alt={appName}
                    className="h-full w-full rounded-full object-cover transition-transform group-hover:scale-105"
                  />
                </span>
              ) : (
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full christmas-globe-shell shadow-sm ${p.logoFrame}`}>
                  <TreePine className="h-5 w-5" />
                </span>
              )}
            </span>
            <div className="min-w-0">
              <span className={`block truncate text-sm sm:text-base font-black tracking-tight ${p.navTitle}`}>
                {appName}
              </span>
              <span className={`flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest ${config?.isStoreOpen !== false ? p.openText : p.closedText}`}>
                <span className={`inline-block h-1.5 w-1.5 rounded-full ${config?.isStoreOpen !== false ? p.openDot : p.closedDot}`} />
                {config?.isStoreOpen !== false ? "Edición Fiestas · Abierto" : "Cerrado"}
              </span>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {loggedClient ? (
              <button
                type="button"
                hidden={!loyaltyEnabled}
                onClick={onOpenPointsModal}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 sm:px-3 py-1.5 text-[11px] font-black transition-transform hover:scale-[1.03] ${p.vipLogged}`}
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline truncate max-w-[110px]">
                  {loggedClient.tier?.name || "Club Fiestas"}
                </span>
                <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-mono ${p.vipCount}`}>
                  {currentPoints} pts
                </span>
              </button>
            ) : loyaltyEnabled ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className={`hidden sm:flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold transition-colors ${p.vipGuest}`}
              >
                <Gift className="h-3.5 w-3.5" />
                <span>Club VIP</span>
              </button>
            ) : null}

            <Link
              href="/profile"
              aria-label="Mis pedidos"
              className={`grid h-9 w-9 place-items-center rounded-xl border transition-colors ${p.profileBtn}`}
            >
              <UserRound className="h-4 w-4" />
            </Link>

            <Link
              href="/cart"
              className={`christmas-btn-flash relative flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-black transition-all hover:brightness-110 active:scale-95 ${p.cartBtn}`}
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">Pedido</span>
              {totalItemsCount > 0 && (
                <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-black ${p.cartBadge}`}>
                  {totalItemsCount}
                </span>
              )}
            </Link>
          </div>
        </div>
        <ChristmasStringLights className="-mb-3" />
      </nav>

      {/* ═══ CHRISTMAS HERO ═══ */}
      <header className={`relative overflow-hidden py-10 sm:py-14 ${p.heroWrap}`}>
        <SantaSleighFlyover />
        <ChristmasForestSilhouette mode={mode} />
        <ChristmasHangingBaubles className="absolute top-0 right-4 sm:right-12 z-10 opacity-95" />
        <ChristmasReindeer className="hidden sm:block absolute bottom-3 right-28 w-20 h-20 opacity-95 christmas-peek-bob z-[4]" />
        <ChristmasElf className="hidden sm:block absolute bottom-3 right-6 w-20 h-20 opacity-95 christmas-peek-bob z-[4]" />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="mb-2 flex items-center gap-3">
                <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] sm:text-xs font-black uppercase tracking-[0.18em] ${p.heroPill}`}>
                  <Snowflake className="h-3.5 w-3.5" />
                  <span>Especial Navidad · Para compartir</span>
                </div>
                <ChristmasReindeer className="sm:hidden h-10 w-10 christmas-peek-bob" />
                <ChristmasElf className="sm:hidden h-10 w-10 christmas-peek-bob" />
              </div>
              <h1 className={`text-3xl sm:text-5xl font-black tracking-tight leading-[1.06] ${p.heroHeading}`}>
                {mode === "dark" ? (
                  <>
                    Noche de sabores,{" "}
                    <span className={p.heroAccent}>brillo en tu mesa.</span>
                  </>
                ) : (
                  <>
                    Mesa navideña,{" "}
                    <span className={p.heroAccent}>hecha con cariño.</span>
                  </>
                )}
              </h1>
              <p className={`mt-2.5 text-xs sm:text-sm max-w-xl leading-relaxed font-medium ${p.heroSub}`}>
                {loggedClient?.name
                  ? `¡Felices fiestas, ${loggedClient.name.split(" ")[0]}! Elegí tus platos, cajas y promos de temporada.`
                  : "Armá tu pedido navideño en segundos con tus favoritos de siempre y promos festivas."}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  triggerChristmasConfetti({
                    x: e.clientX > 0 ? e.clientX / window.innerWidth : 0.3,
                    y: e.clientY > 0 ? e.clientY / window.innerHeight : 0.35,
                  });
                  triggerChristmasSparkleFromEvent(e);
                }}
                className="christmas-btn-flash mt-3.5 inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-gradient-to-r from-red-700 via-rose-700 to-amber-600 px-4 py-2 text-xs font-black text-amber-100 shadow-lg transition-transform hover:scale-105 active:scale-95"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                <span>¡Tirá magia navideña!</span>
              </button>
            </div>

            {loyaltyEnabled && (
              <button
                type="button"
                onClick={loggedClient ? onOpenPointsModal : onOpenAuth}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-all self-start md:self-auto ${p.vipCard}`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${p.vipCardIcon}`}>
                  <Gift className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <span className={`block text-[10px] font-black uppercase tracking-wider ${p.vipCardSub}`}>
                    {loggedClient ? `${loggedClient.tier?.name || "Club VIP"} · ${currentPoints} pts` : "Beneficios de Fiestas"}
                  </span>
                  <span className="block text-xs font-black">
                    {loggedClient ? "Ver regalos y canjes" : "Sumate y ganá puntos"}
                  </span>
                </div>
                <span className={`rounded-xl border px-2.5 py-1 text-[10px] font-black shrink-0 ${p.vipCardCta}`}>
                  Abrir <ChevronRight className="inline h-3 w-3" />
                </span>
              </button>
            )}
          </div>

          {config?.globalDiscount > 0 && (
            <div className="rounded-2xl border border-amber-300/40 bg-gradient-to-r from-red-700 via-rose-700 to-amber-600 px-4 py-3 text-white shadow-lg flex items-center justify-center gap-2 text-center">
              <Sparkles className="h-5 w-5 text-amber-200 shrink-0" />
              <span className="text-sm sm:text-base font-black tracking-tight">
                Regalo Navideño: ¡{config.globalDiscount}% OFF en toda la tienda!
              </span>
            </div>
          )}

          {/* Buscador */}
          <div className="relative max-w-lg">
            <Search className={`absolute left-3.5 top-3.5 h-4 w-4 ${p.searchIcon}`} />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar platos, combos o cosas ricas..."
              className={`h-11 rounded-xl border pl-10 pr-16 text-xs sm:text-sm font-medium ${p.searchInput}`}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className={`absolute right-3 top-3 text-xs font-bold ${p.searchClear}`}
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ═══ CATEGORY RAIL ═══ */}
      <div className={`sticky top-[68px] z-40 backdrop-blur-md py-3 ${p.railWrap}`}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={(e) => {
                triggerChristmasSparkleFromEvent(e);
                setSelectedCategory("all");
              }}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-black transition-all active:scale-95 ${
                selectedCategory === "all" ? `christmas-btn-flash ${p.pillActive}` : p.pillIdle
              }`}
            >
              🎄 Todo el Menú
            </button>

            {combos.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  triggerChristmasSparkleFromEvent(e);
                  setSelectedCategory("combos");
                }}
                className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-black transition-all active:scale-95 ${
                  selectedCategory === "combos" ? `christmas-btn-flash ${p.pillComboActive}` : p.pillComboIdle
                }`}
              >
                🎁 Combos & Cajas
              </button>
            )}

            {categories
              .filter((c) => (c.products?.length || 0) > 0)
              .map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={(e) => {
                    triggerChristmasSparkleFromEvent(e);
                    setSelectedCategory(cat.id);
                  }}
                  className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-all active:scale-95 ${
                    selectedCategory === cat.id ? `christmas-btn-flash ${p.pillActive}` : p.pillIdle
                  }`}
                >
                  {cat.name}
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* ═══ MENU CONTENT ═══ */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 mt-6 space-y-10">
        {filteredProducts === null && offers.length > 0 && (
          <PromoShowcase
            offers={offers}
            allProducts={allProducts}
            theme={themeId}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {filteredProducts !== null ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className={`text-lg font-black ${p.sectionTitle}`}>
                Resultados de búsqueda
                <span className={`ml-2 text-xs font-semibold ${p.sectionSub}`}>
                  ({filteredProducts.length})
                </span>
              </h2>
            </div>

            {filteredProducts.length === 0 ? (
              <div className={`rounded-2xl border p-10 text-center ${p.emptyBox}`}>
                <Snowflake className="mx-auto mb-2 h-8 w-8 opacity-40" />
                <p className="text-sm font-bold">No encontramos productos con ese nombre.</p>
                <p className="mt-1 text-xs opacity-75">Probá buscando otro plato o mirá nuestras categorías.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {filteredProducts.map((prod) => (
                  <ChristmasProductCard
                    key={prod.id}
                    product={prod}
                    palette={p}
                    isCombo={Boolean(prod.isCombo)}
                    loyaltyEnabled={loyaltyEnabled}
                    offers={offers}
                    onSelect={(e) => handleSelectProduct(prod, e)}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-10">
            {(selectedCategory === "all" || selectedCategory === "combos") && combos.length > 0 && (
              <section className="space-y-4">
                <div className={`flex items-end justify-between border-b pb-2.5 ${p.sectionBorder}`}>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-600 dark:text-amber-300">
                      Especiales para la mesa
                    </span>
                    <h2 className={`text-xl sm:text-2xl font-black tracking-tight ${p.sectionTitle}`}>
                      🎁 Cajas & Combos Navideños
                    </h2>
                  </div>
                  <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${p.sectionCount}`}>
                    {combos.length} opciones
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {combos.map((combo) => (
                    <ChristmasComboCard
                      key={combo.id}
                      combo={combo}
                      palette={p}
                      loyaltyEnabled={loyaltyEnabled}
                      offers={offers}
                      onSelect={(e) => handleSelectProduct({ ...combo, isCombo: true }, e)}
                    />
                  ))}
                </div>
              </section>
            )}

            {categories
              .filter((c) => (selectedCategory === "all" || selectedCategory === c.id) && (c.products?.length || 0) > 0)
              .map((cat) => (
                <section key={cat.id} className="space-y-4">
                  <div className={`flex items-center justify-between border-b pb-2.5 ${p.sectionBorder}`}>
                    <div>
                      <h2 className={`text-lg sm:text-xl font-black tracking-tight ${p.sectionTitle}`}>
                        {cat.name}
                      </h2>
                      {cat.description && (
                        <p className={`text-xs mt-0.5 ${p.sectionSub}`}>{cat.description}</p>
                      )}
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${p.sectionCount}`}>
                      {cat.products.length} productos
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {cat.products.map((prod: any) => (
                      <ChristmasProductCard
                        key={prod.id}
                        product={prod}
                        palette={p}
                        loyaltyEnabled={loyaltyEnabled}
                        offers={offers}
                        onSelect={(e) => handleSelectProduct(prod, e)}
                      />
                    ))}
                  </div>
                </section>
              ))}
          </div>
        )}
      </main>

      {/* ═══ FLOATING CART (TABLET & DESKTOP) ═══ */}
      {totalItemsCount > 0 && (
        <div className="hidden sm:block fixed bottom-5 right-6 z-40 animate-in fade-in slide-in-from-bottom-3 duration-300">
          <Link
            href="/cart"
            className={`christmas-btn-flash flex items-center justify-between gap-4 rounded-2xl p-3.5 transition-all hover:brightness-110 active:scale-[0.98] ${p.floatCart}`}
          >
            <div className="flex items-center gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl border font-black text-sm ${p.floatCartBadge}`}>
                {totalItemsCount}
              </div>
              <div>
                <span className="block text-[10px] font-black uppercase tracking-wider opacity-85">
                  Tu pedido festivo
                </span>
                <span className="block text-base font-black">
                  ${cartTotal.toLocaleString("es-AR")}
                </span>
              </div>
            </div>
            <div className={`flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-black shadow-sm ${p.floatCartCta}`}>
              <span>Ver carrito</span>
              <ChevronRight className="h-4 w-4" />
            </div>
          </Link>
        </div>
      )}

      {/* ═══ CUSTOMIZER MODAL ═══ */}
      <ProductCustomizerModal
        product={selectedProduct}
        isOpen={Boolean(selectedProduct)}
        onClose={() => setSelectedProduct(null)}
        categoryProducts={
          selectedProduct
            ? categories.find((c) => c.id === selectedProduct.categoryId)?.products || []
            : []
        }
        theme={themeId}
        loyaltyEnabled={loyaltyEnabled}
        offers={offers}
      />
    </div>
  );
}

type ChristmasPalette = ReturnType<typeof getChristmasPalette>;

function ChristmasProductCard({
  product,
  palette,
  isCombo = false,
  loyaltyEnabled,
  offers = [],
  onSelect,
}: {
  product: any;
  palette: ChristmasPalette;
  isCombo?: boolean;
  loyaltyEnabled: boolean;
  offers?: StoreOffer[];
  onSelect: (e: { clientX?: number; clientY?: number }) => void;
}) {
  const offerSummary = getProductOfferSummary(product.id, Number(product.basePrice || 0), offers);
  const isUnavailable = getBaseAvailableQuantity(product) < 1;

  return (
    <div
      onClick={(e) => onSelect(e)}
      className={`relative group cursor-pointer rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-visible active:scale-[0.98] ${
        offerSummary ? palette.cardPromo : palette.card
      } ${isUnavailable ? "opacity-75" : ""}`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden rounded-t-2xl z-10">
        <ChristmasSnowCap className="h-2.5 w-full opacity-90" />
      </div>

      {/* Fila superior de badges fuera del globo */}
      <div className="relative z-10 flex min-h-[26px] items-center justify-between gap-1 px-2.5 pt-3">
        {isUnavailable ? (
          <span className="rounded-md bg-red-900/90 px-2 py-0.5 text-[9px] font-black uppercase text-white shadow-sm">
            Agotado
          </span>
        ) : offerSummary ? (
          <span className="promo-badge-flash inline-flex items-center gap-0.5 rounded-md bg-gradient-to-r from-red-700 to-amber-500 px-1.5 py-0.5 text-[9px] font-black uppercase text-white shadow-md">
            <Flame className="h-2.5 w-2.5 fill-current" /> {offerSummary.badgeLabel}
          </span>
        ) : isCombo ? (
          <span className="rounded-md bg-emerald-800/90 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-100 shadow-sm">
            COMBO
          </span>
        ) : <span />}

        {loyaltyEnabled && product.points > 0 && (
          <span className="flex items-center gap-0.5 rounded-md border border-amber-400/50 bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-[#17261f] shadow-sm">
            <Star className="h-2 w-2 fill-current" /> +{product.points}
          </span>
        )}
      </div>

      {/* Globo circular de la imagen con gorrito calzado al arco */}
      <div className="relative mx-auto mt-3.5 mb-1 w-[78%] aspect-square">
        <SantaHatBadge className="absolute -top-4 left-1/2 -translate-x-[53%] w-[84%] h-auto -rotate-12 z-20" />
        <div className={`relative w-full h-full overflow-hidden christmas-globe-shell ${palette.imgWrap}`}>
          {product.imageUrl && product.showImage !== false ? (
            <Image
              src={product.imageUrl}
              alt={product.name}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-300"
              sizes="(max-width: 640px) 45vw, 260px"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <ShoppingBag className="h-8 w-8 opacity-25" />
            </div>
          )}
        </div>
        {product.availableDays && !isDailyProduct(product.availableDays) && (
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap">
            <span className="rounded-full bg-emerald-950/95 px-2 py-0.5 text-[8px] font-black text-amber-200 border border-amber-400/40 shadow-md">
              📅 {getProductBadgeLabel(product.availableDays)}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3 space-y-2">
        <div>
          <h3 className="font-bold text-xs sm:text-sm leading-snug line-clamp-2">
            {product.name}
          </h3>
          {product.description && (
            <p className={`text-[10.5px] line-clamp-2 mt-1 leading-relaxed ${palette.cardDesc}`}>
              {product.description}
            </p>
          )}
        </div>

        <div className={`pt-2 flex items-center justify-between border-t ${palette.cardDivider}`}>
          <div className="flex items-baseline gap-1.5">
            {offerSummary?.isIndividual && (
              <span className={`text-[11px] font-bold line-through ${palette.priceOld}`}>
                ${Number(product.basePrice).toLocaleString("es-AR")}
              </span>
            )}
            <span className={`font-black text-sm sm:text-base tracking-tight ${palette.priceNew}`}>
              ${(offerSummary?.isIndividual ? offerSummary.discountedUnitPrice : Number(product.basePrice)).toLocaleString("es-AR")}
            </span>
          </div>
          <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105 ${palette.addBtn}`}>
            <Plus className="h-4 w-4" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ChristmasComboCard({
  combo,
  palette,
  loyaltyEnabled,
  offers = [],
  onSelect,
}: {
  combo: any;
  palette: ChristmasPalette;
  loyaltyEnabled: boolean;
  offers?: StoreOffer[];
  onSelect: (e: { clientX?: number; clientY?: number }) => void;
}) {
  const offerSummary = getProductOfferSummary(combo.id, Number(combo.basePrice || 0), offers);
  const isUnavailable = getBaseAvailableQuantity(combo) < 1;

  return (
    <div
      onClick={(e) => onSelect(e)}
      className={`group cursor-pointer rounded-2xl border p-3.5 transition-all duration-200 flex flex-col justify-between relative overflow-visible active:scale-[0.98] ${palette.comboCard} ${offerSummary ? "promo-card-glow" : ""} ${isUnavailable ? "opacity-75" : ""}`}
    >
      <ChristmasHollyCorner className="absolute top-1.5 right-1.5 w-6 h-6 opacity-90" />
      <div className="flex gap-3 items-center">
        <div className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 mt-1">
          <SantaHatBadge className="absolute -top-4 left-1/2 -translate-x-[53%] w-[84%] h-auto -rotate-12 z-20" />
          <div className={`relative h-full w-full overflow-hidden christmas-globe-shell ${palette.imgWrap}`}>
            {combo.imageUrl && combo.showImage !== false ? (
              <Image
                src={combo.imageUrl}
                alt={combo.name}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-300"
                sizes="100px"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Gift className="h-7 w-7 text-amber-500/50" />
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-red-700 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-100">
              COMBO FIESTAS
            </span>
            {isUnavailable && (
              <span className="rounded bg-red-950 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                Agotado
              </span>
            )}
            {offerSummary && (
              <span className="promo-badge-flash rounded bg-gradient-to-r from-red-700 to-amber-500 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                {offerSummary.badgeLabel}
              </span>
            )}
            {loyaltyEnabled && combo.points > 0 && (
              <span className="rounded bg-amber-400/20 border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-black text-amber-600 dark:text-amber-300">
                +{combo.points} pts
              </span>
            )}
          </div>
          <h3 className="font-black text-sm sm:text-base truncate">
            {combo.name}
          </h3>
          {combo.description && (
            <p className={`text-[11px] line-clamp-2 mt-0.5 leading-snug ${palette.cardDesc}`}>
              {combo.description}
            </p>
          )}
        </div>
      </div>

      <div className={`mt-3 pt-2.5 flex items-center justify-between border-t ${palette.cardDivider}`}>
        <div>
          <span className={`block text-[10px] uppercase tracking-wider ${palette.cardDesc}`}>
            Total combo
          </span>
          <div className="flex items-baseline gap-1.5">
            {offerSummary?.isIndividual && (
              <span className={`text-xs font-bold line-through ${palette.priceOld}`}>
                ${Number(combo.basePrice).toLocaleString("es-AR")}
              </span>
            )}
            <span className={`font-black text-base ${palette.priceNew}`}>
              ${(offerSummary?.isIndividual ? offerSummary.discountedUnitPrice : Number(combo.basePrice)).toLocaleString("es-AR")}
            </span>
          </div>
        </div>
        <button
          type="button"
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black transition-all group-hover:brightness-110 ${palette.addBtn}`}
        >
          <span>Elegir</span>
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
