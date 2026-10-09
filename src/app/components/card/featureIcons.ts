interface Feature {
  prop: string;
  value: string;
}
export interface MappedFeature {
  icon: string;
  label: string;
}

/** Hex sin # — icons8 ios tint */
export const FEATURE_ICON_COLOR_LIGHT = "BB3D4B";
/** Inverso = misma marca roja del claro sobre UI oscura */
export const FEATURE_ICON_COLOR_INVERSE = "BB3D4B";
export const FEATURE_ICON_COLOR_DARK = "FCEE0A";
/** Acento tema naranja Halloween */
export const FEATURE_ICON_COLOR_ORANGE = "FF6600";
/** Acento tema morada RGB(153, 0, 204) */
export const FEATURE_ICON_COLOR_PURPLE = "9900CC";
/** Acento tema azul RGB(23, 101, 190) */
export const FEATURE_ICON_COLOR_BLUE = "1765BE";

type IconRule = {
  kw: string[];
  file: string;
  label: (f: Feature) => string;
};

const ICON_MAP: IconRule[] = [
  {
    kw: ["procesador", "cpu", "chipset", "socket", "ryzen", "intel", "core"],
    file: "processor.png",
    label: (f) => f.value,
  },
  {
    kw: [
      "tarjeta gr",
      "tarjeta de video",
      "gpu",
      "nvidia",
      "rtx",
      "gtx",
      "radeon",
      "geforce",
      "vega",
    ],
    file: "video-card.png",
    label: (f) => f.value,
  },
  {
    kw: ["tarjeta madre", "motherboard", "tarjeta m"],
    file: "motherboard.png",
    label: (f) => f.value,
  },
  {
    kw: ["memoria ram", "ram", "ddr", "dimm", "memoria interna"],
    file: "memory-slot.png",
    label: (f) => f.value,
  },
  {
    kw: ["ssd", "disco", "almacenamiento", "nvme", "m.2", "sata"],
    file: "ssd.png",
    label: (f) => f.value,
  },
  {
    kw: ["gabinete", "case", "chasis"],
    file: "computer.png",
    label: (f) => f.value,
  },
  {
    kw: ["disipador", "cooler", "ventilador", "refriger"],
    file: "fan.png",
    label: (f) => f.value,
  },
  {
    kw: ["fuente", "psu", "watts", "poder"],
    file: "power.png",
    label: (f) => f.value,
  },
  {
    kw: ["sistema operativo", "windows", "linux", "os"],
    file: "windows-10.png",
    label: (f) => f.value,
  },
  {
    kw: ["audio", "sonido", "canal"],
    file: "speaker.png",
    label: (f) => f.value,
  },
  {
    kw: ["wifi", "wireless", "bluetooth", "inalámbrico"],
    file: "wifi.png",
    label: (f) => f.value,
  },
  {
    kw: ["ethernet", "lan", "gigabit", "red"],
    file: "network-card.png",
    label: (f) => f.value,
  },
  {
    kw: ["hdmi", "displayport", "dvi"],
    file: "hdmi-cable.png",
    label: (f) => f.value,
  },
  {
    kw: ["usb"],
    file: "usb-2.png",
    label: (f) => f.value,
  },
];

const PRIORITY = [
  "procesador",
  "tarjeta gr",
  "tarjeta de video",
  "tarjeta madre",
  "memoria ram",
  "ssd",
  "disco",
  "gabinete",
  "disipador",
  "fuente",
  "sistema operativo",
  "wifi",
  "ethernet",
];

function iconUrl(file: string, colorHex: string) {
  const color = colorHex.replace("#", "").toUpperCase();
  return `https://img.icons8.com/ios/50/${color}/${file}`;
}

export function getTopFeatures(
  features: Feature[],
  limit = 3,
  colorHex: string = FEATURE_ICON_COLOR_LIGHT,
): MappedFeature[] {
  const seen = new Set<string>();
  const matched: (MappedFeature & { prop: string })[] = [];

  for (const f of features) {
    const haystack = `${f.prop} ${f.value}`.toLowerCase();
    for (const rule of ICON_MAP) {
      if (rule.kw.some((k) => haystack.includes(k))) {
        if (seen.has(rule.file)) break;
        const label = rule.label(f);
        if (!label) break;
        seen.add(rule.file);
        matched.push({
          icon: iconUrl(rule.file, colorHex),
          label,
          prop: f.prop.toLowerCase(),
        });
        break;
      }
    }
  }

  return matched
    .sort((a, b) => {
      const ai = PRIORITY.findIndex((k) => a.prop.includes(k));
      const bi = PRIORITY.findIndex((k) => b.prop.includes(k));
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    })
    .slice(0, limit);
}
