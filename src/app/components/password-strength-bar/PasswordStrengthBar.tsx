"use client";

const tipColor = (strength: string) => {
  switch (strength) {
    case "weak":
      return "var(--app-danger-text, #ef4444)";
    case "medium":
      return "#f59e0b";
    case "strong":
      return "#3b82f6";
    default:
      return "var(--app-text-muted)";
  }
};

const PasswordStrengthBar = ({ strength }: { strength: string }) => {
  const getBarColor = () => {
    switch (strength) {
      case "weak":
        return "bg-red-500 w-1/3";
      case "medium":
        return "bg-orange-400 w-2/3";
      case "strong":
        return "bg-blue-500 w-full";
      default:
        return "bg-gray-300 dark:bg-zinc-600 w-0";
    }
  };

  return (
    <div className="w-full max-w-md mx-auto mt-10">
      <div className="mt-2 h-2 w-full bg-gray-200 dark:bg-zinc-700 rounded">
        <div
          className={`h-2 rounded transition-all duration-300 ${getBarColor()}`}
        ></div>
      </div>
      {strength ? (
        <div>
          <span style={{ color: "var(--app-text-muted)", fontSize: "14px" }}>
            Nivel de contraseña:{" "}
          </span>
          <span
            style={{
              marginLeft: "5px",
              color: tipColor(strength),
            }}
          >
            {strength == "weak" ? (
              <>
                Debil
                <span
                  style={{
                    color: "var(--app-text-muted)",
                    fontSize: "12px",
                    marginLeft: "5px",
                    fontWeight: "100",
                  }}
                >
                  Te recomendamos aumentar la seguridad de tu contraseña.
                </span>
              </>
            ) : strength == "medium" ? (
              "Media"
            ) : strength == "strong" ? (
              "Fuerte"
            ) : (
              ""
            )}
          </span>
        </div>
      ) : null}
    </div>
  );
};

export default PasswordStrengthBar;
