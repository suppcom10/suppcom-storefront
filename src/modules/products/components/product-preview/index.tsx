import { laptopInfo } from "@lib/util/laptop-info"
import { PhotoBrand, isSuppcomBranded } from "../../photo-brand"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "../thumbnail"
import PreviewPrice from "./price"
import { getProductPrice } from "@lib/util/get-product-price"
import { needsPriceConfirmation } from "@lib/util/price-guard"

// Approved storefront copy keyed by the existing catalog handles.
const campaignCardCopy: ReadonlyMap<string, { title: string; summary: string }> = new Map([
  ["hp-zbook-x-u7356h-32-1-v6-w11p-nbwhpdk9v8ltabm", {
    title: 'HP ZBook X 16"',
    summary: "Core Ultra 7 356H · 32GB RAM · 1TB SSD",
  }],
  ["nb-14-eb6g2i-u7355-16-512-w11p-nbhpdj2z8at", {
    title: 'HP Laptop 14" 16GB',
    summary: "Core Ultra 7 355 · 512GB SSD",
  }],
  ["nb-14-eb8g2i-u7355-32-512-w11p-nbhpdj1l0at", {
    title: 'HP Laptop 14" 32GB',
    summary: "Core Ultra 7 355 · 512GB SSD",
  }],
  ["hp-zbook8-u7-255h-16-512-v4-wp-nbwhpdm4h4ltabm", {
    title: "HP ZBook 8",
    summary: "Core Ultra 7 255H · 16GB RAM · 512GB SSD",
  }],
])

function cleanCommercialTitle(product: HttpTypes.StoreProduct): string {
  const custom = product.metadata?.suppcom_title
  if (typeof custom === "string" && custom.trim()) return custom.trim()

  const raw = (product.title || "Producto SUPPCOM").trim()
  return raw.split("/")[0].trim() || raw
}

function technicalSummary(product: HttpTypes.StoreProduct): string {
  const custom = product.metadata?.suppcom_short_specs
  if (typeof custom === "string" && custom.trim()) return custom.trim()

  const text = [product.title, product.description].filter(Boolean).join(" ")
  const cpu = text.match(/(?:Intel\s+Core\s+)?Ultra\s+[3579]\s+\d{3}[A-Z0-9]*/i)?.[0]
    ?? text.match(/(?:AMD\s+)?Ryzen\s+(?:AI\s+)?[3579]\s+\d{4,5}[A-Z0-9]*/i)?.[0]
    ?? text.match(/(?:Intel\s+)?Core\s+i[3579][\s-]?\d{4,5}[A-Z0-9]*/i)?.[0]

  const ram = text.match(/\b\d{1,3}\s*GB\s*(?:LPDDR\w*|DDR[345])\b/i)?.[0]
  const disk = text.match(/\b\d+(?:\.\d+)?\s*(?:TB|GB)\s*(?:SSD|NVMe)\b/i)?.[0]
  const normalizedCpu = cpu ? /^Ultra\b/i.test(cpu) ? `Intel Core ${cpu}` : cpu : null

  return [normalizedCpu, ram, disk].filter(Boolean).slice(0, 3).join(" · ")
}

type RamDetails = {
  capacity?: string
  generation?: string
  speed?: string
  format: "laptop" | "desktop" | "unknown"
}

function getRamDetails(product: HttpTypes.StoreProduct): RamDetails | null {
  const title = product.title || ""
  const description = product.description || ""
  const text = [title, description].join(" ")
  const normalized = text.toUpperCase()

  // No confundir RAM instalada en laptops con módulos de memoria vendidos por separado.
  const isRamModule =
    /\b(?:MEM\s+RAM|MEMORIA(?:S)?\s+RAM|RAM\s+(?:DDR|SODIMM|SO-DIMM|DIMM)|DDR[345]\s+(?:SO-?DIMM|UDIMM|DIMM)|SODIMM|SO-DIMM|UDIMM)\b/i.test(title) ||
    /\b(?:MEM\s+RAM|MEMORIA(?:S)?\s+RAM)\b/i.test(description)

  if (!isRamModule) return null

  const capacityMatch =
    normalized.match(/\b(\d{1,3})\s*(?:GB|G)\s*(?:\(\s*\d+\s*[X×]\s*\d+\s*\))?\b/) ||
    normalized.match(/\b(\d{1,3})\s*G\s+(?:DDR|D[345]\b)/)

  const capacity = capacityMatch ? `${capacityMatch[1]} GB` : undefined

  // Los títulos Deltron utilizan también D4/D5 como abreviación.
  const generationMatch = normalized.match(/\b(?:LP)?DDR\s*([345])\b/) ||
    normalized.match(/\bD([345])\b/)
  const generation = generationMatch ? `DDR${generationMatch[1]}` : undefined

  const speedMatch =
    normalized.match(/\b(\d{4})\s*(?:MHZ|MT\/S|MT\/S\b|MTS)\b/) ||
    normalized.match(/\b(?:DDR[345]|D[345])[-\s]*(\d{4})\b/) ||
    normalized.match(/\b(\d{4})\s*(?=D[345]\b)/)

  const speed = speedMatch ? `${speedMatch[1]} MHz` : undefined

  const format = /\b(?:SO[ -]?DIMM|SODIMM)\b/i.test(text)
    ? "laptop"
    : /\b(?:U-DIMM|UDIMM|LONG DIMM)\b/i.test(text)
      ? "desktop"
      : "unknown"

  return { capacity, generation, speed, format }
}

