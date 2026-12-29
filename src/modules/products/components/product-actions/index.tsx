"use client"
import { laptopInfo } from "@lib/util/laptop-info"

import { addToCart } from "@lib/data/cart"
import { needsPriceConfirmation } from "@lib/util/price-guard"
import { useIntersection } from "@lib/hooks/use-in-view"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@medusajs/ui"
import Divider from "@modules/common/components/divider"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import { isEqual } from "lodash"
import { useParams, usePathname, useSearchParams, useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import ProductPrice from "../product-price"
import MobileActions from "./mobile-actions"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt: any) => {
    acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

// La misma referencia visible que genera la ficha de SUPPCOM.
function createSuppcomReference(id: string): string {
  let hash = 2166136261
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return `SC-${(hash >>> 0).toString(36).toUpperCase().padStart(7, "0")}`
}

export default function ProductActions({
  product,
  disabled,
}: ProductActionsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [options, setOptions] = useState<Record<string, string | undefined>>({})
  const [isAdding, setIsAdding] = useState(false)
  const countryCode = useParams().countryCode as string
  const priceOnHold = needsPriceConfirmation(product)

  useEffect(() => {
    if (product.variants?.length === 1) {
      const variantOptions = optionsAsKeymap(product.variants[0].options)
      setOptions(variantOptions ?? {})
    }
  }, [product.variants])

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) return
    return product.variants.find((v) =>
      isEqual(optionsAsKeymap(v.options), options)
    )
  }, [product.variants, options])

  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({ ...prev, [optionId]: value }))
  }

  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) =>
      isEqual(optionsAsKeymap(v.options), options)
    )
  }, [product.variants, options])

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString())
    const value = isValidVariant ? selectedVariant?.id : null
    if (params.get("v_id") === value) return
    if (value) params.set("v_id", value)
    else params.delete("v_id")
    router.replace(pathname + "?" + params.toString())
  }, [selectedVariant, isValidVariant, pathname, router, searchParams])

  const inStock = useMemo(() => {
    if (selectedVariant && !selectedVariant.manage_inventory) return true
    if (selectedVariant?.allow_backorder) return true
    if (
      selectedVariant?.manage_inventory &&
      (selectedVariant.inventory_quantity || 0) > 0
    ) return true
    return false
  }, [selectedVariant])

  const actionsRef = useRef<HTMLDivElement>(null)
  const inView = useIntersection(actionsRef, "0px")

  const handleAddToCart = async () => {
    if (!selectedVariant?.id || priceOnHold) return null
    setIsAdding(true)
    try {
      await addToCart({
        variantId: selectedVariant.id,
        quantity: 1,
        countryCode,
      })
    } finally {
      setIsAdding(false)
    }
  }

  // Mantiene el número ya configurado en el componente de SUPPCOM.
  const whatsappNumber = "51941325886"
  const savedPublicCode = product.metadata?.suppcom_sku
  const suppcomCode =
    typeof savedPublicCode === "string" && savedPublicCode.trim()
      ? savedPublicCode.trim()
      : createSuppcomReference(product.id)
  const variantTitle =
    selectedVariant?.title && selectedVariant.title !== "Default variant"
      ? ` (${selectedVariant.title})`
      : ""
  const productName = laptopInfo(product)?.title || product.title?.split("/")[0]?.trim() || product.title
  const whatsappMessage =
    `Hola SUPPCOM, quiero comprar ${productName}${variantTitle}. ` +
    `Código SUPPCOM: ${suppcomCode}. ` +
    `¿Qué opciones de pago y entrega tienen?`

  return (
    <>
      <div className="flex flex-col gap-y-2" ref={actionsRef}>
        <div>
          {(product.variants?.length ?? 0) > 1 && (
            <div className="flex flex-col gap-y-4">
              {(product.options || []).map((option) => (
                <div key={option.id}>
                  <OptionSelect
                    option={option}
                    current={options[option.id]}
                    updateOption={setOptionValue}
                    title={option.title ?? ""}
                    data-testid="product-options"
                    disabled={!!disabled || isAdding}
                  />
                </div>
              ))}
              <Divider />
            </div>
          )}
        </div>

        <ProductPrice product={product} variant={selectedVariant} />

        {!priceOnHold && <Button
          onClick={handleAddToCart}
          disabled={!inStock || !selectedVariant || !!disabled || isAdding || !isValidVariant}
          variant="primary"
          className="w-full h-10"
          isLoading={isAdding}
          data-testid="add-product-button"
        >
          {!selectedVariant && !options
            ? "Seleccionar opción"
            : !inStock || !isValidVariant
              ? "Agotado"
              : "Añadir al carrito"}
        </Button>}

        <a
          href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Comprar este producto por WhatsApp"
          className="w-full mt-2 flex items-center justify-center gap-2 py-3 px-4 rounded-md bg-[#25D366] hover:bg-[#20ba5a] text-white font-semibold text-sm transition-colors shadow-sm"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-5 h-5"
            aria-hidden="true"
          >
            <path d="M12.004 2C6.479 2 2 6.479 2 12.004c0 1.954.563 3.778 1.536 5.32L2.05 22l4.821-1.455c1.488.887 3.23 1.459 5.133 1.459 5.525 0 10.004-4.479 10.004-10.004C22.008 6.479 17.529 2 12.004 2zm.004 18.257c-1.637 0-3.153-.483-4.436-1.314l-.318-.207-2.868.866.865-2.802-.216-.333a8.212 8.212 0 0 1-1.278-4.463c0-4.557 3.708-8.265 8.251-8.265 4.542 0 8.25 3.708 8.25 8.265 0 4.557-3.708 8.25-8.25 8.25zm4.526-6.179c-.248-.124-1.467-.724-1.695-.807-.228-.083-.394-.124-.56.124-.166.248-.642.807-.787.973-.145.166-.29.187-.538.062a6.792 6.792 0 0 1-1.996-1.231 7.485 7.485 0 0 1-1.381-1.721c-.145-.248-.016-.382.108-.506.111-.111.248-.29.373-.435.124-.145.166-.248.249-.414.083-.166.041-.311-.021-.435-.062-.124-.56-1.349-.767-1.848-.202-.486-.407-.42-.56-.428l-.477-.008c-.166 0-.435.062-.663.311-.228.248-.87 0.85-.87 2.073s.891 2.404 1.016 2.57c.124.166 1.753 2.677 4.248 3.754.593.256 1.056.409 1.417.524.596.19 1.138.163 1.567.099.479-.072 1.467-.6 1.674-1.18.207-.58.207-1.077.145-1.18-.062-.104-.228-.166-.476-.29z" />
          </svg>
          Comprar por WhatsApp
        </a>

        <MobileActions
          product={product}
          variant={selectedVariant}
          options={options}
          updateOptions={setOptionValue}
          inStock={inStock}
          handleAddToCart={handleAddToCart}
          isAdding={isAdding}
          show={!inView}
          optionsDisabled={!!disabled || isAdding}
          priceOnHold={priceOnHold}
        />
      </div>
    </>
  )
}
