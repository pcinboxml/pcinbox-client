"use client";

import { Clock } from "lucide-react";
import { MdLocationOn } from "react-icons/md";

const STORE_HOURS: Record<string, { dia: string; hora: string }[]> = {
  "PCinBOX-SFD": [
    { dia: "Lunes a Viernes", hora: "9:00am a 6:30pm" },
    { dia: "Sábado", hora: "9:00am a 2:30pm" },
    { dia: "Domingo", hora: "Cerrado" },
  ],
  "PCinBOX-AG2D": [
    { dia: "Lunes a Viernes", hora: "9:00am a 7:00pm" },
    { dia: "Sábado", hora: "9:00am a 3:00pm" },
    { dia: "Domingo", hora: "Cerrado" },
  ],
  "PCinBOX-León": [
    { dia: "Lunes a Viernes", hora: "10:30am a 7:00pm" },
    { dia: "Sábado", hora: "10:30am a 3:00pm" },
    { dia: "Domingo", hora: "Cerrado" },
  ],
  "PCinBOX-AGD": [
    { dia: "Lunes a Viernes", hora: "9:00am a 6:30pm" },
    { dia: "Sábado", hora: "9:00am a 2:30pm" },
    { dia: "Domingo", hora: "Cerrado" },
  ],
};

const STORE_ADDRESS: Record<string, string> = {
  "PCinBOX-SFD":
    "Carretera Panamericana #708 Condominio Santa Fe Tecno Park Jesús María, Ciudad: Aguascalientes.",
  "PCinBOX-AG2D":
    "Av. Convención de 1914 Norte #1405 Col. Arboledas, Ciudad: Aguascalientes.",
  "PCinBOX-AGD":
    "Av. Convención de 1914 Norte #201 Col. Gremial CP:20030 Aguascalientes Aguascalientes.",
  "PCinBOX-León":
    "Blvd. Juan Alonso de Torres Pte. No. 1917 Local 1 Colonia Unión Comunitaria de León C.P 37239 Ciudad de León, Guanajuato, México",
};

const STORE_MAPS: Record<string, string> = {
  "PCinBOX-SFD":
    "https://www.google.com/maps/place/CEDIS+DICOTECH/@22.0252284,-102.2861256,17z",
  "PCinBOX-León":
    "https://www.google.com/maps/place/pcinbox/@21.1450741,-101.647675,17z/data=!3m2!4b1!5s0x842bbec23a6339d7:0x97fd35425c83c996!4m6!3m5!1s0x842bbf44ccdc84cd:0x38a155fcdc248313!8m2!3d21.1450741!4d-101.6451001!16s%2Fg%2F11mvmjh65f?entry=ttu&g_ep=EgoyMDI2MDgxNy4wIKXMDSoASAFQAw%3D%3D",
  "PCinBOX-AG2D":
    "https://www.google.com/maps/place/Zegucom+c%C3%B3mputo+AGUASCALIENTES/@21.8984101,-102.3046535,17z",
  "PCinBOX-AGD":
    "https://www.google.com/maps/place/DICOTECH+Gremial/@21.8995775,-102.3018894,16z",
  "PCinBOX-AG":
    "https://www.google.com/maps/place/DICOTECH+Gremial/@21.8995775,-102.3018894,16z",
};

export default function StoreLocationModalContent({
  storeId,
}: {
  storeId: string;
}) {
  const hours = STORE_HOURS[storeId] ?? [];
  const address = STORE_ADDRESS[storeId] ?? "Tienda desconocida";
  const mapsUrl = STORE_MAPS[storeId] ?? STORE_MAPS["PCinBOX-AG"] ?? "";

  return (
    <div className="app-modal-split">
      <div className="app-modal-scroll px-5 py-4">
        <div className="flex flex-col gap-[0.45rem]">
          <p className="m-0 text-[0.75rem] font-bold uppercase tracking-[0.04em] text-slate-500 dark:text-zinc-400">
            Ubicación
          </p>
          <p className="m-0 text-[0.9rem] font-medium leading-relaxed text-slate-700 dark:text-zinc-100">
            {address}
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-[0.65rem]">
          <p className="m-0 flex items-center gap-[0.4rem] text-[0.75rem] font-bold uppercase tracking-[0.04em] text-slate-500 dark:text-zinc-400">
            <Clock className="h-4 w-4" />
            Horarios
          </p>
          <div className="flex flex-col gap-[0.45rem]">
            {hours.map((item) => (
              <div
                key={`${item.dia}-${item.hora}`}
                className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-zinc-800/80 px-3 py-2"
              >
                <span className="text-sm font-medium text-slate-700 dark:text-zinc-100">
                  {item.dia}
                </span>
                <span
                  className={`whitespace-nowrap text-sm font-bold ${
                    item.hora === "Cerrado"
                      ? "text-red-600 dark:text-red-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {item.hora}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="app-modal-actions">
        <button
          type="button"
          onClick={() => {
            if (mapsUrl) window.open(mapsUrl, "_blank");
          }}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border-0 bg-[var(--app-brand)] px-4 py-2.5 font-bold text-[var(--app-brand-ink,#fff)] hover:bg-[var(--app-brand-hover)] transition-colors"
        >
          <MdLocationOn className="h-4 w-4" />
          Ver en Google Maps
        </button>
      </div>
    </div>
  );
}
