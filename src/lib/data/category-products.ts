import { cache } from "react"
import { HttpTypes } from "@medusajs/types"
import { listProducts } from "./products"

// The backend's search query can fail when combined with category_id.
// Fetch real members of this one category, then search by manufacturer/type.
// This also allows the UI to hide choices that actually have zero products.
export const listAllCategoryProducts = cache(async (
  countryCode: string,
  categoryId: string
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

  return products.filter((product, index, arr) =>
    arr.findIndex((value) => value.id === product.id) === index
  )
})
