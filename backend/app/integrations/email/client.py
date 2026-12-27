from email.message import EmailMessage
from smtplib import SMTP, SMTPException
from ssl import create_default_context

from app.core.config import settings


class MailClient:
    def __enter__(self):
        cfg = settings()
        self.smtp = SMTP(cfg.smtp_host, cfg.smtp_port, timeout=10)
        try:
            self.smtp.starttls(context=create_default_context())
            if cfg.smtp_username and cfg.smtp_password:
                self.smtp.login(cfg.smtp_username, cfg.smtp_password)
        except Exception:
            self.smtp.close()
            raise
        return self

    def __exit__(self, *_):
        try:
            self.smtp.quit()
        except (OSError, SMTPException):
            self.smtp.close()

    def send(self, *, destination, subject, text, html, message_id=None):
        message = EmailMessage()
        message["From"] = settings().smtp_from
        message["To"] = destination
        message["Subject"] = subject
        if message_id:
            message["Message-ID"] = message_id
        message.set_content(text)
        message.add_alternative(html, subtype="html")
        self.smtp.send_message(message)
