def event_text(event, locale):
    suffix = {"am": "_am", "om": "_om"}.get(locale, "")
    return (
        getattr(event, "title" + suffix, None) or event.title,
        getattr(event, "body" + suffix, None) or event.body,
    )
