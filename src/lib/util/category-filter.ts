import { HttpTypes } from "@medusajs/types"

export const filterOptions: Record<string, readonly string[]> = {
  laptops: ["HP", "Lenovo", "ASUS", "Acer", "Dell", "MSI"],
  computadoras: ["HP", "Lenovo", "ASUS", "Acer", "Dell", "MSI"],
  "memorias-ram": ["SO-DIMM", "DIMM", "DDR4", "DDR5", "Kingston", "Corsair", "Hiksemi"],
  procesadores: ["Intel", "AMD", "Ryzen", "Core Ultra"],
  "tarjetas-de-video": ["ASUS", "MSI", "Gigabyte", "NVIDIA", "Radeon"],
  almacenamiento: ["NVMe", "SATA", "SSD", "Kingston", "Western Digital", "Samsung"],
}

export function normalizeCategoryText(text: string): string {
  return (text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
}

function hasWord(text: string, term: string) {
  return (` ${text} `).includes(` ${term} `)
}

// The supplier uses short product names such as NB AS (ASUS) and NB HP.
// Match primarily the commercial name, not generic text in the description.
export function matchesCategoryFilter(
  product: HttpTypes.StoreProduct,
  rawTerm: string
): boolean {
  const term = normalizeCategoryText(rawTerm)
  if (!term) return true
  const name = normalizeCategoryText(product.title || "")
  const supplierBrand = normalizeCategoryText(String(product.metadata?.brand_name || ""))
  const commercialName = normalizeCategoryText(String(product.metadata?.suppcom_title || ""))
  const candidate = [name, commercialName, supplierBrand].join(" ")
  // Many Deltron notebooks use generic names (e.g. "NB 14 EB6G2I")
  // while the internal SKU encodes the actual manufacturer.
  const sku = normalizeCategoryText(product.variants?.[0]?.sku || "")
  const skuBrands: Record<string, RegExp> = {
    ASUS: /^NBAS/,
    HP: /^NBW?HP/,
    LENOVO: /^NB(?:LV|LN|LE)/,
    ACER: /^NBAC/,
    DELL: /^NBDL/,
    MSI: /^NBMS/,
  }
  if (skuBrands[term]?.test(sku)) return true

  const special: Record<string, RegExp> = {
    ASUS: /(?:^| )NB AS(?: |$)|(?:^| )ASUS(?: |$)/,
    HP: /(?:^| )NBW?HP|(?:^| )HP(?: |$)/,
    LENOVO: /(?:^| )NB LV|(?:^| )LENOVO(?: |$)/,
    ACER: /(?:^| )NB AC|(?:^| )ACER(?: |$)/,
    DELL: /(?:^| )NB DL|(?:^| )DELL(?: |$)/,
    MSI: /(?:^| )NB MSI|(?:^| )MSI(?: |$)/,
    "SO DIMM": /(?:^| )SO DIMM(?: |$)|(?:^| )SODIMM(?: |$)/,
    DIMM: /(?:^| )DIMM(?: |$)|(?:^| )UDIMM(?: |$)/,
    DDR4: /(?:^| )DDR4(?: |$)|(?:^| )D4(?: |$)/,
    DDR5: /(?:^| )DDR5(?: |$)|(?:^| )D5(?: |$)/,
    RYZEN: /(?:^| )RYZEN(?: |$)|(?:^| )AMD(?: |$)/,
    "CORE ULTRA": /(?:^| )CORE ULTRA(?: |$)|(?:^| )ULTRA(?: |$)/,
  }
  if (special[term]) return special[term].test(candidate)
  if (hasWord(candidate, term) || candidate.includes(term)) return true
  // Generic terms: allow useful technical descriptions as a last resort.
  const text = normalizeCategoryText(product.description || "")
  return hasWord(text, term) || text.includes(term)
}
