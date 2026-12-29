import { HttpTypes } from "@medusajs/types"
import { unstable_cache } from "next/cache"

/**
 * Emergency read-only fallback for the Laptops landing page.
 *
 * The supplier importer reported successful assignments, but the Medusa Store
 * API currently returns no members for /categories/laptops. This fetches
 * published storefront products directly and identifies notebooks by SKU and
 * model name, so category navigation works while backend associations are
 * repaired. Never writes to Medusa or changes prices.
 *
 * Cached by region for five minutes to avoid repeated full catalog scans.
 */
const fetchPublishedLaptops = unstable_cache(
  async (regionId: string): Promise<HttpTypes.StoreProduct[]> => {
    const base = process.env.MEDUSA_BACKEND_URL?.replace(/\/$/, "")
    const key = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
    if (!base || !key) {
      throw new Error("SUPPCOM: missing public Medusa catalog configuration")
    }

    const limit = 100
    const fields =
      "*variants.calculated_price,+variants.inventory_quantity,*variants.images,+metadata,+tags"

    async function getPage(offset: number) {
      const url = new URL(base + "/store/products")
      url.searchParams.set("region_id", regionId)
      url.searchParams.set("limit", String(limit))
      url.searchParams.set("offset", String(offset))
      url.searchParams.set("fields", fields)
      url.searchParams.set("order", "-created_at")

      const response = await fetch(url.toString(), {
        headers: { "x-publishable-api-key": key! },
        next: { revalidate: 300 },
      })
      if (!response.ok) {
        throw new Error(`SUPPCOM catalog fallback HTTP ${response.status}`)
      }
      return response.json() as Promise<{
        products: HttpTypes.StoreProduct[]
        count: number
      }>
    }

    const first = await getPage(0)
    const products = [...first.products]
    const pages = Math.ceil(first.count / limit)

    for (let start = 1; start < pages; start += 6) {
      const offsets = Array.from(
        { length: Math.min(6, pages - start) },
        (_, index) => (start + index) * limit
      )
      const chunks = await Promise.all(offsets.map(getPage))
      for (const chunk of chunks) products.push(...chunk.products)
    }

    const notebookTitle =
      /\b(?:NB\s|NOTEBOOK|LAPTOP|ZBOOK|VICTUS|LEGION|LOQ|VIVOBOOK|ZENBOOK|THINKPAD|IDEAPAD|PROBOOK|ELITEBOOK|PAVILION|MACBOOK|LATITUDE|INSPIRON|PRECISION|NITRO|PREDATOR|TUF\s|ROG\s)\b/i
    const notebookSku = /^NB(?:AS|W?HP|LV|LN|LE|AC|DL|MS|LEN|DE)/i
    const obviousDesktop = /\b(?:THINKSTATION|DESKTOP|TOWER|SFF|AIO|ALL IN ONE|MINI PC|MONITOR|PANTALLA|PLACA MADRE|MAINBOARD|WKS)\b/i

    const result = products.filter((product) => {
      const title = product.title || ""
      const sku = product.variants?.[0]?.sku || ""
      if (notebookSku.test(sku)) return true
      if (obviousDesktop.test(title) || /\bWS\b.*\bP2\b/i.test(title)) return false
      return notebookTitle.test(title)
    })

    return result.filter(
      (product, index, all) =>
        all.findIndex((other) => other.id === product.id) === index
    )
  },
  ["suppcom-published-laptops-catalog-v2"],
  { revalidate: 300 }
)

export async function listPublishedLaptopsFallback(countryCode: string) {
  const { getRegion } = await import("./regions")
  const region = await getRegion(countryCode)
  if (!region) return []
  return fetchPublishedLaptops(region.id)
}
