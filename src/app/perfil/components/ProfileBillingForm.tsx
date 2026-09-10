"use client";

import {
  ChangeEvent,
  FormEvent,
  SyntheticEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  BillingRecordI,
  FacturacionI,
} from "@/app/interfaces/perfil/perfil.interface";
import PostalCodeLookupI from "@/app/interfaces/geonames/postalCodeLookupJSON/postalCodeLookupJSON.interface";
import useService from "@/app/services/useService";
import { useTheContext } from "@/app/services/globalContext";
import LoadingButtonContent from "@/app/components/loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "@/app/hooks/useBeforeUnloadGuard";
import {
  FieldError,
  isBlankValue,
  showFieldErrors,
} from "@/app/utils/formFieldValidation";
import { billingPostalCodeForApi } from "@/app/utils/billingPayload";
import styles from "../perfil.module.css";

type BillingFieldKey =
  | "companyName"
  | "rfc"
  | "CFDI"
  | "taxRegimen"
  | "methodPay"
  | "codePostal"
  | "state"
  | "city";

type CatalagoCFDI = {
  regimenesFiscales: { clave: string; descripcion: string }[];
  usosCFDI: { clave: string; descripcion: string; persona: string }[];
} | null | undefined;

type Props = {
  initial?: BillingRecordI | null;
  catalagoCFDi: CatalagoCFDI;
  onSuccess: () => void;
};

const POSTAL_CODE_NOT_FOUND =
  "Código postal no válido o no contemplado. Verifica e intenta de nuevo.";
const POSTAL_CODE_LOOKUP_FAILED =
  "No pudimos consultar el código postal. Intenta de nuevo.";

const emptyBilling = (): FacturacionI => ({
  companyName: "",
  rfc: "",
  CFDI: "",
  taxRegimen: "",
  methodPay: "",
  codePostal: 0,
  state: "",
  city: "",
  country: "México",
});

const billingFromRecord = (billing: BillingRecordI): FacturacionI => ({
  companyName: billing.companyName || "",
  rfc: billing.rfc || "",
  CFDI: billing.cfdi || "",
  taxRegimen: billing.taxRegimen || "",
  methodPay: billing.methodPay || "",
  codePostal: Number(String(billing.codePostal || "").replace(/\D/g, "") || 0),
  state: billing.state || "",
  city: billing.city || "",
  country: billing.country || "México",
});

