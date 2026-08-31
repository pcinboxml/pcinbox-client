"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { MdAutorenew, MdDelete } from "react-icons/md";
import { CartQtyInput } from "@/app/components/UI/CartQtyInput";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import { getBranchDisplayName } from "@/app/utils/branchDisplay";
import { isTechSmartBranchDisabled } from "@/app/utils/checkoutProviders";
import styles from "./checkoutProductCard.module.css";

export type CheckoutProductCardBranch = {
  idProductStock?: number | string;
  branchId?: number | string;
  stock?: number;
  branches?: { name?: string | null; providerId?: number | string | null };
};

export type CheckoutProductCardItem = {
  id: string | number;
  products: string;
  quantity: number;
  sucursal?: CheckoutProductCardBranch[] | null;
  storeId?: number | string | null;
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
  const branches = filterValidBranches(item.sucursal);
  const current = branches.find(
    (b) => Number(b.branchId) === Number(item.storeId),
  );
  if (current && current.stock != null && !Number.isNaN(Number(current.stock))) {
    return Number(current.stock);
  }
  if (item.stock != null && !Number.isNaN(Number(item.stock))) {
    return Number(item.stock);
  }
  return 999;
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
        <div className={styles.metaBar}>
          <div className={styles.controls}>
            <div className={styles.controlRow}>
              <span className={styles.controlLabel}>Cantidad</span>
              <span className={styles.qtyReadonly}>{item.quantity}</span>
            </div>
            <div className={`${styles.controlRow} ${styles.controlRowBranch}`}>
              <span className={styles.controlLabel}>Sucursal</span>
              {validBranches.length > 0 ? (
                <select
                  className={styles.select}
                  value={selectValue}
                  disabled={
                    Boolean(item.isUnavailable) || Boolean(props.controlsDisabled)
                  }
                  onChange={(e) => {
                    void props.onBranchChange(Number(e.target.value));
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
              ) : (
                <div className={styles.branchFallback}>
                  {resolveBranchLabel(item)}
                </div>
              )}
            </div>
          </div>

          <div className={styles.prices}>
            <div className={styles.priceBlock}>
              <span className={styles.priceLabel}>Total</span>
              <span
                className={`${styles.priceValue} ${styles.priceTotal} ${styles.fieldValue}`}
              >
                {formatCurrency(lineTotal)}
              </span>
            </div>
          </div>

          <div className={styles.footerActions}>
            <span className={styles.actionLabelSpacer} aria-hidden>
              &nbsp;
            </span>
            <button
              type="button"
              className={styles.deleteBtn}
              disabled={
                Boolean(props.loadingRemove) || Boolean(props.controlsDisabled)
              }
              onClick={props.onRemove}
              aria-label="Eliminar producto"
            >
              {props.loadingRemove ? (
                <MdAutorenew size={18} className="the-spinner" />
              ) : (
                <>
                  <MdDelete size={18} />
                  <span className={styles.deleteBtnLabel}>Eliminar</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}

      {mode === "editable" ? (
        <div className={styles.metaBar}>
          <div className={styles.controls}>
            <div className={styles.controlRow}>
              <span className={styles.controlLabel}>Cantidad</span>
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
            </div>

            <div className={`${styles.controlRow} ${styles.controlRowBranch}`}>
              <span className={styles.controlLabel}>Sucursal</span>
              {validBranches.length > 0 ? (
                <select
                  className={styles.select}
                  value={selectValue}
                  disabled={
                    Boolean(item.isUnavailable) ||
                    Boolean(props.controlsDisabled)
                  }
                  onChange={(e) => {
                    void props.onBranchChange(Number(e.target.value));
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
              ) : (
                <div className={styles.branchFallback}>
                  {resolveBranchLabel(item)}
                </div>
              )}
            </div>
          </div>

          <div className={styles.prices}>
            <div className={styles.priceBlock}>
              <span className={styles.priceLabel}>Unitario</span>
              <span className={`${styles.priceValue} ${styles.fieldValue}`}>
                {formatCurrency(unitPrice)}
              </span>
            </div>
            <div className={styles.priceBlock}>
              <span className={styles.priceLabel}>Total</span>
              <span
                className={`${styles.priceValue} ${styles.priceTotal} ${styles.fieldValue}`}
              >
                {formatCurrency(lineTotal)}
              </span>
            </div>
          </div>

          <div className={styles.footerActions}>
            <span className={styles.actionLabelSpacer} aria-hidden>
              &nbsp;
            </span>
            <button
              type="button"
              className={styles.deleteBtn}
              disabled={
                Boolean(props.loadingRemove) || Boolean(props.controlsDisabled)
              }
              onClick={props.onRemove}
              aria-label="Eliminar producto"
            >
              {props.loadingRemove ? (
                <MdAutorenew size={18} className="the-spinner" />
              ) : (
                <>
                  <MdDelete size={18} />
                  <span className={styles.deleteBtnLabel}>Eliminar</span>
                </>
              )}
            </button>
          </div>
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
