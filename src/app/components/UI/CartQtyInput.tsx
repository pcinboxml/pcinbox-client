"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";

export const CartQtyInput = ({
  qty,
  maxStock,
  disabled,
  onChange,
  onEnter,
  className = "cart-qty-value-input",
  style = {
    width: "40px",
    textAlign: "center",
    border: "none",
    background: "transparent",
    fontSize: "14px",
    fontWeight: "600",
    MozAppearance: "textfield",
  }
}: {
  qty: number;
  maxStock: number;
  disabled: boolean;
  onChange: (newQty: number) => void;
  onEnter?: () => void;
  className?: string;
  style?: React.CSSProperties;
}) => {
  const [localVal, setLocalVal] = useState<string | number>(qty);

  useEffect(() => {
    setLocalVal(qty);
  }, [qty]);

  const commitChange = (val: number) => {
    let num = Math.max(1, Math.min(maxStock, val));
    setLocalVal(num);
    if (num !== qty) onChange(num);
  };

  const handleMinus = () => {
    let num = typeof localVal === "number" ? localVal : Number(localVal);
    if (isNaN(num) || num < 2) return;
    commitChange(num - 1);
  };

  const handlePlus = () => {
    let num = typeof localVal === "number" ? localVal : Number(localVal);
    if (isNaN(num)) num = 0;
    if (num >= maxStock) return;
    commitChange(num + 1);
  };

  return (
    <div className="inline-flex items-center border border-gray-300 dark:border-zinc-600 rounded overflow-hidden bg-[#f8f9fa] dark:bg-zinc-800 shrink-0">
      <button
        type="button"
        onClick={handleMinus}
        disabled={disabled || (typeof localVal === "number" ? localVal : Number(localVal)) <= 1}
        className="inline-flex items-center justify-center p-2 text-gray-500 dark:text-zinc-400 hover:text-gray-700 hover:bg-gray-200 dark:hover:text-zinc-200 dark:hover:bg-zinc-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        aria-label="Disminuir cantidad"
      >
        <Minus size={16} />
      </button>
      <input
        type="number"
        min={1}
        max={maxStock}
        disabled={disabled}
        value={localVal}
        data-ignore-confirm="true"
        onChange={(e) => {
          let val = e.target.value;
          if (val === "") {
            setLocalVal("");
            return;
          }
          let num = Number(val);
          if (num > maxStock) num = maxStock;
          setLocalVal(num);
        }}
        onBlur={() => {
          let num = Number(localVal);
          if (localVal === "" || num < 1) num = 1;
          commitChange(num);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            let num = Number(localVal);
            if (localVal === "" || num < 1) num = 1;
            commitChange(num);
            (e.target as HTMLElement).blur();
            if (onEnter) onEnter();
          }
        }}
        className={className}
        style={{ ...style, outline: "none", flexShrink: 0 }}
      />
      <button
        type="button"
        onClick={handlePlus}
        disabled={disabled || (typeof localVal === "number" ? localVal : Number(localVal)) >= maxStock}
        className="inline-flex items-center justify-center p-2 text-gray-500 dark:text-zinc-400 hover:text-gray-700 hover:bg-gray-200 dark:hover:text-zinc-200 dark:hover:bg-zinc-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        aria-label="Aumentar cantidad"
      >
        <Plus size={16} />
      </button>
    </div>
  );
};
