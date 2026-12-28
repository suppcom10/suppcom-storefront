import LocalizedClientLink from "@modules/common/components/localized-client-link"

const banners = [
  {
    href: "/categories/computadoras",
    eyebrow: "Trabajo y gaming",
    title: "Computadoras de escritorio",
    description: "Equipos completos, PC y soluciones para tu espacio de trabajo.",
    cta: "Explorar computadoras",
    image: "/images/banner-pc.png",
    background: "from-neutral-950 via-neutral-900 to-neutral-800",
    foreground: "text-white",
    muted: "text-neutral-300",
    ctaStyle: "bg-white text-neutral-900",
  },
  {
    href: "/categories/laptops",
    eyebrow: "Portátiles",
    title: "Laptops por marca",
    description: "HP, Lenovo, ASUS, Acer y más. Elige una marca y compara modelos.",
    cta: "Elegir marca",
    image: "/images/banner-laptop.png",
    background: "from-[#E31837] via-[#d6132f] to-[#980e28]",
    foreground: "text-white",
    muted: "text-red-50",
    ctaStyle: "bg-white text-[#B3122D]",
  },
  {
    href: "/categories/memorias-ram",
    eyebrow: "Actualiza tu PC",
    title: "Memorias RAM",
    description: "DDR4 y DDR5 para laptops y computadoras de escritorio.",
    cta: "Ver memorias",
    image: "/images/banner-upgrade.png",
    background: "from-[#F1F4F8] via-white to-neutral-100",
    foreground: "text-neutral-950",
    muted: "text-neutral-600",
    ctaStyle: "bg-[#E31837] text-white",
  },
  {
    href: "/categories/almacenamiento",
    eyebrow: "Más velocidad",
    title: "Discos SSD y almacenamiento",
    description: "Encuentra SSD NVMe, SATA y discos de gran capacidad.",
    cta: "Ver almacenamiento",
    image: "/images/banner-upgrade.png",
    background: "from-[#FFF5F2] via-white to-[#FFF2DB]",
    foreground: "text-neutral-950",
    muted: "text-neutral-600",
    ctaStyle: "bg-neutral-900 text-white",
  },
] as const

export default function PromoBanners() {
  return (
    <section
      className="content-container my-8 max-w-7xl px-4"
      aria-labelledby="suppcom-promos-heading"
    >
      <h2 id="suppcom-promos-heading" className="mb-4 text-lg font-bold text-neutral-900">
        Encuentra justo lo que necesitas
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {banners.map((banner) => (
          <LocalizedClientLink
            key={banner.href}
            href={banner.href}
            aria-label={`Explorar ${banner.title}`}
            className={`group relative flex min-h-[230px] flex-col justify-between overflow-hidden rounded-2xl border border-neutral-200 bg-gradient-to-br p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E31837] ${banner.background} ${banner.foreground}`}
          >
            <div className="relative z-10 max-w-[70%]">
              <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-80">
                {banner.eyebrow}
              </span>
              <h3 className="mt-3 text-lg font-bold leading-snug">{banner.title}</h3>
              <p className={`mt-2 text-xs leading-relaxed ${banner.muted}`}>
                {banner.description}
              </p>
            </div>
            <span className={`relative z-10 mt-4 w-fit rounded-lg px-3 py-2 text-xs font-bold transition-transform group-hover:translate-x-0.5 ${banner.ctaStyle}`}>
              {banner.cta} →
            </span>
            <img
              src={banner.image}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="pointer-events-none absolute -bottom-1 -right-3 h-36 w-36 object-contain opacity-90 transition-transform group-hover:scale-105"
            />
          </LocalizedClientLink>
        ))}
      </div>
    </section>
  )
}
