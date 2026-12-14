"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgePercent, CalendarClock, Check, Flame, Loader2, PackagePlus, Pencil, Power, Search, Sparkles, Tag } from "lucide-react";
import { toggleQuantityDiscountAction, upsertQuantityDiscountAction } from "@/app/actions/admin-promotions";
import { calculateBestQuantityDiscount } from "@/lib/quantity-discounts";
import { formatOfferBadge } from "@/lib/offer-presentation";

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-orange-500";
const emptyDraft = {
  id: null as string | null,
  name: "",
  description: "",
  badgeText: "",
  minQuantity: 1,
  type: "PERCENT",
  value: 20,
  priority: 0,
  startsAt: "",
  endsAt: "",
  isActive: true,
  productIds: [] as string[],
};

function localDate(value?: string | Date | null) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function PromotionsClient({ products, promotions }: { products: any[]; promotions: any[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<any>(emptyDraft);
  const [previewProduct, setPreviewProduct] = useState("");
  const [previewQuantity, setPreviewQuantity] = useState(1);
  const [productSearch, setProductSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const selectedPreview =
    products.find((product) => product.id === previewProduct && draft.productIds.includes(product.id)) ||
    products.find((product) => draft.productIds.includes(product.id));
  const exampleSubtotal = selectedPreview ? selectedPreview.basePrice * previewQuantity : 0;
  const exampleDiscount = selectedPreview
    ? calculateBestQuantityDiscount(
        [{ productId: selectedPreview.id, quantity: previewQuantity, unitPrice: selectedPreview.basePrice, basePrice: selectedPreview.basePrice }],
        [{ ...draft, id: draft.id || "preview" }],
      )
    : null;

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category?.name && p.category.name.toLowerCase().includes(q)),
    );
  }, [products, productSearch]);

  const activeCount = promotions.filter((p) => p.isActive).length;
  const individualCount = promotions.filter((p) => p.isActive && p.minQuantity === 1).length;
  const quantityCount = promotions.filter((p) => p.isActive && p.minQuantity >= 2).length;

  const edit = (promotion: any) => {
    setDraft({
      ...promotion,
      badgeText: promotion.badgeText || "",
      description: promotion.description || "",
      startsAt: localDate(promotion.startsAt),
      endsAt: localDate(promotion.endsAt),
      productIds: promotion.products.map((item: any) => item.productId),
    });
    setPreviewQuantity(Math.max(1, promotion.minQuantity || 1));
  };

  const toggleProduct = (id: string) =>
    setDraft((current: any) => ({
      ...current,
      productIds: current.productIds.includes(id)
        ? current.productIds.filter((item: string) => item !== id)
        : [...current.productIds, id],
    }));

  const applyTemplate = (templateKey: string) => {
    if (templateKey === "ind_percent") {
      setDraft((d: any) => ({ ...d, minQuantity: 1, type: "PERCENT", value: 20, badgeText: d.badgeText || "20% OFF" }));
      setPreviewQuantity(1);
    } else if (templateKey === "ind_final") {
      setDraft((d: any) => ({ ...d, minQuantity: 1, type: "FINAL_PRICE", value: 7500, badgeText: d.badgeText || "OFERTA" }));
      setPreviewQuantity(1);
    } else if (templateKey === "ind_amount") {
      setDraft((d: any) => ({ ...d, minQuantity: 1, type: "AMOUNT", value: 1500, badgeText: d.badgeText || "-$1.500" }));
      setPreviewQuantity(1);
    } else if (templateKey === "2x1") {
      setDraft((d: any) => ({ ...d, minQuantity: 2, type: "PERCENT", value: 50, badgeText: "2x1" }));
      setPreviewQuantity(2);
    } else if (templateKey === "pack5") {
      setDraft((d: any) => ({ ...d, minQuantity: 5, type: "PERCENT", value: 10, badgeText: d.badgeText || "PACK x5" }));
      setPreviewQuantity(5);
    }
  };

  const save = async () => {
    setBusy(true);
    setMessage(null);
    const result = await upsertQuantityDiscountAction({
      ...draft,
      badgeText: draft.badgeText?.trim() || null,
      startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : null,
      endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : null,
    });
    setBusy(false);
    if (!result.success) return setMessage(result.error || "No se pudo guardar.");
    setDraft(emptyDraft);
    setPreviewQuantity(1);
    router.refresh();
  };

  const changeStatus = async (promotion: any) => {
    setBusy(true);
    setMessage(null);
    const result = await toggleQuantityDiscountAction(promotion.id, !promotion.isActive);
    setBusy(false);
    if (!result.success) return setMessage(result.error || "No se pudo actualizar.");
    router.refresh();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950">Promos y ofertas</h1>
          <p className="text-sm text-slate-500">
            Creá ofertas para pedidos individuales (desde 1 unidad) o promos por cantidad. Se destacan en la PWA y descuentan automáticamente en el carrito y al pagar.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-black">
          <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-700">{activeCount} activas</span>
          <span className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 text-orange-700">{individualCount} individuales</span>
          <span className="rounded-xl border border-purple-200 bg-purple-50 px-3 py-1.5 text-purple-700">{quantityCount} por cantidad</span>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700">
          {message}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_440px]">
        <section className="space-y-3">
          {promotions.length === 0 ? (
            <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed bg-white p-8 text-center text-slate-400">
              <div>
                <BadgePercent className="mx-auto mb-3 size-10" />
                <p className="font-bold text-slate-600">Todavía no hay promos ni ofertas creadas.</p>
                <p className="mt-1 text-xs">Usá el formulario de la derecha para lanzar una oferta individual o por cantidad.</p>
              </div>
            </div>
          ) : (
            promotions.map((promotion) => {
              const matchedProducts = products.filter((product) =>
                promotion.products.some((item: any) => item.productId === product.id),
              );
              const isIndividual = promotion.minQuantity === 1;
              const badge = formatOfferBadge(promotion, matchedProducts[0]?.basePrice);
              return (
                <article key={promotion.id} className="rounded-2xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-black text-slate-900">{promotion.name}</h2>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                            promotion.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {promotion.isActive ? "ACTIVA" : "INACTIVA"}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                            isIndividual ? "bg-orange-100 text-orange-700" : "bg-purple-100 text-purple-700"
                          }`}
                        >
                          {isIndividual ? "INDIVIDUAL · 1+ u." : `PACK · cada ${promotion.minQuantity} u.`}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-black text-amber-800">
                          <Tag className="size-3" /> {badge}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">{promotion.description || "Sin descripción visible"}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          edit(promotion);
                          document.getElementById("promo-editor-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                        }}
                        className="rounded-xl border p-2 text-slate-600 hover:bg-slate-50"
                        title="Editar"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => changeStatus(promotion)}
                        className="rounded-xl border p-2 text-slate-600 hover:bg-slate-50"
                        title={promotion.isActive ? "Desactivar" : "Activar"}
                      >
                        <Power className="size-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-orange-50 p-3">
                      <p className="text-[10px] font-bold uppercase text-orange-600">Aplicación</p>
                      <p className="font-black text-slate-900">
                        {isIndividual ? "Desde 1 unidad" : `Cada ${promotion.minQuantity} unidades`}
                      </p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 p-3">
                      <p className="text-[10px] font-bold uppercase text-emerald-600">Beneficio</p>
                      <p className="font-black text-slate-900">
                        {promotion.type === "PERCENT"
                          ? `${promotion.value}% OFF`
                          : promotion.type === "AMOUNT"
                            ? `-$${Number(promotion.value).toLocaleString("es-AR")} OFF`
                            : `$${Number(promotion.value).toLocaleString("es-AR")} final`}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Prioridad</p>
                      <p className="font-black text-slate-900">{promotion.priority}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {matchedProducts.map((p) => (
                      <span key={p.id} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {p.name}
                      </span>
                    ))}
                  </div>

                  {(promotion.startsAt || promotion.endsAt) && (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                      <CalendarClock className="size-3.5" />
                      {promotion.startsAt ? `Desde ${new Date(promotion.startsAt).toLocaleString("es-AR")}` : "Desde ahora"} ·{" "}
                      {promotion.endsAt ? `hasta ${new Date(promotion.endsAt).toLocaleString("es-AR")}` : "sin vencimiento"}
                    </p>
                  )}
                </article>
              );
            })
          )}
        </section>

        <aside id="promo-editor-panel" className="h-fit rounded-2xl border bg-white p-5 shadow-sm xl:sticky xl:top-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-black text-slate-950">
                <Flame className="size-4 text-orange-600" />
                {draft.id ? "Editar promo / oferta" : "Nueva promo / oferta"}
              </h2>
              <p className="text-xs text-slate-500">
                Aplica automáticamente en carrito y checkout. Si varias compiten, gana el mayor ahorro.
              </p>
            </div>
            {draft.id && (
              <button
                type="button"
                onClick={() => {
                  setDraft(emptyDraft);
                  setPreviewQuantity(1);
                }}
                className="text-xs font-bold text-orange-600 hover:underline"
              >
                Crear nueva
              </button>
            )}
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-600">
              Plantilla rápida
              <select
                aria-label="Plantilla de promoción"
                className={`${inputClass} mt-1`}
                value=""
                onChange={(event) => {
                  if (event.target.value) applyTemplate(event.target.value);
                }}
              >
                <option value="">Elegí una plantilla…</option>
                <option value="ind_percent">🔥 Oferta individual · 20% OFF (desde 1 unidad)</option>
                <option value="ind_final">⚡ Oferta individual · Precio especial ($) (desde 1 u.)</option>
                <option value="ind_amount">💸 Oferta individual · Descuento fijo (-$) (desde 1 u.)</option>
                <option value="2x1">🎉 Promo 2x1 (50% OFF cada 2 unidades)</option>
                <option value="pack5">📦 Pack x5 · 10% OFF cada 5 unidades</option>
              </select>
            </label>

            <div>
              <label className="block text-xs font-bold text-slate-600">
                Nombre de la promo
                <input
                  aria-label="Nombre de la promo"
                  placeholder="Ej. Burger Clásica en Oferta / Martes 2x1"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className={`${inputClass} mt-1`}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-slate-600">
                Etiqueta visual (opcional)
                <input
                  aria-label="Etiqueta visual (opcional)"
                  maxLength={40}
                  placeholder="Ej. FLASH, 2x1, -20%"
                  value={draft.badgeText}
                  onChange={(e) => setDraft({ ...draft, badgeText: e.target.value })}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="text-xs font-bold text-slate-600">
                Prioridad
                <input
                  type="number"
                  value={draft.priority}
                  onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) })}
                  className={`${inputClass} mt-1`}
                />
              </label>
            </div>

            <textarea
              aria-label="Descripción visible"
              placeholder="Descripción corta (ej. Solo por hoy en pedidos online)"
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              rows={2}
              className={inputClass}
            />

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">Cantidad mínima</label>
                <div className="flex gap-1">
                  {[1, 2, 3, 5].map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => {
                        setDraft({ ...draft, minQuantity: qty });
                        setPreviewQuantity(qty);
                      }}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-black transition-colors ${
                        draft.minQuantity === qty
                          ? "bg-orange-600 text-white"
                          : "border bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {qty === 1 ? "1 (Individual)" : `x${qty}`}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min="1"
                value={draft.minQuantity}
                onChange={(e) => setDraft({ ...draft, minQuantity: Math.max(1, Number(e.target.value) || 1) })}
                className={inputClass}
              />
              <p className="text-[11px] text-slate-500">
                {draft.minQuantity === 1
                  ? "Aplica desde 1 unidad (ideal para ofertas en pedidos individuales)."
                  : `Aplica por cada grupo completo de ${draft.minQuantity} unidades.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-slate-600">
                Modalidad
                <select
                  value={draft.type}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value })}
                  className={`${inputClass} mt-1`}
                >
                  <option value="PERCENT">Porcentaje (% OFF)</option>
                  <option value="FINAL_PRICE">Precio final ($)</option>
                  <option value="AMOUNT">Descuento fijo (-$)</option>
                </select>
              </label>
              <label className="text-xs font-bold text-slate-600">
                {draft.type === "PERCENT"
                  ? "Porcentaje (%)"
                  : draft.type === "AMOUNT"
                    ? draft.minQuantity === 1
                      ? "Descuento c/u ($)"
                      : "Descuento por grupo ($)"
                    : draft.minQuantity === 1
                      ? "Precio promo c/u ($)"
                      : "Precio por grupo ($)"}
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={draft.value}
                  onChange={(e) => setDraft({ ...draft, value: Number(e.target.value) })}
                  className={`${inputClass} mt-1`}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-slate-600">
                Comienza (opcional)
                <input
                  type="datetime-local"
                  value={draft.startsAt}
                  onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="text-xs font-bold text-slate-600">
                Finaliza (opcional)
                <input
                  type="datetime-local"
                  value={draft.endsAt}
                  onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })}
                  className={`${inputClass} mt-1`}
                />
              </label>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm font-bold text-slate-800">
              <input
                type="checkbox"
                checked={draft.isActive}
                onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                className="size-4 accent-orange-600"
              />
              Promo / oferta activa en la tienda
            </label>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-600">Productos incluidos ({draft.productIds.length})</p>
                <div className="flex gap-2 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setDraft((d: any) => ({ ...d, productIds: products.map((p) => p.id) }))}
                    className="text-orange-600 hover:underline"
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft((d: any) => ({ ...d, productIds: [] }))}
                    className="text-slate-500 hover:underline"
                  >
                    Limpiar
                  </button>
                </div>
              </div>
              <div className="relative mb-2">
                <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
                <input
                  placeholder="Filtrar productos o categoría..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className={`${inputClass} py-2 pl-9 text-xs`}
                />
              </div>
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border p-2">
                {filteredProducts.map((product) => {
                  const selected = draft.productIds.includes(product.id);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => toggleProduct(product.id)}
                      className={`flex w-full items-center justify-between rounded-lg p-2 text-left text-sm ${
                        selected ? "bg-emerald-50 text-emerald-800" : "hover:bg-slate-50"
                      }`}
                    >
                      <span>
                        <strong className="block">{product.name}</strong>
                        <small className="text-slate-500">
                          {product.category?.name || "Sin categoría"} · ${product.basePrice.toLocaleString("es-AR")}
                        </small>
                      </span>
                      {selected && <Check className="size-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <section className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm">
              <h3 className="flex items-center gap-1.5 font-bold text-orange-950">
                <Sparkles className="size-4 text-orange-600" /> Vista previa del cálculo
              </h3>
              <label className="mt-2 block text-xs font-bold text-slate-700">
                Producto de ejemplo
                <select
                  aria-label="Producto de ejemplo"
                  value={selectedPreview?.id || ""}
                  onChange={(event) => setPreviewProduct(event.target.value)}
                  className={`${inputClass} mt-1`}
                >
                  {products
                    .filter((product) => draft.productIds.includes(product.id))
                    .map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="mt-2 block text-xs font-bold text-slate-700">
                Cantidad de ejemplo
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={previewQuantity}
                  onChange={(event) => setPreviewQuantity(Math.max(1, Math.min(100, Number(event.target.value) || 1)))}
                  className={`${inputClass} mt-1`}
                />
              </label>
              {selectedPreview ? (
                <div className="mt-2 space-y-1 text-xs font-bold text-slate-800">
                  <p>
                    Antes: <span className="line-through text-slate-500">${exampleSubtotal.toLocaleString("es-AR")}</span> · Ahorro:{" "}
                    <span className="text-emerald-700">-${(exampleDiscount?.amount || 0).toLocaleString("es-AR")}</span> · Final:{" "}
                    <span className="text-orange-700">${(exampleSubtotal - (exampleDiscount?.amount || 0)).toLocaleString("es-AR")}</span>
                  </p>
                  <p className="text-[11px] font-medium text-slate-600">
                    Etiqueta en tienda: <strong>{formatOfferBadge(draft, selectedPreview.basePrice)}</strong>
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-600">Elegí al menos un producto para simular el descuento.</p>
              )}
            </section>

            <button
              type="button"
              disabled={busy || draft.productIds.length === 0}
              onClick={save}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-sm font-black text-white disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <PackagePlus className="size-4" />}
              {draft.id ? "Guardar cambios" : "Crear promo / oferta"}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
