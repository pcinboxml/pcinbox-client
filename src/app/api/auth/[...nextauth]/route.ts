import NextAuth, { type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { cookies } from "next/headers";
import { getGoogleOAuthConfig } from "@/app/utils/googleAuth";
import { publicEnv } from "@/app/config/env";
import { serverEnv } from "@/app/config/serverEnv";

const googleOAuth = getGoogleOAuthConfig();

const providers: NextAuthOptions["providers"] = [];

if (googleOAuth.enabled) {
  providers.push(
    GoogleProvider({
      clientId: googleOAuth.clientId,
      clientSecret: googleOAuth.clientSecret,
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
        };
      },
      authorization: {
        params: {
          prompt: "select_account consent",
        },
      },
    }),
  );
}

const authOptions: NextAuthOptions = {
  providers,

  callbacks: {
    async signIn({ user }) {
      const cookieStore = cookies();
      const mode = (await cookieStore).get("mode")?.value;

      if (mode !== "login") {
        return false;
      }

      const email = user.email?.trim();
      const name =
        user.name?.trim() || email?.split("@")[0] || "Usuario Google";

      if (!email) {
        throw new Error("Google no devolvió un correo electrónico válido.");
      }

      try {
        if (!serverEnv.googleLoginSecret) {
          throw new Error("Falta GOOGLE_LOGIN_SECRET en el servidor del cliente.");
        }
        const resp = await fetch(`${publicEnv.apiUrl}/user/loginGoogle`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // Solo este servidor (que ya verificó con Google) puede pedir la sesión.
            "x-google-login-secret": serverEnv.googleLoginSecret,
          },
          body: JSON.stringify({ email, name }),
        });

        const data = await resp.json().catch(() => ({}));

        if (resp.status !== 200) {
          const serverDetail =
            (typeof data?.error === "string" && data.error.trim()) ||
            (typeof data?.message === "string" && data.message.trim()) ||
            "";
          throw new Error(
            serverDetail ||
              `No se pudo iniciar sesión con Google (${resp.status}). Verifica que pcinbox-server esté corriendo en ${publicEnv.apiUrl}.`,
          );
        }

        const apiToken = String(data?.data?.token || "").trim();
        if (!apiToken) {
          throw new Error("loginGoogle no devolvió token.");
        }

        // Confianza en el API (200 + token). No verificar con KEY_JWT en el bundle.
        (user as any).idUser = Number(data.data.idUser.toString());
        (user as any).token = apiToken;
        (user as any).rol = "customer";
        (user as any).active = data.data.active;
        (user as any).totalFavorites = data.data.totalFavorites;
        return true;
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Error interno del servidor";
        console.error("[next-auth] loginGoogle:", message);
        throw new Error(message);
      }
    },

    async jwt({ token, user }) {
      if (user) {
        token.email = user.email;
        token.name = user.name;
        token.picture = user.image;
        token.idUser = (user as any).idUser;
        token.rol = (user as any).rol;
        token.apiToken = (user as any).token;
        token.active = (user as any).active;
        token.totalFavorites = (user as any).totalFavorites;
      }
      return token;
    },

    async session({ session, token }) {
      if (token) {
        session.user!.email = token.email as string | undefined;
        session.user!.name = token.name as string | undefined;
        session.user!.image = token.picture as string | undefined;
        (session as any).idUser = token.idUser;
        (session as any).rol = token.rol;
        (session as any).active = token.active;
        (session as any).totalFavorites = token.totalFavorites;
        // Nunca enviar apiToken / token al browser.
      }
      return session;
    },
  },

  pages: {
    error: "/auth/error",
  },

  session: {
    strategy: "jwt",
  },

  secret:
    serverEnv.nextAuthSecret ||
    publicEnv.nextAuthSecret ||
    (process.env.NODE_ENV === "development"
      ? "dev-pcinbox-nextauth-secret"
      : undefined),
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
