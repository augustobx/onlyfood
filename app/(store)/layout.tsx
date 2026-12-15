import { Navbar } from "@/components/Navbar";
import { MobilePwaNavigation } from "@/components/pwa/MobilePwaNavigation";
import { getLoggedClient } from "@/lib/auth";
import { ClientAccountOnboarding } from "@/components/ClientAccountOnboarding";
import { OrderReviewPrompt } from "@/components/OrderReviewPrompt";
import { getTenantContext, normalizeHostname } from "@/lib/tenant-context";
import { createTenantDb } from "@/lib/tenant-db";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { publicConfigSelect } from "@/lib/public-config";
import { isDarkStoreTheme } from "@/lib/store-themes";
import type { Metadata } from "next";
import { buildTenantMetadata } from "@/lib/tenant-branding";
import { isPlatformHostname } from "@/lib/platform-host";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

async function isPlatformRequest() {
  const requestHeaders = await headers();
  const hostname = normalizeHostname(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  return isPlatformHostname(hostname, process.env.BASE_DOMAIN, process.env.BASE_URL);
}

export async function generateMetadata(): Promise<Metadata> {
  if (await isPlatformRequest()) {
    return { title: "OnlyFood", description: "Administración de la plataforma OnlyFood" };
  }
  const tenant = await getTenantContext();
  const branding = await createTenantDb(tenant.id).systemConfig.findFirst({
    select: { appName: true, logoUrl: true },
  });
  return buildTenantMetadata(tenant, undefined, branding);
}

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (await isPlatformRequest()) redirect("/superadmin");

  const tenant = await getTenantContext();

  // FASE 8: Verificación estricta de estado de suscripción del Tenant
  if (tenant.status === "SUSPENDED" || tenant.status === "CANCELED") {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full text-center space-y-4 bg-slate-900/80 border border-slate-800 p-8 rounded-2xl shadow-2xl backdrop-blur-xl">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">{tenant.name || "Comercio"}</h1>
          <p className="text-sm text-slate-400">
            Esta tienda se encuentra temporalmente inactiva por administración. Por favor comunicate con el comercio para más información.
          </p>
          <div className="pt-4 border-t border-slate-800 text-xs text-slate-500 font-medium">
            NanoLabs OnlyFood SaaS Platform
          </div>
        </div>
      </div>
    );
  }

  const db = createTenantDb(tenant.id);
  const config = await db.systemConfig.findFirst({ select: publicConfigSelect });
  const account = await getLoggedClient(tenant.id);
  const recentOrder = account ? await db.order.findFirst({
    where: { clientId: account.id, status: { notIn: ["CANCELLED", "DELIVERED"] } },
    orderBy: { createdAt: "desc" }, select: { id: true, status: true, needsDelivery: true },
  }) : null;
  
  const primary = config?.primaryColor || '#f97316';
  const secondary = config?.secondaryColor || '#9333ea';
  const theme = config?.storeTheme || "URBAN_DARK";
  const isNexo = theme === "NEXO";
  const isUrbanDark = theme === "URBAN_DARK";
  const isCleanBoutique = theme === "CLEAN_BOUTIQUE";
  const isFastNeo = theme === "FAST_NEO";
  const isFreshMarket = theme === "FRESH_MARKET";
  const isRetroDiner = theme === "RETRO_DINER";
  const isComicFood = theme === "COMIC_FOOD_POP";
  const isArcadeKitchen = theme === "ARCADE_KITCHEN";
  const isSushiZen = theme === "SUSHI_ZEN";
  const isHalloween = theme === "HALLOWEEN";
  const isNexoNavidad = theme === "NEXO_NAVIDAD";
  const isNavidadClaro = theme === "NAVIDAD_CLARO";
  const isNavidadOscuro = theme === "NAVIDAD_OSCURO";

  const themeBgClass = isNavidadOscuro
    ? "theme-christmas-dark bg-[#07130f] text-[#faf6ec]"
    : isNavidadClaro
    ? "theme-christmas-light bg-[#fbf6ee] text-[#173327]"
    : isNexoNavidad
    ? "theme-nexo theme-nexo-navidad bg-[#061c14] text-[#faf6ec]"
    : isHalloween
    ? "bg-[#100b14] text-[#fff2e5]"
    : isSushiZen
    ? "bg-[#0b0e14] text-slate-100"
    : isComicFood
    ? "bg-[#fff7db] text-[#17121f]"
    : isArcadeKitchen
    ? "bg-[#090625] text-white"
    : isFreshMarket
    ? "bg-[#f4f0e6] text-[#173b2c]"
    : isRetroDiner
    ? "bg-[#f8d84a] text-[#251a32]"
    : isUrbanDark
    ? "bg-[#080a0f] text-white"
    : isCleanBoutique
    ? "bg-[#f6f3ee] text-stone-900"
    : isFastNeo
    ? "bg-slate-50 text-slate-900"
    : isNexo
    ? "theme-nexo bg-neutral-50"
    : "theme-original bg-neutral-50";

  return (
    <div
      className={`store-shell flex flex-col min-h-screen relative ${themeBgClass}`}
      data-store-theme={theme.toLowerCase()}
    >
      <style dangerouslySetInnerHTML={{__html: `
        :root {
          --brand-primary: ${primary};
          --brand-secondary: ${secondary};
        }
        
        /* Overrides for Primary */
        .bg-orange-50 { background-color: color-mix(in srgb, var(--brand-primary) 10%, white) !important; }
        .bg-orange-100 { background-color: color-mix(in srgb, var(--brand-primary) 20%, white) !important; }
        .bg-orange-500, .bg-orange-600, .hover\\:bg-orange-600:hover { background-color: var(--brand-primary) !important; }
        .text-orange-500, .text-orange-600 { color: var(--brand-primary) !important; }
        .border-orange-200, .border-orange-300, .border-orange-500 { border-color: var(--brand-primary) !important; }
        .ring-orange-500 { --tw-ring-color: var(--brand-primary) !important; }
        .shadow-orange-500\\/20, .shadow-orange-500\\/30, .shadow-[0_0_100px_rgba(249,115,22,0.4)] { 
            box-shadow: 0 10px 15px -3px color-mix(in srgb, var(--brand-primary) 30%, transparent) !important; 
        }

        /* Overrides for Secondary */
        .bg-purple-50 { background-color: color-mix(in srgb, var(--brand-secondary) 10%, white) !important; }
        .bg-purple-100 { background-color: color-mix(in srgb, var(--brand-secondary) 20%, white) !important; }
        .bg-purple-600, .bg-purple-700, .hover\\:bg-purple-700:hover { background-color: var(--brand-secondary) !important; }
        .text-purple-600, .text-purple-700, .text-purple-800 { color: var(--brand-secondary) !important; }
        .border-purple-200, .border-purple-400 { border-color: var(--brand-secondary) !important; }
        .ring-purple-600 { --tw-ring-color: var(--brand-secondary) !important; }
        
        .bg-brand-primary { background-color: var(--brand-primary) !important; }

        /* Protecciones de contraste para fondos claros en tema Sushi Zen */
        [data-store-theme="sushi_zen"] .bg-white,
        [data-store-theme="sushi_zen"] .bg-slate-50,
        [data-store-theme="sushi_zen"] .bg-slate-100,
        [data-store-theme="sushi_zen"] .bg-neutral-50,
        [data-store-theme="sushi_zen"] .bg-stone-50 {
          color: #0f172a;
        }

        [data-store-theme="sushi_zen"] .bg-white input:not([class*="text-white"]):not([class*="text-amber-"]):not([class*="text-rose-"]),
        [data-store-theme="sushi_zen"] .bg-slate-50 input:not([class*="text-white"]):not([class*="text-amber-"]):not([class*="text-rose-"]),
        [data-store-theme="sushi_zen"] .bg-slate-100 input:not([class*="text-white"]):not([class*="text-amber-"]):not([class*="text-rose-"]),
        [data-store-theme="sushi_zen"] input.bg-white,
        [data-store-theme="sushi_zen"] input.bg-slate-50,
        [data-store-theme="sushi_zen"] input.bg-slate-100,
        [data-store-theme="sushi_zen"] textarea.bg-white,
        [data-store-theme="sushi_zen"] textarea.bg-slate-50,
        [data-store-theme="sushi_zen"] textarea.bg-slate-100 {
          color: #0f172a !important;
        }

        [data-store-theme="sushi_zen"] input.bg-white::placeholder,
        [data-store-theme="sushi_zen"] input.bg-slate-50::placeholder,
        [data-store-theme="sushi_zen"] input.bg-slate-100::placeholder,
        [data-store-theme="sushi_zen"] textarea.bg-white::placeholder,
        [data-store-theme="sushi_zen"] textarea.bg-slate-50::placeholder,
        [data-store-theme="sushi_zen"] textarea.bg-slate-100::placeholder {
          color: #64748b !important;
        }
      `}} />
      
      {/* Background with optional blur */}
      {config?.backgroundUrl && (
         <div className="fixed inset-0 z-[-1] pointer-events-none">
            <img src={config.backgroundUrl} alt="bg" className={`w-full h-full object-cover ${config.backgroundBlur ? 'blur-md backdrop-blur-md opacity-80' : 'opacity-100'}`} />
         </div>
      )}
      
      <Navbar config={config} />
      <ClientAccountOnboarding />
      <OrderReviewPrompt tenantId={tenant.id} />
      <main className="store-main flex-1 w-full pb-20 sm:pb-0">
        {children}
      </main>
      <MobilePwaNavigation dark={isDarkStoreTheme(theme)}
        activeOrderId={recentOrder?.id}
        activeOrderStatus={recentOrder?.status}
        activeOrderNeedsDelivery={recentOrder?.needsDelivery}/>
      <footer
        className={`store-footer w-full py-6 mt-12 border-t ${
          isNavidadOscuro
            ? "bg-[#06100c] text-emerald-100/60 border-amber-400/20"
            : isNavidadClaro
            ? "bg-[#f5ede0] text-[#425e51] border-amber-900/15"
            : isNexoNavidad
            ? "bg-[#051610] text-amber-100/80 border-amber-400/25"
            : isSushiZen
            ? "bg-[#080b10] text-slate-500 border-amber-500/15"
            : isComicFood
            ? "bg-[#fff7db] text-[#17121f] border-[#17121f] border-t-[3px]"
            : isArcadeKitchen
            ? "bg-[#090625] text-cyan-200 border-cyan-300/60"
            : isUrbanDark
            ? "bg-[#060810] text-slate-600 border-slate-800/50"
            : isCleanBoutique
            ? "bg-[#f0ede6] text-stone-500 border-stone-300/50"
            : isFastNeo
            ? "bg-white text-slate-400 border-slate-200"
            : "bg-white text-muted-foreground border-slate-200"
        }`}
      >
        <div className="container max-w-7xl mx-auto px-4 text-center text-xs font-bold">
          <p>&copy; {new Date().getFullYear()} {tenant.name || config?.appName || 'OnlyFood'} Online. Todos los derechos reservados.</p>
        </div>
      </footer>
    </div>
  );
}
