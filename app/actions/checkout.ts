"use server";

import { z } from "zod";
import { MercadoPagoConfig, Preference } from "mercadopago";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getTenantContext } from "@/lib/tenant-context";
import { createTenantDb } from "@/lib/tenant-db";
import { getTenantIntegration, type MercadoPagoCredentials } from "@/lib/tenant-integrations";
import { getLoggedClient, hashPassword } from "@/lib/auth";
import { cleanPhoneNumber } from "@/lib/phone";
import { getPublicConfig } from "@/lib/public-config";
import { requiresClientLogin } from "@/lib/checkout-auth-policy";
import { allowsTierBenefit, calculateTierPaymentBenefits } from "@/lib/tier-payment-policy";
import { consumeRateLimit, getRequestIp, getRequestOrigin } from "@/lib/request-security";
import { makeInventorySnapshot, orderRequirements } from "@/lib/inventory-snapshot";
import { changeIngredientStock } from "@/lib/inventory-ledger";
import { formatInventoryIssue, getInventoryIssues, type InventoryIssue, type InventoryRequirement } from "@/lib/inventory";
import { dispatchOrderPrint } from "@/lib/printnode";
import { reconcileMercadoPagoPayment } from "@/lib/mercadopago-payments";
import { dispatchWhatsAppNotification, queueOrderWhatsAppNotification, queueRelatedOrderConfirmationNotifications } from "@/lib/whatsapp-notifications";
import { requireAdmin } from "@/lib/admin-session";
import { createOrderTrackingToken } from "@/lib/order-tracking";
import { transferSettingsValid, normalizeTransferWhatsApp } from "@/lib/transfer-payment";
import { calculateBestQuantityDiscount } from "@/lib/quantity-discounts";

import { parseBusinessHours, isCurrentlyInBusinessHours } from "@/lib/business-hours";
import { isDailyProduct, getNextAvailableDate, WEEK_DAYS } from "@/lib/weekly-menu";

const idField = z.string().min(1).max(100);
const optionalIdField = z.preprocess(
  (value) => value === "" ? undefined : value,
  idField.optional().nullable(),
);

const cartItemSchema = z.object({
  product: z.object({ id: idField }),
  quantity: z.number().int().min(1).max(50),
  notes: z.string().trim().max(500).optional().nullable(),
  removedIngredients: z.array(idField).max(50).default([]),
  addedExtras: z.array(z.object({ id: idField.optional(), extraId: idField.optional() }).passthrough()).max(30).default([]),
  secondHalfProduct: z.object({ id: idField }).optional().nullable(),
  comboRemovedIngredients: z.record(z.string(), z.array(idField).max(30)).optional(),
  isReward: z.boolean().optional(),
});

const orderSchema = z.object({
  clientName: z.string().trim().min(2).max(100),
  clientPhone: z.string().trim().min(6).max(35),
  clientId: optionalIdField,
  whatsappOptIn: z.boolean().default(false),
  needsDelivery: z.boolean(),
  deliveryAddress: z.string().trim().max(250).optional().nullable(),
  deliverySlotId: optionalIdField,
  orderType: z.enum(["IMMEDIATE", "SCHEDULED_TOMORROW", "CUSTOM_DATE"]).default("IMMEDIATE"),
  scheduledDate: z.string().optional().nullable(),
  scheduledTime: z.string().max(80).optional().nullable(),
  paymentMethod: z.enum(["CASH", "MP", "TRANSFER", "ADMIN"]).default("CASH"),
  paymentStatus: z.enum(["PAID", "PENDING"]).optional().nullable(),
  directDelivered: z.boolean().optional().default(false),
  items: z.array(cartItemSchema).max(40),
  rouletteWinId: idField.optional().nullable(),
  redemptionId: idField.optional().nullable(),
});

const quantityPreviewSchema = z.array(z.object({
  productId: idField,
  quantity: z.number().int().min(1).max(50),
  unitPrice: z.number().finite().min(0).max(100_000_000),
  basePrice: z.number().finite().min(0).max(100_000_000).optional(),
  isReward: z.boolean().optional(),
})).min(1).max(40);

type PreparedItem = {
  productId: string;
  quantity: number;
  basePrice: number;
  unitPrice: number;
  subtotal: number;
  notes: string | null;
  isHalfAndHalf: boolean;
  secondHalfProductId: string | null;
  removedIngredientIds: string[];
  extras: { id: string; price: number }[];
  comboItems: { productId: string; quantity: number; pieces?: number | null; removedIngredientIds: string[] }[];
  stockRequirements: InventoryRequirement[];
  missingRecipe?: boolean;
  clientMarkedReward?: boolean;
  points: number;
  targetDateStr: string;
  targetScheduledDate: Date;
  targetOrderType: "IMMEDIATE" | "SCHEDULED_TOMORROW" | "CUSTOM_DATE";
  dayName: string;
};

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export async function fetchConfig() {
  const tenant = await getTenantContext();
  const config = await getPublicConfig(tenant.id);
  return config
    ? {
        ...config,
        whatsappOptInEnabled: tenant.features.has("whatsapp") && config.whatsappNotificationsEnabled,
      }
    : null;
}

export async function previewQuantityDiscountAction(input: unknown) {
  const parsed = quantityPreviewSchema.safeParse(input);
  if (!parsed.success) return null;
  const tenant = await getTenantContext();
  if (!tenant.features.has("quantityDiscounts")) return null;
  const db = createTenantDb(tenant.id);
  const now = new Date();
  const productIds = [...new Set(parsed.data.map((item) => item.productId))];
  const [productCount, rules] = await Promise.all([
    db.product.count({ where: { id: { in: productIds }, isActive: true } }),
    db.quantityDiscount.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      include: { products: { select: { productId: true } } },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    }),
  ]);
  if (productCount !== productIds.length) return null;
  return calculateBestQuantityDiscount(parsed.data, rules.map((rule) => ({
    id: rule.id,
    name: rule.name,
    description: rule.description,
    badgeText: rule.badgeText,
    minQuantity: rule.minQuantity,
    type: rule.type,
    value: rule.value,
    priority: rule.priority,
    productIds: rule.products.map((product) => product.productId),
  })));
}

