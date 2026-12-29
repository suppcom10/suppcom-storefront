import type { HttpTypes } from "@medusajs/types"
import { isActualLaptop } from "./laptop-classification"

export type SpecKey =
  | "wifi"
  | "bt"
  | "CPU"
  | "RAM"
  | "SSD"
  | "GPU"
  | "LCD"
  | "SO"

type SpecItem = {
  label: string
  value: string
  icon: SpecKey
}

function findSpec(text: string, expressions: RegExp[]): string | null {
  for (const expression of expressions) {
    const match = text.match(expression)
    if (match) return match[0].trim()
  }
  return null
}

function normalizeProcessor(raw: string): string {
  const clean = raw.trim().toUpperCase()

  // Traduce códigos cortos de mayorista (ej. U7356H -> Intel Core Ultra 7)
  if (/^U[3579]\d{3}[A-Z]*/i.test(clean)) {
    const tier = clean.charAt(1)
    const model = clean.slice(2)
    return `Intel Core Ultra ${tier} (${model})`
  }
  if (/^CI[3579]\b/i.test(clean)) {
    const tier = clean.charAt(2)
    return `Intel Core i${tier}`
  }
  if (/^Ultra\s/i.test(raw)) {
    return `Intel Core ${raw}`
  }
  if (/^Core\s+Ultra/i.test(raw)) {
    return `Intel ${raw}`
  }
  return raw
}

