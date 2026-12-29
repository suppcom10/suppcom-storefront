import Image from "next/image"

export function isSuppcomBranded(url: string): boolean {
  try {
    const parsed = new URL(url)
    return (
      parsed.pathname.toLowerCase().includes("_suppcom") ||
      /imagen[-_]referencial|placeholder/i.test(parsed.pathname) ||
      parsed.hostname === "imagenes.suppcom.pe"
    )
  } catch {
    return url.toLowerCase().includes("_suppcom")
  }
}

export function PhotoBrand() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-[7%] bottom-[4%] flex h-[12%] flex-col items-center justify-between"
    >
      <span className="relative h-[74%] w-[35%]">
        <Image
          src="/logo.png"
          alt=""
          fill
          sizes="140px"
          className="object-contain"
        />
      </span>
      <span className="h-[3px] w-full bg-gradient-to-r from-[#ed1247] via-[#ff6551] to-[#ffc322]" />
    </span>
  )
}
