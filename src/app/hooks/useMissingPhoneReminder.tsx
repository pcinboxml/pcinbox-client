"use client";

import { useEffect, useRef, useState } from "react";
import PhoneNumberForm from "@/app/components/googlePhonePrompt/PhoneNumberForm";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { getAuthUserId } from "@/app/utils/authStorage";
import { getModalQueueLength } from "@/app/utils/modalQueue";
import { openPhonePromptModal } from "@/app/utils/phonePromptModal";

const REMINDER_TITLE = "Agrega tu teléfono de WhatsApp";

/**
 * Cuenta Google sin `users.phone`: pide WhatsApp según estado del server
 * (`reminderDue` / `phonePromptDismissedAt`) para que sea multi-dispositivo.
 * Solo dispara con cola global idle (nada visible ni encolado).
 */
export default function useMissingPhoneReminder() {
  const { hasToken, dataModal, setDataModal } = useTheContext();
  const { requestGet, requestPost } = useService();
  const checkedUserRef = useRef<string | null>(null);
  const checkingRef = useRef(false);
  const dismissInFlightRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [reminderTick, setReminderTick] = useState(0);

  const scheduleNextCheck = (availableAtIso: string | null | undefined) => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);

    const availableAtMs = availableAtIso
      ? Date.parse(availableAtIso)
      : Number.NaN;
    const delay = Number.isFinite(availableAtMs)
      ? Math.max(1000, availableAtMs - Date.now())
      : 24 * 60 * 60 * 1000;

    retryTimerRef.current = setTimeout(() => {
      checkedUserRef.current = null;
      setReminderTick((current) => current + 1);
    }, delay);
  };

  useEffect(() => {
    if (!hasToken) {
      checkedUserRef.current = null;
      checkingRef.current = false;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      return;
    }

    if (dataModal.isOpen || getModalQueueLength() > 0 || checkingRef.current) {
      return;
    }

    const userId = getAuthUserId();
    if (!userId || checkedUserRef.current === userId) {
      return;
    }

    checkingRef.current = true;

    const checkPhone = async () => {
      try {
        const response = await requestGet("/user/getPhone", false);
        const {
          hasPhone,
          isGoogleAccount,
          reminderDue,
          reminderAvailableAt,
        } = response?.data?.data || {};

        if (!isGoogleAccount || hasPhone) {
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          checkedUserRef.current = userId;
          return;
        }

        if (!reminderDue) {
          checkedUserRef.current = userId;
          scheduleNextCheck(reminderAvailableAt);
          return;
        }

        const closeReminder = async () => {
          if (dismissInFlightRef.current) return;
          dismissInFlightRef.current = true;
          try {
            const dismissResp = await requestPost(
              {},
              "/user/dismissPhonePrompt",
              { suppressErrorModal: true },
            );
            const nextAvailableAt =
              dismissResp?.data?.data?.reminderAvailableAt ?? null;
            checkedUserRef.current = userId;
            scheduleNextCheck(nextAvailableAt);
          } catch {
            // Si falla el dismiss en server, reintenta más tarde sin abrir en loop.
            checkedUserRef.current = userId;
            scheduleNextCheck(null);
          } finally {
            dismissInFlightRef.current = false;
            setDataModal((previous) => ({
              ...previous,
              isOpen: false,
              preventClose: false,
            }));
          }
        };

        const completeReminder = () => {
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          checkedUserRef.current = userId;
          setDataModal((previous) => ({
            ...previous,
            isOpen: false,
            preventClose: false,
          }));
        };

        openPhonePromptModal({
          setDataModal,
          mode: "reminder",
          modal: {
            type: "info",
            title: REMINDER_TITLE,
            message: (
              <div className="flex flex-col flex-1 min-h-0 w-full">
                <PhoneNumberForm
                  initialHasPhone={false}
                  initialPhoneMasked={null}
                  autoFocus
                  showSuccessMessage={false}
                  onCancel={() => {
                    void closeReminder();
                  }}
                  onSaved={completeReminder}
                />
              </div>
            ),
            showActions: false,
            compact: true,
            preventClose: false,
            onClose: () => {
              void closeReminder();
            },
            onConfirm: async () => {},
          },
        });
      } catch {
        checkedUserRef.current = null;
        scheduleNextCheck(null);
      } finally {
        checkingRef.current = false;
      }
    };

    void checkPhone();
  }, [
    dataModal.isOpen,
    hasToken,
    reminderTick,
    requestGet,
    requestPost,
    setDataModal,
  ]);

  useEffect(
    () => () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    },
    [],
  );
}
