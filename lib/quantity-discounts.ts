export type QuantityDiscountType = "PERCENT" | "FINAL_PRICE" | "AMOUNT";

export type QuantityDiscountRule = {
  id: string;
  name: string;
  description?: string | null;
  badgeText?: string | null;
  minQuantity: number;
  type: QuantityDiscountType | string;
  value: number;
  priority?: number;
  productIds: string[];
};

export type DiscountableCartItem = {
  productId: string;
  quantity: number;
  unitPrice: number;
  basePrice?: number;
  isReward?: boolean;
};

export type AppliedQuantityDiscount = {
  ruleId: string;
  name: string;
  type: QuantityDiscountType;
  value: number;
  bundleSize: number;
  bundles: number;
  qualifyingUnits: number;
  amount: number;
  appliedRules?: AppliedQuantityDiscount[];
};

type UnitSlot = {
  slotIndex: number;
  productId: string;
  price: number;
};

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

function isValidRule(rule: QuantityDiscountRule): rule is QuantityDiscountRule & { type: QuantityDiscountType } {
  if (!Number.isInteger(rule.minQuantity) || rule.minQuantity < 1 || rule.value <= 0) return false;
  if (rule.type !== "PERCENT" && rule.type !== "FINAL_PRICE" && rule.type !== "AMOUNT") return false;
  if (rule.type === "PERCENT" && rule.value > 100) return false;
  return rule.productIds.length > 0;
}

function evaluateRuleOnSlots(
  rule: QuantityDiscountRule & { type: QuantityDiscountType },
  availableSlots: UnitSlot[],
): { applied: AppliedQuantityDiscount; consumedIndices: number[]; savingPerUnit: number } | null {
  const eligibleProducts = new Set(rule.productIds);
  const matching = availableSlots
    .filter((slot) => eligibleProducts.has(slot.productId) && slot.price >= 0)
    .sort((a, b) => a.price - b.price);

  const bundles = Math.floor(matching.length / rule.minQuantity);
  if (bundles < 1) return null;

  const qualifyingUnits = bundles * rule.minQuantity;
  const chosen = matching.slice(0, qualifyingUnits);
  const qualifyingSubtotal = chosen.reduce((sum, slot) => sum + slot.price, 0);

  let rawAmount = 0;
  if (rule.type === "PERCENT") {
    rawAmount = qualifyingSubtotal * (rule.value / 100);
  } else if (rule.type === "FINAL_PRICE") {
    rawAmount = qualifyingSubtotal - bundles * rule.value;
  } else {
    rawAmount = bundles * rule.value;
  }

  if (rawAmount <= 0 || qualifyingSubtotal <= 0) return null;
  const amount = roundMoney(Math.min(rawAmount, qualifyingSubtotal));
  if (amount <= 0) return null;

  return {
    applied: {
      ruleId: rule.id,
      name: rule.name,
      type: rule.type,
      value: rule.value,
      bundleSize: rule.minQuantity,
      bundles,
      qualifyingUnits,
      amount,
    },
    consumedIndices: chosen.map((slot) => slot.slotIndex),
    savingPerUnit: amount / qualifyingUnits,
  };
}

function solveGreedy(
  slots: UnitSlot[],
  rules: Array<QuantityDiscountRule & { type: QuantityDiscountType }>,
  mode: "TOTAL" | "PER_UNIT",
): { applied: AppliedQuantityDiscount[]; totalAmount: number; topPriority: number } {
  let remaining = slots;
  const usedRuleIds = new Set<string>();
  const applied: AppliedQuantityDiscount[] = [];
  let totalAmount = 0;
  let topPriority = Number.NEGATIVE_INFINITY;

  while (remaining.length > 0) {
    const candidates = rules
      .filter((rule) => !usedRuleIds.has(rule.id))
      .map((rule) => {
        const result = evaluateRuleOnSlots(rule, remaining);
        return result ? { rule, ...result } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    if (candidates.length === 0) break;

    candidates.sort((a, b) => {
      if (mode === "PER_UNIT") {
        if (Math.abs(b.savingPerUnit - a.savingPerUnit) > 0.001) return b.savingPerUnit - a.savingPerUnit;
        if (b.applied.amount !== a.applied.amount) return b.applied.amount - a.applied.amount;
      } else {
        if (b.applied.amount !== a.applied.amount) return b.applied.amount - a.applied.amount;
        if (Math.abs(b.savingPerUnit - a.savingPerUnit) > 0.001) return b.savingPerUnit - a.savingPerUnit;
      }
      return (b.rule.priority ?? 0) - (a.rule.priority ?? 0);
    });

    const winner = candidates[0];
    usedRuleIds.add(winner.rule.id);
    applied.push(winner.applied);
    totalAmount = roundMoney(totalAmount + winner.applied.amount);
    topPriority = Math.max(topPriority, winner.rule.priority ?? 0);

    const consumedSet = new Set(winner.consumedIndices);
    remaining = remaining.filter((slot) => !consumedSet.has(slot.slotIndex));
  }

  return { applied, totalAmount, topPriority };
}

/**
 * Calculates non-overlapping eligible promotions (both individual minQuantity=1
 * and bundle/quantity promos minQuantity>=2) maximizing total customer savings.
 * Each cart unit can participate in at most one promotion, and units are valued
 * from cheapest to most expensive within each bundle.
 */
export function calculateBestQuantityDiscount(
  items: DiscountableCartItem[],
  rules: QuantityDiscountRule[],
): AppliedQuantityDiscount | null {
  const validRules = rules.filter(isValidRule);
  if (validRules.length === 0) return null;

  const slots: UnitSlot[] = [];
  let slotIndex = 0;
  for (const item of items) {
    if (item.isReward || item.quantity <= 0 || item.unitPrice <= 0) continue;
    const price = item.basePrice !== undefined ? Math.max(0, item.basePrice) : item.unitPrice;
    if (price <= 0) continue;
    for (let i = 0; i < item.quantity; i++) {
      slots.push({ slotIndex: slotIndex++, productId: item.productId, price });
    }
  }
  if (slots.length === 0) return null;

  const byTotal = solveGreedy(slots, validRules, "TOTAL");
  const byUnit = solveGreedy(slots, validRules, "PER_UNIT");

  const best = byTotal.totalAmount !== byUnit.totalAmount
    ? (byTotal.totalAmount > byUnit.totalAmount ? byTotal : byUnit)
    : (byTotal.topPriority >= byUnit.topPriority ? byTotal : byUnit);

  if (best.applied.length === 0 || best.totalAmount <= 0) return null;
  if (best.applied.length === 1) {
    return {
      ...best.applied[0],
      appliedRules: [best.applied[0]],
    };
  }

  const primary = best.applied[0];
  return {
    ruleId: primary.ruleId,
    name: best.applied.length === 2 ? `${best.applied[0].name} + ${best.applied[1].name}` : `${best.applied.length} promos aplicadas`,
    type: primary.type,
    value: primary.value,
    bundleSize: primary.bundleSize,
    bundles: best.applied.reduce((sum, rule) => sum + rule.bundles, 0),
    qualifyingUnits: best.applied.reduce((sum, rule) => sum + rule.qualifyingUnits, 0),
    amount: best.totalAmount,
    appliedRules: best.applied,
  };
}
