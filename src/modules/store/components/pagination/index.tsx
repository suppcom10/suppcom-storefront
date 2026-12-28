"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

type PaginationProps = {
  page: number
  totalPages: number
  "data-testid"?: string
}

export function Pagination({
  page,
  totalPages,
  "data-testid": dataTestid,
}: PaginationProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  if (totalPages <= 1) return null

  const current = Math.min(Math.max(page, 1), totalPages)

  const goToPage = (target: number) => {
    if (target < 1 || target > totalPages || target === current) return

    const params = new URLSearchParams(searchParams.toString())
    if (target === 1) {
      params.delete("page")
    } else {
      params.set("page", String(target))
    }

    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  const pages = Array.from(
    new Set([
      1,
      totalPages,
      current - 1,
      current,
      current + 1,
      ...(current <= 3 ? [2, 3, 4] : []),
      ...(current >= totalPages - 2 ? [totalPages - 3, totalPages - 2, totalPages - 1] : []),
    ].filter((p) => p >= 1 && p <= totalPages))
  ).sort((a, b) => a - b)

  const buttonBase =
    "inline-flex h-10 min-w-10 items-center justify-center rounded-xl border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E31837] focus-visible:ring-offset-2"

  return (
    <nav
      aria-label="Paginación de productos"
      data-testid={dataTestid}
      className="mt-12 flex w-full flex-col items-center gap-3 pb-6"
    >
      <p className="text-xs font-medium text-neutral-500">
        Página {current} de {totalPages}
      </p>

      <div className="flex items-center justify-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => goToPage(current - 1)}
          disabled={current === 1}
          aria-label="Página anterior"
          className={`${buttonBase} min-w-[44px] px-2.5 sm:px-4 disabled:cursor-not-allowed disabled:opacity-40 border-neutral-200 bg-white text-neutral-700 hover:border-[#E31837] hover:text-[#E31837]`}
        >
          <span aria-hidden="true">←</span>
          <span className="ml-1 hidden sm:inline">Anterior</span>
        </button>

        {pages.map((p, index) => (
          <div key={p} className="flex items-center gap-1.5 sm:gap-2">
            {index > 0 && p - pages[index - 1] > 1 && (
              <span aria-hidden="true" className="px-0.5 text-neutral-400">…</span>
            )}
            <button
              type="button"
              onClick={() => goToPage(p)}
              disabled={p === current}
              aria-label={`Página ${p}`}
              aria-current={p === current ? "page" : undefined}
              className={`${buttonBase} ${p === current
                ? "border-[#E31837] bg-[#E31837] text-white shadow-sm"
                : "border-neutral-200 bg-white text-neutral-700 hover:border-[#E31837] hover:text-[#E31837]"
              } ${p !== current && p !== 1 && p !== totalPages && Math.abs(p - current) > 1 ? "hidden sm:inline-flex" : ""}`}
            >
              {p}
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() => goToPage(current + 1)}
          disabled={current === totalPages}
          aria-label="Página siguiente"
          className={`${buttonBase} min-w-[44px] px-2.5 sm:px-4 disabled:cursor-not-allowed disabled:opacity-40 border-neutral-200 bg-white text-neutral-700 hover:border-[#E31837] hover:text-[#E31837]`}
        >
          <span className="mr-1 hidden sm:inline">Siguiente</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </nav>
  )
}