export default function ProfileBillingForm({
  initial,
  catalagoCFDi,
  onSuccess,
}: Props) {
  const { requestPost } = useService();
  const { setDataModal } = useTheContext();
  const isEdit = Boolean(initial?.idBilling);

  const [data, setData] = useState<FacturacionI>(() =>
    initial ? billingFromRecord(initial) : emptyBilling(),
  );
  const [postalCodes, setPostalCodes] = useState<PostalCodeLookupI[]>([]);
  const [postalInput, setPostalInput] = useState(() =>
    initial
      ? String(initial.codePostal ?? "").replace(/\D/g, "").slice(0, 5)
      : "",
  );
  const [loadingPostal, setLoadingPostal] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<BillingFieldKey, string>>
  >({});
  const [loading, setLoading] = useState(false);
  const savingRef = useRef(false);
  const postalLookupIdRef = useRef(0);

  useBeforeUnloadGuard(loading);

  const closeForm = () => {
    if (loading) return;
    setDataModal((prev) => ({
      ...prev,
      isOpen: false,
      preventClose: false,
      children: undefined,
    }));
  };

  const lookupPostal = useCallback(
    async (digits: string) => {
      const lookupId = ++postalLookupIdRef.current;
      setLoadingPostal(true);
      try {
        const resp = await requestPost(
          { postalCode: digits },
          "/geonames/getAddressWithPostalCode",
          { suppressErrorModal: true },
        );
        if (lookupId !== postalLookupIdRef.current) return;

        if (resp?.status === 200) {
          const list = Array.isArray(resp?.data?.data?.postalcodes)
            ? resp.data.data.postalcodes
            : [];
          setPostalCodes(list);
          if (list.length > 0) {
            setData((prev) => ({
              ...prev,
              codePostal: Number(digits),
              state: list[0]?.adminName1 || "",
              city: list[0]?.adminName3 || list[0]?.adminName2 || "",
            }));
            setFieldErrors((prev) => {
              const next = { ...prev };
              delete next.codePostal;
              delete next.state;
              delete next.city;
              return next;
            });
          } else {
            setData((prev) => ({ ...prev, state: "", city: "" }));
            setFieldErrors((prev) => ({
              ...prev,
              codePostal: POSTAL_CODE_NOT_FOUND,
            }));
          }
        } else {
          setPostalCodes([]);
          setData((prev) => ({ ...prev, state: "", city: "" }));
          setFieldErrors((prev) => ({
            ...prev,
            codePostal: POSTAL_CODE_LOOKUP_FAILED,
          }));
        }
      } catch {
        if (lookupId !== postalLookupIdRef.current) return;
        setPostalCodes([]);
        setData((prev) => ({ ...prev, state: "", city: "" }));
        setFieldErrors((prev) => ({
          ...prev,
          codePostal: POSTAL_CODE_LOOKUP_FAILED,
        }));
      } finally {
        if (lookupId === postalLookupIdRef.current) setLoadingPostal(false);
      }
    },
    [requestPost],
  );

  useEffect(() => {
    const digits = postalInput;
    if (digits.length === 5) void lookupPostal(digits);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOnChange = async (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target;
    if (name === "codePostal") {
      const digits = value.replace(/\D/g, "").slice(0, 5);
      setPostalInput(digits);
      setData((prev) => ({
        ...prev,
        codePostal: digits === "" ? 0 : Number(digits),
      }));
      setFieldErrors((prev) => {
        if (!prev.codePostal) return prev;
        const next = { ...prev };
        delete next.codePostal;
        return next;
      });
      if (digits.length < 5) {
        postalLookupIdRef.current += 1;
        setLoadingPostal(false);
        setPostalCodes([]);
        setData((prev) => ({ ...prev, state: "", city: "" }));
        return;
      }
      await lookupPostal(digits);
      return;
    }

    setData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      const key = name as BillingFieldKey;
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleOnSelect = (event: SyntheticEvent<HTMLSelectElement, Event>) => {
    const { name, value } = event.currentTarget;
    if (name !== "cologne" && name !== "state" && name !== "city") {
      setData((prev) => ({ ...prev, [name]: value }));
      setFieldErrors((prev) => {
        const key = name as BillingFieldKey;
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    const first = postalCodes[0];
    setData((prev) => ({
      ...prev,
      state: first?.adminName1 || prev.state,
      city: first?.adminName3 || first?.adminName2 || prev.city,
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.state;
      delete next.city;
      return next;
    });
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current || loading) return;

    const errors: Partial<Record<BillingFieldKey, string>> = {};
    const postal = String(data.codePostal ?? "").replace(/\D/g, "");

    if (isBlankValue(data.companyName)) {
      errors.companyName = "Ingresa la razón social.";
    }
    if (isBlankValue(data.rfc)) errors.rfc = "Ingresa el RFC.";
    if (isBlankValue(data.CFDI)) errors.CFDI = "Selecciona el uso de CFDI.";
    if (isBlankValue(data.taxRegimen)) {
      errors.taxRegimen = "Selecciona el régimen fiscal.";
    }
    if (isBlankValue(data.methodPay)) {
      errors.methodPay = "Selecciona el método de pago.";
    }
    if (postal.length !== 5) {
      errors.codePostal = "Ingresa un código postal de 5 dígitos.";
    }
    if (isBlankValue(data.state)) errors.state = "Selecciona un estado.";
    if (isBlankValue(data.city)) errors.city = "Selecciona una ciudad.";

    if (Object.keys(errors).length > 0) {
      showFieldErrors(
        errors,
        setFieldErrors,
        [
          "companyName",
          "rfc",
          "CFDI",
          "taxRegimen",
          "methodPay",
          "codePostal",
          "state",
          "city",
        ],
        {
          CFDI: "modal-cfdi",
          codePostal: "modal-billing-cp",
          state: "modal-billing-state",
          city: "modal-billing-city",
        },
      );
      return;
    }

    savingRef.current = true;
    setLoading(true);
    setDataModal((prev) => ({
      ...prev,
      preventClose: true,
      onClose: () => {},
    }));

    try {
      const payload = {
        companyName: data.companyName.trim(),
        rfc: data.rfc.trim(),
        cfdi: data.CFDI,
        taxRegimen: data.taxRegimen,
        methodPay: data.methodPay,
        codePostal: billingPostalCodeForApi(data.codePostal),
        state: data.state,
        city: data.city,
        ...(isEdit ? { idBilling: initial!.idBilling } : {}),
      };

      const resp = await requestPost(
        payload,
        isEdit ? "/billing/updateBilling" : "/billing/createBilling",
        { suppressErrorModal: true },
      );

      savingRef.current = false;
      setLoading(false);

      setDataModal((prev) => ({
        ...prev,
        isOpen: false,
        preventClose: false,
        children: undefined,
      }));

      queueMicrotask(() => {
        if (resp?.status === 200) {
          onSuccess();
          setDataModal({
            isOpen: true,
            type: "success",
            title: "Correcto",
            message: isEdit
              ? "Datos fiscales actualizados correctamente"
              : "Datos fiscales registrados correctamente",
            showActions: true,
            children: undefined,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        } else {
          setDataModal({
            isOpen: true,
            type: "error",
            title: "Error",
            message: "No se pudieron guardar los datos fiscales",
            showActions: true,
            children: undefined,
            onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
            onConfirm: () =>
              setDataModal((prev) => ({ ...prev, isOpen: false })),
          });
        }
      });
    } catch (error: any) {
      savingRef.current = false;
      setLoading(false);
      setDataModal((prev) => ({
        ...prev,
        isOpen: false,
        preventClose: false,
        children: undefined,
      }));
      queueMicrotask(() => {
        setDataModal({
          isOpen: true,
          type: "error",
          title: "Error",
          message:
            error?.response?.data?.message ||
            "No se pudieron guardar los datos fiscales",
          showActions: true,
          children: undefined,
          onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
          onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        });
      });
    }
  };

  return (
    <div className="app-modal-split">
      <form
        id="profile-billing-form"
        className={`${styles.modalForm} app-modal-scroll`}
        onSubmit={onSubmit}
      >
        <div className={styles.modalField}>
          <label className={styles.modalLabel} htmlFor="modal-companyName">
            Razón social
          </label>
          <input
            id="modal-companyName"
            name="companyName"
            className={`${styles.modalControl} ${fieldErrors.companyName ? styles.invalid : ""}`}
            value={data.companyName}
            onChange={handleOnChange}
          />
          <FieldError
            id="modal-companyName-error"
            message={fieldErrors.companyName}
          />
        </div>

        <div className={styles.modalField}>
          <label className={styles.modalLabel} htmlFor="modal-rfc">
            RFC
          </label>
          <input
            id="modal-rfc"
            name="rfc"
            className={`${styles.modalControl} ${fieldErrors.rfc ? styles.invalid : ""}`}
            value={data.rfc}
            onChange={handleOnChange}
          />
          <FieldError id="modal-rfc-error" message={fieldErrors.rfc} />
        </div>

        <div className={styles.modalField}>
          <label className={styles.modalLabel} htmlFor="modal-cfdi">
            Uso de CFDI
          </label>
          <select
            id="modal-cfdi"
            name="CFDI"
            className={`${styles.modalControl} ${fieldErrors.CFDI ? styles.invalid : ""}`}
            disabled={!catalagoCFDi}
            value={data.CFDI ?? ""}
            onChange={handleOnSelect}
          >
            <option value="" disabled>
              Selecciona una opción
            </option>
            {catalagoCFDi?.usosCFDI.map((item) => (
              <option key={item.clave} value={item.clave}>
                {item.descripcion}
              </option>
            ))}
          </select>
          <FieldError id="modal-cfdi-error" message={fieldErrors.CFDI} />
        </div>

        <div className={styles.modalField}>
          <label className={styles.modalLabel} htmlFor="modal-taxRegimen">
            Régimen fiscal
          </label>
          <select
            id="modal-taxRegimen"
            name="taxRegimen"
            className={`${styles.modalControl} ${fieldErrors.taxRegimen ? styles.invalid : ""}`}
            disabled={!catalagoCFDi}
            value={data.taxRegimen}
            onChange={handleOnSelect}
          >
            <option value="" disabled>
              Selecciona una opción
            </option>
            {catalagoCFDi?.regimenesFiscales.map((item) => (
              <option key={item.clave} value={item.clave}>
                {item.descripcion}
              </option>
            ))}
          </select>
          <FieldError
            id="modal-taxRegimen-error"
            message={fieldErrors.taxRegimen}
          />
        </div>

        <div className={styles.modalField}>
          <label className={styles.modalLabel} htmlFor="modal-methodPay">
            Método de pago
          </label>
          <select
            id="modal-methodPay"
            name="methodPay"
            className={`${styles.modalControl} ${fieldErrors.methodPay ? styles.invalid : ""}`}
            value={data.methodPay ?? ""}
            onChange={handleOnSelect}
          >
            <option value="" disabled>
              Selecciona una opción
            </option>
            <option value="Efectivo">Efectivo</option>
            <option value="Tarjeta_de_Credito">Tarjeta de crédito</option>
            <option value="Tarjeta_de_Debito">Tarjeta de débito</option>
            <option value="transferencia_bancaria">
              Transferencia bancaria
            </option>
          </select>
          <FieldError
            id="modal-methodPay-error"
            message={fieldErrors.methodPay}
          />
        </div>

        <div className={styles.modalField}>
          <label className={styles.modalLabel} htmlFor="modal-billing-cp">
            Código postal
          </label>
          <input
            id="modal-billing-cp"
            name="codePostal"
            inputMode="numeric"
            maxLength={5}
            className={`${styles.modalControl} ${fieldErrors.codePostal ? styles.invalid : ""}`}
            value={postalInput}
            onChange={handleOnChange}
            disabled={loadingPostal}
          />
          {loadingPostal ? (
            <span className={styles.modalHint}>Consultando código postal…</span>
          ) : null}
          <FieldError
            id="modal-billing-cp-error"
            message={fieldErrors.codePostal}
          />
        </div>

        <div className={styles.modalFieldRow}>
          <div className={styles.modalField}>
            <label className={styles.modalLabel} htmlFor="modal-billing-state">
              Estado
            </label>
            <select
              id="modal-billing-state"
              name="state"
              className={`${styles.modalControl} ${fieldErrors.state ? styles.invalid : ""}`}
              disabled={postalCodes.length === 0 || loadingPostal}
              value={data.state ?? ""}
              onChange={handleOnSelect}
            >
              {postalCodes.length > 0 ? (
                <option value={postalCodes[0]?.adminName1 || ""}>
                  {postalCodes[0]?.adminName1 || "Selecciona un estado"}
                </option>
              ) : (
                <option value="">Selecciona un estado</option>
              )}
            </select>
            <FieldError
              id="modal-billing-state-error"
              message={fieldErrors.state}
            />
          </div>
          <div className={styles.modalField}>
            <label className={styles.modalLabel} htmlFor="modal-billing-city">
              Ciudad
            </label>
            <select
              id="modal-billing-city"
              name="city"
              className={`${styles.modalControl} ${fieldErrors.city ? styles.invalid : ""}`}
              disabled={postalCodes.length === 0 || loadingPostal}
              value={data.city ?? ""}
              onChange={handleOnSelect}
            >
              {postalCodes.length > 0 ? (
                <option
                  value={
                    postalCodes[0]?.adminName3 || postalCodes[0]?.adminName2
                  }
                >
                  {postalCodes[0]?.adminName3 || postalCodes[0]?.adminName2}
                </option>
              ) : (
                <option value="">Selecciona una ciudad</option>
              )}
            </select>
            <FieldError
              id="modal-billing-city-error"
              message={fieldErrors.city}
            />
          </div>
        </div>
      </form>

      <div className="app-modal-actions grid grid-cols-2 gap-3">
        <button
          type="button"
          className={styles.modalBtnSecondary}
          disabled={loading}
          onClick={closeForm}
        >
          Cancelar
        </button>
        <button
          type="submit"
          form="profile-billing-form"
          className={styles.modalBtnPrimary}
          disabled={loading}
        >
          <LoadingButtonContent loading={loading} spinnerSize={18}>
            {isEdit ? "Actualizar" : "Guardar"}
          </LoadingButtonContent>
        </button>
      </div>
    </div>
  );
}
