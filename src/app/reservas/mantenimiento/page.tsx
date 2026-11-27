"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import SidebarMiCuenta from "@/app/components/sidebar-mi-cuenta/SidebarMiCuenta";
import useIsLoggedIn from "@/app/hooks/useIsLoggedIn";
import { getAuthProfile } from "@/app/utils/authStorage";
import { clampSearchQuery, SEARCH_QUERY_MAX_LENGTH } from "@/app/utils/searchNormalization";
import FilterSearchField from "@/app/components/filterSearchClear/FilterSearchClear";
import {
  MdBuild,
  MdLaptop,
  MdDesktopWindows,
  MdSearch,
  MdAutorenew,
  MdCheckCircle,
  MdCalendarToday,
  MdAccessTime,
  MdPerson,
  MdPhone,
  MdEmail,
  MdInfoOutline,
  MdClose,
  MdRefresh,
} from "react-icons/md";
import { FaWhatsapp } from "react-icons/fa";
import {
  EMAIL_REGEX,
  FieldError,
  isBlankValue,
  showFieldErrors,
} from "@/app/utils/formFieldValidation";
import styles from "./mantenimiento.module.css";

// Estructura de servicios de mantenimiento (Solo 3 opciones)
const SERVICES = [
  {
    id: "preventivo",
    name: "Mantenimiento preventivo",
    shortName: "Preventivo",
    icon: MdBuild,
    description:
      "Limpieza interna profunda, soplado de polvo, lubricación de ventiladores y cambio de pasta térmica de alto rendimiento.",
  },
  {
    id: "diagnostico",
    name: "Diagnóstico",
    shortName: "Diagnóstico",
    icon: MdSearch,
    description:
      "Detección y diagnóstico detallado de fallas de hardware y software con cotización formal de refacciones.",
  },
  {
    id: "actualizacion",
    name: "Actualización",
    shortName: "Actualización",
    icon: MdAutorenew,
    description:
      "Instalación de unidades SSD, expansión de memoria RAM, clonación de disco y optimización de componentes.",
  },
];

// Horarios específicos separados por hora (1 hora de duración cada uno)
const TIME_SLOTS = [
  { time: "11:00 AM", label: "11:00 AM", spots: "1 espacio disponible" },
  { time: "02:00 PM", label: "02:00 PM", spots: "1 espacio disponible" },
  { time: "05:00 PM", label: "05:00 PM", spots: "1 espacio disponible" }
];

const POPULAR_BRANDS = [
  "HP",
  "Dell",
  "Lenovo",
  "ASUS",
  "Acer",
  "MSI",
  "Gigabyte",
  "Samsung",
  "Huawei",
  "Sony",
  "Toshiba",
  "Razer",
  "Corsair",
  "Generic/Ensamblada (Custom PC)",
  "Otra (Escribir marca)"
];

// Helper para comprobar si un día es feriado oficial en México
const isHoliday = (date: Date): boolean => {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0 = Ene, 1 = Feb, etc.
  const day = date.getDate();
  const dayOfWeek = date.getDay(); // 0 = Dom, 1 = Lun, ..., 6 = Sáb

  // 1 de Enero (Año Nuevo)
  if (month === 0 && day === 1) return true;

  // Primer lunes de Febrero (Día de la Constitución)
  if (month === 1 && dayOfWeek === 1 && day >= 1 && day <= 7) return true;

  // Tercer lunes de Marzo (Natalicio de Benito Juárez)
  if (month === 2 && dayOfWeek === 1 && day >= 15 && day <= 21) return true;

  // 1 de Mayo (Día del Trabajo)
  if (month === 4 && day === 1) return true;

  // 16 de Septiembre (Día de la Independencia)
  if (month === 8 && day === 16) return true;

  // Tercer lunes de Noviembre (Día de la Revolución)
  if (month === 10 && dayOfWeek === 1 && day >= 15 && day <= 21) return true;

  // 25 de Diciembre (Navidad)
  if (month === 11 && day === 25) return true;

  // Transmisión del Poder Ejecutivo Federal (1 de octubre cada 6 años)
  if (month === 9 && day === 1 && (year === 2024 || year === 2030 || year === 2036)) return true;

  // 2 de Noviembre (Día de Muertos - Inhábil común)
  if (month === 10 && day === 2) return true;

  return false;
};

const isSlotTimePassed = (selectedDate: Date, slotTime: string): boolean => {
  const today = new Date();

  if (selectedDate.toDateString() !== today.toDateString()) {
    return false;
  }

  const match = slotTime.match(/^(\d+):(\d+)\s*(AM|PM)$/i);
  if (!match) return false;

  let [_, hoursStr, minutesStr, meridian] = match;
  let hours = parseInt(hoursStr, 10);
  const minutes = parseInt(minutesStr, 10);

  if (meridian.toUpperCase() === "PM" && hours !== 12) {
    hours += 12;
  } else if (meridian.toUpperCase() === "AM" && hours === 12) {
    hours = 0;
  }

  const slotDate = new Date(today);
  slotDate.setHours(hours, minutes, 0, 0);

  // Deshabilitar si ya pasó o si falta media hora o menos para el horario (30 minutos buffer)
  const bufferMs = 30 * 60 * 1000;
  return today.getTime() + bufferMs > slotDate.getTime();
};

