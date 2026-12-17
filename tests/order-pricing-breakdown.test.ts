import { describe, expect, it } from "vitest";
import { calculateBestQuantityDiscount } from "@/lib/quantity-discounts";
import { formatOrderPaymentLabel, getOrderFinancialBreakdown } from "@/lib/order-pricing-breakdown";
import { formatOrderDetailForWhatsApp } from "@/lib/whatsapp-message-utils";
import { buildCounterTicketBlocks } from "@/lib/printnode";

describe("Order pricing breakdown, promos, tickets, and WhatsApp parity", () => {
  it("attributes promo savings per item without losing original indices when reward items exist", () => {
    const result = calculateBestQuantityDiscount(
      [
        { productId: "free-burger", quantity: 1, unitPrice: 0, basePrice: 15500, isReward: true },
        { productId: "doble", quantity: 1, unitPrice: 15500, basePrice: 14500 },
        { productId: "tasty", quantity: 1, unitPrice: 17000, basePrice: 15500 },
      ],
      [
        {
          id: "super-off",
          name: "Superrrrr OFFFF",
          minQuantity: 1,
          type: "FINAL_PRICE",
          value: 12500,
          productIds: ["tasty", "crispy"],
        },
      ],
    );

    expect(result).toMatchObject({ amount: 3000, qualifyingUnits: 1 });
    expect(result?.itemAllocations).toEqual([
      {
        itemIndex: 2,
        productId: "tasty",
        units: 1,
        amount: 3000,
        ruleNames: ["Superrrrr OFFFF"],
      },
    ]);
  });

  it("reproduces #EA728E accurately for both historical orders and orders with itemAllocations", () => {
    const historicalOrder = {
      id: "271ec117-d792-4fe7-bd7e-d600b7ea728e",
      needsDelivery: false,
      total: 46000,
      quantityDiscountAmount: 3000,
      paymentMethod: "TRANSFER",
      paymentStatus: "PAID",
      discountDetails: {
        ruleId: "7a856677-36bb-45b3-a803-b61cc10e4d15",
        name: "Superrrrr OFFFF",
        type: "FINAL_PRICE",
        value: 12500,
        bundleSize: 1,
        bundles: 1,
        qualifyingUnits: 1,
        amount: 3000,
        appliedRules: [
          {
            ruleId: "7a856677-36bb-45b3-a803-b61cc10e4d15",
            name: "Superrrrr OFFFF",
            type: "FINAL_PRICE",
            value: 12500,
            bundleSize: 1,
            bundles: 1,
            qualifyingUnits: 1,
            amount: 3000,
          },
        ],
      },
      items: [
        { quantity: 1, unitPrice: 15500, subtotal: 15500, product: { name: "Doble con cheddar", basePrice: 14500 } },
        { quantity: 1, unitPrice: 16500, subtotal: 16500, product: { name: "Cheese bacon", basePrice: 15000 } },
        { quantity: 1, unitPrice: 17000, subtotal: 17000, product: { name: "Tasty Raptor!", basePrice: 15500 } },
      ],
    };

    const breakdown = getOrderFinancialBreakdown(historicalOrder, 0);
    expect(breakdown.itemsSubtotal).toBe(49000);
    expect(breakdown.promoSavings).toBe(3000);
    expect(breakdown.otherSavings).toBe(0);
    expect(breakdown.total).toBe(46000);
    expect(breakdown.itemPromos[0]).toEqual({ grossSubtotal: 15500, promoAmount: 0, netSubtotal: 15500, ruleNames: [] });
    expect(breakdown.itemPromos[1]).toEqual({ grossSubtotal: 16500, promoAmount: 0, netSubtotal: 16500, ruleNames: [] });
    expect(breakdown.itemPromos[2]).toEqual({
      grossSubtotal: 17000,
      promoAmount: 3000,
      netSubtotal: 14000,
      ruleNames: ["Superrrrr OFFFF"],
    });
  });

  it("breaks down extra coupon/VIP discounts and deliveryCost separately from quantity promos", () => {
    const orderWithCouponAndDelivery = {
      needsDelivery: true,
      total: 35000,
      quantityDiscountAmount: 6000,
      discountDetails: {
        appliedRules: [{ ruleId: "r1", name: "2x Super Off", amount: 6000 }],
        itemAllocations: [
          { itemIndex: 0, productId: "a", units: 1, amount: 3000, ruleNames: ["Superrrrr OFFFF"] },
          { itemIndex: 1, productId: "b", units: 1, amount: 3000, ruleNames: ["Superrrrr OFFFF"] },
        ],
        extraDiscountAmount: 2500,
        deliveryCost: 2000,
      },
      items: [
        { quantity: 1, unitPrice: 17000, subtotal: 17000, product: { name: "Tasty Raptor!", basePrice: 15500 } },
        { quantity: 1, unitPrice: 18500, subtotal: 18500, product: { name: "Crispy raptor", basePrice: 15500 } },
        { quantity: 1, unitPrice: 6000, subtotal: 6000, product: { name: "Nuggets", basePrice: 6000 } },
      ],
    };

    const breakdown = getOrderFinancialBreakdown(orderWithCouponAndDelivery);
    expect(breakdown.itemsSubtotal).toBe(41500);
    expect(breakdown.promoSavings).toBe(6000);
    expect(breakdown.otherSavings).toBe(2500);
    expect(breakdown.deliveryCost).toBe(2000);
    expect(breakdown.itemPromos[0].netSubtotal).toBe(14000);
    expect(breakdown.itemPromos[1].netSubtotal).toBe(15500);
  });

  it("renders transfer payment status properly on thermal and browser tickets (never Mercado Pago)", () => {
    expect(formatOrderPaymentLabel({ paymentMethod: "TRANSFER", paymentStatus: "PAID" }, "THERMAL")).toBe(
      "PAGO: TRANSFERENCIA APROBADA",
    );
    expect(formatOrderPaymentLabel({ paymentMethod: "TRANSFER", paymentStatus: "PENDING" }, "THERMAL")).toBe(
      "PAGO: TRANSFERENCIA PENDIENTE",
    );
    expect(formatOrderPaymentLabel({ paymentMethod: "TRANSFER", paymentStatus: "PAID" }, "COUNTER_HTML")).toBe(
      "PAGADO POR TRANSFERENCIA",
    );
    expect(formatOrderPaymentLabel({ paymentMethod: "TRANSFER", paymentStatus: "PENDING" }, "COUNTER_HTML")).toBe(
      "TRANSFERENCIA PENDIENTE",
    );
  });

  it("includes subtotal, promos, netted item price and transfer label in PrintNode counter blocks", () => {
    const blocks = buildCounterTicketBlocks(
      {
        id: "271ec117-d792-4fe7-bd7e-d600b7ea728e",
        clientName: "Maria Dubini",
        clientPhone: "5491111111111",
        needsDelivery: false,
        deliveryAddress: null,
        deliveryTime: "21:30",
        paymentMethod: "TRANSFER",
        paymentStatus: "PAID",
        total: 46000,
        quantityDiscountAmount: 3000,
        discountDetails: {
          ruleId: "7a856677",
          name: "Superrrrr OFFFF",
          type: "FINAL_PRICE",
          value: 12500,
          bundleSize: 1,
          qualifyingUnits: 1,
          amount: 3000,
          appliedRules: [{ ruleId: "7a856677", name: "Superrrrr OFFFF", type: "FINAL_PRICE", value: 12500, bundleSize: 1, qualifyingUnits: 1, amount: 3000 }],
        },
        createdAt: new Date("2026-12-17T22:28:56.563Z"),
        items: [
          { quantity: 1, subtotal: 17000, notes: null, product: { name: "Tasty Raptor!", basePrice: 15500 }, addedExtras: [{ extra: { name: "papas fritas sazonadas" } }], removedIngredients: [], comboItems: [] },
          { quantity: 1, subtotal: 15500, notes: null, product: { name: "Doble con cheddar", basePrice: 14500 }, addedExtras: [], removedIngredients: [], comboItems: [] },
          { quantity: 1, subtotal: 16500, notes: null, product: { name: "Cheese bacon", basePrice: 15000 }, addedExtras: [], removedIngredients: [], comboItems: [] },
        ],
      } as any,
      42,
      0,
    );

    const renderedText = blocks
      .filter((b): b is { text: string } => typeof (b as any).text === "string")
      .map((b) => b.text)
      .join("\n");

    expect(renderedText).toContain("14.000");
    expect(renderedText).toContain("Subtotal productos");
    expect(renderedText).toContain("Promo: Superrrrr OFFFF");
    expect(renderedText).toContain("-$3.000");
    expect(renderedText).toContain("TOTAL");
    expect(renderedText).toContain("46.000");
    expect(renderedText).toContain("PAGO: TRANSFERENCIA APROBADA");
    expect(renderedText).not.toContain("MERCADO PAGO");
  });

  it("includes promo details and netted item amount in WhatsApp order detail when pricingContext is supplied", () => {
    const detail = formatOrderDetailForWhatsApp(
      [{ quantity: 1, subtotal: 17000, product: { name: "Tasty Raptor!", basePrice: 15500 } }],
      1500,
      {
        total: 14000,
        quantityDiscountAmount: 3000,
        discountDetails: {
          name: "Superrrrr OFFFF",
          type: "FINAL_PRICE",
          value: 12500,
          bundleSize: 1,
          qualifyingUnits: 1,
          amount: 3000,
          appliedRules: [{ ruleId: "r1", name: "Superrrrr OFFFF", amount: 3000 }],
        },
      },
    );

    expect(detail).toContain("14.000");
    expect(detail).toContain("antes $17.000");
    expect(detail).toContain("Superrrrr OFFFF: -$3.000");
  });
});
