// Makes Clerk's forms match LendLoop. Clerk's own footer link is hidden because
// the Sign in / Create account switch above the form does that job.
export const clerkAppearance = {
  variables: {
    colorPrimary: "#c2410c",
    colorText: "#17181a",
    colorTextSecondary: "#5c5a54",
    colorBackground: "#fffdf8",
    colorInputBackground: "#ffffff",
    colorInputText: "#17181a",
    borderRadius: "0.5rem",
    fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  },
  elements: {
    rootBox: { width: "100%", maxWidth: "400px" },
    cardBox: { width: "100%", boxShadow: "none" },
    card: { boxShadow: "none", border: "1.5px solid #17181a", borderRadius: "12px" },
    headerTitle: { fontFamily: "var(--font-space-grotesk), system-ui, sans-serif" },
    formButtonPrimary: { minHeight: "44px", fontWeight: 600 },
    formFieldInput: { minHeight: "44px", border: "1.5px solid #17181a" },
    socialButtonsBlockButton: { minHeight: "44px", border: "1.5px solid #17181a" },
    footerAction: { display: "none" },
  },
};
