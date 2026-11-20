"use client";

import { useState, useEffect, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import SidebarMiCuenta from "@/app/components/sidebar-mi-cuenta/SidebarMiCuenta";
import useIsLoggedIn from "@/app/hooks/useIsLoggedIn";
import {
  MdBuild,
  MdLaptop,
  MdComputer,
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
  FieldError,
  showFieldErrors,
} from "@/app/utils/formFieldValidation";
import useBeforeUnloadGuard from "@/app/hooks/useBeforeUnloadGuard";

const SERVICES = [
  {
    id: "preventivo",
    name: "Mantenimiento preventivo",
    icon: MdBuild,
    description: "Limpieza interna profunda, soplado de polvo, lubricación de ventiladores y cambio de pasta térmica de alto rendimiento.",

  },
  {
    id: "diagnostico",
    name: "Diagnóstico",
    icon: MdSearch,

    description: "Detección y diagnóstico detallado de fallas de hardware y software con cotización formal de refacciones.",

  },
  {
    id: "actualizacion",
    name: "Actualización",
    icon: MdAutorenew,

    description: "Instalación de unidades SSD, expansión de memoria RAM, clonación de disco y optimización de componentes.",

  }
];

const TIME_SLOTS = [
  { time: "11:00 AM", label: "11:00 AM" },
  { time: "02:00 PM", label: "02:00 PM" },
  { time: "05:00 PM", label: "05:00 PM" }
];

const isHoliday = (date: Date): boolean => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  const dayOfWeek = date.getDay();

  if (month === 0 && day === 1) return true;
  if (month === 1 && dayOfWeek === 1 && day >= 1 && day <= 7) return true;
  if (month === 2 && dayOfWeek === 1 && day >= 15 && day <= 21) return true;
  if (month === 4 && day === 1) return true;
  if (month === 8 && day === 16) return true;
  if (month === 10 && dayOfWeek === 1 && day >= 15 && day <= 21) return true;
  if (month === 11 && day === 25) return true;
  if (month === 9 && day === 1 && (year === 2024 || year === 2030 || year === 2036)) return true;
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

const generateAvailableDates = () => {
  const dates = [];
  const today = new Date();
  let count = 0;
  let dayOffset = 0;

  while (count < 14) {
    const nextDate = new Date(today);
    nextDate.setDate(today.getDate() + dayOffset);
    const day = nextDate.getDay();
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

function ReservationDetailContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const id = params.id as string;
  const { requestGet, requestPost, onRouterLink } = useService();
  const { setDataModal, socketServer } = useTheContext();
  const isLoggedIn = useIsLoggedIn();

  const [reservation, setReservation] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const closeAppModal = () => {
    setDataModal((prev: any) => ({ ...prev, isOpen: false }));
  };

  const showErrorModal = (
    msg: string,
    title = "No se pudo completar la acción",
  ) => {
    setDataModal({
      type: "error",
      isOpen: true,
      title,
      message: msg,
      showActions: true,
      onClose: closeAppModal,
      onConfirm: closeAppModal,
    });
  };

  const showSuccessModal = (
    msg: string,
    title: string,
    onAfterClose?: () => void,
  ) => {
    const finish = () => {
      closeAppModal();
      onAfterClose?.();
    };
    setDataModal({
      type: "success",
      isOpen: true,
      title,
      message: msg,
      showActions: true,
      onClose: finish,
      onConfirm: finish,
    });
  };

  // Estados para reprogramación
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState("");
  const [rescheduleErrors, setRescheduleErrors] = useState<
    Partial<Record<"date" | "time", string>>
  >({});
  const [busySlots, setBusySlots] = useState<string[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useBeforeUnloadGuard(
    isSubmitting || isCancelling,
    "Hay una operación en curso. Si recargas o sales ahora, el proceso se puede perder.",
  );

  useEffect(() => {
    const updateViewport = () => setIsDesktop(window.innerWidth >= 1024);
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  const [availableDates, setAvailableDates] = useState<Date[]>([]);

  useEffect(() => {
    setAvailableDates(generateAvailableDates());
  }, []);

  const fetchReservation = async () => {
    setIsLoading(true);
    setErrorMsg("");
    try {
      const response = await requestGet(`/reservas/get/${id}`);
      if (response && response.status === 200 && response.data && response.data.data) {
        setReservation(response.data.data);
        // Si viene con el parámetro reschedule=true, activar modo reprogramar directamente
        if (searchParams.get("reschedule") === "true") {
          setIsRescheduling(true);
        }
      } else {
        setErrorMsg("No se pudo cargar la reservación.");
      }
    } catch (err: any) {
      console.error("Error al obtener reserva:", err);
      setErrorMsg("Reservación no encontrada o código inválido.");
    } finally {
      setIsLoading(false);
    }
  };

  // Cargar detalles de la reserva al montar
  useEffect(() => {
    if (id) {
      fetchReservation();
    }
  }, [id, searchParams]);

  // Escuchar actualizaciones de estatus de esta reservación específica vía Socket.io
  useEffect(() => {
    if (!socketServer || !socketServer.current) return;

    const handleSocketUpdate = (data: any) => {
      if (data && data.reference === id) {
        console.log("Socket: Notificación de estatus recibida en ticket:", data);
        setReservation((prev: any) => {
          if (!prev) return prev;
          return {
            ...prev,
            status: data.status,
            cancelReason: data.cancelReason !== undefined ? data.cancelReason : prev.cancelReason,
          };
        });
      }
    };

    socketServer.current.on("reservationStatusUpdated", handleSocketUpdate);

    return () => {
      socketServer.current?.off("reservationStatusUpdated", handleSocketUpdate);
    };
  }, [socketServer, id]);  // Consultar disponibilidad al reprogramar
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
    if (isRescheduling) {
      fetchAvailability();
    }
  }, [selectedDate, isRescheduling]);

  // Enviar mensaje por WhatsApp
  const sendWhatsAppNotification = (
    refCode: string,
    dateStr: string,
    timeStr: string,
    serviceName: string,
    action: "crear" | "reprogramar" | "cancelar" = "crear"
  ) => {
    if (!reservation) return;
    const deviceStr = `${reservation.deviceType === "PC" ? "PC" : "Laptop"} (${reservation.brand}${reservation.model?.trim() ? ` ${reservation.model.trim()}` : ""})`;

    let titleText = "Me gustaría agendar una cita de mantenimiento.";
    let headerText = "*Detalles de la Reserva (Nueva Cita):*";
    let dateLabel = "• *Fecha:*";
    let timeLabel = "• *Horario:*";

    if (action === "reprogramar") {
      titleText = "Solicito reprogramar mi cita de mantenimiento.";
      headerText = "*Detalles de la Cita Reprogramada:*";
      dateLabel = "• *Nueva Fecha:*";
      timeLabel = "• *Nuevo Horario:*";
    } else if (action === "cancelar") {
      titleText = "Solicito cancelar mi cita de mantenimiento.";
      headerText = "*Detalles de la Cita a Cancelar:*";
      dateLabel = "• *Fecha programada:*";
      timeLabel = "• *Horario programado:*";
    }

    const textMessage = `¡Hola PCINBOX! ${titleText}

${headerText}
• *Referencia:* ${refCode}
• *Servicio:* ${serviceName}
• *Dispositivo:* ${deviceStr}
${action !== "cancelar" ? `• *Falla/Síntomas:* ${reservation.description}\n` : ""}${dateLabel} ${dateStr}
${timeLabel} ${timeStr}

*Datos de Contacto:*
• *Nombre:* ${reservation.contactName}
• *Correo:* ${reservation.contactEmail}
• *Teléfono:* ${reservation.contactPhone}`;

    const encodedText = encodeURIComponent(textMessage);
    const whatsappUrl = `https://wa.me/524775334127?text=${encodedText}`;
    window.open(whatsappUrl, "_blank");
  };

  // Abrir modal de confirmación y luego reprogramar (loading + sin cerrar por X/backdrop).
  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const errors: Partial<Record<"date" | "time", string>> = {};
    if (!selectedDate) {
      errors.date = "Selecciona un día para tu cita.";
    }
    if (!selectedTime) {
      errors.time = "Selecciona un horario disponible.";
    }
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors, setRescheduleErrors, ["date", "time"], {
        date: "reschedule-date",
        time: "reschedule-time",
      });
      return;
    }
    if (!selectedDate) return;
    setRescheduleErrors({});

    const yyyy = selectedDate.getFullYear();
    const mm = String(selectedDate.getMonth() + 1).padStart(2, "0");
    const dd = String(selectedDate.getDate()).padStart(2, "0");
    const dateFormattedStr = `${yyyy}-${mm}-${dd}`;
    const dateFormatted = formatDateFull(selectedDate);

    setDataModal({
      isOpen: true,
      type: "warning",
      title: "¿Confirmar reprogramación?",
      message: (
        <span>
          Tu cita con referencia <strong className="font-mono">{id}</strong>{" "}
          quedará para el <strong>{dateFormatted}</strong> a las{" "}
          <strong>{selectedTime}</strong>.
        </span>
      ),
      showActions: true,
      confirmLabel: "Reprogramar",
      cancelLabel: "Volver",
      onClose: closeAppModal,
      onConfirm: async () => {
        await executeReschedule(dateFormattedStr, dateFormatted, selectedTime);
      },
    });
  };

  const executeReschedule = async (
    dateFormattedStr: string,
    dateFormatted: string,
    time: string,
  ) => {
    setIsSubmitting(true);
    setDataModal((prev) => ({
      ...prev,
      confirmLoading: true,
      preventClose: true,
      cancelLabel: "",
    }));

    try {
      const response = await requestPost(
        {
          reference: id,
          date: dateFormattedStr,
          time,
        },
        "/reservas/reschedule",
        { suppressErrorModal: true },
      );

      // El server responde 201 (create-style) al reprogramar.
      if (response && (response.status === 200 || response.status === 201)) {
        const updated = response.data?.data ?? null;
        setSuccessMsg("Cita reprogramada con éxito.");
        setIsRescheduling(false);

        if (updated) {
          setReservation(updated);
        } else {
          setReservation((prev: any) => ({
            ...prev,
            date: dateFormattedStr,
            time,
            status: "pending",
          }));
        }

        // Refresco autoritativo por si el payload viene parcial.
        try {
          const fresh = await requestGet(`/reservas/get/${id}`, false);
          if (fresh?.status === 200 && fresh.data?.data) {
            setReservation(fresh.data.data);
          }
        } catch {
          // Mantener estado local ya aplicado.
        }

        const displayDate = updated?.date
          ? (() => {
              const d = new Date(updated.date);
              d.setMinutes(d.getMinutes() + d.getTimezoneOffset());
              return formatDateFull(d);
            })()
          : dateFormatted;
        const displayTime = updated?.time || time;

        showSuccessModal(
          `Tu cita quedó para el ${displayDate} a las ${displayTime}. Al continuar puedes notificar el cambio por WhatsApp.`,
          "Cita reprogramada",
          () =>
            sendWhatsAppNotification(
              id,
              displayDate,
              displayTime,
              updated?.service || reservation.service,
              "reprogramar",
            ),
        );
      } else {
        showErrorModal(
          response?.data?.message ||
            "No se pudo reprogramar la cita. Intenta de nuevo.",
          "Error al reprogramar",
        );
      }
    } catch (err: any) {
      console.error(err);
      showErrorModal(
        err?.response?.data?.message || "Error al reprogramar la cita.",
        "Error al reprogramar",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Abrir Modal de Confirmación de Cancelación
  const handleCancelBooking = () => {
    if (isSubmitting || isCancelling) return;
    setDataModal({
      isOpen: true,
      title: "¿Cancelar reservación?",
      message: (
        <span>
          Esta acción modificará el estado de tu cita de mantenimiento con
          referencia <strong className="font-mono">{id}</strong> a
          &quot;cancelada&quot;. No se puede revertir.
        </span>
      ),
      type: "warning",
      showActions: true,
      confirmLabel: "Cancelar cita",
      cancelLabel: "Volver",
      onClose: closeAppModal,
      onConfirm: async () => {
        await confirmCancellation();
      },
    });
  };

  // Confirmar cancelación (el modal permanece abierto con loading hasta terminar).
  const confirmCancellation = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    setIsCancelling(true);
    setDataModal((prev) => ({
      ...prev,
      confirmLoading: true,
      preventClose: true,
      cancelLabel: "",
    }));

    try {
      const response = await requestPost(
        { reference: id },
        "/reservas/cancel",
        { suppressErrorModal: true },
      );
      if (response && response.status === 200) {
        setSuccessMsg("Cita cancelada correctamente.");

        const dbDate = new Date(reservation.date);
        dbDate.setMinutes(dbDate.getMinutes() + dbDate.getTimezoneOffset());
        const dateFormatted = formatDateFull(dbDate);

        setReservation((prev: any) => ({
          ...prev,
          status: "cancelled",
        }));

        showSuccessModal(
          `La cita con referencia ${id} fue cancelada. Al continuar puedes notificar por WhatsApp.`,
          "Cita cancelada",
          () =>
            sendWhatsAppNotification(
              id,
              dateFormatted,
              reservation.time,
              reservation.service,
              "cancelar",
            ),
        );
      } else {
        showErrorModal(
          response?.data?.message ||
            "Ocurrió un error al intentar cancelar la cita.",
          "Error al cancelar",
        );
      }
    } catch (err: any) {
      console.error(err);
      showErrorModal(
        err?.response?.data?.message ||
          "Ocurrió un error al intentar cancelar la cita.",
        "Error al cancelar",
      );
    } finally {
      setIsCancelling(false);
    }
  };

  if (isLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--app-bg)" }}
      >
        <div className="flex flex-col items-center gap-4">
          <MdAutorenew size={40} className="animate-spin text-[var(--app-brand)]" style={{ animation: "spin 1s linear infinite" }} />
          <span
            className="text-sm font-semibold"
            style={{ color: "var(--app-text-muted)" }}
          >
            Cargando comprobante de reserva...
          </span>
        </div>
      </div>
    );
  }

  if (errorMsg && !reservation) {
    return (
      <section
        className="w-full flex flex-col lg:flex-row min-h-screen"
        style={{ background: "var(--app-bg)" }}
      >
        {isLoggedIn ? (
          <div className="hidden lg:block w-[280px] shrink-0" style={{ border: "1px solid var(--app-border-strong)", paddingRight: "16px" }}>
            <SidebarMiCuenta />
          </div>
        ) : null}
        <div className="w-full lg:flex-grow flex flex-col items-center justify-center p-10">
          <div className="max-w-md w-full border rounded-3xl p-8 shadow-xl text-center" style={{ background: "var(--app-surface)", borderColor: "var(--app-border-strong)", color: "var(--app-text)" }}>
            <MdInfoOutline size={48} className="text-[var(--app-brand)] mx-auto mb-4" />
            <h3
              className="text-lg font-bold mb-2"
              style={{ color: "var(--app-text)" }}
            >
              Comprobante no encontrado
            </h3>
            <p
              className="text-xs mb-6"
              style={{ color: "var(--app-text-muted)" }}
            >
              {errorMsg}
            </p>
            <button
              onClick={() => onRouterLink("/reservas/mantenimiento")}
              className="w-full bg-[var(--app-brand)] hover:bg-[var(--app-brand-hover)] text-[var(--app-brand-ink,#fff)] text-xs font-bold py-3 rounded-xl transition-all cursor-pointer"
            >
              Ir a Reservas de Mantenimiento
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Parsear fecha para mostrar
  const reservationDateObj = new Date(reservation.date);
  reservationDateObj.setMinutes(reservationDateObj.getMinutes() + reservationDateObj.getTimezoneOffset());
  const dateFormattedText = formatDateFull(reservationDateObj);

  // Configuración de visualización basada en estatus
  let ticketTitle = "¡Reserva Confirmada!";
  let ticketSubtitle = "Cita registrada correctamente en nuestro sistema";
  let statusBadgeStyle: React.CSSProperties = {
    background: "var(--app-warning-bg, #fef3c7)",
    color: "var(--app-warning-text, #92400e)",
  };
  let statusBadgeLabel = "Pendiente";

  if (reservation.status === "cancelled") {
    ticketTitle = "Reserva Cancelada";
    ticketSubtitle = "Esta cita ha sido cancelada";
    statusBadgeStyle = {
      background: "var(--app-destructive-bg, #fef2f2)",
      color: "var(--app-destructive-text, #b91c1c)",
    };
    statusBadgeLabel = "Cancelada";
  } else if (reservation.status === "completed") {
    ticketTitle = "Servicio Completado";
    ticketSubtitle = "El mantenimiento ha concluido con éxito";
    statusBadgeStyle = {
      background: "var(--app-success-bg, #d1fae5)",
      color: "var(--app-success-text, #047857)",
    };
    statusBadgeLabel = "Completada";
  } else if (reservation.status === "in_process") {
    ticketTitle = "Equipo en Proceso";
    ticketSubtitle = "Nuestros técnicos están trabajando en tu equipo";
    statusBadgeStyle = {
      background: "var(--app-info-bg, #eff6ff)",
      color: "var(--app-info-text, #1e40af)",
    };
    statusBadgeLabel = "En Proceso";
  }

  const ticketHeaderBackground =
    reservation.status === "cancelled"
      ? "linear-gradient(to right, #71717a, #52525b)"
      : reservation.status === "completed"
        ? "linear-gradient(to right, #059669, #047857)"
        : reservation.status === "in_process"
          ? "linear-gradient(to right, #2563eb, #1d4ed8)"
          : "linear-gradient(to right, var(--app-brand), var(--app-brand-hover))";

  const pageSectionStyle: React.CSSProperties = {
    width: "100%",
    display: "flex",
    flexDirection: isDesktop ? "row" : "column",
    alignItems: "stretch",
    background: "var(--app-bg)",
    paddingBottom: isDesktop ? "48px" : "32px",
    boxSizing: "border-box",
  };

  const contentAreaStyle: React.CSSProperties = {
    width: "100%",
    flex: 1,
    paddingTop: isDesktop ? "16px" : "12px",
    paddingRight: isDesktop ? "40px" : "16px",
    paddingBottom: isDesktop ? "24px" : "16px",
    paddingLeft: isDesktop ? "40px" : "16px",
    display: "flex",
    flexDirection: "column",
    boxSizing: "border-box",
  };

  const pageHeaderStyle: React.CSSProperties = {
    borderBottom: "1px solid var(--app-border-strong)",
    paddingBottom: "14px",
    marginTop: isDesktop ? "8px" : "4px",
    marginBottom: isDesktop ? "16px" : "20px",
  };

  const ticketCardStyle: React.CSSProperties = {
    width: "100%",
    maxWidth: isDesktop ? "920px" : "100%",
    marginLeft: "auto",
    marginRight: "auto",
    background: "var(--app-surface)",
    borderRadius: isDesktop ? "16px" : "24px",
    border: "1px solid var(--app-border-strong)",
    boxShadow: "0 16px 40px rgba(0, 0, 0, 0.08)",
    overflow: "hidden",
    display: "flex",
    flexDirection: isDesktop ? "row" : "column",
    alignItems: "stretch",
  };

  const ticketHeaderStyle: React.CSSProperties = {
    background: ticketHeaderBackground,
    color: "#ffffff",
    textAlign: "center",
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    width: isDesktop ? "240px" : "100%",
    paddingTop: isDesktop ? "20px" : "28px",
    paddingRight: isDesktop ? "18px" : "24px",
    paddingBottom: isDesktop ? "20px" : "28px",
    paddingLeft: isDesktop ? "18px" : "24px",
    boxSizing: "border-box",
  };

  const ticketDividerStyle: React.CSSProperties = isDesktop
    ? {
      width: "0",
      borderLeft: "2px dashed var(--app-border-strong, #d1d5db)",
      alignSelf: "stretch",
      flexShrink: 0,
    }
    : {
      borderTop: "2px dashed var(--app-border-strong, #d1d5db)",
      marginTop: "8px",
      marginRight: "24px",
      marginBottom: "8px",
      marginLeft: "24px",
    };

  const ticketBodyStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
    paddingTop: isDesktop ? "16px" : "24px",
    paddingRight: isDesktop ? "20px" : "24px",
    paddingBottom: isDesktop ? "16px" : "24px",
    paddingLeft: isDesktop ? "20px" : "24px",
    display: "flex",
    flexDirection: "column",
    gap: isDesktop ? "12px" : "22px",
    color: "var(--app-text)",
    boxSizing: "border-box",
  };

  const detailsGridStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: isDesktop ? "repeat(4, minmax(0, 1fr))" : "1fr 1fr",
    columnGap: isDesktop ? "14px" : "16px",
    rowGap: isDesktop ? "10px" : "16px",
    fontSize: isDesktop ? "12px" : "14px",
  };

  const fieldLabelStyle: React.CSSProperties = {
    fontSize: isDesktop ? "9px" : "11px",
    color: "var(--app-text-subtle)",
    textTransform: "uppercase",
    display: "block",
    fontWeight: 600,
    marginBottom: "3px",
  };

  const fieldValueStyle: React.CSSProperties = {
    fontWeight: 600,
    color: "var(--app-text)",
    lineHeight: 1.35,
  };


  return (
    <section style={pageSectionStyle}>
      {/* Sidebar de Cuenta */}
      {isLoggedIn ? (
        <div
          style={{
            display: isDesktop ? "block" : "none",
            width: "280px",
            flexShrink: 0,
            border: "1px solid var(--app-border-strong)",
            paddingRight: "16px",
            boxSizing: "border-box",
          }}
        >
          <SidebarMiCuenta />
        </div>
      ) : null}

      {/* Sección de Contenido */}
      <div style={contentAreaStyle}>
        {/* Encabezado */}
        <div style={pageHeaderStyle}>
          <span
            style={{
              color: "var(--app-brand)",
              fontWeight: 700,
              fontSize: isDesktop ? "12px" : "13px",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              display: "block",
              marginBottom: "6px",
            }}
          >
            Detalle de Cita
          </span>
          <h2
            style={{
              fontSize: isDesktop ? "22px" : "20px",
              fontWeight: 700,
              color: "var(--app-text)",
              margin: 0,
            }}
          >
            Comprobante de Mantenimiento
          </h2>
        </div>

        {/* Alertas */}

        {successMsg && (
          <div
            style={{
              background: "var(--app-success-bg)",
              borderLeft: "4px solid var(--app-success-text, #059669)",
              borderRadius: "8px",
              color: "var(--app-success-text)",
              display: "flex",
              alignItems: "center",
              marginBottom: "16px",
              padding: "12px 14px",
              gap: "8px",
              fontSize: "12px",
            }}
          >
            <MdCheckCircle
              className="flex-shrink-0"
              size={18}
              style={{ color: "var(--app-success-text, #059669)" }}
            />
            <span className="font-medium">{successMsg}</span>
          </div>
        )}

        {/* Ticket */}
        <div style={ticketCardStyle}>
          {/* Cabecera del Ticket */}
          <div style={ticketHeaderStyle}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: isDesktop ? "44px" : "64px",
                height: isDesktop ? "44px" : "64px",
                borderRadius: "9999px",
                background: "rgba(255,255,255,0.2)",
                marginBottom: isDesktop ? "10px" : "16px",
              }}
            >
              <MdCheckCircle size={isDesktop ? 26 : 36} color="#ffffff" />
            </div>
            <h2 style={{ fontSize: isDesktop ? "20px" : "24px", fontWeight: 700, margin: 0 }}>
              {ticketTitle}
            </h2>
            <p
              style={{
                color: "rgba(255,255,255,0.85)",
                fontSize: isDesktop ? "12px" : "14px",
                marginTop: "6px",
                marginBottom: 0,
              }}
            >
              {ticketSubtitle}
            </p>

            <div
              style={{
                display: "inline-block",
                background: "rgba(255,255,255,0.12)",
                borderRadius: "12px",
                fontSize: isDesktop ? "13px" : "18px",
                fontFamily: "monospace",
                letterSpacing: "0.08em",
                fontWeight: 600,
                marginTop: isDesktop ? "10px" : "16px",
                padding: isDesktop ? "5px 12px" : "8px 16px",
              }}
            >
              {id}
            </div>

            {!isDesktop && (
              <>
                <div
                  style={{
                    position: "absolute",
                    width: "32px",
                    height: "32px",
                    borderRadius: "9999px",
                    background: "var(--app-bg)",
                    bottom: "-16px",
                    left: "-16px",
                    zIndex: 20,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    width: "32px",
                    height: "32px",
                    borderRadius: "9999px",
                    background: "var(--app-bg)",
                    bottom: "-16px",
                    right: "-16px",
                    zIndex: 20,
                  }}
                />
              </>
            )}
          </div>

          {/* Separación troquelada */}
          <div style={ticketDividerStyle}></div>

          {/* Detalles o Formulario de Reprogramación */}
          <div style={ticketBodyStyle}>
            {isRescheduling ? (
              /* Rescheduling Form inline */
              <form onSubmit={handleRescheduleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <h3
                    className="text-sm font-bold mb-1"
                    style={{ color: "var(--app-text)" }}
                  >
                    Reprogramar Cita
                  </h3>
                  <p
                    className="text-[11px]"
                    style={{ color: "var(--app-text-muted)" }}
                  >
                    Selecciona una nueva fecha y horario.
                  </p>
                </div>

                {/* Calendario */}
                <div id="reschedule-date" tabIndex={-1} style={{ display: "flex", overflowX: "auto", gap: "8px", paddingBottom: "8px", width: "100%" }}>
                  {availableDates.length === 0 ? (
                    <div className="text-xs text-zinc-400" style={{ padding: "12px 4px" }}>
                      Cargando fechas disponibles…
                    </div>
                  ) : (
                  availableDates.map((date, idx) => {
                    const isSame = selectedDate?.toDateString() === date.toDateString();
                    return (
                      <div
                        key={idx}
                        onClick={() => {
                          setSelectedDate(date);
                          setSelectedTime("");
                          setRescheduleErrors((prev) => {
                            const next = { ...prev };
                            delete next.date;
                            delete next.time;
                            return next;
                          });
                        }}
                        className={`rounded-lg border text-center cursor-pointer min-w-[70px] transition-all flex flex-col justify-center items-center ${isSame
                          ? "border-[var(--app-brand)] bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] shadow-md shadow-[color-mix(in_srgb,var(--app-brand)_20%,transparent)]"
                          : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700"
                          }`}
                        style={{ padding: "8px" }}
                      >
                        <span style={{ fontSize: "9px", fontWeight: "bold", textTransform: "uppercase", color: isSame ? "rgba(255,255,255,0.8)" : "#9e9e9e" }}>
                          {formatDayName(date)}
                        </span>
                        <span style={{ fontSize: "16px", fontWeight: "800", display: "block", marginTop: "2px", marginBottom: "2px" }}>
                          {date.getDate()}
                        </span>
                        <span style={{ fontSize: "9px", color: isSame ? "rgba(255,255,255,0.8)" : "#9e9e9e" }}>
                          {formatMonthName(date)}
                        </span>
                      </div>
                    );
                  })
                  )}
                </div>
                <FieldError id="reschedule-date-error" message={rescheduleErrors.date} />

                {/* Selector de horas */}
                {selectedDate && (
                  <div id="reschedule-time" tabIndex={-1}>
                    {isLoadingSlots ? (
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--app-text-muted)", fontSize: "12px", padding: "8px 0" }}>
                        <MdAutorenew className="animate-spin text-[var(--app-brand)]" style={{ animation: "spin 1s linear infinite" }} size={16} />
                        <span>Consultando horarios...</span>
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", width: "100%" }}>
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
                                setRescheduleErrors((prev) => {
                                  if (!prev.time) return prev;
                                  const next = { ...prev };
                                  delete next.time;
                                  return next;
                                });
                              }}
                              className={`rounded-full border transition-all duration-200 flex items-center justify-between ${isBusy
                                ? "bg-[var(--app-surface-muted)] text-[var(--app-text-muted)] border-[var(--app-border)] cursor-not-allowed"
                                : isSelected
                                  ? "border-[var(--app-brand)] bg-[var(--app-brand)]/10 dark:bg-[var(--app-brand)]/15 text-[var(--app-brand)]"
                                  : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] hover:border-[var(--app-border-strong)]"
                                }`}
                              style={{
                                padding: "8px 14px",
                                cursor: isBusy ? "not-allowed" : "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                fontSize: "12px",
                                fontWeight: "600",
                                boxSizing: "border-box"
                              }}
                            >
                              <span>{slot.label}</span>
                              <span style={{
                                fontSize: "9px",
                                padding: "1px 5px",
                                borderRadius: "9999px",
                                backgroundColor: isBusy ? "rgba(239,68,68,0.08)" : "rgba(16,185,129,0.1)",
                                color: isBusy ? "rgba(239,68,68,0.5)" : "#10b981",
                                marginLeft: "4px"
                              }}>
                                {isTimePassed ? "Pasado" : isBusy ? "Ocupado" : "Disponible"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <FieldError id="reschedule-time-error" message={rescheduleErrors.time} />
                  </div>
                )}

                <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
                  <button
                    type="submit"
                    disabled={isSubmitting || isCancelling}
                    className="flex-1 rounded-xl bg-[var(--app-brand)] hover:bg-[var(--app-brand-hover)] text-[var(--app-brand-ink,#fff)] text-xs font-bold py-3 flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? <MdAutorenew className="animate-spin" size={16} /> : <MdCheckCircle size={16} />}
                    <span>Confirmar Cambios</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting || isCancelling}
                    onClick={() => setIsRescheduling(false)}
                    className="flex-1 rounded-xl border text-xs font-bold py-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    style={{
                      borderColor: "var(--app-border-strong)",
                      background: "var(--app-surface-muted)",
                      color: "var(--app-text)",
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            ) : (
              /* Ticket Details */
              <div style={{ display: "flex", flexDirection: "column", gap: isDesktop ? "12px" : "22px" }}>
                <div style={detailsGridStyle}>
                  <div>
                    <span style={fieldLabelStyle}>Servicio</span>
                    <span style={fieldValueStyle}>{reservation.service}</span>
                  </div>
                  <div>
                    <span style={fieldLabelStyle}>Estado</span>
                    <span
                      className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold"
                      style={statusBadgeStyle}
                    >
                      {statusBadgeLabel}
                    </span>
                  </div>
                  <div>
                    <span style={fieldLabelStyle}>Horario</span>
                    <span style={fieldValueStyle}>{reservation.time}</span>
                  </div>
                  <div>
                    <span style={fieldLabelStyle}>Fecha de Cita</span>
                    <span style={fieldValueStyle}>{dateFormattedText}</span>
                  </div>
                  <div style={{ gridColumn: isDesktop ? "span 2" : "span 2" }}>
                    <span style={fieldLabelStyle}>Dispositivo</span>
                    <span style={fieldValueStyle}>
                      {reservation.deviceType === "PC" ? "PC de Escritorio" : "Laptop"} ({reservation.brand}{reservation.model?.trim() ? ` ${reservation.model.trim()}` : ""})
                    </span>
                  </div>
                  <div style={{ gridColumn: isDesktop ? "span 2" : "span 2" }}>
                    <span style={fieldLabelStyle}>Contacto</span>
                    <span style={{ ...fieldValueStyle, display: "block" }}>
                      {reservation.contactName}
                    </span>
                    <span style={{ fontSize: isDesktop ? "11px" : "12px", color: "var(--app-text-muted)", display: "block", marginTop: "2px" }}>
                      {reservation.contactEmail} | {reservation.contactPhone}
                    </span>
                  </div>
                  {reservation.status === "cancelled" &&
                  (reservation.cancelReason) && (
                    <div
                      style={{
                        background: "var(--app-destructive-bg, #fef2f2)",
                        border: "1px solid var(--app-destructive-border, #fca5a5)",
                        borderLeft: "4px solid var(--app-destructive-text, #b91c1c)",
                        borderRadius: "8px",
                        padding: "12px 16px",
                        marginBottom: "16px",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "12px",
                        color: "var(--app-destructive-text, #b91c1c)",
                        gridColumn: "1 / -1",
                      }}
                    >
                      <MdInfoOutline
                        className="mt-1 flex-shrink-0"
                        size={24}
                        style={{ color: "var(--app-destructive-text, #b91c1c)" }}
                      />
                      <div className="flex-1 min-w-0">
                        <p
                          className="font-bold text-sm mb-1"
                          style={{ color: "var(--app-destructive-text, #b91c1c)" }}
                        >
                          Motivo de Cancelación:
                        </p>
                        <p
                          className="whitespace-pre-line leading-relaxed"
                          style={{ color: "var(--app-destructive-text, #b91c1c)" }}
                        >
                          {reservation.cancelReason}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Caja de instrucciones */}
                {reservation.status !== "cancelled" && (
                  <div
                    style={{
                      background: "var(--app-surface-muted)",
                      borderRadius: "10px",
                      border: "1px solid var(--app-border-strong)",
                      display: "flex",
                      alignItems: "flex-start",
                      padding: isDesktop ? "10px 12px" : "16px",
                      gap: "10px",
                    }}
                  >
                    <MdInfoOutline color="var(--app-brand)" style={{ flexShrink: 0, marginTop: "1px" }} size={isDesktop ? 16 : 18} />
                    <div
                      style={{
                        fontSize: isDesktop ? "10px" : "12px",
                        color: "var(--app-text-muted)",
                        display: "flex",
                        flexDirection: isDesktop ? "row" : "column",
                        flexWrap: isDesktop ? "wrap" : "nowrap",
                        gap: isDesktop ? "6px 14px" : "4px",
                      }}
                    >
                      <span style={{ fontWeight: 600, color: "var(--app-text)", width: isDesktop ? "100%" : "auto", margin: 0 }}>
                        Instrucciones:
                      </span>
                      <span style={{ margin: 0 }}>Te contactaremos pronto.</span>
                      <span style={{ margin: 0 }}>Llega 10 min antes.</span>
                      {reservation.deviceType === "Laptop" && (
                        <span style={{ margin: 0 }}>Trae cargador oficial.</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Botones de acción */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: isDesktop ? "row" : "column",
                    gap: isDesktop ? "8px" : "12px",
                    alignItems: "stretch",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      sendWhatsAppNotification(id, dateFormattedText, reservation.time, reservation.service, "crear");
                    }}
                    style={{
                      flex: isDesktop ? 1.2 : undefined,
                      width: isDesktop ? "auto" : "100%",
                      borderRadius: "10px",
                      background: "#059669",
                      color: "#ffffff",
                      fontWeight: 700,
                      padding: isDesktop ? "10px 12px" : "14px 16px",
                      fontSize: isDesktop ? "11px" : "14px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      border: "none",
                      whiteSpace: isDesktop ? "nowrap" : "normal",
                    }}
                  >
                    <FaWhatsapp size={isDesktop ? 15 : 18} />
                    <span>{isDesktop ? "WhatsApp" : "Enviar confirmación por WhatsApp"}</span>
                  </button>

                  {reservation.status === "pending" && (
                    <>
                      <button
                        type="button"
                        disabled={isSubmitting || isCancelling}
                        onClick={() => setIsRescheduling(true)}
                        style={{
                          flex: 1,
                          borderRadius: "10px",
                          border:
                            "1.5px solid color-mix(in srgb, var(--app-brand) 45%, var(--app-border-strong))",
                          background: "var(--app-surface-muted, var(--app-bg))",
                          color: "var(--app-text)",
                          fontWeight: 700,
                          padding: isDesktop ? "10px 12px" : "14px 16px",
                          fontSize: isDesktop ? "11px" : "14px",
                          cursor:
                            isSubmitting || isCancelling
                              ? "not-allowed"
                              : "pointer",
                          opacity: isSubmitting || isCancelling ? 0.6 : 1,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px",
                          whiteSpace: "nowrap",
                          boxShadow:
                            "0 0 0 1px color-mix(in srgb, var(--app-brand) 12%, transparent)",
                        }}
                      >
                        <MdRefresh
                          size={isDesktop ? 15 : 18}
                          style={{ color: "var(--app-brand)" }}
                        />
                        <span>Reprogramar</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSubmitting || isCancelling}
                        onClick={handleCancelBooking}
                        style={{
                          flex: 1,
                          borderRadius: "10px",
                          border: "1px solid var(--app-destructive-border, #fca5a5)",
                          background: "var(--app-destructive-bg, #fef2f2)",
                          color: "var(--app-destructive-text, #b91c1c)",
                          fontWeight: 700,
                          padding: isDesktop ? "10px 12px" : "14px 16px",
                          fontSize: isDesktop ? "11px" : "14px",
                          cursor:
                            isSubmitting || isCancelling
                              ? "not-allowed"
                              : "pointer",
                          opacity: isSubmitting || isCancelling ? 0.6 : 1,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <MdClose size={isDesktop ? 15 : 18} />
                        <span>Cancelar</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ReservationDetailPage() {
  return (
    <Suspense fallback={
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--app-bg)" }}
      >
        <div className="flex flex-col items-center gap-4">
          <MdAutorenew size={40} className="animate-spin text-[var(--app-brand)]" style={{ animation: "spin 1s linear infinite" }} />
          <span
            className="text-sm font-semibold"
            style={{ color: "var(--app-text-muted)" }}
          >
            Cargando comprobante de reserva...
          </span>
        </div>
      </div>
    }>
      <ReservationDetailContent />
    </Suspense>
  );
}
