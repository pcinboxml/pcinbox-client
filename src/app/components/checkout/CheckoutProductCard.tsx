"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { MdAutorenew, MdDelete } from "react-icons/md";
import { CartQtyInput } from "@/app/components/UI/CartQtyInput";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import { getBranchDisplayName } from "@/app/utils/branchDisplay";
import { isTechSmartBranchDisabled } from "@/app/utils/checkoutProviders";
import { resolveProductBranchDisplayStock } from "@/app/utils/cartLineHelpers";
import type ProductI from "@/app/interfaces/products/product.interface";
import styles from "./checkoutProductCard.module.css";

export type CheckoutProductCardBranch = {
  idProductStock?: number | string;
  branchId?: number | string;
  stock?: number;
  branches?: {
    name?: string | null;
    providerId?: number | string | null;
    idBranche?: number | null;
  };
};

export type CheckoutProductCardItem = {
  id: string | number;
  products: string;
  quantity: number;
  sucursal?: CheckoutProductCardBranch[] | null;
  storeId?: number | string | null;
  providerId?: number | string | null;
  unitPrice?: number;
  lineTotal?: number;
  stock?: number | null;
  imageUrl?: string | null;
  isUnavailable?: boolean;
  availabilityMessage?: string | null;
};

type SharedProps = {
  item: CheckoutProductCardItem;
  formatCurrency: (value: number) => string;
};

type EditableProps = SharedProps & {
  mode: "editable";
  loadingRemove?: boolean;
  controlsDisabled?: boolean;
  onQuantityChange: (newQty: number) => void | Promise<void>;
  onBranchChange: (newStoreId: number) => void | Promise<void>;
  onRemove: () => void;
};

type ReadonlyProps = SharedProps & {
  mode: "readonly";
};

type BranchProps = SharedProps & {
  mode: "branch";
  controlsDisabled?: boolean;
  loadingRemove?: boolean;
  onBranchChange: (newStoreId: number) => void | Promise<void>;
  onRemove: () => void;
};

export type CheckoutProductCardProps =
  | EditableProps
  | ReadonlyProps
  | BranchProps;

function filterValidBranches(
  branches: CheckoutProductCardBranch[] | null | undefined,
): CheckoutProductCardBranch[] {
  if (!Array.isArray(branches)) return [];
  return branches.filter((branch) => {
    const providerId = Number(branch?.branches?.providerId);
    if (providerId === 3) {
      return ["leon2", "santafe"].includes(String(branch?.branches?.name));
    }
    if (providerId === 2) {
      return !isTechSmartBranchDisabled(branch?.branches?.name);
    }
    return Boolean(branch?.branchId);
  });
}

function resolveMaxStock(item: CheckoutProductCardItem): number {
  // Preferir stock ya resuelto por el padre (misma regla que el carrito).
  if (item.stock != null && !Number.isNaN(Number(item.stock))) {
    return Math.max(0, Number(item.stock));
  }
  return resolveProductBranchDisplayStock({
    storeId: item.storeId as ProductI["storeId"],
    product_stock: (item.sucursal ?? undefined) as ProductI["product_stock"],
    stock: 0,
    providerId: item.providerId as ProductI["providerId"],
  } as ProductI);
}

function resolveBranchLabel(item: CheckoutProductCardItem): string {
  const branches = Array.isArray(item.sucursal) ? item.sucursal : [];
  if (!branches.length) {
    const stock = item.stock;
    if (stock != null && !Number.isNaN(Number(stock)) && Number(stock) !== 999) {
      return `León (${stock})`;
    }
    return "PCinBOX-León";
  }
  const found = branches.find(
    (b) => Number(b.branchId) === Number(item.storeId),
  );
  if (found) return getBranchDisplayName(found) || "PCinBOX-León";
  return "PCinBOX-León";
}

function Field({
  label,
  children,
  className,
  hideLabel,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  hideLabel?: boolean;
}) {
  return (
    <div className={className ? `${styles.field} ${className}` : styles.field}>
      <span
        className={hideLabel ? styles.fieldLabelHidden : styles.fieldLabel}
        aria-hidden={hideLabel || undefined}
      >
        {hideLabel ? "\u00a0" : label}
      </span>
      <div className={styles.fieldSlot}>{children}</div>
    </div>
  );
}

function BranchSelect({
  item,
  validBranches,
  selectValue,
  disabled,
  onBranchChange,
}: {
  item: CheckoutProductCardItem;
  validBranches: CheckoutProductCardBranch[];
  selectValue: string;
  disabled: boolean;
  onBranchChange: (newStoreId: number) => void | Promise<void>;
}) {
  if (validBranches.length > 0) {
    return (
      <select
        className={styles.select}
        value={selectValue}
        disabled={disabled}
        onChange={(e) => {
          void onBranchChange(Number(e.target.value));
        }}
      >
        {validBranches.map((branch) => (
          <option
            key={String(branch.idProductStock ?? branch.branchId)}
            value={String(branch.branchId)}
            disabled={Number(branch.stock) === 0}
          >
            {getBranchDisplayName(branch)} ({branch.stock ?? 0})
          </option>
        ))}
      </select>
    );
  }

  return (
    <div className={styles.branchFallback}>{resolveBranchLabel(item)}</div>
  );
}

