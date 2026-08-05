"use client";

import { useEffect, useRef, useState } from "react";
import PhoneNumberForm from "@/app/components/googlePhonePrompt/PhoneNumberForm";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { getAuthUserId } from "@/app/utils/authStorage";

const REMINDER_DELAY_MS = 24 * 60 * 60 * 1000;
const STORAGE_KEY_PREFIX = "pcinbox:missing-phone-dismissed:";

function getReminderKey(userId: string) {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

function reminderIsDue(userId: string) {
  const dismissedAt = Number(localStorage.getItem(getReminderKey(userId)) || 0);
  return !dismissedAt || Date.now() - dismissedAt >= REMINDER_DELAY_MS;
}

export default function useMissingPhoneReminder() {
  const { hasToken, dataModal, setDataModal } = useTheContext();
  const { requestGet } = useService();
  const checkedUserRef = useRef<string | null>(null);
  const checkingRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [reminderTick, setReminderTick] = useState(0);

  const scheduleNextCheck = (userId: string) => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    const dismissedAt = Number(
      localStorage.getItem(getReminderKey(userId)) || Date.now(),
    );
    const delay = Math.max(0, dismissedAt + REMINDER_DELAY_MS - Date.now());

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

    const userId = getAuthUserId();
    if (
      !userId ||
      dataModal.isOpen ||
      checkingRef.current ||
      checkedUserRef.current === userId
    ) {
      return;
    }

    checkingRef.current = true;

    const checkPhone = async () => {
      try {
        const response = await requestGet("/user/getPhone", false);
        const { phone, isGoogleAccount } = response?.data?.data || {};

        if (!isGoogleAccount || (typeof phone === "string" && phone.trim())) {
          localStorage.removeItem(getReminderKey(userId));
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          checkedUserRef.current = userId;
          return;
        }

        if (!reminderIsDue(userId)) {
          checkedUserRef.current = userId;
          scheduleNextCheck(userId);
          return;
        }

        const closeReminder = () => {
          localStorage.setItem(getReminderKey(userId), String(Date.now()));
          checkedUserRef.current = userId;
          scheduleNextCheck(userId);
          setDataModal((previous) => ({ ...previous, isOpen: false }));
        };

        const completeReminder = () => {
          localStorage.removeItem(getReminderKey(userId));
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          checkedUserRef.current = userId;
          setDataModal((previous) => ({ ...previous, isOpen: false }));
        };

        setDataModal((previous) => {
          if (previous.isOpen) return previous;

          return {
            isOpen: true,
            type: "info",
            title: "Agrega tu teléfono",
            message: (
              <div className="px-5 py-4">
                <PhoneNumberForm
                  initialPhone={null}
                  autoFocus
                  showSuccessMessage={false}
                  onCancel={closeReminder}
                  onSaved={completeReminder}
                />
              </div>
            ),
            showActions: false,
            compact: true,
            onClose: closeReminder,
            onConfirm: async () => {},
          };
        });
      } catch {
        checkedUserRef.current = userId;
      } finally {
        checkingRef.current = false;
      }
    };

    void checkPhone();
  }, [dataModal.isOpen, hasToken, reminderTick, requestGet, setDataModal]);

  useEffect(
    () => () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    },
    [],
  );
}
