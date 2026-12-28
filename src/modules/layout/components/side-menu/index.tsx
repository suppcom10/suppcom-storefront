"use client"

import { Popover, Transition } from "@headlessui/react"
import { XMark } from "@medusajs/icons"
import { Text } from "@medusajs/ui"
import { Fragment } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import { Locale } from "@lib/data/locales"

const hardwareCategories = [
  {
    name: "Laptops",
    href: "/categories/laptops",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    name: "Computadoras",
    href: "/categories/computadoras",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zm4 4h6m-6 4h6m-6 4h2" />
      </svg>
    ),
  },
  {
    name: "Procesadores (CPU)",
    href: "/categories/procesadores",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M3 9h2m-2 6h2m14-6h2m-2 6h2M7 7h10v10H7V7z" />
      </svg>
    ),
  },
  {
    name: "Placas Madre",
    href: "/categories/placas-madre",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm4 3h2m-2 3h2m-2 3h2m4-6h2m-2 3h2" />
      </svg>
    ),
  },
  {
    name: "Tarjetas de Video (GPU)",
    href: "/categories/tarjetas-de-video",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8h16M4 16h16M7 12h2m4 0h2" />
      </svg>
    ),
  },
  {
    name: "Memorias RAM",
    href: "/categories/memorias-ram",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16v12H4V6zm3 4v4m3-4v4m3-4v4m3-4v4" />
      </svg>
    ),
  },
  {
    name: "Almacenamiento (SSD y HDD)",
    href: "/categories/almacenamiento",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 8h14M5 12h14M5 16h14" />
      </svg>
    ),
  },
  {
    name: "Periféricos y Accesorios",
    href: "/categories/perifericos-audio",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m-4-8h8" />
      </svg>
    ),
  },
  ...[
    ["Monitores", "monitores"],
    ["Impresión", "impresion"],
    ["Redes y Conectividad", "redes-conectividad"],
    ["Energía y UPS", "energia-ups"],
    ["Software y Licencias", "software-licencias"],
    ["Servidores y Empresas", "servidores-empresas"],
    ["Otros Productos", "otros-productos"],
  ].map(([name, handle]) => ({
    name,
    href: `/categories/${handle}`,
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 5h16v14H4V5zm4 5h8m-8 4h5" />
      </svg>
    ),
  })),

]

type SideMenuProps = {
  regions: HttpTypes.StoreRegion[] | null
  locales: Locale[] | null
  currentLocale: string | null
}

export default function SideMenu({ regions, locales, currentLocale }: SideMenuProps) {
  return (
    <div className="h-full">
      <div className="flex items-center h-full">
        <Popover className="h-full flex">
          {({ open, close }) => (
            <>
              {/* Botón en el Header */}
              <div className="relative flex h-full">
                <Popover.Button
                  data-testid="nav-menu-button"
                  className="relative h-full flex items-center gap-2 transition-all ease-out duration-200 focus:outline-none hover:text-[#E31837] text-neutral-800 font-semibold text-sm"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                  Menú
                </Popover.Button>
              </div>

              {/* Panel y Backdrop */}
              <Transition show={open} as={Fragment}>
                <Popover.Panel static className="fixed inset-0 z-[100] flex">
                  {/* Backdrop Oscuro con clic para cerrar */}
                  <Transition.Child
                    as={Fragment}
                    enter="transition-opacity ease-linear duration-200"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="transition-opacity ease-linear duration-150"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                  >
                    <div
                      onClick={close}
                      className="fixed inset-0 bg-black/60 backdrop-blur-sm cursor-pointer"
                      aria-hidden="true"
                    />
                  </Transition.Child>

                  {/* Drawer Lateral completo (100vh de arriba a abajo) */}
                  <Transition.Child
                    as={Fragment}
                    enter="transition ease-in-out duration-300 transform"
                    enterFrom="-translate-x-full"
                    enterTo="translate-x-0"
                    leave="transition ease-in-out duration-250 transform"
                    leaveFrom="translate-x-0"
                    leaveTo="-translate-x-full"
                  >
                    <div className="relative w-full max-w-xs sm:max-w-sm md:max-w-md h-screen bg-white text-neutral-900 border-r border-neutral-200 shadow-2xl flex flex-col justify-between p-6 z-10 overflow-y-auto">
                      <div>
                        {/* Cabecera del Drawer */}
                        <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
                          <img src="/logo.png" alt="SuppCom" className="h-7 w-auto object-contain" />
                          <button
                            type="button"
                            onClick={close}
                            className="p-2 rounded-lg text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 transition-colors"
                          >
                            <XMark />
                          </button>
                        </div>

                        {/* Navegación rápida */}
                        <div className="py-4 border-b border-neutral-100">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                            Navegación
                          </span>
                          <div className="mt-2 flex flex-col gap-1">
                            <LocalizedClientLink
                              href="/"
                              onClick={close}
                              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-neutral-700 hover:text-neutral-900 hover:bg-neutral-50 transition-colors"
                            >
                              Inicio
                            </LocalizedClientLink>
                            <LocalizedClientLink
                              href="/store"
                              onClick={close}
                              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-[#E31837] bg-red-50 hover:bg-red-100 transition-colors"
                            >
                              Ver Todo el Catálogo
                            </LocalizedClientLink>
                          </div>
                        </div>

                        {/* Categorías de productos */}
                        <div className="pt-4">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                            Categorías de Hardware
                          </span>
                          <ul className="mt-2 flex flex-col gap-1">
                            {hardwareCategories.map((cat) => (
                              <li key={cat.name}>
                                <LocalizedClientLink
                                  href={cat.href}
                                  onClick={close}
                                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-neutral-600 hover:text-[#E31837] hover:bg-red-50/60 transition-colors group"
                                >
                                  <span className="text-neutral-400 group-hover:text-[#E31837] transition-colors">
                                    {cat.icon}
                                  </span>
                                  <span>{cat.name}</span>
                                </LocalizedClientLink>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Footer del Drawer */}
                      <div className="pt-5 border-t border-neutral-100 flex flex-col gap-3 mt-6">
                        <div className="flex items-center justify-between text-xs text-neutral-500 font-medium">
                          <LocalizedClientLink href="/account" onClick={close} className="hover:text-neutral-900">
                            Mi Cuenta
                          </LocalizedClientLink>
                          <span>•</span>
                          <LocalizedClientLink href="/cart" onClick={close} className="hover:text-neutral-900">
                            Carrito de Compra
                          </LocalizedClientLink>
                        </div>

                        <div className="flex items-center justify-between text-xs text-neutral-600 font-medium pt-3 border-t border-neutral-100">
                          <span className="flex items-center gap-1.5">
                            <span>🇵🇪</span> Envíos a todo el Perú
                          </span>
                          <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded">
                            Lima & Provincias
                          </span>
                        </div>

                        <Text className="text-[11px] text-neutral-400 text-center">
                          © {new Date().getFullYear()} SuppCom. Todos los derechos reservados.
                        </Text>
                      </div>
                    </div>
                  </Transition.Child>
                </Popover.Panel>
              </Transition>
            </>
          )}
        </Popover>
      </div>
    </div>
  )
}