function DeleteAction({
  loadingRemove,
  controlsDisabled,
  onRemove,
}: {
  loadingRemove?: boolean;
  controlsDisabled?: boolean;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.deleteBtn}
      disabled={Boolean(loadingRemove) || Boolean(controlsDisabled)}
      onClick={onRemove}
      aria-label="Eliminar producto"
    >
      {loadingRemove ? (
        <MdAutorenew size={18} className="the-spinner" />
      ) : (
        <>
          <MdDelete size={18} />
          <span className={styles.deleteBtnLabel}>Eliminar</span>
        </>
      )}
    </button>
  );
}

export default function CheckoutProductCard(props: CheckoutProductCardProps) {
  const { item, formatCurrency, mode } = props;
  const title = item.products ?? "";

  const unitPrice = Number(item.unitPrice ?? 0);
  const lineTotal = Number(
    item.lineTotal ?? unitPrice * Math.max(1, Number(item.quantity) || 1),
  );

  const validBranches = filterValidBranches(item.sucursal);
  const storeIdValid = validBranches.some(
    (b) => Number(b.branchId) === Number(item.storeId),
  );
  const selectValue = storeIdValid
    ? String(item.storeId)
    : String(validBranches[0]?.branchId ?? "");

  return (
    <article
      className={`${styles.card} ${item.isUnavailable ? styles.cardUnavailable : ""}`}
    >
      <div className={styles.top}>
        <div className={styles.thumbWrap}>
          <ImgWithFallback
            src={item.imageUrl || "/imagen-no-encontrada.png"}
            alt=""
            className={styles.thumb}
            loading="lazy"
          />
        </div>

        <div className={styles.body}>
          <Link
            href={`/detailsProduct/${item.id}`}
            className={styles.titleLink}
          >
            <h3
              className={`${styles.title} ${item.isUnavailable ? styles.titleUnavailable : ""}`}
              title={item.products}
            >
              {title}
            </h3>
          </Link>

          {item.availabilityMessage ? (
            <p className={styles.availability}>{item.availabilityMessage}</p>
          ) : null}

          {mode === "readonly" ? (
            <div className={styles.metaRow}>
              <span className={styles.qtyReadonly}>
                <span className={styles.qtyLabel}>Cant.</span>
                {item.quantity}
              </span>
              <span className={styles.branchReadonly}>
                {resolveBranchLabel(item)}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {mode === "branch" ? (
        <div className={`${styles.metaBar} ${styles.metaBarBranch}`}>
          <Field label="Cantidad" className={styles.fieldQty}>
            <span className={styles.qtyValue}>{item.quantity}</span>
          </Field>

          <Field label="Bodega" className={styles.fieldBranch}>
            <BranchSelect
              item={item}
              validBranches={validBranches}
              selectValue={selectValue}
              disabled={
                Boolean(item.isUnavailable) || Boolean(props.controlsDisabled)
              }
              onBranchChange={props.onBranchChange}
            />
          </Field>

          <Field label="Total" className={styles.fieldTotal}>
            <span className={`${styles.priceValue} ${styles.priceTotal}`}>
              {formatCurrency(lineTotal)}
            </span>
          </Field>

          <Field
            label="Acción"
            hideLabel
            className={styles.fieldAction}
          >
            <DeleteAction
              loadingRemove={props.loadingRemove}
              controlsDisabled={props.controlsDisabled}
              onRemove={props.onRemove}
            />
          </Field>
        </div>
      ) : null}

      {mode === "editable" ? (
        <div className={`${styles.metaBar} ${styles.metaBarEditable}`}>
          <Field label="Cantidad" className={styles.fieldQty}>
            <div className={styles.qtyControl}>
              <CartQtyInput
                qty={item.quantity}
                maxStock={resolveMaxStock(item)}
                disabled={
                  Boolean(item.isUnavailable) ||
                  Boolean(props.controlsDisabled)
                }
                onChange={(newQty) => {
                  void props.onQuantityChange(newQty);
                }}
              />
            </div>
          </Field>

          <Field label="Bodega" className={styles.fieldBranch}>
            <BranchSelect
              item={item}
              validBranches={validBranches}
              selectValue={selectValue}
              disabled={
                Boolean(item.isUnavailable) || Boolean(props.controlsDisabled)
              }
              onBranchChange={props.onBranchChange}
            />
          </Field>

          <Field label="Unitario" className={styles.fieldUnit}>
            <span className={styles.priceValue}>
              {formatCurrency(unitPrice)}
            </span>
          </Field>

          <Field label="Total" className={styles.fieldTotal}>
            <span className={`${styles.priceValue} ${styles.priceTotal}`}>
              {formatCurrency(lineTotal)}
            </span>
          </Field>

          <Field
            label="Acción"
            hideLabel
            className={styles.fieldAction}
          >
            <DeleteAction
              loadingRemove={props.loadingRemove}
              controlsDisabled={props.controlsDisabled}
              onRemove={props.onRemove}
            />
          </Field>
        </div>
      ) : null}

      {mode === "readonly" ? (
        <div className={styles.prices}>
          <div className={styles.priceBlock}>
            <span className={styles.priceLabel}>Total</span>
            <span className={`${styles.priceValue} ${styles.priceTotal}`}>
              {formatCurrency(lineTotal)}
            </span>
          </div>
        </div>
      ) : null}
    </article>
  );
}

export function CheckoutProductCardsList({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className ? `${styles.list} ${className}` : styles.list}>
      {children}
    </div>
  );
}
