export function checkoutReference(url: string | null | undefined) {
  if (!url) return null;
  try {
    const value = new URL(url);
    const reference = value.searchParams.get("reference");
    return value.protocol === "travide:" &&
      value.hostname === "billing" &&
      value.pathname === "/return" &&
      reference &&
      /^[a-f0-9]{32}$/.test(reference)
      ? reference
      : null;
  } catch {
    return null;
  }
}
export function validCheckoutUrl(
  url: string | null | undefined,
): url is string {
  if (!url) return false;
  try {
    const value = new URL(url);
    return (
      value.protocol === "https:" &&
      !value.username &&
      !value.password &&
      (value.hostname === "chapa.co" || value.hostname.endsWith(".chapa.co"))
    );
  } catch {
    return false;
  }
}
