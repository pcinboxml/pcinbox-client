const ASSEMBLY_KEY = "pc-builder-assembly";

export function setBuilderAssembly(enabled: boolean) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ASSEMBLY_KEY, enabled ? "1" : "0");
}

export function readBuilderAssembly(): boolean {
  if (typeof window === "undefined") return false;
  return sessionStorage.getItem(ASSEMBLY_KEY) === "1";
}
