from app.core.problems import Problem


def initialization_problem(status, payload):
    """Expose actionable categories, never raw provider text or customer data."""
    detail = "Chapa declined checkout. Please try again or contact support."
    if status == 401:
        detail = "Chapa authentication failed. Ask the administrator to check the payment API key."
    elif status == 403:
        detail = "Chapa did not authorize checkout. Ask the administrator to check the merchant setup."
    else:
        fields = validation_fields(payload)
        if fields & {"callback_url", "return_url"}:
            detail = "Chapa rejected the payment links. Ask the administrator to configure public HTTPS payment URLs."
        elif "email" in fields:
            detail = "Chapa could not accept your email. Update it in Personal details."
        elif "phone_number" in fields:
            detail = "Chapa could not accept your phone number. Use an Ethiopian mobile number in Personal details."
        elif fields & {"first_name", "last_name"}:
            detail = "Chapa could not accept your name. Enter your full name in Personal details."
        elif fields & {"amount", "currency"}:
            detail = "Chapa rejected the plan amount or currency. Ask the administrator to review the plan."
        elif "tx_ref" in fields:
            # A duplicate/ambiguous reference may already exist at the provider.
            # Keep the attempt recoverable rather than inviting a second payment.
            return Problem(
                503,
                "checkout_unavailable",
                "Check your existing payment before starting another checkout.",
            )
    return Problem(503, "checkout_rejected", detail)


def validation_fields(payload, depth=0):
    if not isinstance(payload, dict) or depth > 3:
        return set()
    allowed = {
        "email",
        "phone_number",
        "first_name",
        "last_name",
        "amount",
        "currency",
        "callback_url",
        "return_url",
        "tx_ref",
    }
    fields = {key for key, value in payload.items() if key in allowed and value}
    for key in ("message", "errors", "data"):
        fields.update(validation_fields(payload.get(key), depth + 1))
    return fields
