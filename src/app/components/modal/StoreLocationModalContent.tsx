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
    <div className="store-location-modal app-modal-split">
      <div className="store-location-modal__body app-modal-scroll">
        <div className="store-location-modal__block">
          <p className="store-location-modal__label">Ubicación</p>
          <p className="store-location-modal__address">{address}</p>
        </div>

        <div className="store-location-modal__block">
          <p className="store-location-modal__label">
            <Clock className="h-4 w-4" aria-hidden />
            Horarios
          </p>
          <div className="store-location-modal__hours">
            {hours.map((item) => (
              <div key={`${item.dia}-${item.hora}`} className="store-location-modal__hour-row">
                <span>{item.dia}</span>
                <span
                  className={
                    item.hora === "Cerrado"
                      ? "store-location-modal__hour--closed"
                      : "store-location-modal__hour--open"
                  }
                >
                  {item.hora}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="store-location-modal__actions app-modal-actions">
        <button
          type="button"
          onClick={() => {
            if (mapsUrl) window.open(mapsUrl, "_blank");
          }}
          className="store-location-modal__maps"
        >
          <MdLocationOn className="h-4 w-4" aria-hidden />
          Ver en Google Maps
        </button>
      </div>
    </div>
  );
}
