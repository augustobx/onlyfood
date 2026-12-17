export type OrderPromoRuleSummary = {
  ruleId: string;
  name: string;
  amount: number;
};

export type OrderItemPromoDisplay = {
  grossSubtotal: number;
  promoAmount: number;
  netSubtotal: number;
  ruleNames: string[];
};

export type OrderFinancialBreakdown = {
  itemsSubtotal: number;
  promoSavings: number;
  promoRules: OrderPromoRuleSummary[];
  otherSavings: number;
  deliveryCost: number;
  total: number;
  itemPromos: OrderItemPromoDisplay[];
};

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

function itemGrossSubtotal(item: any): number {
  const direct = Number(item?.subtotal);
  if (Number.isFinite(direct) && direct >= 0) return roundMoney(direct);
  const unit = Number(item?.unitPrice || 0);
  const qty = Number(item?.quantity || 1);
  return roundMoney(Math.max(0, unit * qty));
}

function buildFallbackItemAllocations(items: any[], promoSavings: number, details: any) {
  const result = new Map<number, { amount: number; ruleNames: string[] }>();
  if (promoSavings <= 0 || !items.length) return result;

  const paidIndices = items
    .map((item, idx) => ({ item, idx, gross: itemGrossSubtotal(item) }))
    .filter((entry) => entry.gross > 0);

  if (paidIndices.length === 0) return result;

  const fallbackName = String(details?.name || "Promo aplicada");

  // Caso 1: único producto pago en el pedido -> todo el ahorro corresponde a ese ítem.
  if (paidIndices.length === 1) {
    const only = paidIndices[0];
    result.set(only.idx, {
      amount: roundMoney(Math.min(only.gross, promoSavings)),
      ruleNames: [fallbackName],
    });
    return result;
  }

  // Caso 2: histórico de promo individual FINAL_PRICE sin itemAllocations guardado.
  // Solo atribuimos si la coincidencia sobre basePrice es unívoca (sin ambigüedad).
  const singleRules = Array.isArray(details?.appliedRules)
    ? details.appliedRules
    : details && typeof details === "object"
      ? [details]
      : [];

  if (
    singleRules.length === 1 &&
    singleRules[0]?.type === "FINAL_PRICE" &&
    Number(singleRules[0]?.bundleSize) === 1 &&
    Number(singleRules[0]?.value) > 0
  ) {
    const targetBase = Number(singleRules[0].value);
    const expectedQualifyingUnits = Number(singleRules[0].qualifyingUnits || 0);
    const ruleName = String(singleRules[0].name || fallbackName);
    const candidates = paidIndices
      .map((entry) => {
        const base = Number(entry.item?.product?.basePrice);
        const qty = Math.max(1, Number(entry.item?.quantity || 1));
        if (!Number.isFinite(base) || base <= targetBase) return null;
        const unitSaving = roundMoney(base - targetBase);
        return {
          idx: entry.idx,
          qty,
          gross: entry.gross,
          saving: roundMoney(Math.min(entry.gross, unitSaving * qty)),
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);

    // Subconjunto exacto cuando las unidades calificadas coinciden con los candidatos
    const totalCandidateUnits = candidates.reduce((s, c) => s + c.qty, 0);
    const totalCandidateSaving = roundMoney(candidates.reduce((s, c) => s + c.saving, 0));
    if (
      candidates.length > 0 &&
      totalCandidateUnits === expectedQualifyingUnits &&
      Math.abs(totalCandidateSaving - promoSavings) <= 0.5
    ) {
      candidates.forEach((c) => {
        result.set(c.idx, { amount: c.saving, ruleNames: [ruleName] });
      });
      return result;
    }

    // Si solo un ítem coincide exactamente con la diferencia completa:
    const exactSingleMatches = candidates.filter(
      (c) => c.qty === expectedQualifyingUnits && Math.abs(c.saving - promoSavings) <= 0.5,
    );
    if (exactSingleMatches.length === 1) {
      const hit = exactSingleMatches[0];
      result.set(hit.idx, { amount: hit.saving, ruleNames: [ruleName] });
    }
  }

  return result;
}

/**
 * Calcula un resumen financiero consistente para tickets térmicos, vistas de admin,
 * mensajes de WhatsApp y pantalla de seguimiento del cliente.
 */
export function getOrderFinancialBreakdown(
  order: any,
  fallbackDeliveryCost?: number | null,
): OrderFinancialBreakdown {
  const items = Array.isArray(order?.items) ? order.items : [];
  const itemsSubtotal = roundMoney(items.reduce((sum: number, item: any) => sum + itemGrossSubtotal(item), 0));
  const promoSavings = roundMoney(Math.max(0, Number(order?.quantityDiscountAmount || 0)));
  const details = order?.discountDetails && typeof order.discountDetails === "object" ? order.discountDetails : null;

  const rawRules: OrderPromoRuleSummary[] = Array.isArray(details?.appliedRules) && details.appliedRules.length > 0
    ? details.appliedRules.map((rule: any, i: number) => ({
        ruleId: String(rule?.ruleId || rule?.name || `rule-${i}`),
        name: String(rule?.name || "Promo aplicada"),
        amount: roundMoney(Math.max(0, Number(rule?.allocatedAmount ?? rule?.amount ?? 0))),
      }))
    : promoSavings > 0
      ? [{
          ruleId: String(details?.ruleId || "promo"),
          name: String(details?.name || "Promos y ofertas"),
          amount: promoSavings,
        }]
      : [];

  // Si la orden corresponde a una fecha dentro de un multi-día y `allocatedAmount`
  // no venía por regla, escalar proporcionalmente las reglas al `promoSavings` de la orden.
  const rulesTotal = roundMoney(rawRules.reduce((sum, r) => sum + r.amount, 0));
  const promoRules =
    promoSavings > 0 && rulesTotal > 0 && Math.abs(rulesTotal - promoSavings) > 0.5
      ? rawRules.map((rule, idx) => ({
          ...rule,
          amount: idx === rawRules.length - 1
            ? roundMoney(
                Math.max(
                  0,
                  promoSavings -
                    rawRules
                      .slice(0, idx)
                      .reduce((s, r) => s + roundMoney(promoSavings * (r.amount / rulesTotal)), 0),
                ),
              )
            : roundMoney(promoSavings * (rule.amount / rulesTotal)),
        }))
      : rawRules;

  const total = roundMoney(Math.max(0, Number(order?.total ?? itemsSubtotal)));
  const isDelivery = Boolean(order?.needsDelivery);
  const deliveryCost = !isDelivery
    ? 0
    : typeof details?.deliveryCost === "number" && Number.isFinite(details.deliveryCost)
      ? roundMoney(Math.max(0, details.deliveryCost))
      : typeof fallbackDeliveryCost === "number" && Number.isFinite(fallbackDeliveryCost)
        ? roundMoney(Math.max(0, fallbackDeliveryCost))
        : 0;

  const otherSavings =
    typeof details?.extraDiscountAmount === "number" && Number.isFinite(details.extraDiscountAmount)
      ? roundMoney(Math.max(0, details.extraDiscountAmount))
      : roundMoney(Math.max(0, itemsSubtotal - promoSavings - (total - deliveryCost)));

  const explicitAllocations = Array.isArray(details?.itemAllocations) ? details.itemAllocations : null;
  const allocMap = new Map<number, { amount: number; ruleNames: string[] }>();

  if (explicitAllocations && explicitAllocations.length > 0) {
    for (const entry of explicitAllocations) {
      const idx = Number(entry?.itemIndex);
      const amount = roundMoney(Math.max(0, Number(entry?.amount || 0)));
      if (!Number.isInteger(idx) || idx < 0 || idx >= items.length || amount <= 0) continue;
      const ruleNames: string[] = Array.isArray(entry?.ruleNames) ? entry.ruleNames.map(String) : [];
      const prev = allocMap.get(idx);
      if (prev) {
        prev.amount = roundMoney(prev.amount + amount);
        ruleNames.forEach((n: string) => {
          if (!prev.ruleNames.includes(n)) prev.ruleNames.push(n);
        });
      } else {
        allocMap.set(idx, { amount, ruleNames });
      }
    }
  } else {
    const inferred = buildFallbackItemAllocations(items, promoSavings, details);
    inferred.forEach((val, key) => allocMap.set(key, val));
  }

  const itemPromos: OrderItemPromoDisplay[] = items.map((item: any, idx: number) => {
    const grossSubtotal = itemGrossSubtotal(item);
    const alloc = allocMap.get(idx);
    const promoAmount = alloc ? roundMoney(Math.min(grossSubtotal, alloc.amount)) : 0;
    return {
      grossSubtotal,
      promoAmount,
      netSubtotal: roundMoney(Math.max(0, grossSubtotal - promoAmount)),
      ruleNames: alloc?.ruleNames || [],
    };
  });

  return {
    itemsSubtotal,
    promoSavings,
    promoRules,
    otherSavings: otherSavings > 0.5 ? otherSavings : 0,
    deliveryCost,
    total,
    itemPromos,
  };
}

export function formatOrderPaymentLabel(
  order: { paymentMethod?: string | null; paymentStatus?: string | null },
  variant: "THERMAL" | "COUNTER_HTML",
): string {
  const method = order?.paymentMethod || "CASH";
  const isPaid = order?.paymentStatus === "PAID";
  if (variant === "THERMAL") {
    if (method === "CASH") return isPaid ? "PAGO: EFECTIVO ACREDITADO" : "PAGO: EFECTIVO AL RETIRAR/RECIBIR";
    if (method === "ADMIN") return "PAGO: ACREDITADO EN MOSTRADOR";
    if (method === "TRANSFER") return isPaid ? "PAGO: TRANSFERENCIA APROBADA" : "PAGO: TRANSFERENCIA PENDIENTE";
    return isPaid ? "PAGO: MERCADO PAGO ACREDITADO" : "PAGO: MERCADO PAGO PENDIENTE";
  }
  if (method === "CASH") return isPaid ? "PAGADO EN EFECTIVO" : "A COBRAR EN EFECTIVO";
  if (method === "ADMIN") return "PAGADO EN MOSTRADOR";
  if (method === "TRANSFER") return isPaid ? "PAGADO POR TRANSFERENCIA" : "TRANSFERENCIA PENDIENTE";
  return isPaid ? "PAGADO VÍA MERCADOPAGO" : "PAGO MP PENDIENTE";
}
