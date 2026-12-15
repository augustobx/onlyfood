"use client";

import Image from "next/image";
import { Flame, ShoppingBag, Sparkles, Tag, Zap } from "lucide-react";
import { formatOfferBadge, getProductOfferSummary, type StoreOffer } from "@/lib/offer-presentation";

type PromoShowcaseProps = {
  offers: StoreOffer[];
  allProducts: any[];
  theme?: string;
  onSelectProduct: (product: any) => void;
};

type PromoEntry = {
  key: string;
  offer: StoreOffer;
  product: any;
  extraProductsCount: number;
  isIndividual: boolean;
  badgeLabel: string;
  originalPrice: number;
  finalPrice: number;
  savingsText: string;
};

function buildPromoEntries(offers: StoreOffer[], allProducts: any[]): PromoEntry[] {
  const productById = new Map(allProducts.map((p) => [p.id, p]));
  const entries: PromoEntry[] = [];

  for (const offer of offers) {
    const matchedProducts = offer.products
      .map((item) => productById.get(item.productId))
      .filter(Boolean);
    if (matchedProducts.length === 0) continue;

    if (offer.minQuantity === 1) {
      // Individual offers: showcase up to 6 matching products directly so
      // customers can tap any item in promo and order immediately.
      for (const product of matchedProducts.slice(0, 6)) {
        const summary = getProductOfferSummary(product.id, Number(product.basePrice || 0), [offer]);
        if (!summary || summary.savingsPerUnit <= 0) continue;
        entries.push({
          key: `${offer.id}:${product.id}`,
          offer,
          product,
          extraProductsCount: 0,
          isIndividual: true,
          badgeLabel: summary.badgeLabel,
          originalPrice: summary.originalUnitPrice,
          finalPrice: summary.discountedUnitPrice,
          savingsText: `Ahorrás $${Math.round(summary.savingsPerUnit).toLocaleString("es-AR")}`,
        });
      }
    } else {
      const lead = matchedProducts[0];
      const base = Number(lead.basePrice || 0);
      const summary = getProductOfferSummary(lead.id, base, [offer]);
      if (!summary) continue;
      entries.push({
        key: `${offer.id}:${lead.id}`,
        offer,
        product: lead,
        extraProductsCount: Math.max(0, matchedProducts.length - 1),
        isIndividual: false,
        badgeLabel: formatOfferBadge(offer, base),
        originalPrice: base * offer.minQuantity,
        finalPrice:
          offer.type === "FINAL_PRICE"
            ? offer.value
            : offer.type === "PERCENT"
              ? Math.round(base * offer.minQuantity * (1 - offer.value / 100))
              : Math.max(0, base * offer.minQuantity - offer.value),
        savingsText: summary.detailLabel,
      });
    }
  }

  return entries;
}

function getShowcaseStyles(theme: string) {
  switch (theme) {
    case "URBAN_DARK":
    case "HALLOWEEN":
      return {
        wrap: "rounded-3xl border border-orange-500/30 bg-gradient-to-br from-orange-950/45 via-[#121622] to-rose-950/35 p-3.5 sm:p-5 shadow-xl",
        title: "text-white",
        subtitle: "text-orange-200/75",
        card: "border border-orange-400/25 bg-white/[0.06] hover:bg-white/[0.1] text-white",
        badge: "bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-md",
        priceOld: "text-slate-400",
        priceNew: "text-orange-300",
        cta: "text-orange-300",
      };
    case "NAVIDAD_OSCURO":
    case "NEXO_NAVIDAD":
      return {
        wrap: "rounded-3xl border border-amber-400/30 bg-gradient-to-br from-[#0e261d] via-[#13211b] to-[#261115] p-3.5 sm:p-5 shadow-xl shadow-black/40",
        title: "text-[#faf6ec]",
        subtitle: "text-amber-200/80",
        card: "border border-amber-400/25 bg-[#091813] hover:border-amber-300/55 text-[#faf6ec]",
        badge: "bg-gradient-to-r from-red-700 to-amber-500 text-white shadow-md",
        priceOld: "text-emerald-200/45",
        priceNew: "text-amber-300",
        cta: "text-amber-300",
      };
    case "NAVIDAD_CLARO":
      return {
        wrap: "rounded-3xl border border-amber-700/25 bg-gradient-to-br from-[#fffaf2] via-white to-[#fef2f2] p-3.5 sm:p-5 shadow-sm text-[#173327]",
        title: "text-[#143326]",
        subtitle: "text-[#587467]",
        card: "rounded-2xl border border-emerald-900/15 bg-white hover:border-red-700/40 text-[#173327] shadow-xs",
        badge: "bg-gradient-to-r from-red-700 to-amber-600 text-white shadow-sm",
        priceOld: "text-[#8ca096]",
        priceNew: "text-red-700",
        cta: "text-[#14532d]",
      };
    case "SUSHI_ZEN":
      return {
        wrap: "rounded-3xl border border-amber-500/30 bg-gradient-to-br from-rose-950/45 via-[#121722] to-amber-950/35 p-3.5 sm:p-5 shadow-xl",
        title: "text-white",
        subtitle: "text-amber-200/75",
        card: "border border-amber-500/25 bg-[#0e131d] hover:border-amber-400/50 text-white",
        badge: "bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-md",
        priceOld: "text-slate-500",
        priceNew: "text-amber-300",
        cta: "text-amber-300",
      };
    case "ARCADE_KITCHEN":
      return {
        wrap: "border-2 border-yellow-200 bg-[#15113b] p-3.5 sm:p-5 shadow-[6px_6px_0_#ec4899]",
        title: "text-yellow-200 uppercase",
        subtitle: "text-cyan-200/80 font-mono",
        card: "border-2 border-cyan-300 bg-[#090625] hover:border-yellow-200 text-white shadow-[4px_4px_0_#ec4899]",
        badge: "bg-fuchsia-600 border border-yellow-200 text-yellow-200",
        priceOld: "text-violet-300/60",
        priceNew: "text-yellow-200",
        cta: "text-cyan-300",
      };
    case "COMIC_FOOD_POP":
      return {
        wrap: "rounded-3xl border-[3px] border-[#17121f] bg-[#ffe45e] p-3.5 sm:p-5 shadow-[6px_6px_0_#17121f] text-[#17121f]",
        title: "text-[#17121f] uppercase",
        subtitle: "text-[#17121f]/80 font-bold",
        card: "rounded-2xl border-[2.5px] border-[#17121f] bg-white text-[#17121f] shadow-[4px_4px_0_#17121f]",
        badge: "border-2 border-[#17121f] bg-[#ff4d7d] text-white",
        priceOld: "text-slate-400",
        priceNew: "text-[#ff2d66]",
        cta: "text-[#17121f]",
      };
    case "CLEAN_BOUTIQUE":
    case "FRESH_MARKET":
      return {
        wrap: "rounded-3xl border border-amber-700/25 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-3.5 sm:p-5 shadow-sm text-stone-900",
        title: "text-stone-900 font-serif",
        subtitle: "text-amber-900/75",
        card: "rounded-2xl border border-stone-300/70 bg-white hover:border-amber-600/50 text-stone-900 shadow-xs",
        badge: "bg-stone-900 text-amber-200",
        priceOld: "text-stone-400",
        priceNew: "text-amber-800",
        cta: "text-amber-800",
      };
    case "RETRO_DINER":
      return {
        wrap: "rounded-3xl border-2 border-[#251a32] bg-[#fff6dc] p-3.5 sm:p-5 shadow-md text-[#251a32]",
        title: "text-[#251a32] uppercase",
        subtitle: "text-[#251a32]/75",
        card: "rounded-2xl border-2 border-[#251a32] bg-white text-[#251a32]",
        badge: "bg-[#e43d30] text-white",
        priceOld: "text-slate-400",
        priceNew: "text-[#e43d30]",
        cta: "text-[#e43d30]",
      };
    default:
      return {
        wrap: "rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-rose-50 p-3.5 sm:p-5 shadow-md text-slate-900",
        title: "text-slate-900",
        subtitle: "text-slate-600",
        card: "rounded-2xl border border-orange-200/80 bg-white hover:border-orange-400 text-slate-900 shadow-xs",
        badge: "bg-gradient-to-r from-orange-600 to-rose-600 text-white shadow-sm",
        priceOld: "text-slate-400",
        priceNew: "text-orange-600",
        cta: "text-orange-600",
      };
  }
}

