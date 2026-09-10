"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  MdAdd,
  MdAutorenew,
  MdDeleteOutline,
  MdEdit,
  MdLocationOn,
  MdPhone,
  MdReceiptLong,
} from "react-icons/md";
import { AddressI } from "@/app/interfaces/address/address.interface";
import { BillingRecordI } from "@/app/interfaces/perfil/perfil.interface";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import PaginationComponent from "@/app/components/pagination/PaginationComponent";
import EmptyState from "@/app/components/emptyState/EmptyState";
import { buildPathWithSearchParams } from "@/app/utils/urlQuery";
import ProfileAddressForm from "./ProfileAddressForm";
import ProfileBillingForm from "./ProfileBillingForm";
import { notifyAddressesChanged, subscribeAddressesChanged } from "@/app/utils/addressesSync";
import styles from "../../perfil/perfil.module.css";

export const PROFILE_RECORDS_PAGE_SIZE = 2;

const ADDR_PAGE_PARAM = "addrPage";
const BILL_PAGE_PARAM = "billPage";

function parsePageParam(raw: string | null): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.floor(n);
}

type CatalagoCFDI = {
  regimenesFiscales: { clave: string; descripcion: string }[];
  usosCFDI: { clave: string; descripcion: string; persona: string }[];
} | null | undefined;

const METHOD_PAY_LABELS: Record<string, string> = {
  Efectivo: "Efectivo",
  Tarjeta_de_Credito: "Tarjeta de crédito",
  Tarjeta_de_Debito: "Tarjeta de débito",
  transferencia_bancaria: "Transferencia bancaria",
  Mercado_Pago: "Mercado Pago",
};

type Props = {
  catalagoCFDi: CatalagoCFDI;
};

function ListSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <ul className={styles.recordList} aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <li key={index} className={`${styles.card} ${styles.cardSkeleton}`}>
          <div className={styles.cardTop}>
            <span className={styles.skelAvatar} />
            <div className={styles.cardTopText}>
              <span className={`${styles.skelLine} ${styles.skelTitle}`} />
              <span className={`${styles.skelLine} ${styles.skelMetaShort}`} />
            </div>
            <span className={styles.skelIconBtn} />
            <span className={styles.skelIconBtn} />
          </div>
          <div className={styles.cardBody}>
            <span className={`${styles.skelLine} ${styles.skelMeta}`} />
            <span className={`${styles.skelLine} ${styles.skelMetaShort}`} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const SavedProfileLists = ({ catalagoCFDi }: Props) => {
  const { requestGet, requestPost } = useService();
  const { setDataModal, setDataUserAddress } = useTheContext();
  const router = useRouter();
  const pathname = usePathname();

  const [isReady, setIsReady] = useState(false);
  const [addresses, setAddresses] = useState<AddressI[]>([]);
  const [addressPage, setAddressPage] = useState(1);
  const [addressTotalPages, setAddressTotalPages] = useState(0);
  const [addressTotal, setAddressTotal] = useState(0);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [addressesHydrated, setAddressesHydrated] = useState(false);
  const [addressesError, setAddressesError] = useState("");

  const [billings, setBillings] = useState<BillingRecordI[]>([]);
  const [billingPage, setBillingPage] = useState(1);
  const [billingTotalPages, setBillingTotalPages] = useState(0);
  const [billingTotal, setBillingTotal] = useState(0);
  const [loadingBilling, setLoadingBilling] = useState(true);
  const [billingHydrated, setBillingHydrated] = useState(false);
  const [billingError, setBillingError] = useState("");

  const [busyAddressId, setBusyAddressId] = useState<number | null>(null);
  const [busyBillingId, setBusyBillingId] = useState<number | null>(null);

  const addressReqId = useRef(0);
  const billingReqId = useRef(0);
  const archivingRef = useRef(false);
  const addressPageRef = useRef(1);
  const billingPageRef = useRef(1);
  const scrollTargetRef = useRef<"addresses" | "billing" | null>(null);
  const urlSyncSkipRef = useRef(true);

  const actionsLocked = busyAddressId != null || busyBillingId != null;
  const canAddBilling = billingHydrated && billingTotal < 1;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setAddressPage(parsePageParam(params.get(ADDR_PAGE_PARAM)));
    setBillingPage(parsePageParam(params.get(BILL_PAGE_PARAM)));
    setIsReady(true);
  }, []);

  const loadAddresses = useCallback(
    async (page: number) => {
      const reqId = ++addressReqId.current;
      setLoadingAddresses(true);
      setAddressesError("");

      try {
        const resp = await requestGet(
          `/address/listAddresses?page=${page}&limit=${PROFILE_RECORDS_PAGE_SIZE}`,
          false,
        );
        if (reqId !== addressReqId.current) return;

        if (resp?.status === 200) {
          const rows: AddressI[] = resp.data?.data?.data ?? [];
          const pagination = resp.data?.data?.pagination;
          const totalPages = Number(pagination?.totalPages ?? 0);
          const safePage = Number(pagination?.page ?? page) || 1;

          setAddresses(Array.isArray(rows) ? rows : []);
          setAddressTotalPages(totalPages);
          setAddressTotal(Number(pagination?.total ?? rows.length) || 0);
          setAddressPage((prev) => (prev === safePage ? prev : safePage));
        } else {
          setAddresses([]);
          setAddressTotalPages(0);
          setAddressTotal(0);
          setAddressesError("No se pudieron cargar las direcciones.");
        }
      } catch {
        if (reqId !== addressReqId.current) return;
        setAddresses([]);
        setAddressTotalPages(0);
        setAddressTotal(0);
        setAddressesError("No se pudieron cargar las direcciones.");
      } finally {
        if (reqId === addressReqId.current) {
          setLoadingAddresses(false);
          setAddressesHydrated(true);
        }
      }
    },
    [requestGet],
  );

  const loadBilling = useCallback(
    async (page: number) => {
      const reqId = ++billingReqId.current;
      setLoadingBilling(true);
      setBillingError("");

      try {
        const resp = await requestGet(
          `/billing/listBilling?page=${page}&limit=${PROFILE_RECORDS_PAGE_SIZE}`,
          false,
        );
        if (reqId !== billingReqId.current) return;

        if (resp?.status === 200) {
          const rows: BillingRecordI[] = resp.data?.data?.data ?? [];
          const pagination = resp.data?.data?.pagination;
          const totalPages = Number(pagination?.totalPages ?? 0);
          const safePage = Number(pagination?.page ?? page) || 1;

          setBillings(Array.isArray(rows) ? rows : []);
          setBillingTotalPages(totalPages);
          setBillingTotal(Number(pagination?.total ?? rows.length) || 0);
          setBillingPage((prev) => (prev === safePage ? prev : safePage));
        } else {
          setBillings([]);
          setBillingTotalPages(0);
          setBillingTotal(0);
          setBillingError("No se pudieron cargar los datos fiscales.");
        }
      } catch {
        if (reqId !== billingReqId.current) return;
        setBillings([]);
        setBillingTotalPages(0);
        setBillingTotal(0);
        setBillingError("No se pudieron cargar los datos fiscales.");
      } finally {
        if (reqId === billingReqId.current) {
          setLoadingBilling(false);
          setBillingHydrated(true);
        }
      }
    },
    [requestGet],
  );

  useEffect(() => {
    addressPageRef.current = addressPage;
  }, [addressPage]);

  useEffect(() => {
    billingPageRef.current = billingPage;
  }, [billingPage]);

  useEffect(() => {
    if (!isReady) return;
    void loadAddresses(addressPage);
  }, [isReady, addressPage, loadAddresses]);

  useEffect(() => {
    if (!isReady) return;
    void loadBilling(billingPage);
  }, [isReady, billingPage, loadBilling]);

  // Otra pestaña creó/editó/archivó domicilios → refrescar lista local.
  useEffect(() => {
    if (!isReady) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsub = subscribeAddressesChanged(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void loadAddresses(addressPageRef.current);
      }, 300);
    });

    return () => {
      unsub();
      if (timer) clearTimeout(timer);
    };
  }, [isReady, loadAddresses]);

  useEffect(() => {
    if (!isReady) return;

    // Evita reescribir la URL en el primer paint (ya viene de F5/deep-link).
    if (urlSyncSkipRef.current) {
      urlSyncSkipRef.current = false;
      return;
    }

    const params = new URLSearchParams(window.location.search);
    if (addressPage > 1) params.set(ADDR_PAGE_PARAM, String(addressPage));
    else params.delete(ADDR_PAGE_PARAM);
    if (billingPage > 1) params.set(BILL_PAGE_PARAM, String(billingPage));
    else params.delete(BILL_PAGE_PARAM);

    router.replace(buildPathWithSearchParams(pathname, params), {
      scroll: false,
    });
  }, [addressPage, billingPage, isReady, pathname, router]);

  useEffect(() => {
    if (!isReady || !scrollTargetRef.current) return;
    const id =
      scrollTargetRef.current === "addresses"
        ? "perfil-addresses"
        : "perfil-billing";
    scrollTargetRef.current = null;
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, [addressPage, billingPage, isReady]);

  const goToAddressPage = useCallback((page: number) => {
    if (loadingAddresses || actionsLocked) return;
    if (page === addressPageRef.current) return;
    scrollTargetRef.current = "addresses";
    setAddressPage(page);
  }, [actionsLocked, loadingAddresses]);

  const goToBillingPage = useCallback((page: number) => {
    if (loadingBilling || actionsLocked) return;
    if (page === billingPageRef.current) return;
    scrollTargetRef.current = "billing";
    setBillingPage(page);
  }, [actionsLocked, loadingBilling]);

  const refreshAddresses = useCallback(() => {
    if (addressPageRef.current === 1) {
      void loadAddresses(1);
      return;
    }
    setAddressPage(1);
  }, [loadAddresses]);

  const refreshBilling = useCallback(() => {
    if (billingPageRef.current === 1) {
      void loadBilling(1);
      return;
    }
    setBillingPage(1);
  }, [loadBilling]);

  const openAddressModal = (address?: AddressI | null) => {
    setDataModal({
      isOpen: true,
      type: "info",
      title: address ? "Editar dirección" : "Nueva dirección",
      message: "",
      showActions: false,
      children: (
        <ProfileAddressForm
          initial={address ?? null}
          onSuccess={refreshAddresses}
        />
      ),
      onClose: () =>
        setDataModal((prev) => ({
          ...prev,
          isOpen: false,
          children: undefined,
        })),
      onConfirm: () => {},
    });
  };

  const openBillingModal = (billing?: BillingRecordI | null) => {
    // Solo 1 billing activo: create bloqueado si ya hay registro.
    if (!billing && !canAddBilling) return;

    setDataModal({
      isOpen: true,
      type: "info",
      title: billing ? "Editar datos fiscales" : "Nuevos datos fiscales",
      message: "",
      showActions: false,
      children: (
        <ProfileBillingForm
          initial={billing ?? null}
          catalagoCFDi={catalagoCFDi}
          onSuccess={refreshBilling}
        />
      ),
      onClose: () =>
        setDataModal((prev) => ({
          ...prev,
          isOpen: false,
          children: undefined,
        })),
      onConfirm: () => {},
    });
  };

  const confirmArchiveAddress = (address: AddressI) => {
    if (archivingRef.current || busyAddressId != null) return;

    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Eliminar dirección",
      message: `¿Seguro que deseas eliminar la dirección ${address.street} #${address.noExt}?`,
      confirmLoading: false,
      onClose: () => {
        if (archivingRef.current) return;
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      onConfirm: async () => {
        if (archivingRef.current) return;
        archivingRef.current = true;
        setBusyAddressId(Number(address.idAddress));
        setDataModal((prev) => ({
          ...prev,
          confirmLoading: true,
          preventClose: true,
          onClose: () => {},
        }));

        try {
          const resp = await requestPost(
            { idAddress: address.idAddress },
            "/address/removeAddress",
            { suppressErrorModal: true },
          );

          if (resp?.status === 200) {
            const list = resp?.data?.data?.data;
            if (Array.isArray(list)) {
              setDataUserAddress(list);
            }
            notifyAddressesChanged({
              reason: "archive",
              idAddress: Number(address.idAddress),
            });
            setDataModal({
              isOpen: true,
              type: "success",
              title: "Correcto",
              message: "Dirección eliminada correctamente",
              confirmLoading: false,
              preventClose: false,
              replaceCurrent: true,
              onClose: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
              onConfirm: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
            });
            const nextPage =
              addresses.length <= 1 && addressPage > 1
                ? addressPage - 1
                : addressPage;
            if (nextPage !== addressPage) setAddressPage(nextPage);
            else void loadAddresses(nextPage);
          } else {
            setDataModal({
              isOpen: true,
              type: "error",
              title: "Error",
              message: "No se pudo eliminar la dirección",
              confirmLoading: false,
              preventClose: false,
              replaceCurrent: true,
              onClose: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
              onConfirm: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
            });
          }
        } catch (error: any) {
          setDataModal({
            isOpen: true,
            type: "error",
            title: "Error",
            message:
              error?.response?.data?.message ||
              "No se pudo eliminar la dirección",
            confirmLoading: false,
            preventClose: false,
            replaceCurrent: true,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        } finally {
          archivingRef.current = false;
          setBusyAddressId(null);
        }
      },
    });
  };

  const confirmArchiveBilling = (billing: BillingRecordI) => {
    if (archivingRef.current || busyBillingId != null) return;

    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Eliminar datos fiscales",
      message: `¿Seguro que deseas eliminar la facturación de ${billing.companyName || billing.rfc}?`,
      confirmLoading: false,
      onClose: () => {
        if (archivingRef.current) return;
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      },
      onConfirm: async () => {
        if (archivingRef.current) return;
        archivingRef.current = true;
        setBusyBillingId(Number(billing.idBilling));
        setDataModal((prev) => ({
          ...prev,
          confirmLoading: true,
          preventClose: true,
          onClose: () => {},
        }));

        try {
          const resp = await requestPost(
            { idBilling: billing.idBilling },
            "/billing/removeBilling",
            { suppressErrorModal: true },
          );

          if (resp?.status === 200) {
            setDataModal({
              isOpen: true,
              type: "success",
              title: "Correcto",
              message: "Datos fiscales eliminados correctamente",
              confirmLoading: false,
              preventClose: false,
              replaceCurrent: true,
              onClose: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
              onConfirm: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
            });
            const nextPage =
              billings.length <= 1 && billingPage > 1
                ? billingPage - 1
                : billingPage;
            if (nextPage !== billingPage) setBillingPage(nextPage);
            else void loadBilling(nextPage);
          } else {
            setDataModal({
              isOpen: true,
              type: "error",
              title: "Error",
              message: "No se pudieron eliminar los datos fiscales",
              confirmLoading: false,
              preventClose: false,
              replaceCurrent: true,
              onClose: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
              onConfirm: () =>
                setDataModal((prev) => ({ ...prev, isOpen: false })),
            });
          }
        } catch (error: any) {
          setDataModal({
            isOpen: true,
            type: "error",
            title: "Error",
            message:
              error?.response?.data?.message ||
              "No se pudieron eliminar los datos fiscales",
            confirmLoading: false,
            preventClose: false,
            replaceCurrent: true,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        } finally {
          archivingRef.current = false;
          setBusyBillingId(null);
        }
      },
    });
  };

  const resolveCfdi = (clave: string) => {
    const found = catalagoCFDi?.usosCFDI?.find((item) => item.clave === clave);
    return found ? found.descripcion : clave || "—";
  };

  const resolveRegimen = (clave: string) => {
    const found = catalagoCFDi?.regimenesFiscales?.find(
      (item) => item.clave === clave,
    );
    return found ? found.descripcion : clave || "—";
  };

  const renderAddressBody = () => {
    if (!addressesHydrated && loadingAddresses) return <ListSkeleton />;

    if (addressesError) {
      return (
        <div className={styles.listFeedback}>
          <p className={styles.listError}>{addressesError}</p>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => void loadAddresses(addressPage)}
            disabled={loadingAddresses}
          >
            {loadingAddresses ? (
              <MdAutorenew size={16} className="the-spinner" aria-hidden />
            ) : null}
            Reintentar
          </button>
        </div>
      );
    }

    if (addresses.length === 0) {
      return (
        <EmptyState
          icon="address"
          compact
          title="Sin direcciones"
          description="Agrega tu primera dirección de envío para agilizar tus compras."
          action={
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => openAddressModal(null)}
            >
              <MdAdd size={18} aria-hidden />
              Agregar dirección
            </button>
          }
        />
      );
    }

    return (
      <div
        className={`${styles.listPanel} ${loadingAddresses ? styles.listPanelBusy : ""}`}
        aria-busy={loadingAddresses || undefined}
      >
        {loadingAddresses ? (
          <div className={styles.listBusyOverlay} aria-hidden>
            <MdAutorenew size={28} className="the-spinner" />
          </div>
        ) : null}
        <ul className={styles.recordList}>
          {addresses.map((address) => {
            const isBusy = busyAddressId === Number(address.idAddress);
            const line2 = [address.cologne, address.city, address.state]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={address.idAddress} className={styles.card}>
                <div className={styles.cardTop}>
                  <div className={styles.cardIcon} aria-hidden>
                    <MdLocationOn size={20} />
                  </div>
                  <div className={styles.cardTopText}>
                    <p
                      className={styles.cardTitle}
                      title={address.street || "Sin calle"}
                    >
                      {address.street || "Sin calle"}
                    </p>
                    <p className={styles.cardSubtitle}>
                      #{address.noExt}
                      {address.noInt ? ` Int. ${address.noInt}` : ""}
                    </p>
                  </div>
                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      title="Editar"
                      aria-label="Editar dirección"
                      onClick={() => openAddressModal(address)}
                      disabled={actionsLocked || loadingAddresses}
                    >
                      <MdEdit size={18} />
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtnDanger}
                      title="Eliminar"
                      aria-label="Eliminar dirección"
                      onClick={() => confirmArchiveAddress(address)}
                      disabled={actionsLocked || loadingAddresses}
                    >
                      {isBusy ? (
                        <MdAutorenew size={18} className="the-spinner" />
                      ) : (
                        <MdDeleteOutline size={18} />
                      )}
                    </button>
                  </div>
                </div>
                <div className={styles.cardBody}>
                  {line2 ? (
                    <p className={styles.cardLine} title={line2}>
                      {line2}
                    </p>
                  ) : null}
                  {address.postalCode || address.phone1 ? (
                    <div className={styles.cardMetaRow}>
                      {address.postalCode ? (
                        <span className={styles.chip}>
                          CP {address.postalCode}
                        </span>
                      ) : null}
                      {address.phone1 ? (
                        <span
                          className={styles.metaInline}
                          title={
                            address.phone2
                              ? `${address.phone1} · ${address.phone2}`
                              : address.phone1
                          }
                        >
                          <MdPhone size={14} aria-hidden />
                          {address.phone1}
                          {address.phone2 ? ` · ${address.phone2}` : ""}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const renderBillingBody = () => {
    if (!billingHydrated && loadingBilling) return <ListSkeleton />;

    if (billingError) {
      return (
        <div className={styles.listFeedback}>
          <p className={styles.listError}>{billingError}</p>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => void loadBilling(billingPage)}
            disabled={loadingBilling}
          >
            {loadingBilling ? (
              <MdAutorenew size={16} className="the-spinner" aria-hidden />
            ) : null}
            Reintentar
          </button>
        </div>
      );
    }

    if (billings.length === 0) {
      return (
        <EmptyState
          icon="default"
          compact
          title="Sin datos fiscales"
          description="Guarda tu información fiscal para facturar más rápido."
          action={
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => openBillingModal(null)}
            >
              <MdAdd size={18} aria-hidden />
              Agregar facturación
            </button>
          }
        />
      );
    }

    return (
      <div
        className={`${styles.listPanel} ${loadingBilling ? styles.listPanelBusy : ""}`}
        aria-busy={loadingBilling || undefined}
      >
        {loadingBilling ? (
          <div className={styles.listBusyOverlay} aria-hidden>
            <MdAutorenew size={28} className="the-spinner" />
          </div>
        ) : null}
        <ul className={styles.recordList}>
          {billings.map((billing) => {
            const isBusy = busyBillingId === Number(billing.idBilling);
            const payLabel =
              METHOD_PAY_LABELS[billing.methodPay || ""] ||
              billing.methodPay ||
              "—";
            const place = [billing.city, billing.state].filter(Boolean).join(", ");
            const subtitle = [payLabel, place].filter(Boolean).join(" · ");
            const cfdiLabel = resolveCfdi(billing.cfdi || "");
            const regimenLabel = resolveRegimen(billing.taxRegimen || "");
            return (
              <li key={billing.idBilling} className={styles.card}>
                <div className={styles.cardTop}>
                  <div className={styles.cardIcon} aria-hidden>
                    <MdReceiptLong size={20} />
                  </div>
                  <div className={styles.cardTopText}>
                    <p
                      className={styles.cardTitle}
                      title={billing.companyName || "Sin razón social"}
                    >
                      {billing.companyName || "Sin razón social"}
                    </p>
                    <p className={styles.cardSubtitle} title={subtitle}>
                      {subtitle}
                    </p>
                  </div>
                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      title="Editar"
                      aria-label="Editar datos fiscales"
                      onClick={() => openBillingModal(billing)}
                      disabled={actionsLocked || loadingBilling}
                    >
                      <MdEdit size={18} />
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtnDanger}
                      title="Eliminar"
                      aria-label="Eliminar datos fiscales"
                      onClick={() => confirmArchiveBilling(billing)}
                      disabled={actionsLocked || loadingBilling}
                    >
                      {isBusy ? (
                        <MdAutorenew size={18} className="the-spinner" />
                      ) : (
                        <MdDeleteOutline size={18} />
                      )}
                    </button>
                  </div>
                </div>
                <div className={styles.cardBody}>
                  <div className={styles.cardMetaRow}>
                    <span
                      className={styles.chipStrong}
                      title={`RFC ${billing.rfc || "—"}`}
                    >
                      RFC {billing.rfc || "—"}
                    </span>
                    {billing.codePostal ? (
                      <span className={styles.chip}>
                        CP {billing.codePostal}
                      </span>
                    ) : null}
                  </div>
                  <dl className={styles.cardDl}>
                    <div className={styles.cardDlRow}>
                      <dt>CFDI</dt>
                      <dd title={cfdiLabel}>{cfdiLabel}</dd>
                    </div>
                    <div className={styles.cardDlRow}>
                      <dt>Régimen</dt>
                      <dd title={regimenLabel}>{regimenLabel}</dd>
                    </div>
                  </dl>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <div className={styles.savedLists}>
      <section
        id="perfil-addresses"
        className={styles.sectionCard}
        aria-labelledby="saved-addresses-title"
      >
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.sectionTitle} id="saved-addresses-title">
              Direcciones guardadas
            </span>
            <p className={styles.sectionSubtitle}>
              {addressTotal > 0
                ? `${addressTotal} registrada${addressTotal === 1 ? "" : "s"}`
                : "Tus domicilios de envío"}
            </p>
          </div>
          <button
            type="button"
            className={styles.btnAdd}
            onClick={() => openAddressModal(null)}
            disabled={actionsLocked}
          >
            <MdAdd size={18} aria-hidden />
            Agregar
          </button>
        </div>

        {renderAddressBody()}

        {addressTotalPages > 1 ? (
          <div className={styles.listPagination}>
            <p className={styles.paginationMeta} aria-live="polite">
              Página {addressPage} de {addressTotalPages}
            </p>
            <PaginationComponent
              count={addressTotalPages}
              page={addressPage}
              onChange={(_e, value) => goToAddressPage(value)}
            />
          </div>
        ) : null}
      </section>

      <section
        id="perfil-billing"
        className={styles.sectionCard}
        aria-labelledby="saved-billing-title"
      >
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.sectionTitle} id="saved-billing-title">
              Información fiscal
            </span>
            <p className={styles.sectionSubtitle}>
              {billingTotal > 0
                ? "1 registro (máximo permitido)"
                : "Datos para facturación"}
            </p>
          </div>
          <button
            type="button"
            className={styles.btnAdd}
            onClick={() => openBillingModal(null)}
            disabled={actionsLocked || !canAddBilling}
            title={
              !canAddBilling && billingHydrated
                ? "Solo puedes tener un registro de facturación"
                : undefined
            }
          >
            <MdAdd size={18} aria-hidden />
            Agregar
          </button>
        </div>

        {renderBillingBody()}

        {billingTotalPages > 1 ? (
          <div className={styles.listPagination}>
            <p className={styles.paginationMeta} aria-live="polite">
              Página {billingPage} de {billingTotalPages}
            </p>
            <PaginationComponent
              count={billingTotalPages}
              page={billingPage}
              onChange={(_e, value) => goToBillingPage(value)}
            />
          </div>
        ) : null}
      </section>
    </div>
  );
};

export default SavedProfileLists;
