import { cache } from "react"
import { HttpTypes } from "@medusajs/types"
import { listProducts } from "./products"
import { listPublishedLaptopsFallback } from "./laptop-fallback"
import { isActualLaptop } from "@lib/util/laptop-classification"

// The backend's search query can fail when combined with category_id.
// Fetch real members of this one category, then search by manufacturer/type.
// This also allows the UI to hide choices that actually have zero products.
export const listAllCategoryProducts = cache(async (
  countryCode: string,
  categoryId: string,
  assignedProductIds: string[] = [],
  categoryHandle?: string
): Promise<HttpTypes.StoreProduct[]> => {
  const limit = 100
  const query = { category_id: [categoryId], limit, order: "-created_at" }
  const first = await listProducts({
    pageParam: 1,
    countryCode,
    queryParams: query,
  })
  const total = Math.ceil(first.response.count / limit)
  const products = [...first.response.products]

  for (let start = 2; start <= total; start += 4) {
    const pageNumbers = Array.from(
      { length: Math.min(4, total - start + 1) },
      (_, index) => start + index
    )
    const batches = await Promise.all(
      pageNumbers.map((pageParam) =>
        listProducts({ pageParam, countryCode, queryParams: query })
      )
    )
    for (const batch of batches) {
      products.push(...batch.response.products)
    }
  }

  // If the Medusa store category_id filter yields nothing, use the
  // category\u0027s assigned product association IDs returned by the categories API.
  // This avoids silently showing an empty category after a successful import.
  if (!products.length && assignedProductIds.length) {
    for (let start = 0; start < assignedProductIds.length; start += 100) {
      const ids = assignedProductIds.slice(start, start + 100)
      const batch = await listProducts({
        pageParam: 1,
        countryCode,
        queryParams: { id: ids, limit: 100 },
      })
      products.push(...batch.response.products)
    }
  }

  const validCategoryProducts = categoryHandle === "laptops"
    ? products.filter(isActualLaptop)
    : products

  if (!validCategoryProducts.length && categoryHandle === "laptops") {
    // Keep the landing page and brand filters usable until Medusa\u0027s
    // storefront category associations are repaired.
    return listPublishedLaptopsFallback(countryCode)
  }

  return validCategoryProducts.filter((product, index, arr) =>
    arr.findIndex((value) => value.id === product.id) === index
  )
})