export function PromoShowcase({ offers, allProducts, theme = "ORIGINAL", onSelectProduct }: PromoShowcaseProps) {
  const entries = buildPromoEntries(offers, allProducts);
  if (entries.length === 0) return null;
  const st = getShowcaseStyles(theme);

  return (
    <section aria-labelledby="pwa-promos-heading" className={`promo-card-glow ${st.wrap}`}>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className={`promo-badge-flash inline-flex h-9 w-9 items-center justify-center rounded-xl ${st.badge}`}>
            <Flame className="h-5 w-5" />
          </span>
          <div>
            <h2 id="pwa-promos-heading" className={`text-base sm:text-lg font-black tracking-tight leading-none ${st.title}`}>
              Promos y Ofertas
            </h2>
            <p className={`text-[11px] font-medium mt-0.5 ${st.subtitle}`}>
              Descuentos automáticos en tu carrito y al pagar
            </p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${st.badge}`}>
          <Sparkles className="h-3 w-3" /> {entries.length} {entries.length === 1 ? "activa" : "activas"}
        </span>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-1.5 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible">
        {entries.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => onSelectProduct(entry.product)}
            className={`promo-card-glow group snap-start min-w-[248px] sm:min-w-0 flex items-center gap-3 rounded-2xl p-3 text-left transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${st.card}`}
          >
            <div className="relative h-18 w-18 shrink-0 overflow-hidden rounded-xl bg-black/10">
              {entry.product.imageUrl && entry.product.showImage !== false ? (
                <Image
                  src={entry.product.imageUrl}
                  alt={entry.product.name}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  sizes="72px"
                />
              ) : (
                <div className="grid h-full w-full place-items-center">
                  <ShoppingBag className="h-6 w-6 opacity-35" />
                </div>
              )}
              <span className={`promo-badge-flash absolute left-1 top-1 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase ${st.badge}`}>
                {entry.badgeLabel}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wide opacity-80">
                <Tag className="h-3 w-3 shrink-0" />
                <span className="truncate">{entry.offer.name}</span>
              </div>
              <p className="line-clamp-1 text-sm font-black leading-tight">
                {entry.product.name}
                {entry.extraProductsCount > 0 ? ` +${entry.extraProductsCount} más` : ""}
              </p>
              <div className="flex items-baseline gap-2">
                {entry.originalPrice > entry.finalPrice && (
                  <span className={`text-xs font-bold line-through ${st.priceOld}`}>
                    ${Math.round(entry.originalPrice).toLocaleString("es-AR")}
                  </span>
                )}
                <span className={`text-base font-black ${st.priceNew}`}>
                  ${Math.round(entry.finalPrice).toLocaleString("es-AR")}
                </span>
              </div>
              <p className={`flex items-center gap-1 text-[10px] font-extrabold ${st.cta}`}>
                <Zap className="h-3 w-3 shrink-0 fill-current" />
                <span className="truncate">{entry.savingsText}</span>
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
