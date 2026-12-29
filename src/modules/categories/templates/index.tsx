import { notFound } from "next/navigation"
import { Suspense } from "react"

import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import { listAllCategoryProducts } from "@lib/data/category-products"
import { matchesCategoryFilter } from "@lib/util/category-filter"
import { matchesLaptopBrand, isActualLaptop } from "@lib/util/laptop-classification"

const categoryGuides: Record<string, { label: string; options: string[] }> = {
  laptops: {
    label: "Elige una marca para explorar sus modelos",
    options: ["HP", "Lenovo", "ASUS", "Acer", "Dell", "MSI"],
  },
  "memorias-ram": {
    label: "¿Qué memoria necesitas?",
    options: ["SO-DIMM", "DDR4", "DDR5", "Kingston", "Corsair", "Hiksemi"],
  },
  "tarjetas-de-video": {
    label: "Explora fabricantes y tecnologías",
    options: ["MSI", "ASUS", "Gigabyte", "GeForce", "Radeon"],
  },
  "procesadores": {
    label: "Explora por fabricante",
    options: ["Intel", "Ryzen", "Core Ultra"],
  },
  almacenamiento: {
    label: "Encuentra el almacenamiento indicado",
    options: ["NVMe", "SSD", "Kingston", "Western Digital", "Samsung"],
  },
  computadoras: {
    label: "Elige una marca",
    options: ["HP", "Lenovo", "Dell", "ASUS", "Acer"],
  },
}

export default async function CategoryTemplate({
  category,
  sortBy,
  page,
  q,
  countryCode,
}: {
  category: HttpTypes.StoreProductCategory
  sortBy?: SortOptions
  page?: string
  q?: string
  countryCode: string
}) {
  const parsed = page ? Number.parseInt(page, 10) : 1
  const pageNumber = Number.isFinite(parsed) && parsed > 0 ? parsed : 1
  const sort = sortBy || "created_at"
  if (!category || !countryCode) notFound()

  const parents: HttpTypes.StoreProductCategory[] = []
  const getParents = (current: HttpTypes.StoreProductCategory) => {
    if (current.parent_category) {
      parents.push(current.parent_category)
      getParents(current.parent_category)
    }
  }
  getParents(category)

  const basePath = `/categories/${category.handle}`
  const guide = categoryGuides[category.handle ?? ""]
  const assignedIds = (category.products || []).map((product) => product.id).filter(Boolean)
  const fetchedCategoryProducts = await listAllCategoryProducts(countryCode, category.id, assignedIds, category.handle)
  // Defense in depth: never render non-notebook products in the Laptops UI.
  const categoryProducts = category.handle === "laptops"
    ? fetchedCategoryProducts.filter(isActualLaptop)
    : fetchedCategoryProducts
  const categoryMatches = (product: HttpTypes.StoreProduct, term: string) =>
    category.handle === "laptops" ? matchesLaptopBrand(product, term) : matchesCategoryFilter(product, term)
  const visibleOptions = guide?.options.filter((option) =>
    categoryProducts.some((product) => categoryMatches(product, option))
  ) ?? []
  const activeQuery = (q || "").trim()
  const selected = (value: string) =>
    activeQuery.localeCompare(value, "es-PE", { sensitivity: "base" }) === 0

  return (
    <div className="content-container py-6 small:py-8" data-testid="category-container" data-suppcom-category-version="strict-laptop-v4">
      <header className="mb-5 rounded-2xl border border-neutral-200 bg-white px-5 py-5 shadow-sm small:px-7">
        <nav aria-label="Ruta de categorías" className="mb-3 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          <LocalizedClientLink href="/store" className="hover:text-[#E31837]">
            Catálogo
          </LocalizedClientLink>
          {parents.reverse().map((parent) => (
            <span key={parent.id} className="inline-flex items-center gap-2">
              <span>/</span>
              <LocalizedClientLink href={`/categories/${parent.handle}`} className="hover:text-[#E31837]">
                {parent.name}
              </LocalizedClientLink>
            </span>
          ))}
        </nav>
        <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-[#E31837]">
          Catálogo SUPPCOM
        </p>
        <h1 className="text-2xl font-extrabold text-neutral-950 small:text-3xl" data-testid="category-page-title">
          {category.name}
        </h1>
        <p className="mt-2 text-sm leading-6 text-neutral-600">
          {category.description || "Encuentra y compara productos con atención personalizada en Perú."}
        </p>
      </header>

      {guide && (
        <section className="mb-6 rounded-2xl border border-neutral-200 bg-white p-4 small:p-5" aria-label="Explorar productos">
          <h2 className="mb-3 text-sm font-bold text-neutral-900">{guide.label}</h2>
          <div className="flex flex-wrap gap-2">
            <LocalizedClientLink
              href={basePath}
              className={`rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                !activeQuery ? "border-[#E31837] bg-[#E31837] text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-[#E31837]"
              }`}
            >
              Todos los modelos
            </LocalizedClientLink>
            {visibleOptions.map((option) => (
              <LocalizedClientLink
                key={option}
                href={selected(option) ? basePath : `${basePath}?q=${encodeURIComponent(option)}`}
                className={`rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                  selected(option)
                    ? "border-[#E31837] bg-[#E31837] text-white"
                    : "border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-[#E31837] hover:bg-white"
                }`}
              >
                {option}
              </LocalizedClientLink>
            ))}
          </div>
          {activeQuery && (
            <p role="status" className="mt-3 text-xs text-neutral-600">
              Filtro: «{activeQuery}» · {categoryProducts.filter((product) => categoryMatches(product, activeQuery)).length} modelos en {category.name}.
            </p>
          )}
          {visibleOptions.length === 0 && (
            <p className="mt-2 text-sm text-neutral-500">
              Explora los productos disponibles en esta categoría.
            </p>
          )}
        </section>
      )}

      {!!category.category_children?.length && (
        <div className="mb-6 flex flex-wrap gap-2">
          {category.category_children.map((child) => (
            <LocalizedClientLink
              key={child.id}
              href={`/categories/${child.handle}`}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-medium hover:border-[#E31837]"
            >
              {child.name}
            </LocalizedClientLink>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-6 small:flex-row small:items-start">
        <RefinementList sortBy={sort} data-testid="sort-by-container" />
        <div className="min-w-0 w-full flex-1">
          <Suspense fallback={<SkeletonProductGrid numberOfProducts={12} />}>
            <PaginatedProducts
              sortBy={sort}
              page={pageNumber}
              q={activeQuery}
              categoryId={category.id}
              categoryHandle={category.handle}
              prefetchedCategoryProducts={categoryProducts}
              countryCode={countryCode}
            />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
