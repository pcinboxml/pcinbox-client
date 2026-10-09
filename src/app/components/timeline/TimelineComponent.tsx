"use client";

import { memo, useMemo } from "react";
import {
  Stepper,
  Step,
  StepLabel,
  StepConnector,
  styled,
  stepConnectorClasses,
} from "@mui/material";
import type { Theme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

const steps = [
  { label: "Confirma tus productos" },
  { label: "Opciones de entrega" },
  { label: "Selecciona una forma de pago" },
  { label: "Finaliza tu orden" },
] as const;

const CustomConnector = styled(StepConnector)(({ theme }: { theme: Theme }) => ({
  [`&.${stepConnectorClasses.alternativeLabel}`]: {
    top: 22,
  },
  [`& .${stepConnectorClasses.line}`]: {
    height: 5,
    border: 0,
    borderRadius: 1,
    backgroundColor: theme.palette.mode === "dark" ? "#444" : "#e0e0e0",
  },
  [`&.${stepConnectorClasses.active} .${stepConnectorClasses.line}`]: {
    backgroundColor: "var(--app-brand)",
  },
  [`&.${stepConnectorClasses.completed} .${stepConnectorClasses.line}`]: {
    backgroundColor: "var(--app-brand)",
  },
}));

/** Elemento estable: recrearlo en cada render remonta los conectores. */
const connectorElement = <CustomConnector />;

/**
 * Componente estable (no arrow inline).
 * Si se pasa una función nueva en cada render, MUI remonta el icono y la
 * imagen vuelve a cargar → parpadeo en cada interacción de la page.
 */
const StepIconComponent = ({
  active,
  completed,
}: {
  active?: boolean;
  completed?: boolean;
}) => {
  const isHighlighted = Boolean(active || completed);

  return (
    <Box
      sx={(theme: Theme) => ({
        width: 30,
        height: 30,
        borderRadius: "50%",
        backgroundColor: isHighlighted
          ? "var(--app-brand)"
          : theme.palette.mode === "dark"
            ? "#52525b"
            : "#ccc",
        border: isHighlighted
          ? "2px solid var(--app-brand)"
          : "2px solid transparent",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      })}
    >
      {/* img nativo: evita spinner/opacity de ImgWithFallback en remounts */}
      <img
        src="/caja_blanca_pcinbox.png"
        alt=""
        width={18}
        height={18}
        draggable={false}
        style={{ display: "block", objectFit: "contain" }}
      />
    </Box>
  );
};

const TimelineComponent = ({ activeStep }: { activeStep: number }) => {
  const labels = useMemo(
    () =>
      steps.map((step, index) => {
        const isActive = index === activeStep;
        return (
          <Step key={step.label}>
            <StepLabel StepIconComponent={StepIconComponent}>
              <Typography
                sx={(theme: Theme) => ({
                  mt: 2,
                  fontSize: "13px",
                  fontWeight: isActive ? 700 : 400,
                  fontStyle: "italic",
                  color: isActive
                    ? "var(--app-brand)"
                    : theme.palette.mode === "dark"
                      ? "#e4e4e7"
                      : "black",
                })}
              >
                Paso {index + 1}
              </Typography>
              <Typography
                sx={(theme: Theme) => ({
                  fontSize: "13px",
                  fontWeight: isActive ? 700 : 400,
                  fontStyle: "italic",
                  color: isActive
                    ? "var(--app-brand)"
                    : theme.palette.mode === "dark"
                      ? "#e4e4e7"
                      : "black",
                })}
              >
                {step.label}
              </Typography>
            </StepLabel>
          </Step>
        );
      }),
    [activeStep],
  );

  return (
    <div id="TimelineComponent">
      <Box sx={{ width: "100%", mt: 4 }}>
        <Stepper
          alternativeLabel
          activeStep={activeStep}
          connector={connectorElement}
        >
          {labels}
        </Stepper>
      </Box>
    </div>
  );
};

export default memo(TimelineComponent);
