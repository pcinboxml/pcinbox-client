import ErrorClientComponent from "../../api/auth/error/ErrorClientComponent";

export const dynamic = "force-dynamic";

/** NextAuth `pages.error` apunta aquí (`/auth/error`). */
export default function AuthErrorPage() {
  return <ErrorClientComponent />;
}
