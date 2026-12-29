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
  if (accessory.test(title)) return false
  if (/\bWS\b.*\bP2\b/i.test(title)) return false

  if (/^NB(?:AS|W?HP|LV|LN|LE|AC|DL|MS|LEN|DE)/.test(sku)) return true

  // Some imported names are model-first; accept unmistakable notebook families
  // but never the generic "NB" word by itself.
  const model =
    /\b(?:NOTEBOOK|LAPTOP|ZBOOK|VICTUS|LEGION|VIVOBOOK|ZENBOOK|THINKPAD|IDEAPAD|PROBOOK|ELITEBOOK|MACBOOK|LATITUDE|INSPIRON|PAVILION|PREDATOR|NITRO|ASPIRE|SWIFT|TRAVELMATE|MODERN|KATANA|STEALTH|SUMMIT|PRESTIGE|EXPERTBOOK|CHROMEBOOK)\b/i
  return model.test(title)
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
