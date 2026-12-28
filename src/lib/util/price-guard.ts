import { HttpTypes } from "@medusajs/types"
import { getProductPrice } from "./get-product-price"

/**
 * Temporary safety hold for visibly anomalous legacy RAM prices.
 *
 * This is NOT a replacement for checking the current supplier quote.
 * A product under review remains discoverable and can be quoted by
 * SUPPCOM on WhatsApp; shoppers cannot check it out at an old price.
 */
export function needsPriceConfirmation(product: HttpTypes.StoreProduct): boolean {
  if (product.metadata?.suppcom_price_verified === true) return false
  const name = [product.title, product.description || ""].join(" ").toUpperCase()
  if (!/(?:\bRAM\b|\bMEMORIA(?:S)?\b|\bSODIMM\b)/.test(name)) return false
  const is16gb = /\b16\s*(?:GB|G)\b/.test(name)
  if (!is16gb) return false
  const quote = getProductPrice({ product }).cheapestPrice
  if (!quote || quote.currency_code?.toLowerCase() !== "pen") return false
  return quote.calculated_price_number > 0 && quote.calculated_price_number < 200
}
