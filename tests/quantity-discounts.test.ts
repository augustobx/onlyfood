import { describe, expect, it } from "vitest";
import { calculateBestQuantityDiscount } from "@/lib/quantity-discounts";
import { formatOfferBadge, getProductOfferSummary } from "@/lib/offer-presentation";

const percentRule = { id: "percent", name: "5 bowls", minQuantity: 5, type: "PERCENT", value: 20, productIds: ["bowl"] };

describe("quantity and individual promo discount calculation", () => {
  it("does not apply below the required quantity", () => {
    expect(calculateBestQuantityDiscount([{ productId: "bowl", quantity: 4, unitPrice: 1000 }], [percentRule])).toBeNull();
  });

  it("applies percentage only to complete bundles", () => {
    const result = calculateBestQuantityDiscount([{ productId: "bowl", quantity: 7, unitPrice: 1000 }], [percentRule]);
    expect(result).toMatchObject({ bundles: 1, qualifyingUnits: 5, amount: 1000 });
  });

  it("supports a final price for each complete bundle", () => {
    const result = calculateBestQuantityDiscount(
      [{ productId: "bowl", quantity: 10, unitPrice: 1200 }],
      [{ id: "fixed", name: "Pack", minQuantity: 5, type: "FINAL_PRICE", value: 5000, productIds: ["bowl"] }],
    );
    expect(result).toMatchObject({ bundles: 2, amount: 2000 });
  });

  it("combines eligible products and discounts the cheapest qualifying units", () => {
    const result = calculateBestQuantityDiscount(
      [{ productId: "a", quantity: 3, unitPrice: 1000 }, { productId: "b", quantity: 3, unitPrice: 2000 }],
      [{ id: "mixed", name: "Mixta", minQuantity: 5, type: "PERCENT", value: 10, productIds: ["a", "b"] }],
    );
    expect(result?.amount).toBe(700);
  });

  it("chooses the promotion with the largest saving", () => {
    const result = calculateBestQuantityDiscount(
      [{ productId: "bowl", quantity: 5, unitPrice: 1000 }],
      [percentRule, { id: "better", name: "Precio pack", minQuantity: 5, type: "FINAL_PRICE", value: 3500, productIds: ["bowl"] }],
    );
    expect(result).toMatchObject({ ruleId: "better", amount: 1500 });
  });

  it("supports individual orders (minQuantity = 1) with PERCENT, FINAL_PRICE, and AMOUNT", () => {
    const pct = calculateBestQuantityDiscount(
      [{ productId: "burger", quantity: 1, unitPrice: 10000, basePrice: 10000 }],
      [{ id: "p1", name: "Burger 20% OFF", minQuantity: 1, type: "PERCENT", value: 20, productIds: ["burger"] }],
    );
    expect(pct).toMatchObject({ bundles: 1, qualifyingUnits: 1, amount: 2000 });

    const finalPrice = calculateBestQuantityDiscount(
      [{ productId: "burger", quantity: 2, unitPrice: 10000, basePrice: 10000 }],
      [{ id: "p2", name: "Burger $7.500", minQuantity: 1, type: "FINAL_PRICE", value: 7500, productIds: ["burger"] }],
    );
    expect(finalPrice).toMatchObject({ bundles: 2, qualifyingUnits: 2, amount: 5000 });

    const fixedAmt = calculateBestQuantityDiscount(
      [{ productId: "fries", quantity: 1, unitPrice: 4000, basePrice: 4000 }],
      [{ id: "p3", name: "-$1.200 Papas", minQuantity: 1, type: "AMOUNT", value: 1200, productIds: ["fries"] }],
    );
    expect(fixedAmt).toMatchObject({ bundles: 1, qualifyingUnits: 1, amount: 1200 });
  });

  it("does not wipe out paid extras when basePrice is provided", () => {
    // Burger base $10.000 + Bacon extra $1.500 = $11.500; promo FINAL_PRICE $8.000
    // Discount must be $2.000 (10.000 - 8.000), leaving $9.500 to pay
    const result = calculateBestQuantityDiscount(
      [{ productId: "burger", quantity: 1, unitPrice: 11500, basePrice: 10000 }],
      [{ id: "p1", name: "Burger $8.000", minQuantity: 1, type: "FINAL_PRICE", value: 8000, productIds: ["burger"] }],
    );
    expect(result?.amount).toBe(2000);
  });

  it("applies multiple non-overlapping promos in the same cart without double-discounting a unit", () => {
    const rules = [
      { id: "r1", name: "Burger 20%", minQuantity: 1, type: "PERCENT", value: 20, productIds: ["burger"] },
      { id: "r2", name: "Papas $3.000", minQuantity: 1, type: "FINAL_PRICE", value: 3000, productIds: ["fries"] },
      { id: "r3", name: "2x Burger 30%", minQuantity: 2, type: "PERCENT", value: 30, productIds: ["burger"] },
    ];
    // 3 burgers ($10.000 c/u) + 1 papas ($4.000):
    // 2 burgers take 30% ($6.000), 3rd burger takes 20% ($2.000), papas takes $1.000 -> total $9.000!
    const result = calculateBestQuantityDiscount(
      [
        { productId: "burger", quantity: 3, unitPrice: 10000, basePrice: 10000 },
        { productId: "fries", quantity: 1, unitPrice: 4000, basePrice: 4000 },
      ],
      rules,
    );
    expect(result?.amount).toBe(9000);
    expect(result?.appliedRules).toHaveLength(3);
  });

  it("ignores free redeemed reward items", () => {
    const result = calculateBestQuantityDiscount(
      [{ productId: "burger", quantity: 1, unitPrice: 0, basePrice: 10000, isReward: true }],
      [{ id: "r1", name: "Burger 20%", minQuantity: 1, type: "PERCENT", value: 20, productIds: ["burger"] }],
    );
    expect(result).toBeNull();
  });
});

describe("offer presentation helpers", () => {
  it("formats badges and computes individual offer summary", () => {
    const offers = [
      {
        id: "o1",
        name: "Oferta Flash",
        minQuantity: 1,
        type: "FINAL_PRICE",
        value: 7500,
        priority: 10,
        products: [{ productId: "burger" }],
      },
      {
        id: "o2",
        name: "2x1 Empanadas",
        minQuantity: 2,
        type: "PERCENT",
        value: 50,
        priority: 5,
        products: [{ productId: "emp" }],
      },
    ];

    const burgerSummary = getProductOfferSummary("burger", 10000, offers);
    expect(burgerSummary).toMatchObject({
      isIndividual: true,
      originalUnitPrice: 10000,
      discountedUnitPrice: 7500,
      savingsPerUnit: 2500,
      discountPercent: 25,
      badgeLabel: "25% OFF",
    });

    const empSummary = getProductOfferSummary("emp", 2000, offers);
    expect(empSummary).toMatchObject({
      isIndividual: false,
      badgeLabel: "2x1",
    });
    expect(formatOfferBadge({ minQuantity: 1, type: "PERCENT", value: 15, badgeText: "IMPERDIBLE" })).toBe("IMPERDIBLE");
  });
});
