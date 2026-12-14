import type { QuantityDiscountRule } from "@/lib/quantity-discounts";

export type StoreOffer = Omit<QuantityDiscountRule, "productIds"> & {
  description?: string | null;
  badgeText?: string | null;
  startsAt?: string | Date | null;
  endsAt?: string | Date | null;
  products: { productId: string }[];
  productIds?: string[];
};

export function toQuantityDiscountRules(offers: StoreOffer[]): QuantityDiscountRule[] {
  return offers.map((offer) => ({
    ...offer,
    productIds: offer.productIds ?? offer.products.map((item) => item.productId),
  }));
}

export type ProductOfferSummary = {
  offer: StoreOffer;
  isIndividual: boolean;
  originalUnitPrice: number;
  discountedUnitPrice: number;
  savingsPerUnit: number;
  discountPercent: number | null;
  badgeLabel: string;
  detailLabel: string;
};

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function formatOfferBadge(offer: Pick<QuantityDiscountRule, "minQuantity" | "type" | "value" | "badgeText">, basePrice?: number): string {
  if (offer.badgeText?.trim()) return offer.badgeText.trim();
  if (offer.minQuantity === 2 && offer.type === "PERCENT" && offer.value === 50) {
    return "2x1";
  }
  if (offer.type === "PERCENT") {
    const pct = Math.round(offer.value);
    return offer.minQuantity === 1 ? `${pct}% OFF` : `${offer.minQuantity}u · ${pct}% OFF`;
  }
  if (offer.type === "AMOUNT") {
    const amt = Math.round(offer.value).toLocaleString("es-AR");
    return offer.minQuantity === 1 ? `-$${amt}` : `${offer.minQuantity}u · -$${amt}`;
  }
  if (offer.type === "FINAL_PRICE") {
    if (offer.minQuantity === 1 && basePrice && basePrice > offer.value) {
      const pct = Math.round(((basePrice - offer.value) / basePrice) * 100);
      return pct >= 5 ? `${pct}% OFF` : "OFERTA";
    }
    return offer.minQuantity === 1
      ? `$${Math.round(offer.value).toLocaleString("es-AR")}`
      : `${offer.minQuantity}x $${Math.round(offer.value).toLocaleString("es-AR")}`;
  }
  return "PROMO";
}

function calculateIndividualUnitDiscount(basePrice: number, offer: Pick<QuantityDiscountRule, "minQuantity" | "type" | "value">): number {
  if (basePrice <= 0 || offer.minQuantity !== 1 || offer.value <= 0) return 0;
  if (offer.type === "PERCENT") {
    return roundMoney(basePrice * (Math.min(100, offer.value) / 100));
  }
  if (offer.type === "FINAL_PRICE") {
    return roundMoney(Math.max(0, basePrice - offer.value));
  }
  if (offer.type === "AMOUNT") {
    return roundMoney(Math.min(basePrice, offer.value));
  }
  return 0;
}

function calculateBundleUnitSavings(basePrice: number, offer: Pick<QuantityDiscountRule, "minQuantity" | "type" | "value">): number {
  if (basePrice <= 0 || offer.minQuantity < 1 || offer.value <= 0) return 0;
  const bundleBase = basePrice * offer.minQuantity;
  if (offer.type === "PERCENT") {
    return roundMoney((bundleBase * (Math.min(100, offer.value) / 100)) / offer.minQuantity);
  }
  if (offer.type === "FINAL_PRICE") {
    return roundMoney(Math.max(0, bundleBase - offer.value) / offer.minQuantity);
  }
  if (offer.type === "AMOUNT") {
    return roundMoney(Math.min(bundleBase, offer.value) / offer.minQuantity);
  }
  return 0;
}

export function getProductOfferSummary(
  productId: string,
  basePrice: number,
  offers: StoreOffer[],
): ProductOfferSummary | null {
  if (!offers.length || basePrice <= 0) return null;

  const matching = offers.filter((offer) =>
    offer.products.some((product) => product.productId === productId),
  );
  if (!matching.length) return null;

  // Prefer active individual offers (minQuantity === 1) with actual savings,
  // otherwise pick the best quantity promo for display.
  const individualCandidates = matching
    .filter((offer) => offer.minQuantity === 1)
    .map((offer) => ({
      offer,
      savings: calculateIndividualUnitDiscount(basePrice, offer),
    }))
    .filter((entry) => entry.savings > 0)
    .sort((a, b) => {
      if (b.savings !== a.savings) return b.savings - a.savings;
      return (b.offer.priority ?? 0) - (a.offer.priority ?? 0);
    });

  if (individualCandidates.length > 0) {
    const best = individualCandidates[0];
    const discountedUnitPrice = roundMoney(Math.max(0, basePrice - best.savings));
    const discountPercent = Math.round((best.savings / basePrice) * 100);
    return {
      offer: best.offer,
      isIndividual: true,
      originalUnitPrice: basePrice,
      discountedUnitPrice,
      savingsPerUnit: best.savings,
      discountPercent: discountPercent > 0 ? discountPercent : null,
      badgeLabel: formatOfferBadge(best.offer, basePrice),
      detailLabel: `Ahorrás $${Math.round(best.savings).toLocaleString("es-AR")} por unidad`,
    };
  }

  const bundleCandidates = matching
    .filter((offer) => offer.minQuantity >= 2)
    .map((offer) => ({
      offer,
      savings: calculateBundleUnitSavings(basePrice, offer),
    }))
    .filter((entry) => entry.savings > 0)
    .sort((a, b) => {
      if (b.savings !== a.savings) return b.savings - a.savings;
      return (b.offer.priority ?? 0) - (a.offer.priority ?? 0);
    });

  if (bundleCandidates.length === 0) return null;
  const bestBundle = bundleCandidates[0];
  const o = bestBundle.offer;
  const detailLabel =
    o.type === "PERCENT"
      ? `Llevando ${o.minQuantity} u. tenés ${Math.round(o.value)}% OFF`
      : o.type === "FINAL_PRICE"
        ? `Llevando ${o.minQuantity} u. pagás $${Math.round(o.value).toLocaleString("es-AR")}`
        : `Llevando ${o.minQuantity} u. ahorrás $${Math.round(o.value).toLocaleString("es-AR")}`;

  return {
    offer: o,
    isIndividual: false,
    originalUnitPrice: basePrice,
    discountedUnitPrice: basePrice,
    savingsPerUnit: bestBundle.savings,
    discountPercent: o.type === "PERCENT" ? Math.round(o.value) : null,
    badgeLabel: formatOfferBadge(o, basePrice),
    detailLabel,
  };
}
