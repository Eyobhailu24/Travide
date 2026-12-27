from html import escape

COPY = {
    "en": {
        "open": "Open Travide",
        "code": "Your verification code",
        "expires": "This code expires in 10 minutes.",
        "ignore": "If you did not request this code, you can ignore this email.",
        "preferences": "Manage email preferences in the app.",
        "tagline": "Your city. Your way.",
    },
    "am": {
        "open": "ትራቫይድን ክፈት",
        "code": "የማረጋገጫ ኮድዎ",
        "expires": "ይህ ኮድ በ10 ደቂቃ ውስጥ ያልቃል።",
        "ignore": "ይህን ኮድ ካልጠየቁ ይህን ኢሜይል ችላ ሊሉት ይችላሉ።",
        "preferences": "የኢሜይል ምርጫዎችን በመተግበሪያው ያስተዳድሩ።",
        "tagline": "ከተማዎ። መንገድዎ።",
    },
    "om": {
        "open": "Travide bani",
        "code": "Koodii mirkaneessaa kee",
        "expires": "Koodiin kun daqiiqaa 10 keessatti yeroon isaa darba.",
        "ignore": "Koodii kana yoo hin gaafatin, imeelii kana dhiisuu dandeessa.",
        "preferences": "Filannoowwan imeelii appii keessatti bulchi.",
        "tagline": "Magaalaa kee. Karaa kee.",
    },
}


def render_email(*, title, body, locale="en", url=None, code=None, brand_origin=""):
    copy = COPY.get(locale, COPY["en"])
    safe_title = escape(title)
    safe_body = escape(body).replace("\n", "<br>")
    logo = (
        f'<img src="{escape(brand_origin)}/brand/mark-email.png" width="36" height="36" alt="" style="vertical-align:middle;border-radius:10px;margin-right:10px">'
        if brand_origin
        else ""
    )
    extra = (
        f'<div class="code" style="margin:28px 0;padding:22px;border-radius:18px;background:#f5f5f5;font-size:32px;font-weight:700;letter-spacing:9px;text-align:center;color:#141414">{escape(code)}</div><p style="font-size:13px;line-height:22px;color:#676767">{escape(copy["expires"])}<br>{escape(copy["ignore"])}</p>'
        if code
        else ""
    )
    button = (
        f'<table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:28px"><tr><td class="action" style="border-radius:14px;background:#141414"><a href="{escape(url, quote=True)}" style="display:inline-block;padding:15px 24px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600">{escape(copy["open"])}</a></td></tr></table>'
        if url
        else ""
    )
    html = f'''<!doctype html><html lang="{escape(locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><style>@media(prefers-color-scheme:dark){{body,.canvas{{background:#1b1b1b!important}}.panel{{background:#262626!important;color:#f5f5f5!important}}h1,.brand{{color:#f5f5f5!important}}.body,.foot{{color:#b8b8b8!important}}.code{{background:#333!important;color:#f5f5f5!important}}}}</style></head><body style="margin:0;background:#f5f5f5;font-family:Arial,'Noto Sans Ethiopic',sans-serif"><table role="presentation" class="canvas" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:36px 16px"><tr><td align="center"><table role="presentation" class="panel" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:24px;overflow:hidden;color:#141414"><tr><td style="padding:32px"><div class="brand" style="font-size:26px;font-weight:700;letter-spacing:-1px;color:#141414">{logo}travide<span style="color:#276ef1">.</span></div><h1 style="margin:34px 0 16px;font-size:27px;line-height:1.25;font-weight:700;letter-spacing:-.6px;color:#141414">{safe_title}</h1><p class="body" style="margin:0;font-size:15px;line-height:26px;color:#595959">{safe_body}</p>{extra}{button}</td></tr></table><p class="foot" style="max-width:500px;margin:22px auto 0;color:#777;font-size:12px;line-height:20px">{escape(copy["tagline"])}<br>{escape(copy["preferences"]) if not code else ""}</p></td></tr></table></body></html>'''
    text = (
        title
        + "\n\n"
        + body
        + ("\n\n" + code + "\n" + copy["expires"] if code else "")
        + ("\n\n" + url if url else "")
    )
    return text, html
