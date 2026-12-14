"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import { previewQuantityDiscountAction } from "@/app/actions/checkout";
import type { AppliedQuantityDiscount } from "@/lib/quantity-discounts";

type PreviewableCartItem = {
  product: { id: string; basePrice?: number };
  secondHalfProduct?: { basePrice?: number } | null;
  isHalfAndHalf?: boolean;
  quantity: number;
  unitPrice: number;
  isReward?: boolean;
};

export function useQuantityDiscountPreview(items: PreviewableCartItem[]) {
  const [discount, setDiscount] = useState<AppliedQuantityDiscount | null>(null);

  const payload = useMemo(
    () =>
      items
        .filter((item) => !item.isReward && item.unitPrice > 0 && item.quantity > 0)
        .map((item) => {
          const base =
            item.isHalfAndHalf && item.secondHalfProduct && item.product?.basePrice !== undefined && item.secondHalfProduct?.basePrice !== undefined
              ? item.product.basePrice / 2 + item.secondHalfProduct.basePrice / 2
              : item.product?.basePrice;
          return {
            productId: item.product.id,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            ...(base !== undefined ? { basePrice: base } : {}),
          };
        }),
    [items],
  );

  const payloadKey = useMemo(() => JSON.stringify(payload), [payload]);

  useEffect(() => {
    let active = true;
    if (payload.length === 0) {
      setDiscount(null);
      return;
    }
    startTransition(() => {
      previewQuantityDiscountAction(payload)
        .then((result) => {
          if (active) setDiscount(result);
        })
        .catch(() => {
          if (active) setDiscount(null);
        });
    });
    return () => {
      active = false;
    };
  }, [payloadKey]);

  return discount;
}
