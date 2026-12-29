#!/usr/bin/env node
/**
 * SUPPCOM public smoke test. No login, no purchases, no side effects.
 * Run: node scripts/smoke_suppcom.mjs
 */
const base = process.env.SUPPCOM_SITE_URL || "https://suppcom.pe"
const paths = [
  ["/pe", "Inicio"],
  ["/pe/store", "Catálogo"],
  ["/pe/store?page=10", "Catálogo - página 10"],
  ["/pe/store?q=MSI", "Búsqueda MSI"],
  ["/pe/categories/laptops", "Laptops"],
  ["/pe/categories/laptops?page=2", "Laptops página 2"],
  ["/pe/categories/laptops?page=3", "Laptops página 3"],
  ["/pe/categories/laptops?q=ASUS", "Laptops ASUS"],
  ["/pe/categories/laptops?q=HP", "Laptops HP"],
  ["/pe/categories/laptops?q=Acer", "Laptops Acer"],
  ["/pe/categories/laptops?q=Lenovo", "Laptops Lenovo"],
  ["/pe/categories/memorias-ram", "RAM"],
  ["/pe/categories/memorias-ram?q=DDR5", "RAM DDR5"],
  ["/pe/categories/almacenamiento", "SSD y HDD"],
  ["/pe/categories/procesadores", "Procesadores"],
  ["/pe/categories/tarjetas-de-video", "GPU"],
  ["/pe/categories/placas-madre", "Placas madre"],
  ["/pe/categories/computadoras", "Computadoras"],
  ["/pe/categories/monitores", "Monitores"],
  ["/pe/cart", "Carrito"],
  ["/pe/products/sc-me16ghp2e2m732", "RAM HP 16GB - precio por verificar"],
]

const results = []
for (const [path, label] of paths) {
  try {
    const response = await fetch(base + path, {
      redirect: "follow",
      headers: { "User-Agent": "SUPPCOM-Smoke-2026/1.0" },
      signal: AbortSignal.timeout(20000),
    })
    const text = await response.text()
    const errors = []
    if (response.status >= 400) errors.push("HTTP_" + response.status)
    if (/Application error: a server-side exception/i.test(text)) errors.push("NEXT_SERVER_ERROR")
    if (path.includes("/categories/") && !text.includes("category-page-title")) {
      errors.push("CATEGORY_MARKUP_NOT_FOUND")
    }
    if (path === "/pe/categories/laptops") {
      console.log("LAPTOP_BASE_DIAGNOSTIC", JSON.stringify({
        hasProductsList: text.includes("products-list"),
        noProducts: text.includes("No hay productos disponibles"),
        visibleASUSFilter: text.includes("q=ASUS"),
        visibleHPFilter: text.includes("q=HP"),
        previewTitleCount: (text.match(/data-testid="product-title"/g) || []).length,
        previewContexts: [...text.matchAll(/data-testid="product-title"/g)].slice(0,3).map((match) => text.slice(match.index,match.index + 220)),
      }))
    }
    if (path.startsWith("/pe/categories/laptops")) {
      if (!text.includes('data-suppcom-category-version="strict-laptop-v4"')) {
        errors.push("STALE_CATEGORY_RENDER_OR_UNDEPLOYED_FIX")
      }
      // Regression: category and Acer button must NEVER present laptop bags,
      // cable organisers, backpacks or desktop workstations as notebooks.
      const titles = [...text.matchAll(/data-testid="product-title"[^>]*>([^<]*)<[/]h3>/g)]
        .map((match) => match[1].replace(/<[^>]+>/g, " ").trim())
      const invalid = titles.filter((title) =>
        /\b(TEROS|PORTACABLES|SHOULDER BAG|TOPLOADER|SLEEVE|MOCHILA|BACKPACK|MALETIN|BOLSA|WKS|THINKSTATION|THINKVISION|PC NEO|NEO 50|TINY|THINKCENTRE|BACKP|IDEA TB|IDEA TAB|BATTERY|KEYBOARD|BLUETOOTH KB|T22I|T24|MONITOR|CABLE|COOLER|OEM|LICENCIA|SOFTWARE|WINDOWS HOME ENTRY|ANTIVIRUS)\b/i.test(title)
      )
      if (invalid.length) {
        errors.push("NON_LAPTOP_ITEMS_IN_LAPTOP_CATEGORY:" + invalid.join("|"))
      }
      if (path.includes("q=Acer") && titles.some((title) => /^HP\b/i.test(title))) {
        errors.push("ACER_FILTER_RETURNED_HP_PRODUCT")
      }
      // An empty Acer catalog is valid when no genuine Acer notebooks are
      // published. The Acer chip must disappear in that case.
    }
    if (path === "/pe/categories/laptops" && (!text.includes("products-list") || text.includes("No hay productos disponibles"))) {
      errors.push("LAPTOP_CATEGORY_HAS_NO_PRODUCTS")
    }
    if (path.includes("/categories/laptops?q=ASUS") &&
      (/No encontramos productos para/i.test(text) || !text.includes("products-list"))) {
      errors.push("ASUS_CATEGORY_FILTER_EMPTY")
    }
    if (path.includes("/categories/laptops?q=HP") &&
      (/No encontramos productos para/i.test(text) || !text.includes("products-list"))) {
      errors.push("HP_CATEGORY_FILTER_EMPTY")
    }
    if (path.includes("/products/sc-me16ghp2e2m732") &&
      !text.includes("Precio por confirmar con SUPPCOM")) {
      errors.push("UNVERIFIED_RAM_PRICE_NOT_BLOCKED")
    }
    if (path.includes("/store?page=10") && !text.includes("products-list")) {
      errors.push("CATALOG_PAGE_10_EMPTY")
    }
    if (path.startsWith("/pe/categories/laptops")) {
      console.log("NOTEBOOK_CARD_SAMPLE", path, JSON.stringify([...text.matchAll(/data-testid="product-title"[^>]*>([^<]*)<[/]h3>/g)].slice(0,12).map((m)=>m[1])))
    }
    if (path.includes("/categories/laptops") && errors.length) {
      const titles = [...text.matchAll(/data-testid="product-title"[^>]*>([^<]*)<\/h3>/g)]
        .slice(0, 8)
        .map((match) => match[1].replace(/<[^>]+>/g, " ").trim())
      console.log("LAPTOP_DIAGNOSTIC", JSON.stringify({ path, titles, productsList: text.includes("products-list"), noResults: text.includes("No encontramos productos para"), excerpt: text.slice(Math.max(0, text.indexOf("Mostrando productos relacionados")), text.indexOf("Mostrando productos relacionados") + 650) }))
    }
    const ok = errors.length === 0
    results.push({ label, path, status: response.status, ok, errors })
    console.log(ok ? "OK " : "FAIL", response.status, label, errors.join(", "))
  } catch (error) {
    const message = String(error) + (error?.cause ? " | cause: " + String(error.cause) + " | code: " + String(error.cause.code || "") : "")
    results.push({ label, path, ok: false, errors: [message] })
    console.log("FAIL", label, message)
  }
}

const totalFailures = results.filter((r) => !r.ok).length
console.log("\n=== SUPPCOM PUBLIC SMOKE ===")
console.log("Páginas:", results.length, "Fallos:", totalFailures)
console.log(JSON.stringify(results, null, 2))
process.exit(totalFailures > 0 ? 1 : 0)