export default async function ProductPreview({
  product,
  isFeatured,
  region,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
}) {
  const campaign = campaignCardCopy.get(product.handle ?? "")
  const laptop = laptopInfo(product)
  const branded = isSuppcomBranded(product.thumbnail || product.images?.[0]?.url || "")
  const name = laptop?.title ?? campaign?.title ?? cleanCommercialTitle(product)
  const ramDetails = laptop ? null : getRamDetails(product)
  const summary =
    campaign?.summary ?? (ramDetails ? "" : technicalSummary(product))
  const price = getProductPrice({ product }).cheapestPrice
  const priceOnHold = needsPriceConfirmation(product)

  return (
    <LocalizedClientLink
      href={`/products/${product.handle}`}
      className="group block h-full"
    >
      <article
        data-testid="product-wrapper"
        className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-lg"
      >
        <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-white">
          {isFeatured && (
            <span className="absolute right-2 top-2 z-10 rounded-md bg-[#E6003D] px-2 py-1 text-[10px] font-bold text-white">
              Destacado
            </span>
          )}
          <div className={branded ? "w-full" : "absolute top-0 w-[83%]"}>
          <Thumbnail
            thumbnail={product.thumbnail}
            images={product.images}
            size="full"
            className="transition-transform duration-300 group-hover:scale-[1.025]"
          />
          </div>
          {!branded && <PhotoBrand />}
        </div>

        <div className="mt-3 flex flex-1 flex-col">
          {ramDetails && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className={`rounded-md px-2 py-1 text-[10px] font-bold leading-tight ${
                ramDetails.format === "laptop"
                  ? "bg-sky-50 text-sky-800"
                  : ramDetails.format === "desktop"
                    ? "bg-violet-50 text-violet-800"
                    : "bg-neutral-100 text-neutral-700"
              }`}>
                {ramDetails.format === "laptop"
                  ? "Para laptop · SO-DIMM"
                  : ramDetails.format === "desktop"
                    ? "Para PC · DIMM"
                    : "Formato por confirmar"}
              </span>
            </div>
          )}

          <h3
            className="min-h-[2.5rem] text-sm font-bold leading-snug text-neutral-900 transition-colors group-hover:text-[#E6003D]"
            data-testid="product-title"
          >
            {name}
          </h3>

          {ramDetails ? (
            <div className="mt-2 flex min-h-[2rem] flex-wrap content-start gap-1.5" aria-label="Características de memoria RAM">
              {ramDetails.capacity && (
                <span className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-[11px] font-bold text-neutral-900">
                  {ramDetails.capacity}
                </span>
              )}
              {ramDetails.generation && (
                <span className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-[11px] font-bold text-neutral-900">
                  {ramDetails.generation}
                </span>
              )}
              {ramDetails.speed && (
                <span className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-[11px] font-medium text-neutral-700">
                  {ramDetails.speed}
                </span>
              )}
            </div>
          ) : laptop ? null : (
            <p className="mt-1 min-h-[2rem] line-clamp-2 text-[11px] leading-4 text-neutral-600">
              {summary || "\u00a0"}
            </p>
          )}

          <div className="mt-auto pt-3">
            <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Disponible
            </p>
            <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-3">
              <div className="min-w-0 text-sm font-extrabold text-neutral-950 sm:text-base">
                {priceOnHold ? <span className="text-xs font-bold text-[#B3122D]">Precio por confirmar</span> : price ? <PreviewPrice price={price} /> : (
                  <span className="text-xs font-medium text-neutral-500">Consultar precio</span>
                )}
              </div>
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-50 text-neutral-600 transition-colors group-hover:bg-[#E6003D] group-hover:text-white"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </article>
    </LocalizedClientLink>
  )
}