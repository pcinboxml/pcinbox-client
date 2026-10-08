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
            contrastText: "#0a0a0f",
          }
        : theme === "purple"
          ? {
              main: "#9900CC",
              dark: "#7A00A3",
              light: "#B84DFF",
              contrastText: "#ffffff",
            }
          : theme === "blue"
            ? {
                main: "#1765BE",
                dark: "#14549E",
                light: "#3D8AE0",
                contrastText: "#ffffff",
              }
            : theme === "dark"
              ? {
                  main: "#FCEE0A",
                  dark: "#D4C809",
                  light: "#FFF45A",
                  contrastText: "#0A0A0F",
                }
              : {
                  /* Claro + Inverso: marca roja */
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
                default:
                  theme === "dark"
                    ? "#07060D"
                    : theme === "purple"
                      ? "#0A0610"
                      : theme === "blue"
                        ? "#060A12"
                        : theme === "inverse"
                          ? "#0f0f12"
                          : "#0a0a0a",
                paper:
                  theme === "dark"
                    ? "#12101C"
                    : theme === "purple"
                      ? "#140A1A"
                      : theme === "blue"
                        ? "#0C1220"
                        : theme === "inverse"
                          ? "#18181b"
                          : "#18181b",
              },
              text: {
                primary: "#f5f5f7",
                secondary: "#e4e2ec",
              },
              divider: "rgba(255,255,255,0.14)",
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