export function getSpecifications(product: HttpTypes.StoreProduct): SpecItem[] {
  const source = [
    product.description?.replace(/<[^>]+>/g, " "),
    product.subtitle,
    product.title,
  ]
    .filter(Boolean)
    .join(" ")

  const processorMatch = findSpec(source, [
    /Intel\s+Core\s+Ultra\s+[3579]\s+\d{3}[A-Z0-9]*/i,
    /\bCore\s+Ultra\s+[3579]\s+\d{3}[A-Z0-9]*/i,
    /\bUltra\s+[3579]\s+\d{3}[A-Z0-9]*/i,
    /Intel\s+Core\s+i[3579][-\s]?\d{4,5}[A-Z0-9]*/i,
    /\bCore\s+i[3579][-\s]?\d{4,5}[A-Z0-9]*/i,
    /AMD\s+Ryzen\s+(?:AI\s+)?[3579]\s+\d{4,5}[A-Z0-9]*/i,
    /\bRyzen\s+[3579]\s+\d{4,5}[A-Z0-9]*/i,
    /\bU[3579]\d{3}[A-Z]{1,2}\b/i,
    /\bCI[3579]\b/i,
  ])

  const processor = processorMatch
    ? normalizeProcessor(processorMatch)
    : findSpec(source, [
        /\bIntel\s+(?:Processor\s+)?N\d{3,4}\b/i,
        /\b(?:AMD\s+)?Athlon(?:\s+Silver|\s+Gold)?(?:\s+\d{4}\w*)?/i,
        /\bIntel Core [3579]\s+\d{3}\w*/i,
        /\b(?:Intel\s+)?(?:Celeron|Pentium)\s+\w+/i,
      ])

  const ram =
    findSpec(source, [
      /\d{1,3}\s*GB\s*DDR[345]/i,
      /\d{1,3}\s*GB\s*(?:RAM|LPDDR[345X]*)/i,
    ]) ||
    (() => {
      // Detecta patrón de barra de mayorista: /32/1/ -> 32GB RAM
      const slashMatch = source.match(
        /\/(8|16|24|32|48|64|96|128)\/(?:512|1|2|4)/
      )
      return slashMatch ? `${slashMatch[1]}GB RAM` : null
    })()

  const storage =
    findSpec(source, [
      /\d+(?:\.\d+)?\s*(?:TB|GB)\s*(?:SSD|NVMe|M\.2)/i,
      /(?:SSD|NVMe)\s*\d+(?:\.\d+)?\s*(?:TB|GB)/i,
    ]) ||
    (() => {
      const slashStorage = source.match(
        /\/(?:8|16|24|32|48|64)\/(512GB|512|1TB|1|2TB|2)\b/i
      )
      if (!slashStorage) return null
      const val = slashStorage[1].toUpperCase()
      if (val === "512") return "512GB SSD NVMe"
      if (val === "1" || val === "2") return `${val}TB SSD NVMe`
      return `${val} SSD`
    })()

  const graphics = findSpec(source, [
    /(?:NVIDIA\s+)?(?:GeForce\s+)?RTX\s+(?:PRO\s+)?\d{3,4}(?:\s*Ada)?(?:\s*\d{1,2}\s*GB)?/i,
    /(?:AMD\s+)?Radeon\s+RX\s+\d{3,4}[A-Za-z0-9 ]*/i,
    /(?:AMD\s+)?Radeon\s+[A-Za-z0-9 ]{3,20}/i,
    /Intel\s+UHD(?:\s+Graphics)?/i,
    /Intel\s+(?:Arc|Iris\s+Xe)\s*[A-Za-z0-9]*/i,
  ])

  const display = findSpec(source, [
    /\d{2}(?:\.\d)?\s*(?:"|”|''|pulgadas)?\s*[/ -]?\s*(?:WUXGA|WQXGA|FHD|QHD|UHD|OLED|IPS)/i,
    /(?:WUXGA|WQXGA|FHD|QHD|UHD|OLED)\s*(?:IPS|OLED)?/i,
    /\b1[34567](?:\.\d)?\s*(?:"|”|pulg)/i,
  ])

  const operatingSystem =
    findSpec(source, [
      /Windows\s+11\s+(?:Pro|Home)/i,
      /Windows\s+11/i,
      /Windows\s+10\s+(?:Pro|Home)/i,
      /(?:Ubuntu|FreeDOS|Linux)/i,
    ]) ||
    (/\bW11P\b/i.test(source)
      ? "Windows 11 Pro"
      : /\bW11H?\b/i.test(source)
      ? "Windows 11 Home"
      : /\bUBU\b/i.test(source)
      ? "Linux Ubuntu"
      : null)

  // Orden de prioridad de conversión en hardware: CPU -> GPU -> RAM -> SSD -> Pantalla -> SO
  const rawList: { label: string; value: string | null; icon: SpecKey }[] = [
    { label: "Procesador", value: processor, icon: "CPU" },
    { label: "Tarjeta gráfica", value: graphics, icon: "GPU" },
    { label: "Memoria RAM", value: ram, icon: "RAM" },
    { label: "Almacenamiento", value: storage, icon: "SSD" },
    { label: "Pantalla", value: display, icon: "LCD" },
    { label: "Sistema operativo", value: operatingSystem, icon: "SO" },
  ]

  return rawList.filter((item): item is SpecItem => Boolean(item.value))
}

// Only supplement an exact configuration. Retailers disagree on its drive type.
// https://charatec.com.pe/laptops--tablet/19667-laptop-lenovo-v15-156-fhd-tn-intel-n100-8gb-ram-256gb-ssd-intel-graphics-freedos--pn-83m40016ld.html
const catalogDescriptions: Record<string, string> = {
  "sc-nblen83td007vlm":
    'Notebook Lenovo Yoga 7 2-in-1, 14" OLED, AMD Ryzen AI 7 445, 32GB LPDDR5X, 512GB SSD',
  "sc-nbasgfx608j401w":
    'Notebook ASUS TUF Gaming F16, 16", Intel Core i7, 16GB RAM, 512GB SSD, RTX 5060',
  "sc-nbasgv3607k185w":
    'Notebook ASUS Gaming V16, 16", Intel Core 5-210H, 8GB RAM, 512GB SSD, RTX 3050',
  "sc-nbase15042934w":
    'Notebook ASUS Vivobook Go, 15.6" FHD, AMD Ryzen 5, 8GB RAM, 512GB SSD',
}

export function laptopInfo(product: HttpTypes.StoreProduct) {
  const raw = product.title || ""
  if (
    !isActualLaptop(product) &&
    !/^(?:LENOVO|ADVANCE COMPUTER CORP|ASUS|HP|MSI)\s+(?:-\s+\w+\s+(?:R\s+)?)?NBG?\s/i.test(
      raw
    )
  )
    return null
  const description = (
    (/^R NBG? /i.test(product.description || "") &&
      catalogDescriptions[product.handle || ""]) ||
    product.description ||
    ""
  )
    .replace(/<[^>]+>/g, " ")
    .trim()
  const text = [description, product.subtitle, raw].join(" ")
  const v15 = product.handle === "sc-nblen83m40016ld"
  const values = new Map(
    getSpecifications({ ...product, description }).map((item) => [
      item.icon,
      item.value,
    ])
  )
  const pair = raw.match(
    /\b(4|8|12|16|24|32|48|64|96|128)G?[ /+]+(128|256|512|1024|[124]T?)G?\b/i
  )
  const ram = values.get("RAM") || (pair && pair[1] + " GB RAM")
  const disk =
    findSpec(text, [
      /\b\d+(?:\.\d+)?\s*(?:TB|GB)\s*(?:SSD|NVMe|M\.2|UFS|eMMC|HDD)/i,
      /(?:SSD|NVMe|UFS)\s*\d+\s*(?:TB|GB)/i,
    ]) ||
    (pair && (pair[2].length < 3 ? pair[2][0] + " TB" : pair[2] + " GB")) ||
    raw.match(/\bV16 (512)\b/)?.[1].concat(" GB") ||
    findSpec(text, [/\b(?:128|256|512|1024)\s*GB\b|\b[124]\s*TB\b/i])
  const cpu =
    values
      .get("CPU")
      ?.replace(/^Core /i, "Intel Core ")
      .replace(/^Ryzen /i, "AMD Ryzen ") ||
    description.match(/\bAMD Ryzen AI \d \d{3}\b/i)?.[0] ||
    text.match(/\bCore [3579]-\d{3}\w*/i)?.[0].replace(/^Core/, "Intel Core") ||
    raw
      .match(/\bC[3579]-?\d{3}\w*/i)?.[0]
      .replace(/^C(\d)-?/i, "Intel Core $1-") ||
    raw
      .match(/\bR[3579]-\d{2}\b/i)?.[0]
      .replace(/^R(\d)-\d+$/i, "AMD Ryzen $1") ||
    raw.match(/\bN\d{3,4}\b/i)?.[0].replace(/^N/i, "Intel N") ||
    raw
      .match(/\bR[3579]-\d{3,5}\w*/i)?.[0]
      .replace(/^R(\d)-/i, "AMD Ryzen $1 ") ||
    raw
      .match(/\bI[3579](?:-\d{4,5}\w*)?\b/i)?.[0]
      .replace(/^I/i, "Intel Core i") ||
    raw
      .match(/\bU[3579]-\d{3}\w*/i)?.[0]
      .replace(/^U(\d)-/i, "Intel Core Ultra $1 ")
  const screen =
    description
      .match(
        /\b1[2-8](?:\.\d)?["”]\s*(?:LCD LED )?(?:WUXGA|WQXGA|FHD|QHD|UHD|OLED|IPS)/i
      )?.[0]
      .replace("LCD LED ", "") ||
    values.get("LCD") ||
    raw.match(/\b1[34567]\.\d\b/)?.[0].concat('"')
  const gpu = values.get("GPU") || (v15 ? "Intel UHD Graphics" : undefined)
  const wifi =
    findSpec(text, [
      /\bWi[- ]?Fi\s*(?:[4567]E?\b|802\.11\w+)/i,
      /\b802\.11[a-z]+/i,
    ]) || (v15 ? "Wi-Fi 6" : undefined)
  const bt =
    text.match(/\b(?:Bluetooth|BT)\s*(\d\.\d)/i)?.[1] ||
    (v15 ? "5.2" : undefined)
  const specs: SpecItem[] = []
  function add(icon: SpecKey, label: string, value?: string | null) {
    if (value)
      specs.push({
        icon,
        label,
        value: value.replace(/(\d)(GB|TB)/gi, "$1 $2"),
      })
  }
  add("CPU", "Procesador", cpu)
  add("RAM", "Memoria RAM", ram)
  add("SSD", "Almacenamiento", disk)
  add("LCD", "Tamaño de pantalla", screen)
  add("GPU", "Gráficos", gpu)
  add("wifi", "Wi-Fi", wifi)
  add("bt", "Bluetooth", bt)
  add("SO", "Sistema operativo", values.get("SO"))
  const model = description
    .replace(/\s+1[2-8](?:\.\d)?["”].*$/, "")
    .replace(/^NB Gamer Legion/i, "NB Lenovo Legion")
    .match(
      /^(?:NB|Notebook|Laptop)(?: Gaming| Gamer)?\s+((?:Lenovo|HP|ASUS|MSI|Advance|Dell|Acer)\b[^,;/]{0,55})(?=[,;/]|$)/i
    )?.[1]
  const fallback = raw
    .split("/")[0]
    .replace(/ADVANCE COMPUTER CORP/i, "Advance")
    .replace(/\s*-\s*(?:IDEA|CONSUMO)\s+(?:R\s+)?/i, " ")
    .replace(/\bNBG?\s+(?:(?:LEN|ADV|AS|HP)\s+)?/i, " ")
    .replace(/\bLEG(?=\d|\s)/, "Legion ")
    .replace(/\b(?:YOG|YGA)\b/, "Yoga")
    .split(
      /\s+(?:N\d{3}|[RICU][3579]-|ATHLON|RYZEN|INTEL|AMD|1[34567]\b|\d+GB)/i
    )[0]
  const name = (model || fallback)
    .replace(/ADVANCE/gi, "Advance")
    .replace(/LENOVO/gi, "Lenovo")
    .replace(/IDEAPAD/gi, "IdeaPad")
    .replace(/\s+/g, " ")
    .trim()
  const heading = "Laptop " + name.replace(/^Laptop\s+/i, "")
  const title = [
    heading,
    cpu,
    ram?.match(/\d+\s*GB/i)?.[0].replace(/\s*GB/i, " GB RAM"),
    disk,
    screen,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/(\d)(GB|TB)/gi, "$1 $2")
  const primary: [SpecKey, string][] = [
    ["CPU", "Procesador"],
    ["RAM", "Memoria RAM"],
    ["SSD", "Almacenamiento"],
    ["LCD", "Tamaño de pantalla"],
    ["GPU", "Gráficos"],
    ["wifi", "Wi-Fi"],
    ["bt", "Bluetooth"],
  ]
  const summary = primary.map(
    ([icon, label]) =>
      specs.find((item) => item.icon === icon) || {
        icon,
        label,
        value: "Sin especificar",
      }
  )
  return { heading, title, specs, summary }
}
