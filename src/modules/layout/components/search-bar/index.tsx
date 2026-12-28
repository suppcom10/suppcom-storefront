"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const categorySuggestions = [
  { label: "Laptops", href: "/categories/laptops", terms: ["laptop", "notebook", "portatil", "lenovo", "acer", "dell"] },
  { label: "Memorias RAM", href: "/categories/memorias-ram", terms: ["ram", "memoria", "ddr4", "ddr5", "sodimm"] },
  { label: "Tarjetas de video", href: "/categories/tarjetas-de-video", terms: ["gpu", "rtx", "radeon", "grafica", "vga"] },
  { label: "Procesadores", href: "/categories/procesadores", terms: ["cpu", "procesador", "ryzen", "intel"] },
  { label: "Almacenamiento", href: "/categories/almacenamiento", terms: ["ssd", "nvme", "disco", "hdd"] },
  { label: "Monitores", href: "/categories/monitores", terms: ["monitor", "pantalla"] },
]

export default function SearchBar() {
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const pathname = usePathname()
  const country = pathname?.match(/^\/([a-z]{2})(?:\/|$)/i)?.[1] || "pe"

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", onOutsideClick)
    return () => document.removeEventListener("mousedown", onOutsideClick)
  }, [])

  const term = query.trim()
  const norm = term.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  const suggestions = norm
    ? categorySuggestions.filter((item) =>
        item.label.toLowerCase().includes(norm) ||
        item.terms.some((candidate) =>
          candidate.includes(norm) || norm.includes(candidate)
        )
      ).slice(0, 4)
    : []

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!term) return
    setOpen(false)
    router.push(`/${country}/store?q=${encodeURIComponent(term)}`)
  }

  return (
    <div ref={ref} className="relative mx-2 w-full max-w-md">
      <form onSubmit={submit} role="search" className="relative">
        <label htmlFor="suppcom-search" className="sr-only">Buscar productos en SUPPCOM</label>
        <input
          id="suppcom-search"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => { if (event.key === "Escape") setOpen(false) }}
          placeholder="Buscar producto, marca o modelo..."
          autoComplete="off"
          className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-2 pl-10 pr-10 text-sm outline-none transition-colors focus:border-[#E31837] focus:bg-white"
        />
        <button type="submit" aria-label="Buscar en el catálogo" className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-[#E31837]">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" strokeWidth="2"/>
            <path d="m16 16 5 5" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        </button>
        {!!term && (
          <button type="button" onClick={() => {setQuery("");setOpen(false)}} aria-label="Limpiar búsqueda" className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900">×</button>
        )}
      </form>
      {open && !!term && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xl">
          {!!suggestions.length && (
            <div className="border-b border-neutral-100 p-2">
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                Explorar categorías
              </p>
              {suggestions.map((item) => (
                <LocalizedClientLink
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-md px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-red-50 hover:text-[#E31837]"
                >
                  {item.label} →
                </LocalizedClientLink>
              ))}
            </div>
          )}
          <LocalizedClientLink
            href={`/store?q=${encodeURIComponent(term)}`}
            onClick={() => setOpen(false)}
            className="block bg-neutral-50 px-4 py-3 text-xs font-bold text-[#E31837] hover:bg-red-50"
          >
            Buscar «{term}» en todos los productos →
          </LocalizedClientLink>
        </div>
      )}
    </div>
  )
}