const isAnySlotAvailableToday = (): boolean => {
  const today = new Date();
  if (today.getDay() === 0 || today.getDay() === 6 || isHoliday(today)) {
    return false;
  }

  return TIME_SLOTS.some(slot => !isSlotTimePassed(today, slot.time));
};

// Generar siguientes 14 días laborables (omitir sábados, domingos y días feriados)
const generateAvailableDates = () => {
  const dates = [];
  const today = new Date();
  let count = 0;
  let dayOffset = 0;

  while (count < 14) {
    const nextDate = new Date(today);
    nextDate.setDate(today.getDate() + dayOffset);
    const day = nextDate.getDay();
    // Omitir Sábado (6), Domingo (0) y Días Feriados
    if (day !== 0 && day !== 6 && !isHoliday(nextDate)) {
      if (dayOffset === 0) {
        if (isAnySlotAvailableToday()) {
          dates.push(nextDate);
          count++;
        }
      } else {
        dates.push(nextDate);
        count++;
      }
    }
    dayOffset++;
  }
  return dates;
};

const formatDayName = (date: Date) => {
  const days = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  return days[date.getDay()];
};

const formatMonthName = (date: Date) => {
  const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
  return months[date.getMonth()];
};

const formatDateFull = (date: Date) => {
  return `${formatDayName(date)} ${date.getDate()} de ${formatMonthName(date)} ${date.getFullYear()}`;
};

function MaintenanceBookingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { requestPost, requestGet, onRouterLink } = useService();
  const { setDataModal } = useTheContext();
  const isLoggedIn = useIsLoggedIn();
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const updateViewport = () => setIsDesktop(window.innerWidth >= 1024);
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  // Estados del Formulario (Todos los campos de contacto están vacíos por defecto)
  const [selectedService, setSelectedService] = useState("");
  const [deviceType, setDeviceType] = useState(""); // "pc" | "laptop"
  const [brand, setBrand] = useState("");
  const [brandSearch, setBrandSearch] = useState("");
  const [isBrandDropdownOpen, setIsBrandDropdownOpen] = useState(false);
  const [isCustomBrand, setIsCustomBrand] = useState(false);
  const [model, setModel] = useState("");
  const [description, setDescription] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState("");

  // Datos del Cliente
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [phoneLada, setPhoneLada] = useState("+52"); // Lada por defecto +52
  const [contactPhone, setContactPhone] = useState("");

  const [isAgreed, setIsAgreed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<
      Record<
        | "service"
        | "device"
        | "brand"
        | "description"
        | "date"
        | "time"
        | "contactName"
        | "contactEmail"
        | "contactPhone"
        | "terms",
        string
      >
    >
  >({});
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Estados para horarios ocupados dinámicos
  const [busySlots, setBusySlots] = useState<string[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);

  // Precargar datos de contacto cuando hay sesión (p. ej. tras login en navbar).
  useEffect(() => {
    if (!isLoggedIn || typeof window === "undefined") return;

    const profile = getAuthProfile();
    const storedName = [profile.name, profile.lastname]
      .filter(Boolean)
      .join(" ")
      .trim();

    if (storedName) setContactName(storedName);
    if (profile.email) setContactEmail(profile.email);
  }, [isLoggedIn]);

  // Si viene con el parámetro reschedule, redirigir a la subruta dinámica
  useEffect(() => {
    const rescheduleRef = searchParams.get("reschedule");
    if (rescheduleRef) {
      router.replace(`/reservas/mantenimiento/${rescheduleRef}?reschedule=true`);
    }
  }, [searchParams, router]);

  const [availableDates, setAvailableDates] = useState<Date[]>([]);

  useEffect(() => {
    setAvailableDates(generateAvailableDates());
  }, []);

  // Consultar disponibilidad de horarios en tiempo real
  useEffect(() => {
    const fetchAvailability = async () => {
      if (!selectedDate) {
        setBusySlots([]);
        return;
      }

      setIsLoadingSlots(true);
      try {
        const dateString = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
        const response = await requestGet(`/reservas/availability?date=${dateString}`);
        if (response && response.status === 200 && response.data && response.data.slots) {
          // Filtrar los slots ocupados (available = false)
          const occupied = response.data.slots
            .filter((slot: any) => !slot.available)
            .map((slot: any) => slot.time);
          setBusySlots(occupied);
        } else {
          setBusySlots([]);
        }
      } catch (error) {
        console.error("Error al consultar disponibilidad:", error);
        setBusySlots([]);
      } finally {
        setIsLoadingSlots(false);
      }
    };

    fetchAvailability();
  }, [selectedDate]);

  const showErrorModal = (msg: string) => {
    setDataModal({
      isOpen: true,
      title: "Atención",
      message: msg,
      type: "warning",
      showActions: true,
      confirmLabel: "Aceptar",
      onConfirm: () => setDataModal((prev: any) => ({ ...prev, isOpen: false })),
      onClose: () => setDataModal((prev: any) => ({ ...prev, isOpen: false })),
    });
  };

  const showServiceDetails = (srv: (typeof SERVICES)[number]) => {
    setDataModal({
      isOpen: true,
      title: srv.name,
      type: "info",
      message: srv.description,
      showActions: true,
      confirmLabel: "Entendido",
      onConfirm: () => setDataModal((prev: any) => ({ ...prev, isOpen: false })),
      onClose: () => setDataModal((prev: any) => ({ ...prev, isOpen: false })),
    });
  };

  // Generar y enviar mensaje por WhatsApp
  const sendWhatsAppNotification = (refCode: string, dateStr: string, timeStr: string, serviceName: string, action: "crear" | "reprogramar" | "cancelar" = "crear") => {
    const deviceStr = `${deviceType === "pc" ? "PC" : "Laptop"} (${brand}${model.trim() ? ` ${model.trim()}` : ""})`;
    const textMessage = `¡Hola PCINBOX! Me gustaría agendar una cita de mantenimiento.

*Detalles de la Reserva (Nueva Cita):*
• *Referencia:* ${refCode}
• *Servicio:* ${serviceName}
• *Dispositivo:* ${deviceStr}
• *Falla/Síntomas:* ${description}
• *Fecha:* ${dateStr}
• *Horario:* ${timeStr}

*Datos de Contacto:*
• *Nombre:* ${contactName}
• *Correo:* ${contactEmail}
• *Teléfono:* ${phoneLada} ${contactPhone}`;

    const encodedText = encodeURIComponent(textMessage);
    const whatsappUrl = `https://wa.me/524775334127?text=${encodedText}`;
    window.open(whatsappUrl, "_blank");
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg("");

    const errors: Partial<
      Record<
        | "service"
        | "device"
        | "brand"
        | "description"
        | "date"
        | "time"
        | "contactName"
        | "contactEmail"
        | "contactPhone"
        | "terms",
        string
      >
    > = {};

    if (!selectedService) {
      errors.service = "Selecciona un servicio de mantenimiento.";
    }
    if (!deviceType) {
      errors.device = "Selecciona si tu equipo es Laptop o PC de Escritorio.";
    }
    if (!brand.trim()) {
      errors.brand = "Ingresa la marca de tu dispositivo.";
    }
    if (description.trim().length < 10) {
      errors.description =
        "Describe la falla, síntomas o servicio en al menos 10 caracteres.";
    }
    if (!selectedDate) {
      errors.date = "Selecciona un día para tu cita.";
    }
    if (!selectedTime) {
      errors.time = "Selecciona un horario disponible.";
    }
    if (isBlankValue(contactName)) {
      errors.contactName = "Ingresa tu nombre completo.";
    }
    if (isBlankValue(contactEmail) || !EMAIL_REGEX.test(contactEmail.trim())) {
      errors.contactEmail = "Ingresa un correo electrónico válido.";
    }
    if (contactPhone.trim().length < 10) {
      errors.contactPhone = "El teléfono celular debe tener 10 dígitos.";
    }
    if (!isAgreed) {
      errors.terms = "Debes aceptar los términos de recepción de equipos.";
    }

    if (Object.keys(errors).length > 0) {
      showFieldErrors(
        errors,
        setFieldErrors,
        [
          "service",
          "device",
          "brand",
          "description",
          "date",
          "time",
          "contactName",
          "contactEmail",
          "contactPhone",
          "terms",
        ],
        {
          service: "booking-service",
          device: "booking-device",
          brand: "booking-brand",
          description: "booking-description",
          date: "booking-date",
          time: "booking-time",
          contactName: "contactName",
          contactEmail: "contactEmail",
          contactPhone: "contactPhone",
          terms: "booking-terms",
        },
      );
      return;
    }
    if (!selectedDate) return;
    setFieldErrors({});

    const yyyy = selectedDate.getFullYear();
    const mm = String(selectedDate.getMonth() + 1).padStart(2, "0");
    const dd = String(selectedDate.getDate()).padStart(2, "0");
    const dateFormattedStr = `${yyyy}-${mm}-${dd}`;
    const serviceDetails = SERVICES.find(s => s.id === selectedService);
    const fullPhoneNumber = `${phoneLada} ${contactPhone}`;

    setIsSubmitting(true);

    // Si es una nueva reserva
    const randomRef = `PCX-${Math.floor(1000 + Math.random() * 9000)}-${deviceType === "pc" ? "PC" : "LP"}`;
    try {
      const response = await requestPost({
        reference: randomRef,
        service: serviceDetails?.name || "",
        deviceType: deviceType === "pc" ? "PC" : "Laptop",
        brand,
        model: model.trim(),
        description,
        date: dateFormattedStr,
        time: selectedTime,
        contactName,
        contactEmail,
        contactPhone: fullPhoneNumber,
      }, "/reservas/create");

      if (response && (response.status === 201 || response.status === 200)) {
        const dateFormatted = formatDateFull(selectedDate);
        sendWhatsAppNotification(randomRef, dateFormatted, selectedTime, serviceDetails?.name || "", "crear");
        onRouterLink(`/reservas/mantenimiento/${randomRef}`);
      }
    } catch (error: any) {
      showErrorModal(
        error?.response?.data?.message ||
          "Error al conectar con el servidor para agendar la cita.",
      );
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedServiceDetails = SERVICES.find(s => s.id === selectedService);

  return (
    <section
      className={styles.page}
      style={{
        flexDirection: isDesktop ? "row" : "column",
        paddingBottom: isDesktop ? "40px" : "32px",
      }}
    >
      {/* Sidebar de cuenta (solo si hay sesión) */}
      {isLoggedIn ? (
        <div
          className={styles.sidebar}
          style={{ display: isDesktop ? "block" : "none" }}
        >
          <SidebarMiCuenta />
        </div>
      ) : null}

      {/* Sección de Contenido */}
      <div
        className={styles.content}
        style={{
          paddingTop: isDesktop ? "16px" : "12px",
          paddingRight: isDesktop ? "40px" : "16px",
          paddingBottom: isDesktop ? "24px" : "16px",
          paddingLeft: isDesktop ? "40px" : "16px",
        }}
      >

        {/* Encabezado */}
        <div className={styles.header}>
          <span className={styles.eyebrow}>
            Mantenimiento Especializado
          </span>
          <h2 className={styles.title}>
            Reserva de Mantenimiento
          </h2>
          <p className={styles.subtitle}>
            {isLoggedIn
              ? "Tu reservación quedará vinculada a tu cuenta. También puedes agendar sin registrarte."
              : "No necesitas iniciar sesión. Guarda tu referencia para consultar o reprogramar tu cita."}
          </p>
        </div>

        {/* Cajas de Alertas */}

        {successMsg && (
          <div className={styles.successBanner}>
            <MdCheckCircle className="flex-shrink-0 text-emerald-500" size={18} />
            <span className="font-medium">{successMsg}</span>
          </div>
        )}


        <form
          onSubmit={handleBookingSubmit}
          autoComplete="off"
          className="grid grid-cols-1 xl:grid-cols-3"
          style={{
            gap: "32px"
          }}
        >
          {/* Columna Izquierda (Servicio, Equipo, Horario) */}
          <div
            className="xl:col-span-2"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "24px"
            }}
          >

            {/* Sección 1: Selección de Servicio */}
            <div
              className={styles.card}
              style={{
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "16px"
              }}
            >
              <div className={styles.cardHead}>
                <span className={styles.stepBadge}>1</span>
                <div>
                  <h3 className={styles.cardTitle}>Selecciona el Servicio</h3>
                  <p className={styles.cardHint}>Elige el tipo de mantenimiento que requiere tu equipo.</p>
                </div>
              </div>
              <div
                id="booking-service"
                tabIndex={-1}
                className={`${styles.serviceGrid} ${fieldErrors.service ? "app-field-invalid p-1" : ""}`}
              >
                {SERVICES.map((srv) => {
                  const Icon = srv.icon;
                  const isSelected = selectedService === srv.id;
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        setSelectedService(srv.id);
                        setFieldErrors((prev) => {
                          if (!prev.service) return prev;
                          const next = { ...prev };
                          delete next.service;
                          return next;
                        });
                      }}
                      className={`${styles.choice} ${styles.serviceChoice} ${isSelected ? styles.choiceSelected : ""}`}
                      aria-pressed={isSelected}
                    >
                      <div className={styles.serviceChoiceTop}>
                        <div
                          className={`${styles.choiceIcon} ${styles.serviceChoiceIcon} ${isSelected ? styles.choiceIconSelected : ""}`}
                        >
                          <Icon size={18} />
                        </div>
                        <span className={styles.choiceName}>
                          <span className={styles.choiceNameFull}>{srv.name}</span>
                          <span className={styles.choiceNameShort}>{srv.shortName}</span>
                        </span>
                      </div>

                      <p className={styles.serviceDesc}>{srv.description}</p>
                      <span
                        role="link"
                        tabIndex={0}
                        className={styles.serviceMore}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          showServiceDetails(srv);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            event.stopPropagation();
                            showServiceDetails(srv);
                          }
                        }}
                      >
                        Ver más...
                      </span>
                    </button>
                  );
                })}
              </div>
              <FieldError id="booking-service-error" message={fieldErrors.service} />
            </div>

            {/* Sección 2: Especificaciones del Dispositivo */}
            <div
              className={styles.card}
              style={{
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "16px"
              }}
            >
              <div className={styles.cardHead}>
                <span className={styles.stepBadge}>2</span>
                <div>
                  <h3 className={styles.cardTitle}>Detalles del Equipo</h3>
                  <p className={styles.cardHint}>Cuéntanos qué equipo traerás.</p>
                </div>
              </div>

              {/* Tipo de Equipo (PC o Laptop) */}
              <div
                id="booking-device"
                tabIndex={-1}
                className={`grid grid-cols-2 rounded-xl ${fieldErrors.device ? "app-field-invalid p-1" : ""}`}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                  width: "100%"
                }}
              >
                <div
                  onClick={() => {
                    setDeviceType("laptop");
                    if (brand === "Generic/Ensamblada (Custom PC)") {
                      setBrand("");
                    }
                    setFieldErrors((prev) => {
                      if (!prev.device) return prev;
                      const next = { ...prev };
                      delete next.device;
                      return next;
                    });
                  }}
                  className={`${styles.choice} ${deviceType === "laptop" ? styles.choiceSelected : ""}`}
                  style={{
                    padding: "12px",
                    gap: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: deviceType === "laptop" ? 700 : 500,
                  }}
                >
                  <MdLaptop size={20} className={deviceType === "laptop" ? "text-[var(--app-brand)]" : "text-zinc-400"} />
                  <span style={{ fontSize: "0.75rem", color: "var(--app-text)" }}>Laptop</span>
                </div>

                <div
                  onClick={() => {
                    setDeviceType("pc");
                    setBrand("Generic/Ensamblada (Custom PC)");
                    setIsCustomBrand(false);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.device;
                      delete next.brand;
                      return next;
                    });
                  }}
                  className={`${styles.choice} ${deviceType === "pc" ? styles.choiceSelected : ""}`}
                  style={{
                    padding: "12px",
                    gap: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: deviceType === "pc" ? 700 : 500,
                  }}
                >
                  <MdDesktopWindows size={20} className={deviceType === "pc" ? "text-[var(--app-brand)]" : "text-zinc-400"} />
                  <span style={{ fontSize: "0.75rem", color: "var(--app-text)" }}>PC Escritorio</span>
                </div>
              </div>
              <FieldError id="booking-device-error" message={fieldErrors.device} />

              {deviceType === "laptop" && (
                <div className={styles.chargerNotice} role="note">
                  <MdInfoOutline size={18} aria-hidden />
                  <span>
                    Es importante llevar tu cargador para cualquier servicio solicitado
                  </span>
                </div>
              )}

              {/* Marca y Modelo: columna en móvil/tablet, fila desde desktop (lg) */}
              <div
                className="grid grid-cols-1 lg:grid-cols-2"
                style={{
                  display: "grid",
                  gap: "12px",
                  width: "100%"
                }}
              >
                <div className="relative">
                  <label className={styles.fieldLabel}>
                    Marca
                  </label>

                  {!isCustomBrand ? (
                    <>
                      {/* Selector principal */}
                      <div
                        id="booking-brand"
                        tabIndex={-1}
                        onClick={() => setIsBrandDropdownOpen(!isBrandDropdownOpen)}
                        className={`${styles.selectTrigger} ${fieldErrors.brand ? "app-field-invalid" : ""}`}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          height: "38px",
                          cursor: "pointer",
                          userSelect: "none",
                        }}
                      >
                        <span>{brand || "Selecciona una marca"}</span>
                        <span style={{ fontSize: "9px", color: "var(--app-text-muted)" }}>{isBrandDropdownOpen ? "▲" : "▼"}</span>
                      </div>

                      {/* Dropdown del selector */}
                      {isBrandDropdownOpen && (
                        <div
                          className={styles.dropdown}
                          style={{
                            top: "100%",
                            marginTop: "4px",
                            maxHeight: "220px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                          }}
                        >
                          {/* Input de búsqueda interno */}
                          <FilterSearchField
                            value={brandSearch}
                            onClear={() => setBrandSearch("")}
                            className="mb-1"
                          >
                          <input
                            type="text"
                            placeholder="Buscar marca..."
                            maxLength={SEARCH_QUERY_MAX_LENGTH}
                            value={brandSearch}
                            onChange={(e) => setBrandSearch(clampSearchQuery(e.target.value))}
                            onClick={(e) => e.stopPropagation()}
                            className={styles.input}
                            style={{
                              paddingTop: "6px",
                              paddingBottom: "6px",
                            }}
                          />
                          </FilterSearchField>

                          {/* Opciones filtradas */}
                          {POPULAR_BRANDS.filter(b => b.toLowerCase().includes(brandSearch.toLowerCase())).map((b) => (
                            <div
                              key={b}
                              onClick={() => {
                                if (b === "Otra (Escribir marca)") {
                                  setIsCustomBrand(true);
                                  setBrand("");
                                } else {
                                  setBrand(b);
                                  setFieldErrors((prev) => {
                                    if (!prev.brand) return prev;
                                    const next = { ...prev };
                                    delete next.brand;
                                    return next;
                                  });
                                }
                                setIsBrandDropdownOpen(false);
                                setBrandSearch("");
                              }}
                              className="px-3 py-2 rounded-lg text-xs hover:bg-[var(--app-brand)]/10 hover:text-[var(--app-brand)] dark:hover:bg-[var(--app-brand)]/20 text-zinc-800 dark:text-zinc-200 cursor-pointer transition-all select-none"
                            >
                              {b}
                            </div>
                          ))}

                          {/* Si la búsqueda no arroja coincidencias */}
                          {POPULAR_BRANDS.filter(b => b.toLowerCase().includes(brandSearch.toLowerCase())).length === 0 && (
                            <div
                              onClick={() => {
                                setIsCustomBrand(true);
                                setBrand(brandSearch);
                                setIsBrandDropdownOpen(false);
                                setBrandSearch("");
                              }}
                              className="px-3 py-2 rounded-lg text-xs text-zinc-400 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800/40 italic select-none"
                            >
                              &quot;{brandSearch}&quot; no encontrada. Presiona aquí para escribir manualmente...
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex gap-2">
                      {/* Input libre */}
                      <input
                        id="booking-brand"
                        type="text"
                        placeholder="Ej. Alienware, Compaq"
                        value={brand}
                        onChange={(e) => {
                          setBrand(e.target.value);
                          setFieldErrors((prev) => {
                            if (!prev.brand) return prev;
                            const next = { ...prev };
                            delete next.brand;
                            return next;
                          });
                        }}
                        className={styles.input}
                        style={{
                          boxSizing: "border-box",
                          paddingLeft: "12px",
                          paddingRight: "12px",
                          height: "38px",
                          minWidth: 0
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomBrand(false);
                          setBrand("");
                        }}
                        className="px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 text-xs font-semibold cursor-pointer transition-all shrink-0 flex items-center justify-center"
                        style={{
                          height: "38px"
                        }}
                      >
                        Lista
                      </button>
                    </div>
                  )}
                  <FieldError id="booking-brand-error" message={fieldErrors.brand} />
                </div>
                <div>
                  <label
                    className={styles.fieldLabel}
                    style={{
                      marginBottom: "6px"
                    }}
                  >
                    Modelo <span className="font-normal normal-case text-zinc-400">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. ROG Strix, Pavilion (opcional)"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className={styles.input}
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      paddingLeft: "12px",
                      paddingRight: "12px",
                      height: "38px"
                    }}
                  />
                </div>
              </div>

              {/* Descripción de Falla */}
              <div>
                <label className={styles.fieldLabel}>
                  Descripción de la falla/Servicio (min. 10 caract.)
                </label>
                <textarea
                  id="booking-description"
                  rows={4}
                  placeholder="Ej. El ventilador hace ruido y el equipo se calienta demasiado al jugar."
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setFieldErrors((prev) => {
                      if (!prev.description) return prev;
                      const next = { ...prev };
                      delete next.description;
                      return next;
                    });
                  }}
                  className={`${styles.textarea} ${fieldErrors.description ? "app-field-invalid" : ""}`}
                  aria-invalid={Boolean(fieldErrors.description) || undefined}
                  aria-describedby={
                    fieldErrors.description
                      ? "booking-description-error"
                      : undefined
                  }
                />
                <FieldError
                  id="booking-description-error"
                  message={fieldErrors.description}
                />
              </div>
            </div>

            {/* Sección 3: Agenda (Lunes a Viernes) */}
            <div
              className={styles.card}
              style={{
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "16px"
              }}
            >
              <div className={styles.cardHead}>
                <span className={styles.stepBadge}>3</span>
                <div>
                  <h3 className={styles.cardTitle}>Selecciona Fecha y Hora</h3>
                  <p className={styles.cardHint}>Atención de Lunes a Viernes. Elige tu horario.</p>
                </div>
              </div>

              {/* Carrusel de Fechas */}
              <div>
                <div
                  id="booking-date"
                  tabIndex={-1}
                  className={`${styles.dateRow} rounded-xl ${fieldErrors.date ? "app-field-invalid p-1" : ""}`}
                >
                  {availableDates.length === 0 ? (
                    <div
                      className="text-xs text-zinc-400"
                      style={{ padding: "12px 4px" }}
                    >
                      Cargando fechas disponibles…
                    </div>
                  ) : (
                  availableDates.map((date, idx) => {
                    const isSame = selectedDate?.toDateString() === date.toDateString();
                    return (
                      <div
                        key={idx}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setSelectedDate(date);
                          setSelectedTime("");
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.date;
                            delete next.time;
                            return next;
                          });
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelectedDate(date);
                            setSelectedTime("");
                          }
                        }}
                        className={`${styles.dateChip} ${isSame ? styles.dateChipSelected : ""}`}
                      >
                        <span className={styles.dateChipMeta}>
                          {formatDayName(date)}
                        </span>
                        <span className={styles.dateChipDay}>
                          {date.getDate()}
                        </span>
                        <span className={styles.dateChipMeta}>
                          {formatMonthName(date)}
                        </span>
                      </div>
                    );
                  })
                  )}
                </div>
                <FieldError id="booking-date-error" message={fieldErrors.date} />
              </div>

              {/* Horarios Disponibles */}
              {selectedDate && (
                <div
                  id="booking-time"
                  tabIndex={-1}
                  className={fieldErrors.time ? "app-field-invalid rounded-xl p-1" : ""}
                >
                  {isLoadingSlots ? (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        color: "#808080",
                        fontSize: "12px",
                        paddingTop: "8px",
                        paddingBottom: "8px"
                      }}
                    >
                      <MdAutorenew
                        className="animate-spin text-[var(--app-brand)]"
                        style={{ animation: "spin 1s linear infinite" }}
                        size={16}
                      />
                      <span>Consultando disponibilidad en tiempo real...</span>
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "12px",
                        width: "100%",
                        marginTop: "4px"
                      }}
                    >
                      {TIME_SLOTS.map((slot) => {
                        const isTimePassed = isSlotTimePassed(selectedDate, slot.time);
                        const isBusy = busySlots.includes(slot.time) || isTimePassed;
                        const isSelected = selectedTime === slot.time;
                        return (
                          <button
                            type="button"
                            disabled={isBusy}
                            key={slot.time}
                            onClick={() => {
                              setSelectedTime(slot.time);
                              setFieldErrors((prev) => {
                                if (!prev.time) return prev;
                                const next = { ...prev };
                                delete next.time;
                                return next;
                              });
                            }}
                            className={`${styles.timeChip} ${
                              isBusy
                                ? styles.timeChipBusy
                                : isSelected
                                  ? styles.timeChipSelected
                                  : ""
                            }`}
                            style={{
                              paddingLeft: "16px",
                              paddingRight: "16px",
                              paddingTop: "10px",
                              paddingBottom: "10px",
                              cursor: isBusy ? "not-allowed" : "pointer",
                              outline: "none",
                              boxSizing: "border-box",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <MdAccessTime size={16} color={isBusy ? "#9ca3af" : isSelected ? "var(--app-brand)" : "#9ca3af"} />
                              <span style={{ fontSize: "13px", fontWeight: "bold" }}>
                                {slot.label}
                              </span>
                            </div>

                            {/* Mini badge para espacios disponibles */}
                            {!isBusy && (
                              <span
                                className={`${styles.availablePill} ${isSelected ? styles.availablePillSelected : ""}`}
                              >
                                Disponible
                              </span>
                            )}
                            {isBusy && (
                              <span
                                style={{
                                  fontSize: "10px",
                                  paddingLeft: "6px",
                                  paddingRight: "6px",
                                  paddingTop: "2px",
                                  paddingBottom: "2px",
                                  borderRadius: "9999px",
                                  fontWeight: "600",
                                  backgroundColor: "rgba(239, 68, 68, 0.08)",
                                  color: "rgba(239, 68, 68, 0.5)",
                                  marginLeft: "4px"
                                }}
                              >
                                {isTimePassed ? "Pasado" : "Ocupado"}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <FieldError id="booking-time-error" message={fieldErrors.time} />
                </div>
              )}
            </div>
          </div>

          {/* Columna Derecha Sticky (Resumen de cita, Datos de Contacto y Botón de Enviar) */}
          <div className="xl:col-span-1">
            <div
              className={`xl:sticky ${styles.summaryCard}`}
              style={{
                top: "24px",
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "20px"
              }}
            >
              <div className={styles.cardHead}>
                <span className={styles.stepBadge}>4</span>
                <div>
                  <h3 className={styles.cardTitle}>Confirmación y Contacto</h3>
                  <p className={styles.cardHint}>Ingresa tus datos y confirma tu reservación.</p>
                </div>
              </div>

              {/* Resumen del servicio */}
              <div className={styles.summaryPanel}>
                <span className={styles.summaryPanelTitle}>Resumen del servicio</span>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryKey}>Mantenimiento:</span>
                  <span className={styles.summaryVal}>
                    {selectedServiceDetails?.name || "No seleccionado"}
                  </span>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryKey}>Dispositivo:</span>
                  <span className={styles.summaryVal}>
                    {deviceType ? (deviceType === "pc" ? "PC" : "Laptop") : "No elegido"} {brand && `(${brand})`}
                  </span>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryKey}>Fecha y Hora:</span>
                  <span className={styles.summaryVal}>
                    {selectedDate ? `${selectedDate.getDate()}/${selectedDate.getMonth() + 1}` : ""} {selectedTime ? `@ ${selectedTime}` : "No programada"}
                  </span>
                </div>
              </div>

              {/* Campos de Contacto */}
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <label
                    className={styles.fieldLabel}
                    style={{
                      marginBottom: "4px"
                    }}
                  >
                    Nombre Completo
                  </label>
                  <input
                    id="contactName"
                    type="text"
                    autoComplete="off"
                    placeholder="Ej. Juan Pérez"
                    value={contactName}
                    onChange={(e) => {
                      setContactName(e.target.value);
                      setFieldErrors((prev) => {
                        if (!prev.contactName) return prev;
                        const next = { ...prev };
                        delete next.contactName;
                        return next;
                      });
                    }}
                    className={`${styles.input} ${fieldErrors.contactName ? "app-field-invalid" : ""}`}
                    aria-invalid={Boolean(fieldErrors.contactName) || undefined}
                    aria-describedby={
                      fieldErrors.contactName ? "contactName-error" : undefined
                    }
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      paddingLeft: "12px",
                      paddingRight: "12px",
                      paddingTop: "10px",
                      paddingBottom: "10px"
                    }}
                  />
                  <FieldError
                    id="contactName-error"
                    message={fieldErrors.contactName}
                  />
                </div>

                <div>
                  <label
                    className={styles.fieldLabel}
                    style={{
                      marginBottom: "4px"
                    }}
                  >
                    Correo Electrónico
                  </label>
                  <input
                    id="contactEmail"
                    type="email"
                    autoComplete="off"
                    placeholder="tucorreo@ejemplo.com"
                    value={contactEmail}
                    onChange={(e) => {
                      setContactEmail(e.target.value);
                      setFieldErrors((prev) => {
                        if (!prev.contactEmail) return prev;
                        const next = { ...prev };
                        delete next.contactEmail;
                        return next;
                      });
                    }}
                    className={`${styles.input} ${fieldErrors.contactEmail ? "app-field-invalid" : ""}`}
                    aria-invalid={Boolean(fieldErrors.contactEmail) || undefined}
                    aria-describedby={
                      fieldErrors.contactEmail
                        ? "contactEmail-error"
                        : undefined
                    }
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      paddingLeft: "12px",
                      paddingRight: "12px",
                      paddingTop: "10px",
                      paddingBottom: "10px"
                    }}
                  />
                  <FieldError
                    id="contactEmail-error"
                    message={fieldErrors.contactEmail}
                  />
                </div>

                <div>
                  <label
                    className={styles.fieldLabel}
                    style={{
                      marginBottom: "4px"
                    }}
                  >
                    Teléfono Celular
                  </label>
                  <div className="flex" style={{ display: "flex", gap: "8px", width: "100%" }}>
                    <select
                      value={phoneLada}
                      onChange={(e) => setPhoneLada(e.target.value)}
                      className={styles.input}
                      style={{
                        paddingLeft: "8px",
                        paddingRight: "8px",
                        paddingTop: "10px",
                        paddingBottom: "10px",
                        width: "95px",
                        flexShrink: 0,
                        boxSizing: "border-box"
                      }}
                    >
                      <option value="+52">🇲🇽 +52</option>
                      <option value="+1">🇺🇸 +1</option>
                      <option value="+34">🇪🇸 +34</option>
                      <option value="+54">🇦🇷 +54</option>
                      <option value="+55">🇧🇷 +55</option>
                      <option value="+56">🇨🇱 +56</option>
                      <option value="+57">🇨🇴 +57</option>
                      <option value="+58">🇻🇪 +58</option>
                      <option value="+51">🇵🇪 +51</option>
                    </select>
                    <input
                      id="contactPhone"
                      type="tel"
                      autoComplete="off"
                      maxLength={10}
                      placeholder="10 dígitos celulares"
                      value={contactPhone}
                      onChange={(e) => {
                        setContactPhone(e.target.value.replace(/\D/g, ""));
                        setFieldErrors((prev) => {
                          if (!prev.contactPhone) return prev;
                          const next = { ...prev };
                          delete next.contactPhone;
                          return next;
                        });
                      }}
                      className={`${styles.input} ${fieldErrors.contactPhone ? "app-field-invalid" : ""}`}
                      aria-invalid={
                        Boolean(fieldErrors.contactPhone) || undefined
                      }
                      aria-describedby={
                        fieldErrors.contactPhone
                          ? "contactPhone-error"
                          : undefined
                      }
                      style={{
                        paddingLeft: "12px",
                        paddingRight: "12px",
                        paddingTop: "10px",
                        paddingBottom: "10px",
                        flexGrow: 1,
                        minWidth: 0,
                        boxSizing: "border-box"
                      }}
                    />
                  </div>
                  <FieldError
                    id="contactPhone-error"
                    message={fieldErrors.contactPhone}
                  />
                </div>
              </div>

              {/* Checkbox de términos */}
              <div>
                <label className={styles.termsAgree} htmlFor="booking-terms">
                  <input
                    id="booking-terms"
                    type="checkbox"
                    checked={isAgreed}
                    onChange={(e) => {
                      setIsAgreed(e.target.checked);
                      setFieldErrors((prev) => {
                        if (!prev.terms) return prev;
                        const next = { ...prev };
                        delete next.terms;
                        return next;
                      });
                    }}
                    className={styles.termsAgreeCheck}
                    aria-invalid={Boolean(fieldErrors.terms) || undefined}
                    aria-describedby={
                      fieldErrors.terms ? "booking-terms-error" : undefined
                    }
                  />
                  <span className={styles.termsAgreeText}>
                    Acepto los términos de recepción de equipos y autorizo el
                    diagnóstico técnico previo del dispositivo.
                  </span>
                </label>
                <FieldError id="booking-terms-error" message={fieldErrors.terms} />
              </div>

              {/* Botón de Confirmación final */}
              <button
                type="submit"
                disabled={isSubmitting}
                className={styles.submitBtn}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                {isSubmitting ? (
                  <>
                    <MdAutorenew size={18} className="animate-spin" />
                    <span>Agendando...</span>
                  </>
                ) : (
                  <>
                    <span>Confirmar Reserva</span>
                    <MdCheckCircle size={18} />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}

export default function MaintenanceBookingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#fafafa] dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-4">
          <MdAutorenew size={40} className="animate-spin text-[var(--app-brand)]" style={{ animation: "spin 1s linear infinite" }} />
          <span className="text-sm text-zinc-500 font-medium font-semibold">Cargando módulo de reservas...</span>
        </div>
      </div>
    }>
      <MaintenanceBookingPageContent />
    </Suspense>
  );
}
