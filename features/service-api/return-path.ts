/** Only return to a product page in the same audience; never an external/auth URL. */
export function safeReturnPath(
  value: string | null,
  audience: "org" | "business",
) {
  const fallback = "/" + audience;
  if (!value || value.length > 2048 || /[\\\s]/.test(value)) return fallback;
  try {
    const url = new URL(value, "https://jobdam.invalid");
    if (
      !value.startsWith("/") ||
      value.startsWith("//") ||
      url.origin !== "https://jobdam.invalid" ||
      !(url.pathname === fallback || url.pathname.startsWith(fallback + "/")) ||
      /^\/(?:org|business)\/(?:login|join|terms)(?:\/|$)/.test(url.pathname)
    )
      return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
