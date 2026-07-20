"use client";

import { useEffect, useState } from "react";

export const CartQtyInput = ({
  qty,
  maxStock,
  disabled,
  onChange,
  className = "cart-qty-value-input",
  style = {
    width: "35px",
    textAlign: "center",
    border: "none",
    background: "transparent",
    fontSize: "13px",
    fontWeight: "600",
    MozAppearance: "textfield",
  }
}: {
  qty: number;
  maxStock: number;
  disabled: boolean;
  onChange: (newQty: number) => void;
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

  return (
    <input
      type="number"
      min={1}
      max={maxStock}
      disabled={disabled}
      value={localVal}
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
          (e.target as HTMLElement).blur();
        }
      }}
      className={className}
      style={style}
    />
  );
};