export async function confirmMercadoPagoReturn(orderId: string, paymentId: string) {
  try {
    const tenant = await getTenantContext();
    if (!tenant.features.has("orders")) {
      return { success: false, error: "La recepción de pedidos está desactivada para este comercio." };
    }
    const result = await reconcileMercadoPagoPayment(paymentId, orderId, tenant.id);
    if (result.transitionedToPaid) {
      const notificationIds = await queueRelatedOrderConfirmationNotifications(result.orderId, tenant.id);
      if (notificationIds.length) {
        after(() => Promise.allSettled(notificationIds.map((id) => dispatchWhatsAppNotification(id, tenant.id))));
      }
    }
    revalidatePath(`/track/${orderId}`);
    revalidatePath("/admin/live");
    return { success: true, paymentStatus: result.paymentStatus };
  } catch (error) {
    console.error("confirmMercadoPagoReturn error:", error);
    return { success: false, error: "No se pudo confirmar el pago." };
  }
}

export async function createOrder(input: unknown) {
  return createOrderInternal(input, false);
}

export async function createAdminOrder(input: unknown) {
  await requireAdmin(["OWNER", "MANAGER", "CASHIER", "STAFF"]);
  return createOrderInternal(input, true);
}

async function createOrderInternal(input: unknown, adminDirectPaid: boolean) {
  try {
    if (!adminDirectPaid) {
      const ip = await getRequestIp();
      if (!(await consumeRateLimit("create-order", ip, 12, 10 * 60 * 1000))) {
        return { success: false, error: "Demasiados pedidos. Esperá unos minutos." };
      }
    }

    const parsed = orderSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error?.issues[0]?.message || "Los datos del pedido no son válidos." };
    }
    const data = parsed.data;
    // ADMIN solo es válido cuando la acción proviene del panel autenticado.
    if (!adminDirectPaid && data.paymentMethod === "ADMIN") return { success: false, error: "El medio de pago no está permitido." };
    if (adminDirectPaid && data.paymentMethod === "TRANSFER") return { success: false, error: "La transferencia del cliente requiere aprobación manual desde la bandeja." };
    if (data.items.length === 0 && !data.redemptionId && !data.rouletteWinId) {
      return { success: false, error: "Tu carrito está vacío. Agregá productos para continuar." };
    }
    if (data.needsDelivery && (!data.deliveryAddress || data.deliveryAddress.length < 5)) {
      return { success: false, error: "Ingresá una dirección de entrega válida." };
    }

    const tenant = await getTenantContext();
    if (!tenant.features.has("orders")) {
      return { success: false, error: "La recepción de pedidos está desactivada para este comercio." };
    }
    const loyaltyEnabled = tenant.features.has("loyalty");
    const rouletteEnabled = tenant.features.has("roulette");
    const db = createTenantDb(tenant.id);
    const loggedClient = adminDirectPaid ? null : await getLoggedClient(tenant.id);
    const mpCreds = await getTenantIntegration<MercadoPagoCredentials>(tenant.id, "MERCADO_PAGO");

    const tracking = createOrderTrackingToken();
    const result = await db.$transaction(async (tx) => {
      const config = (await tx.systemConfig.findFirst()) || {
        appName: tenant.name,
        isStoreOpen: true,
        requireLoginForCheckout: false,
        allowImmediateOrders: true,
        allowScheduledTomorrow: true,
        allowAdvanceOrders: true,
        whatsappNotificationsEnabled: false,
        paymentCash: true,
        paymentMp: true,
        paymentTransfer: false,
        transferAlias: "",
        transferCbu: "",
        transferHolder: "",
        transferWhatsApp: "",
        globalDiscount: 0,
        deliveryCost: 0,
        mpAccessToken: null,
        autoScheduleEnabled: false,
        businessHours: null,
      };
      if (!config) throw new Error("STORE_UNAVAILABLE");
      if (requiresClientLogin(config.requireLoginForCheckout, Boolean(loggedClient), adminDirectPaid)) throw new Error("LOGIN_REQUIRED");
      const whatsappOptIn = tenant.features.has("whatsapp") && config.whatsappNotificationsEnabled && data.whatsappOptIn;

      if (!adminDirectPaid) {
        if (data.orderType === "IMMEDIATE") {
          if (config.allowImmediateOrders === false) throw new Error("IMMEDIATE_ORDERS_DISABLED");
          let openNow = config.isStoreOpen;
          if (config.autoScheduleEnabled && config.businessHours) {
            const check = isCurrentlyInBusinessHours(parseBusinessHours(config.businessHours));
            openNow = openNow && check.isOpen;
          }
          if (!openNow) throw new Error("STORE_CLOSED");
        } else if (data.orderType === "SCHEDULED_TOMORROW") {
          if (!config.allowScheduledTomorrow) throw new Error("SCHEDULED_TOMORROW_DISABLED");
        } else if (data.orderType === "CUSTOM_DATE") {
          // Si es pedido por encargo con productos estándar, se valida allowAdvanceOrders
          if (!config.allowAdvanceOrders) {
            // Se valida de forma diferida tras cargar los productos para no bloquear planes de menú semanal
          }
        }

        if (data.paymentMethod === "CASH" && !config.paymentCash) throw new Error("PAYMENT_DISABLED");
        if (data.paymentMethod === "MP" && (!config.paymentMp || !mpCreds?.accessToken)) throw new Error("PAYMENT_DISABLED");
        if (data.paymentMethod === "TRANSFER" && !transferSettingsValid({
          enabled: config.paymentTransfer,
          alias: config.transferAlias,
          cbu: config.transferCbu,
          holder: config.transferHolder,
          whatsapp: config.transferWhatsApp,
        })) throw new Error("PAYMENT_DISABLED");
      }

      let deliveryTimeDisplay = data.scheduledTime || "Horario del turno";
      let finalSlotId: string | null = null;

      if (data.orderType === "IMMEDIATE") {
        if (!data.deliverySlotId) throw new Error("SLOT_REQUIRED");
        const slot = await tx.deliveryTimeSlot.findFirst({
          where: { id: data.deliverySlotId, isActive: true },
        });
        if (!slot) throw new Error("SLOT_UNAVAILABLE");
        const reserved = await tx.deliveryTimeSlot.updateMany({
          where: { id: slot.id, isActive: true, available: { gt: 0 } },
          data: { available: { decrement: 1 } },
        });
        if (reserved.count !== 1) throw new Error("SLOT_UNAVAILABLE");
        finalSlotId = slot.id;
        deliveryTimeDisplay = slot.time;
      } else if (data.deliverySlotId) {
        const slot = await tx.deliveryTimeSlot.findFirst({
          where: { id: data.deliverySlotId, isActive: true },
        });
        if (slot) {
          finalSlotId = slot.id;
          deliveryTimeDisplay = slot.time;
        }
      }

      const now = new Date();
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const formatIsoDate = (d: Date) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      };

      const todayStr = formatIsoDate(now);
      const tomorrowStr = formatIsoDate(tomorrow);

      const productIds = [...new Set(data.items.flatMap((item) => [item.product.id, item.secondHalfProduct?.id].filter(Boolean) as string[]))];
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        include: {
          ingredients: { include: { ingredient: true } },
          extras: { include: { extra: true } },
          comboItemsConfig: { include: { product: { include: { ingredients: { include: { ingredient: true } } } } } },
        },
      });
      const productMap = new Map(products.map((product) => [product.id, product]));
      if (productMap.size !== productIds.length) throw new Error("PRODUCT_UNAVAILABLE");

      if (!adminDirectPaid && data.orderType === "CUSTOM_DATE" && !config.allowAdvanceOrders) {
        const hasDailyProductItem = products.some((p) => isDailyProduct(p.availableDays));
        if (hasDailyProductItem) throw new Error("ADVANCE_ORDERS_DISABLED");
      }

      // Prepare items and calculate individual target delivery dates
      const prepared: PreparedItem[] = data.items.map((item) => {
        const product = productMap.get(item.product.id)!;
        const secondHalf = item.secondHalfProduct ? productMap.get(item.secondHalfProduct.id) : null;
        if (secondHalf && (!product.allowHalf || !secondHalf.allowHalf || product.categoryId !== secondHalf.categoryId)) {
          throw new Error("INVALID_HALF");
        }
        if (product.onlyHalf && !secondHalf) throw new Error("INVALID_HALF");

        const allowedExtras = new Map(
          product.extras.filter((entry) => entry.extra.isActive).map((entry) => [entry.extra.id, entry.extra]),
        );
        const extraIds = [...new Set(item.addedExtras.map((extra) => (extra.id || (extra as any).extraId) as string).filter(Boolean))];
        const extras = extraIds.map((id) => {
          const extra = allowedExtras.get(id);
          if (!extra) throw new Error("INVALID_EXTRA");
          return { id: extra.id, price: roundMoney(extra.price) };
        });

        const removable = new Set(product.ingredients.filter((entry) => entry.isRemovable).map((entry) => entry.ingredientId));
        const secondRemovable = new Set(secondHalf?.ingredients.filter((entry) => entry.isRemovable).map((entry) => entry.ingredientId) ?? []);
        const removedIngredientIds = [...new Set(item.removedIngredients)];
        if (removedIngredientIds.some((id) => !removable.has(id) && !secondRemovable.has(id))) throw new Error("INVALID_INGREDIENT");

        const comboItems = product.comboItemsConfig.map((comboItem) => {
          const allowedRemoved = new Set(comboItem.product.ingredients.filter((entry) => entry.isRemovable).map((entry) => entry.ingredientId));
          const requested = [...new Set(item.comboRemovedIngredients?.[comboItem.id] ?? [])];
          if (requested.some((id) => !allowedRemoved.has(id))) throw new Error("INVALID_INGREDIENT");
          return { productId: comboItem.productId, quantity: comboItem.quantity, pieces: comboItem.pieces ? comboItem.pieces * item.quantity : null, removedIngredientIds: requested };
        });

        const stockRequirements: InventoryRequirement[] = [];
        const addStock = (usage: (typeof product.ingredients)[number], amount: number) => {
          if (amount > 0) stockRequirements.push({
            ingredientId: usage.ingredientId,
            name: usage.ingredient.name,
            required: amount,
            available: usage.ingredient.stock,
            unit: usage.ingredient.unit,
            unitCost: usage.ingredient.costPerUnit,
          });
        };
        if (product.isCombo) {
          product.comboItemsConfig.forEach((comboItem, index) => {
            const removed = new Set(comboItems[index]?.removedIngredientIds ?? []);
            for (const usage of comboItem.product.ingredients) {
              if (!removed.has(usage.ingredientId)) addStock(usage, usage.quantity * comboItem.quantity * item.quantity);
            }
          });
        } else if (secondHalf) {
          const removed = new Set(removedIngredientIds);
          for (const usage of product.ingredients) {
            if (!removed.has(usage.ingredientId)) addStock(usage, usage.quantity * item.quantity / 2);
          }
          for (const usage of secondHalf.ingredients) {
            if (!removed.has(usage.ingredientId)) addStock(usage, usage.quantity * item.quantity / 2);
          }
        } else {
          const removed = new Set(removedIngredientIds);
          for (const usage of product.ingredients) {
            if (!removed.has(usage.ingredientId)) addStock(usage, usage.quantity * item.quantity);
          }
        }

        const basePrice = secondHalf
          ? product.basePrice / 2 + secondHalf.basePrice / 2
          : product.basePrice;
        const unitPrice = roundMoney(basePrice + extras.reduce((sum, extra) => sum + extra.price, 0));

        // Determine target delivery date and type
        let targetDateStr = todayStr;
        let targetScheduledDate = now;
        let targetOrderType: "IMMEDIATE" | "SCHEDULED_TOMORROW" | "CUSTOM_DATE" = data.orderType;
        let dayName = "Hoy";

        if (!isDailyProduct(product.availableDays)) {
          const nextDate = getNextAvailableDate(product.availableDays, now);
          if (nextDate) {
            targetDateStr = nextDate.dateStr;
            targetScheduledDate = new Date(`${nextDate.dateStr}T12:00:00Z`);
            if (data.orderType === "CUSTOM_DATE") {
              targetOrderType = "CUSTOM_DATE";
            } else {
              targetOrderType = nextDate.dateStr === todayStr ? "IMMEDIATE" : nextDate.dateStr === tomorrowStr ? "SCHEDULED_TOMORROW" : "CUSTOM_DATE";
            }
            dayName = nextDate.dayName;
          }
        } else {
          if (data.orderType === "IMMEDIATE") {
            targetDateStr = todayStr;
            targetScheduledDate = now;
            targetOrderType = "IMMEDIATE";
            dayName = "Hoy";
          } else if (data.orderType === "SCHEDULED_TOMORROW") {
            targetDateStr = tomorrowStr;
            targetScheduledDate = tomorrow;
            targetOrderType = "SCHEDULED_TOMORROW";
            dayName = "Mañana";
          } else if (data.scheduledDate) {
            targetDateStr = data.scheduledDate;
            targetScheduledDate = new Date(`${data.scheduledDate}T12:00:00Z`);
            targetOrderType = "CUSTOM_DATE";
            const [y, m, d] = data.scheduledDate.split("-").map(Number);
            const parsed = new Date(y, m - 1, d, 12, 0, 0);
            const dayObj = WEEK_DAYS.find(w => w.dayIndex === parsed.getDay());
            dayName = dayObj?.name || "";
          }
        }

        const isHalfAndHalf = Boolean(secondHalf);
        const itemPoints = isHalfAndHalf
          ? Math.round(((product.points || 0) / 2 + (secondHalf?.points || 0) / 2) * item.quantity)
          : (product.points || 0) * item.quantity;

        return {
          productId: product.id,
          quantity: item.quantity,
          basePrice: roundMoney(basePrice),
          unitPrice,
          subtotal: roundMoney(unitPrice * item.quantity),
          notes: item.notes || null,
          isHalfAndHalf,
          secondHalfProductId: secondHalf?.id ?? null,
          removedIngredientIds,
          extras,
          comboItems,
          stockRequirements,
          missingRecipe: product.isCombo ? !product.comboItemsConfig.length || product.comboItemsConfig.some(c => !c.product.ingredients.length) : !product.ingredients.length || Boolean(secondHalf && !secondHalf.ingredients.length),
          clientMarkedReward: Boolean(item.isReward),
          points: itemPoints,
          targetDateStr,
          targetScheduledDate,
          targetOrderType,
          dayName,
        };
      });

      let benefitPercent = 0;
      let benefitAmount = 0;
      let consumedRedemptionId: string | null = null;
      let consumedRouletteWinId: string | null = null;

      const addFreeProduct = (product: any, qty: number = 1) => {
        if (!product?.isActive) throw new Error("INVALID_PRIZE");
        const reference = prepared[0];
        const targetDateStr = reference ? reference.targetDateStr : todayStr;
        const targetScheduledDate = reference ? reference.targetScheduledDate : now;
        const targetOrderType = reference ? reference.targetOrderType : data.orderType;
        const dayName = reference ? reference.dayName : "Hoy";

        const stockRequirements: InventoryRequirement[] = [];
        if (product.isCombo) {
          for (const comboItem of product.comboItemsConfig || []) {
            for (const usage of comboItem.product.ingredients || []) {
              stockRequirements.push({
                ingredientId: usage.ingredientId,
                name: usage.ingredient.name,
                required: usage.quantity * comboItem.quantity * qty,
                available: usage.ingredient.stock,
            unit: usage.ingredient.unit,
            unitCost: usage.ingredient.costPerUnit,
              });
            }
          }
        } else {
          for (const usage of product.ingredients || []) {
            stockRequirements.push({
              ingredientId: usage.ingredientId,
              name: usage.ingredient.name,
              required: usage.quantity * qty,
              available: usage.ingredient.stock,
            unit: usage.ingredient.unit,
            unitCost: usage.ingredient.costPerUnit,
            });
          }
        }
        prepared.push({
          productId: product.id,
          quantity: qty,
          basePrice: 0,
          unitPrice: 0,
          subtotal: 0,
          notes: "🎁 Beneficio aplicado",
          isHalfAndHalf: false,
          secondHalfProductId: null,
          removedIngredientIds: [],
          extras: [],
          comboItems: (product.comboItemsConfig || []).map((item: any) => ({ productId: item.productId, quantity: item.quantity, pieces: item.pieces || null, removedIngredientIds: [] })),
          stockRequirements,
          missingRecipe: product.isCombo ? !(product.comboItemsConfig || []).length || product.comboItemsConfig.some((c: any) => !c.product.ingredients.length) : !product.ingredients.length,
          points: 0,
          targetDateStr,
          targetScheduledDate,
          targetOrderType,
          dayName,
        });
      };

      const applyPrize = (prize: any) => {
        if (prize.type === "PRODUCT" || prize.type === "COMBO") {
          const qty = prize.value ? Math.max(1, Math.round(Number(prize.value))) : 1;
          const alreadyFreeItem = prepared.find(
            (item) => (item.productId === prize.productId || (prize.product && item.productId === prize.product.id)) && item.unitPrice === 0
          );
          if (alreadyFreeItem) {
            alreadyFreeItem.notes = alreadyFreeItem.notes || "🎁 Beneficio aplicado";
          } else {
            const matchingPaid = prepared.filter(
              (item) => (item.productId === prize.productId || (prize.product && item.productId === prize.product.id)) && item.unitPrice > 0
            );
            const paidItem = matchingPaid.find((item) => item.clientMarkedReward) || matchingPaid[0];
            if (paidItem) {
              if (paidItem.quantity <= qty) {
                paidItem.unitPrice = 0;
                paidItem.subtotal = 0;
                paidItem.points = 0;
                paidItem.notes = paidItem.notes || "🎁 Beneficio aplicado";
              } else {
                paidItem.subtotal = roundMoney(paidItem.unitPrice * (paidItem.quantity - qty));
                paidItem.points = Math.round(paidItem.points * ((paidItem.quantity - qty) / paidItem.quantity));
              }
            } else {
              addFreeProduct(prize.product, qty);
            }
          }
        }
        else if (prize.type === "PERCENT") benefitPercent = Math.min(100, benefitPercent + Math.max(0, Number(prize.value || 0)));
        else if (prize.type === "AMOUNT" || prize.type === "PROMO") benefitAmount += Math.max(0, Number(prize.value || 0));
        else throw new Error("INVALID_PRIZE");
      };

      if (data.redemptionId) {
        if (!loyaltyEnabled) throw new Error("FEATURE_DISABLED_LOYALTY");
        if (!loggedClient) throw new Error("INVALID_PRIZE");
        const redemption = await tx.pointRedemption.findFirst({
          where: { id: data.redemptionId, clientId: loggedClient.id, status: "AVAILABLE" },
          include: { reward: { include: { product: { include: { ingredients: { include: { ingredient: true } }, comboItemsConfig: { include: { product: { include: { ingredients: { include: { ingredient: true } } } } } } } } } } },
        });
        if (!redemption || (redemption.expiresAt && redemption.expiresAt <= new Date())) throw new Error("INVALID_PRIZE");
        if (redemption.reward.minTierId) {
          const exclusiveTier = await tx.customerTier.findFirst({
            where: { id: redemption.reward.minTierId, isActive: true },
            select: { paymentMode: true },
          });
          if (!exclusiveTier || !allowsTierBenefit(exclusiveTier.paymentMode, data.paymentMethod)) {
            throw new Error("TIER_PAYMENT_RESTRICTED");
          }
        }
        const claimed = await tx.pointRedemption.updateMany({
          where: { id: redemption.id, status: "AVAILABLE" },
          data: { status: "USED", usedAt: new Date() },
        });
        if (claimed.count !== 1) throw new Error("INVALID_PRIZE");
        consumedRedemptionId = redemption.id;
        applyPrize(redemption.reward);
      }

      if (data.rouletteWinId) {
        if (!rouletteEnabled) throw new Error("FEATURE_DISABLED_ROULETTE");
        if (!loggedClient) throw new Error("INVALID_PRIZE");
        const win = await tx.rouletteWin.findFirst({
          where: { id: data.rouletteWinId, clientId: loggedClient.id, claimedAt: null, expiresAt: { gt: new Date() } },
          include: { prize: { include: { product: { include: { ingredients: { include: { ingredient: true } }, comboItemsConfig: { include: { product: { include: { ingredients: { include: { ingredient: true } } } } } } } } } } },
        });
        if (!win) throw new Error("INVALID_PRIZE");
        const claimed = await tx.rouletteWin.updateMany({ where: { id: win.id, claimedAt: null }, data: { claimedAt: new Date() } });
        if (claimed.count !== 1) throw new Error("INVALID_PRIZE");
        consumedRouletteWinId = win.id;
        applyPrize(win.prize);
      }

      // Stock check and reservation
      const stockMap = new Map<string, InventoryRequirement>();
      for (const item of prepared) {
        for (const requirement of item.stockRequirements) {
          const current = stockMap.get(requirement.ingredientId);
          stockMap.set(requirement.ingredientId, {
            ...requirement,
            required: (current?.required ?? 0) + requirement.required,
          });
        }
      }
      const stockRequirements = [...stockMap.values()];

      const legacyPendingOrders = await tx.order.findMany({
        where: { status: "NEW", stockCommitted: false },
        include: {
          items: {
            include: {
              removedIngredients: true,
              product: { include: { ingredients: { include: { ingredient: true } } } },
              secondHalfProduct: { include: { ingredients: { include: { ingredient: true } } } },
              comboItems: { include: { removedIngredients: true, product: { include: { ingredients: { include: { ingredient: true } } } } } },
            },
          },
        },
      });
      const legacyDemand = new Map<string, number>();
      for (const pendingOrder of legacyPendingOrders) {
        for (const requirement of orderRequirements(pendingOrder)) {
          legacyDemand.set(requirement.ingredientId, (legacyDemand.get(requirement.ingredientId) ?? 0) + requirement.required);
        }
      }
      const effectiveRequirements = stockRequirements.map((requirement) => ({
        ...requirement,
        available: Math.max(0, requirement.available - (legacyDemand.get(requirement.ingredientId) ?? 0)),
      }));
      const stockIssues = getInventoryIssues(effectiveRequirements);
      if (stockIssues.length) throw new Error(`STOCK_SHORTAGE:${encodeURIComponent(JSON.stringify(stockIssues))}`);


      // Group items by target delivery date
      const dateGroupsMap = new Map<string, { dateStr: string; scheduledDate: Date; orderType: string; dayName: string; items: PreparedItem[] }>();
      for (const item of prepared) {
        if (!dateGroupsMap.has(item.targetDateStr)) {
          dateGroupsMap.set(item.targetDateStr, {
            dateStr: item.targetDateStr,
            scheduledDate: item.targetScheduledDate,
            orderType: item.targetOrderType,
            dayName: item.dayName,
            items: [],
          });
        }
        dateGroupsMap.get(item.targetDateStr)!.items.push(item);
      }

      const dateGroups = Array.from(dateGroupsMap.values()).sort((a, b) => a.dateStr.localeCompare(b.dateStr));

      // Quantity promotions are authoritative on the server. If several rules
      // match, only the one with the greatest customer saving is applied.
      const activeQuantityDiscounts = tenant.features.has("quantityDiscounts") ? await tx.quantityDiscount.findMany({
        where: {
          isActive: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
          ],
        },
        include: { products: { select: { productId: true } } },
        orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      }) : [];
      const quantityDiscount = calculateBestQuantityDiscount(
        prepared.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          basePrice: item.basePrice,
          isReward: item.unitPrice === 0,
        })),
        activeQuantityDiscounts.map((rule) => ({
          id: rule.id,
          name: rule.name,
          description: rule.description,
          badgeText: rule.badgeText,
          minQuantity: rule.minQuantity,
          type: rule.type,
          value: rule.value,
          priority: rule.priority,
          productIds: rule.products.map((product) => product.productId),
        })),
      );

      // Target client lookup
      let targetClientId: string | null = null;
      const cleanPhone = cleanPhoneNumber(data.clientPhone || "");
      const phoneKey = cleanPhone.slice(-6);

      if (adminDirectPaid) {
        if (data.clientId) {
          const verified = await tx.client.findFirst({
            where: { id: data.clientId, tenantId: tenant.id },
            select: { id: true },
          });
          targetClientId = verified?.id ?? null;
        }
        if (!targetClientId && cleanPhone) {
          const adminClient = await tx.client.findFirst({
            where: {
              tenantId: tenant.id,
              OR: [
                { phone: cleanPhone },
                ...(cleanPhone !== data.clientPhone ? [{ phone: data.clientPhone }] : []),
                ...(phoneKey.length >= 6 ? [{ phoneLoginKey: phoneKey }] : []),
              ],
            },
            orderBy: [{ points: "desc" }, { createdAt: "asc" }],
            select: { id: true },
          });
          targetClientId = adminClient?.id ?? null;
        }
      } else {
        if (loggedClient?.id) {
          targetClientId = loggedClient.id;
        } else if (cleanPhone) {
          // Buscar si el cliente ya existe por teléfono para atribuirle los puntos
          const matchedClient = await tx.client.findFirst({
            where: {
              tenantId: tenant.id,
              OR: [
                { phone: cleanPhone },
                ...(cleanPhone !== data.clientPhone ? [{ phone: data.clientPhone }] : []),
                ...(phoneKey.length >= 6 ? [{ phoneLoginKey: phoneKey }] : []),
              ],
            },
            orderBy: [{ points: "desc" }, { createdAt: "asc" }],
            select: { id: true },
          });

          if (matchedClient) {
            targetClientId = matchedClient.id;
          } else {
            // Crear cuenta pendiente de activación para que los puntos se acumulen sin perderse
            const pendingClient = await tx.client.create({
              data: {
                tenantId: tenant.id,
                phone: cleanPhone,
                phoneLoginKey: phoneKey.length >= 6 ? phoneKey : null,
                name: data.clientName,
                password: await hashPassword(crypto.randomUUID()),
                passwordSetupRequired: true,
              },
              select: { id: true },
            });
            targetClientId = pendingClient.id;
          }
        }
      }

      let tierMultiplier = 1.0;
      let tierDiscountPercent = 0;
      if (loyaltyEnabled && targetClientId) {
        const [dbClient, tiers] = await Promise.all([
          tx.client.findUnique({
            where: { id: targetClientId },
            include: {
              orders: { where: { status: { not: "CANCELLED" } }, select: { id: true, total: true } },
              customTier: true,
            },
          }),
          tx.customerTier.findMany({ where: { isActive: true }, orderBy: { sequence: "desc" } }),
        ]);

        if (dbClient?.customTier) {
          const benefits = calculateTierPaymentBenefits(dbClient.customTier, tiers, data.paymentMethod);
          tierMultiplier = benefits.pointsMultiplier;
          tierDiscountPercent = benefits.discountPercent;
        } else if (dbClient && tiers.length > 0) {
          const ordersCount = dbClient.orders.length;
          const totalSpent = dbClient.orders.reduce((sum, o) => sum + (o.total || 0), 0);
          const activeTier = tiers.find((t) => {
            const meetsOrders = t.minOrdersCount === 0 || ordersCount >= t.minOrdersCount;
            const meetsSpent = t.minSpent === 0 || totalSpent >= t.minSpent;
            const meetsPoints = t.minPoints === 0 || dbClient.points >= t.minPoints;
            return meetsOrders && meetsSpent && meetsPoints;
          }) || tiers[tiers.length - 1];

          if (activeTier) {
            // Cumulatively inherit highest multiplier and discount from active & prior tiers
            const benefits = calculateTierPaymentBenefits(activeTier, tiers, data.paymentMethod);
            tierMultiplier = benefits.pointsMultiplier;
            tierDiscountPercent = benefits.discountPercent;
          }
        }
      }

      // Quantity, global, tier and coupon discounts
      const globalDiscount = Math.min(100, Math.max(0, config.globalDiscount));
      const rawSubtotal = roundMoney(prepared.reduce((sum, item) => sum + item.subtotal, 0));
      const afterQuantityDiscount = roundMoney(rawSubtotal - (quantityDiscount?.amount ?? 0));
      const totalCombinedPercent = Math.min(100, globalDiscount + tierDiscountPercent + benefitPercent);
      const discountedSubtotal = afterQuantityDiscount * (1 - totalCombinedPercent / 100);
      let remainingBenefitAmount = Math.min(benefitAmount, roundMoney(discountedSubtotal));
      let remainingQuantityDiscount = quantityDiscount?.amount ?? 0;

      const createdOrders = [];
      const numGroups = dateGroups.length;
      const deliveryPerGroup = data.needsDelivery ? Math.max(0, config.deliveryCost) : 0;
      const globalIndexByItem = new Map(prepared.map((item, idx) => [item, idx]));
      const allocByGlobalIndex = new Map((quantityDiscount?.itemAllocations || []).map((alloc) => [alloc.itemIndex, alloc]));

      const initialPaymentStatus = adminDirectPaid
        ? (data.paymentStatus === "PENDING" ? "PENDING" : "PAID")
        : (data.paymentMethod === "ADMIN" ? "PAID" : "PENDING");
      const initialOrderStatus = adminDirectPaid && data.directDelivered ? "DELIVERED" : "NEW";

      for (let i = 0; i < numGroups; i++) {
        const group = dateGroups[i];
        let groupSubtotal = roundMoney(group.items.reduce((sum, item) => sum + item.subtotal, 0));
        const groupQuantityDiscount = quantityDiscount
          ? i === numGroups - 1
            ? Math.min(groupSubtotal, remainingQuantityDiscount)
            : Math.min(groupSubtotal, roundMoney(quantityDiscount.amount * (groupSubtotal / Math.max(rawSubtotal, 0.01))))
          : 0;
        groupSubtotal = roundMoney(groupSubtotal - groupQuantityDiscount);
        remainingQuantityDiscount = roundMoney(Math.max(0, remainingQuantityDiscount - groupQuantityDiscount));
        const groupAfterQty = groupSubtotal;
        groupSubtotal = roundMoney(groupSubtotal * (1 - (globalDiscount + tierDiscountPercent) / 100));
        const groupGlobalTierDiscount = roundMoney(Math.max(0, groupAfterQty - groupSubtotal));
        const groupAfterGlobalAndTier = groupSubtotal;
        groupSubtotal = roundMoney(groupSubtotal * (1 - benefitPercent / 100));
        const groupBenefitPercentDiscount = roundMoney(Math.max(0, groupAfterGlobalAndTier - groupSubtotal));
        const groupAmountDiscount = i === numGroups - 1
          ? Math.min(groupSubtotal, remainingBenefitAmount)
          : Math.min(groupSubtotal, roundMoney(benefitAmount * (groupSubtotal / Math.max(discountedSubtotal, 0.01))));
        groupSubtotal = roundMoney(groupSubtotal - groupAmountDiscount);
        remainingBenefitAmount = roundMoney(Math.max(0, remainingBenefitAmount - groupAmountDiscount));
        const extraDiscountAmount = roundMoney(groupGlobalTierDiscount + groupBenefitPercentDiscount + groupAmountDiscount);

        const groupRawItemAllocs = group.items.map((item, localIdx) => {
          const gIdx = globalIndexByItem.get(item);
          const alloc = gIdx !== undefined ? allocByGlobalIndex.get(gIdx) : undefined;
          return alloc ? { localIdx, productId: item.productId, units: alloc.units, amount: alloc.amount, ruleNames: alloc.ruleNames } : null;
        }).filter((entry): entry is NonNullable<typeof entry> => entry !== null);
        const groupRawAllocSum = roundMoney(groupRawItemAllocs.reduce((sum, a) => sum + a.amount, 0));
        const groupItemAllocations =
          groupQuantityDiscount > 0 && groupRawItemAllocs.length > 0
            ? groupRawItemAllocs.map((entry, idx) => {
                if (numGroups === 1 || Math.abs(groupRawAllocSum - groupQuantityDiscount) <= 0.5 || groupRawAllocSum <= 0) {
                  return {
                    itemIndex: entry.localIdx,
                    productId: entry.productId,
                    units: entry.units,
                    amount: entry.amount,
                    ruleNames: entry.ruleNames,
                  };
                }
                const distributedSoFar = groupRawItemAllocs
                  .slice(0, idx)
                  .reduce((s, a) => s + roundMoney(groupQuantityDiscount * (a.amount / groupRawAllocSum)), 0);
                return {
                  itemIndex: entry.localIdx,
                  productId: entry.productId,
                  units: entry.units,
                  amount: idx === groupRawItemAllocs.length - 1
                    ? roundMoney(Math.max(0, groupQuantityDiscount - distributedSoFar))
                    : roundMoney(groupQuantityDiscount * (entry.amount / groupRawAllocSum)),
                  ruleNames: entry.ruleNames,
                };
              })
            : undefined;

        const baseEarnedPoints = loyaltyEnabled ? group.items.reduce((sum, item) => sum + item.points, 0) : 0;
        const groupEarnedPoints = Math.round(baseEarnedPoints * tierMultiplier);
        const groupTotal = roundMoney(groupSubtotal + deliveryPerGroup);

        const groupDeliveryTime =
          group.dateStr === todayStr && data.orderType === "IMMEDIATE"
            ? deliveryTimeDisplay
            : data.scheduledTime || (data.needsDelivery ? "Almuerzo / Vianda" : "Retiro");

        const isPointsAwardedDirect = (adminDirectPaid ? initialPaymentStatus === "PAID" || initialOrderStatus === "DELIVERED" : initialOrderStatus === "DELIVERED") && targetClientId !== null && groupEarnedPoints > 0;

        const order = await tx.order.create({
          data: {
            trackingTokenHash: tracking.tokenHash,
            clientName: data.clientName,
            clientPhone: data.clientPhone,
            whatsappOptIn,
            whatsappOptInAt: whatsappOptIn ? new Date() : null,
            needsDelivery: data.needsDelivery,
            deliveryAddress: data.needsDelivery ? data.deliveryAddress : null,
            deliveryTime: groupDeliveryTime,
            deliverySlotId: group.dateStr === todayStr ? finalSlotId : null,
            orderType: group.orderType,
            scheduledDate: group.scheduledDate,
            scheduledTime: groupDeliveryTime,
            paymentMethod: data.paymentMethod,
            transferInstructions: data.paymentMethod === "TRANSFER" ? {
              alias: config.transferAlias.trim(),
              cbu: config.transferCbu.trim(),
              holder: config.transferHolder.trim(),
              whatsapp: normalizeTransferWhatsApp(config.transferWhatsApp),
            } : undefined,
            total: groupTotal,
            quantityDiscountAmount: groupQuantityDiscount,
            discountDetails: (quantityDiscount || consumedRouletteWinId || consumedRedemptionId || extraDiscountAmount > 0 || data.needsDelivery) ? {
              ...(quantityDiscount ? {
                ...quantityDiscount,
                allocatedAmount: groupQuantityDiscount,
                ...(groupItemAllocations?.length ? { itemAllocations: groupItemAllocations } : {}),
              } : {}),
              ...(extraDiscountAmount > 0 ? { extraDiscountAmount } : {}),
              ...(data.needsDelivery ? { deliveryCost: deliveryPerGroup } : {}),
              ...(consumedRouletteWinId ? { rouletteWinId: consumedRouletteWinId } : {}),
              ...(consumedRedemptionId ? { redemptionId: consumedRedemptionId } : {}),
            } : undefined,
            status: initialOrderStatus,
            paymentStatus: initialPaymentStatus,
            clientId: targetClientId,
            earnedPoints: groupEarnedPoints,
            pointsAwarded: isPointsAwardedDirect,
            stockCommitted: true,
            inventorySnapshot: makeInventorySnapshot(group.items.flatMap(item => item.stockRequirements), group.items.filter(item => item.missingRecipe).length),
            tenantId: tenant.id,
            locationId: tenant.primaryLocationId || null,
            items: {
              create: group.items.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                subtotal: item.subtotal,
                notes: item.notes,
                isHalfAndHalf: item.isHalfAndHalf,
                secondHalfProductId: item.secondHalfProductId,
                removedIngredients: { create: item.removedIngredientIds.map((ingredientId) => ({ ingredientId })) },
                addedExtras: { create: item.extras.map((extra) => ({ extraId: extra.id, price: extra.price })) },
                comboItems: {
                  create: item.comboItems.map((comboItem) => ({
                    productId: comboItem.productId,
                    quantity: comboItem.quantity,
                    pieces: comboItem.pieces ?? null,
                    removedIngredients: { create: comboItem.removedIngredientIds.map((ingredientId) => ({ ingredientId })) },
                  })),
                },
              })),
            },
            history: { create: { status: initialOrderStatus } },
          },
        });

        if (isPointsAwardedDirect && targetClientId) {
          await tx.client.update({
            where: { id: targetClientId },
            data: { points: { increment: groupEarnedPoints } },
          });
        }

        for (const entry of makeInventorySnapshot(group.items.flatMap(item => item.stockRequirements)).entries) {
          await changeIngredientStock(tx as never, { tenantId: tenant.id, ingredientId: entry.ingredientId, quantity: -entry.required, type: "RESERVE", reason: "Reserva de pedido", orderId: order.id });
        }
        createdOrders.push(order);
      }
      if (data.paymentMethod === "TRANSFER") {
        const amount = roundMoney(createdOrders.reduce((sum, order) => sum + order.total, 0));
        await tx.order.updateMany({
          where: { id: { in: createdOrders.map((order) => order.id) } },
          data: { transferInstructions: {
            alias: config.transferAlias.trim(),
            cbu: config.transferCbu.trim(),
            holder: config.transferHolder.trim(),
            whatsapp: normalizeTransferWhatsApp(config.transferWhatsApp),
            total: amount,
          } },
        });
      }

      if (consumedRedemptionId) {
        await tx.pointRedemption.update({ where: { id: consumedRedemptionId }, data: { usedOrderId: createdOrders[0].id } });
      }

      return {
        orders: createdOrders,
        primaryOrder: createdOrders[0],
        stockRequirements,
        totalGrand: roundMoney(createdOrders.reduce((sum, o) => sum + o.total, 0)),
        consumedRedemptionId,
        consumedRouletteWinId,
      };
    });

    const primaryOrder = result.primaryOrder;
    let mpInitPoint: string | undefined;

    const resolvedMpAccessToken = mpCreds?.accessToken;

    if (primaryOrder.paymentMethod === "MP" && resolvedMpAccessToken && result.totalGrand > 0) {
      const baseUrl = await getRequestOrigin();
      const webhookBaseUrl = process.env.BASE_URL;
      if (!webhookBaseUrl || (!webhookBaseUrl.startsWith("https://") && process.env.NODE_ENV === "production")) {
        throw new Error("BASE_URL_INVALID");
      }
      try {
        const preference = new Preference(new MercadoPagoConfig({ accessToken: resolvedMpAccessToken, options: { timeout: 8000 } }));
        const created = await preference.create({
          body: {
            items: [{
              id: primaryOrder.id,
              title: result.orders.length > 1 ? `Plan Semanal (${result.orders.length} pedidos)` : `Pedido ${tenant.name || "OnlyFood"}`,
              quantity: 1,
              unit_price: result.totalGrand,
              currency_id: "ARS"
            }],
            external_reference: primaryOrder.id,
            back_urls: {
              success: `${baseUrl}/track/${primaryOrder.id}?status=approved&token=${tracking.token}`,
              failure: `${baseUrl}/track/${primaryOrder.id}?status=failure&token=${tracking.token}`,
              pending: `${baseUrl}/track/${primaryOrder.id}?status=pending&token=${tracking.token}`,
            },
            auto_return: "approved",
            notification_url: `${webhookBaseUrl}/api/webhooks/mercadopago?tenant=${encodeURIComponent(tenant.id)}`,
          },
        });

        if (!created.id || !created.init_point) throw new Error("MP_PREFERENCE_FAILED");

        // Associate preference ID with all orders in the batch
        for (const ord of result.orders) {
          await db.order.update({ where: { id: ord.id }, data: { mpPreferenceId: created.id } });
        }

        mpInitPoint = created.init_point;
      } catch (error) {
        await db.$transaction(async (tx) => {
          for (const ord of result.orders) {
            await tx.order.update({ where: { id: ord.id }, data: { status: "CANCELLED", stockCommitted: false, history: { create: { status: "CANCELLED" } } } });
          }
          for (const requirement of result.stockRequirements) {
            await changeIngredientStock(tx as never, { tenantId: tenant.id, ingredientId: requirement.ingredientId, quantity: requirement.required, returnUnitCost: requirement.unitCost, type: "RELEASE", reason: "Compra cancelada: no se pudo iniciar Mercado Pago", orderId: result.primaryOrder.id });
          }

          if (result.consumedRedemptionId) {
            await tx.pointRedemption.updateMany({
              where: { id: result.consumedRedemptionId, usedOrderId: result.primaryOrder.id },
              data: { status: "AVAILABLE", usedAt: null, usedOrderId: null },
            });
          }
          if (result.consumedRouletteWinId) {
            await tx.rouletteWin.updateMany({ where: { id: result.consumedRouletteWinId }, data: { claimedAt: null } });
          }
        });
        console.error("MP Preference Error:", error);
        return { success: false, error: "No se pudo iniciar el pago. El pedido fue cancelado sin cargo." };
      }
    }

    if (primaryOrder.paymentMethod === "CASH" || primaryOrder.paymentMethod === "ADMIN") {
      for (const ord of result.orders) {
        after(() => dispatchOrderPrint(ord.id, { tenantId: tenant.id }).catch((error) => console.error("Automatic print failed", { orderId: ord.id, error })));
      }
      const notificationIds = (await Promise.all(
        result.orders.map((order) => queueOrderWhatsAppNotification(order.id, "ORDER_CONFIRMED", tenant.id)),
      )).filter((id): id is string => Boolean(id));
      if (notificationIds.length) {
        after(() => Promise.allSettled(notificationIds.map((id) => dispatchWhatsAppNotification(id, tenant.id))));
      }
    }

    revalidatePath("/admin/live");
    return {
      success: true,
      orderId: primaryOrder.id,
      trackingToken: tracking.token,
      allOrderIds: result.orders.map(o => o.id),
      isMultiDay: result.orders.length > 1,
      mpInitPoint
    };
  } catch (error) {
    console.error("Order creation failed:", error);
    const code = error instanceof Error ? error.message : "";
    if (code.startsWith("SCHEDULED_DAY_MISMATCH:")) {
      const parts = code.split(":");
      const prodName = decodeURIComponent(parts[1] || "Producto");
      const daysLabel = decodeURIComponent(parts[2] || "otros días");
      return {
        success: false,
        error: `El producto "${prodName}" solo se elabora los días ${daysLabel}. Por favor programá tu pedido para esa fecha.`
      };
    }
    if (code.startsWith("STOCK_SHORTAGE:")) {
      try {
        const issues = JSON.parse(decodeURIComponent(code.slice("STOCK_SHORTAGE:".length))) as InventoryIssue[];
        return { success: false, error: `No hay stock suficiente para completar el pedido. ${issues.map(formatInventoryIssue).join(". ")}` };
      } catch {
        return { success: false, error: "Uno de los productos se quedó sin stock." };
      }
    }
    const messages: Record<string, string> = {
      LOGIN_REQUIRED: "Para confirmar tu pedido, registrate o iniciá sesión.",
      STORE_CLOSED: "El local está cerrado en este momento para pedidos inmediatos.",
      IMMEDIATE_ORDERS_DISABLED: "Los pedidos para el momento están desactivados. Podés programar tu pedido para mañana o por encargo.",
      SCHEDULED_TOMORROW_DISABLED: "Los pedidos programados para mañana no están habilitados actualmente.",
      ADVANCE_ORDERS_DISABLED: "Los pedidos por encargo no están habilitados actualmente.",
      PAYMENT_DISABLED: "Ese medio de pago no está disponible.",
      TIER_PAYMENT_RESTRICTED: "Este premio no es válido para el medio de pago elegido. Seleccioná uno compatible con las condiciones del nivel.",
      SLOT_UNAVAILABLE: "El horario seleccionado acaba de agotarse.",
      SLOT_REQUIRED: "Seleccioná uno de los horarios disponibles para hoy.",
      PRODUCT_UNAVAILABLE: "Uno de los productos ya no está disponible.",
      INVALID_HALF: "Combinación de mitades no permitida.",
      INVALID_EXTRA: "Uno de los agregados seleccionados no es válido.",
      INVALID_INGREDIENT: "Uno de los ingredientes seleccionados no es válido.",
      INVALID_TOTAL: "El total del pedido no es válido.",
      BASE_URL_INVALID: "La URL base del sitio no está configurada correctamente.",
      STORE_UNAVAILABLE: "El local no está disponible.",
    };
    return { success: false, error: messages[code] || "No se pudo procesar el pedido. Revisá los datos ingresados." };
  }
}
