import { getTenantDb } from "@/lib/tenant-db";
import { getTenantContext } from "@/lib/tenant-context";
import { notFound } from "next/navigation";
import { ProductDetailsClient } from "./ProductDetailsClient";

// 1. Cambiamos el tipo de params a Promise
export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {

  // 2. Esperamos a que los params lleguen
  const { id } = await params;
  const tenant = await getTenantContext();
  const db = await getTenantDb();
  const now = new Date();

  const product = await db.product.findUnique({
    where: { id: id }, // 3. Usamos 'id' directamente
    include: {
      ingredients: { include: { ingredient: true } },
      extras: {
        include: { extra: true }
      },
      comboItemsConfig: {
        include: {
          product: {
            include: {
              ingredients: { include: { ingredient: true } }
            }
          }
        }
      }
    }
  });

  if (!product || !product.isActive) {
    return notFound();
  }

  // Pre-fetch siblings if it's a Half to build Half-and-Half configurations
  let halfSiblings: any[] = [];
  if (product.allowHalf && !product.onlyHalf) {
    halfSiblings = await db.product.findMany({
      where: {
        categoryId: product.categoryId,
        id: { not: product.id },
        isActive: true,
        allowHalf: true
      },
      include: {
        ingredients: { include: { ingredient: true } }
      }
    });
  }

  const activeOffers = tenant.features.has("quantityDiscounts")
    ? await db.quantityDiscount.findMany({
        where: {
          isActive: true,
          products: { some: { productId: product.id } },
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
          ],
        },
        select: {
          id: true,
          name: true,
          description: true,
          badgeText: true,
          minQuantity: true,
          type: true,
          value: true,
          priority: true,
          products: { select: { productId: true } },
        },
        orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      })
    : [];

  return (
    <div className="max-w-3xl mx-auto">
      <ProductDetailsClient product={product} halfSiblings={halfSiblings} offers={activeOffers} />
    </div>
  );
}
