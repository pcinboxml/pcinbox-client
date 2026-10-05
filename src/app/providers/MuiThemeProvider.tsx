"use client";

import { useMemo, type ReactNode } from "react";
import { ThemeProvider as MuiProvider, createTheme } from "@mui/material/styles";
import { useThemeMode } from "./ThemeProvider";

export function MuiThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useThemeMode();

  const muiTheme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: theme,
          primary: { main: "#BB3D4B" },
          ...(theme === "dark"
            ? {
                background: {
                  default: "#0a0a0a",
                  paper: "#18181b",
                },
                text: {
                  primary: "#fafafa",
                  secondary: "#a1a1aa",
                },
                divider: "rgba(255,255,255,0.12)",
              }
            : {
                background: {
                  default: "#ffffff",
                  paper: "#ffffff",
                },
              }),
        },
      }),
    [theme],
  );

  return <MuiProvider theme={muiTheme}>{children}</MuiProvider>;
}
