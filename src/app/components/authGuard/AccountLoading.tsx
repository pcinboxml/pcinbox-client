"use client";

import { GridLoader } from "react-spinners";

const AccountLoading = ({ label = "Cargando..." }: { label?: string }) => (
  <div className="flex flex-col items-center justify-center min-h-[300px] gap-3 p-6">
    <GridLoader color="#BB3D4B" size={12} />
    <span className="text-sm text-[#808080]">{label}</span>
  </div>
);

export default AccountLoading;
