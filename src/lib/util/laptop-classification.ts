import { HttpTypes } from "@medusajs/types"

/**
 * Strict SUPPCOM laptop classification. Never treat bags, peripherals, PC
 * workstations or other laptop-compatible accessories as notebooks.
 * Works on already-published Medusa products without exposing provider SKUs.
 */
export function isActualLaptop(product: HttpTypes.StoreProduct): boolean {
  const title = String(product.title || "").toUpperCase()
  const sku = String(product.variants?.[0]?.sku || "").toUpperCase().replace(/[^A-Z0-9]/g, "")

  // Real laptop SKUs of the supplier are NB-prefixed. Reject accessories even
  // if their descriptions or metadata mention laptops or Acer, ASUS, etc.
  const accessory =
    /\b(?:BOLSA|BOLSAS|MALETIN|MALETINES|MOCHILA|MOCHILAS|PORTACABLES|PORTA CABLES|SHOULDER BAG|TOPLOADER|TOP LOADER|BACKPACK|SLEEVE|COVER|BRIEFCASE|CARRY CASE|CARRY BAG|MALETIN PORTATIL|FUNDA|FUNDA[S]?|ESTUCHE|CARRYING CASE|MOUSE|MOUSEPAD|TECLADO|CABLE|ADAPTADOR|CARGADOR|BATERIA|SOPORTE|BASE PARA|COOLER|VENTILADOR|DOCK|DOCKING|HUB|REPRODUCTOR|MONITOR|PANTALLA|TOUCHPAD|LAPIZ|STYLUS|REPUESTO|BISAGRA|DISPLAY|TARJETA MADRE|MAINBOARD|AIO|ALL IN ONE|DESKTOP|TOWER|SFF|MINI PC|THINKSTATION|WKS|OEM|LICENCIA|LICENCIAS|LICENSE|LICENSING|SOFTWARE|OFFICE|ANTIVIRUS|WINDOWS HOME ENTRY|ACTIVACION|ACTIVATION|CLAVE DIGITAL|ESD|DVD|RECOVERY|INSTALADOR|MANUAL|BROCHURE)\b/i
  const extraAccessory = /\b(?:BATTERY|BATTERIES|THINKVISION|THINK ESSENTIAL|TOPLOADER|BACKP|BACKPACK|KB|KEYBOARD|BLUETOOTH KB|TABLET|TAB|TB LEN|IDEA TB|POWER ADAPTER|CHARGER|SMARTPHONE|SMART WATCH|DIGITIZER|TOUCH SCREEN|ACC|ACCESORIO|ACCESORIOS|GAMING MOUSE|PORTATIL BAG|CARRY|INCH MONITOR|T22I|T24|M15 DISPLAY|PC NEO|NEO 50|TINY|THINKCENTRE|MICRO PC|DESKTOP PC)\b/i
  if (accessory.test(title) || extraAccessory.test(title)) return false
  if (/\bWS\b.*\bP2\b/i.test(title)) return false

  // A notebook is physical hardware: do not trust the brand or the NB SKU
  // alone, because supplier prefixes are also used for batteries/accessories.
  const explicitlyNotebook = /\b(?:NB|NBG|NOTEBOOK|LAPTOP)\b/i.test(title)
  const cpuEvidence =
    /\b(?:RYZEN|CORE|ULTRA|CELERON|ATHLON|PENTIUM|INTEL|AMD|I[3579][ -]?\d{2,5}|R[3579][ -]?\d{2,5}|U[3579][ -]?\d{3,5}|N\d{4}|[A-Z]?[3579]-\d{3,5}|[0-9]{1,2}GB?\s*(?:RAM|DDR)|W11H|W11P|WIN\s*11|FREE\s*DOS)\b/i.test(title)
  const strongNotebookFamily =
    /\b(?:ZBOOK|VICTUS|PROBOOK|ELITEBOOK|VIVOBOOK|ZENBOOK|EXPERTBOOK|IDEAPAD|THINKPAD|LEGION|LOQ|LATITUDE|INSPIRON|ASPIRE|SWIFT|TRAVELMATE|NITRO|PREDATOR|TUF|ROG|KATANA|MODERN|STEALTH|MACBOOK|CHROMEBOOK)\b/i.test(title)
  const notebookSku = /^NB(?:AS|W?HP|LV|LN|LE|AC|DL|MS|LEN|DE)/.test(sku)

  // Product titles that say NB/NBG correspond to actual portable computers
  // only with either a notebook SKU or hardware evidence.
  if (explicitlyNotebook) return notebookSku || cpuEvidence
  return strongNotebookFamily && cpuEvidence
}

export const laptopBrands = ["HP", "Lenovo", "ASUS", "Acer", "Dell", "MSI"] as const

/** Notebook-specific brand matching requires positive evidence in model or SKU. */
export function matchesLaptopBrand(product: HttpTypes.StoreProduct, rawBrand: string): boolean {
  if (!isActualLaptop(product)) return false
  const brand = rawBrand.toUpperCase().trim()
  const sku = String(product.variants?.[0]?.sku || "").toUpperCase().replace(/[^A-Z0-9]/g, "")
  const title = String(product.title || "").toUpperCase()
  const skuPatterns: Record<string, RegExp> = {
    HP: /^NBW?HP/,
    LENOVO: /^NB(?:LV|LN|LE|LEN)/,
    ASUS: /^NBAS/,
    ACER: /^NBAC/,
    DELL: /^NB(?:DL|DE)/,
    MSI: /^NBMS/,
  }
  if (!skuPatterns[brand]) return false
  if (skuPatterns[brand].test(sku)) return true

  // Avoid substring collision (e.g. ACER in ACER-compatible accessory).
  const titlePatterns: Record<string, RegExp> = {
    HP: /\bHP\b|\bZBOOK\b|\bPROBOOK\b|\bELITEBOOK\b|\bVICTUS\b/,
    LENOVO: /\bLENOVO\b|\bTHINKPAD\b|\bIDEAPAD\b|\bLEGION\b|\bLOQ\b/,
    ASUS: /\bASUS\b|\bVIVOBOOK\b|\bZENBOOK\b|\bEXPERTBOOK\b/,
    ACER: /\bACER\b|\bASPIRE\b|\bTRAVELMATE\b/,
    DELL: /\bDELL\b|\bLATITUDE\b|\bINSPIRON\b/,
    MSI: /\bMSI\b|\bKATANA\b|\bSTEALTH\b|\bPRESTIGE\b/,
  }
  return titlePatterns[brand].test(title)
}
