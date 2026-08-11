"use client";

import { Suspense } from "react";
import { CircularProgress } from "@mui/material";
import VerifyRegisterEmailContent from "./VerifyRegisterEmailContent";

export default function VerifyRegisterEmailPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            display: "grid",
            placeItems: "center",
            minHeight: 280,
            color: "#6b7280",
          }}
        >
          <CircularProgress size={28} />
        </div>
      }
    >
      <VerifyRegisterEmailContent />
    </Suspense>
  );
}
