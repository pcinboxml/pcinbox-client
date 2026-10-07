"use client";

import { useMemo, type ReactNode } from "react";
import { ThemeProvider as MuiProvider, createTheme } from "@mui/material/styles";
import { useThemeMode } from "./ThemeProvider";
import { isDarkSurfaceTheme } from "@/app/utils/themeStorage";

export function MuiThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useThemeMode();
  const darkSurface = isDarkSurfaceTheme(theme);

  const muiTheme = useMemo(() => {
    const primary =
      theme === "orange"
        ? {
            main: "#ff6600",
            dark: "#e65c00",
            light: "#ff8533",
            contrastText: "#ffffff",
          }
        : theme === "dark"
          ? {
              main: "#ffff00",
              dark: "#e6e600",
              light: "#ffff66",
              contrastText: "#0a0a0a",
            }
          : {
              main: "#BB3D4B",
              dark: "#a32d39",
              light: "#d25562",
              contrastText: "#ffffff",
            };

    return createTheme({
      palette: {
        mode: darkSurface ? "dark" : "light",
        primary,
        ...(darkSurface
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
    });
  }, [theme, darkSurface]);

  return <MuiProvider theme={muiTheme}>{children}</MuiProvider>;
}
