"use client";

import useService from "@/app/services/useService";
import styles from "./sidebar-mi-cuenta.module.css";
import useSidebarMiCuenta from "./useSidebarMiCuenta";
import { useEffect, useState } from "react";
import {
  ACCOUNT_LOGOUT_LABEL,
  ACCOUNT_PREFETCH_PATHS,
  ACCOUNT_SECTION_TITLE,
  getAccountNavLinks,
} from "@/app/utils/accountNavLinks";
import { isAuthGoogle } from "@/app/utils/authStorage";
import { usePrefetchRoute } from "@/app/hooks/usePrefetchRoute";

const SidebarMiCuenta = () => {
  const { isRouteActive } = useSidebarMiCuenta();
  const { Logout, onRouterLink } = useService();
  usePrefetchRoute([...ACCOUNT_PREFETCH_PATHS]);

  const [idUser, setIdUser] = useState<string | null>(null);
  const [navLinks, setNavLinks] = useState(() => getAccountNavLinks());

  useEffect(() => {
    const id = localStorage.getItem("idUser");
    setIdUser(id);
    setNavLinks(getAccountNavLinks({ isGoogle: isAuthGoogle() }));
  }, []);

  return (
    <aside className={`w-[100%] ${styles.aside}`}>
      <ul className="flex w-full flex-col pl-0" style={{ paddingLeft: "0px" }}>
        <li>
          <a
            role="button"
            className="mx-1 block font-medium p-2"
            style={{
              textDecoration: "none",
              fontSize: "18px",
              color: "#BB3D4B",
              fontWeight: "bold",
            }}
          >
            {ACCOUNT_SECTION_TITLE}
          </a>
        </li>

        {navLinks.map((item) => (
          <li
            key={item.path}
            onClick={() => onRouterLink(item.path)}
            className={`${styles.li} ${isRouteActive(item.path)[1]}`}
          >
            <a
              role="button"
              className={`${styles.tagA} ${isRouteActive(item.path)[0]}`}
            >
              {item.label}
            </a>
          </li>
        ))}

        <li>
          <a
            role="button"
            onClick={Logout}
            style={{
              textDecoration: "none",
              color: "#808080",
              fontSize: "14px",
              fontWeight: "500",
              marginLeft: "10px",
            }}
          >
            {ACCOUNT_LOGOUT_LABEL}
          </a>
        </li>
      </ul>
      <div className="containerNoCuenta flex justify-center p-3 w-full mt-3">
        <span
          className="relative font-medium text-[#BB3D4B]"
          style={{ fontSize: "18px", fontWeight: "700" }}
        >
          Numero de cliente: 000
          {idUser || 0}
        </span>
      </div>
    </aside>
  );
};

export default SidebarMiCuenta;
