import { headers } from "next/headers";
import { ClerkProvider } from "@clerk/nextjs";
import { SELECT_COMPANY_PATH } from "@/auth/paths";

/**
 * Clerk, styled with the Design Guidelines tokens. Mounted only by the signed-in surfaces (/app, /m and the
 * auth pages), so the marketing site never loads Clerk's script.
 */
export async function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      nonce={(await headers()).get("x-nonce") ?? undefined}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/app"
      signUpFallbackRedirectUrl="/app"
      taskUrls={{ "choose-organization": SELECT_COMPANY_PATH }}
      appearance={{
        variables: {
          colorPrimary: "var(--ink)",
          colorPrimaryForeground: "var(--on-ink)",
          colorForeground: "var(--ink)",
          colorMutedForeground: "var(--ink-2)",
          colorBackground: "var(--card)",
          colorInput: "var(--surface)",
          colorInputForeground: "var(--ink)",
          colorBorder: "var(--border)",
          colorRing: "var(--ink)",
          colorDanger: "var(--danger)",
          fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
          borderRadius: "0.5rem",
        },
      }}
    >
      {children}
    </ClerkProvider>
  );
}
