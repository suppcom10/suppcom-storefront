"use server"

import { sdk } from "@lib/config"
import { sortProducts } from "@lib/util/sort-products"
import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { getAuthHeaders } from "./cookies"
import { getRegion, retrieveRegion } from "./regions"

export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
}: {
  pageParam?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
  countryCode?: string
  regionId?: string
}): Promise<{
  response: {
    products: HttpTypes.StoreProduct[]
    count: number
  }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
}> => {
  if (!countryCode && !regionId) {
    throw new Error("Country code or region ID is required")
  }

  const limit = queryParams?.limit || 12
  const currentPage = Math.max(pageParam, 1)
  const offset = (currentPage - 1) * limit

  let region: HttpTypes.StoreRegion | undefined | null

  if (countryCode) {
    region = await getRegion(countryCode)
  } else {
    region = await retrieveRegion(regionId!)
  }

  if (!region) {
    return {
      response: {
        products: [],
        count: 0,
      },
      nextPage: null,
    }
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const { products, count } = await sdk.client.fetch<{
    products: HttpTypes.StoreProduct[]
    count: number
  }>("/store/products", {
    method: "GET",
    query: {
      limit,
      offset,
      region_id: region.id,
      fields:
        "*variants.calculated_price,+variants.inventory_quantity,*variants.images,+metadata,+tags,",
      ...queryParams,
    },
    headers,
    next: {
      // SUPPCOM: catálogo actualizado al publicar nuevos productos en Medusa.
      // Evitamos la caché anterior de seis horas.
      revalidate: 0,
    },
  })

  const nextPage = count > offset + limit ? currentPage + 1 : null

  return {
    response: {
      products,
      count,
    },
    nextPage,
    queryParams,
  }
}

/**
 * Obtiene hasta 100 productos, los ordena y devuelve
 * la página solicitada.
 */
export const listProductsWithSort = async ({
  page = 1,
  queryParams,
  sortBy = "created_at",
  countryCode,
}: {
  page?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductParams
  sortBy?: SortOptions
  countryCode: string
}): Promise<{
  response: {
    products: HttpTypes.StoreProduct[]
    count: number
  }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductParams
}> => {
  const limit = queryParams?.limit || 12
  const currentPage = Math.max(1, page)

  // IMPORTANT: the old implementation always fetched the first 100 products.
  // Pagination above page 9 therefore rendered empty grids for a 3300+ item catalog.
  // Let Medusa paginate by offset for the normal chronological view.
  if (sortBy === "created_at") {
    const result = await listProducts({
      pageParam: currentPage,
      queryParams: {
        ...queryParams,
        limit,
        order: "-created_at",
      },
      countryCode,
    })

    return {
      response: result.response,
      nextPage: result.nextPage,
      queryParams,
    }
  }

  // Price sorting must cover the whole filtered result set, not only its
  // first 100 items; otherwise prices and page counts are misleading.
  // Fetch subsequent pages in small concurrent batches to limit load.
  const chunkSize = 100
  const first = await listProducts({
    pageParam: 1,
    queryParams: { ...queryParams, limit: chunkSize },
    countryCode,
  })
  const allProducts = [...first.response.products]
  const totalCount = first.response.count
  const totalChunks = Math.ceil(totalCount / chunkSize)

  for (let start = 2; start <= totalChunks; start += 4) {
    const pageNumbers = Array.from(
      { length: Math.min(4, totalChunks - start + 1) },
      (_, i) => start + i
    )
    const batches = await Promise.all(
      pageNumbers.map((pageParam) =>
        listProducts({
          pageParam,
          queryParams: { ...queryParams, limit: chunkSize },
          countryCode,
        })
      )
    )

    for (const batch of batches) {
      allProducts.push(...batch.response.products)
    }
  }

  const sorted = sortProducts(allProducts, sortBy)
  const startIndex = (currentPage - 1) * limit
  const products = sorted.slice(startIndex, startIndex + limit)
  return {
    response: { products, count: totalCount },
    nextPage: startIndex + limit < totalCount ? currentPage + 1 : null,
    queryParams,
  }
}
