from app.core.config import Settings
from app.core.email import EmailMessage


class ResendEmailGateway:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def send(self, message: EmailMessage) -> None:
        import resend

        resend.api_key = self.settings.resend_api_key
        resend.Emails.send({
            "from": self.settings.resend_from or "onboarding@resend.dev",
            "to": message.to,
            "subject": message.subject,
            "html": message.html,
            "attachments": [{
                "filename": "qrcode.png",
                "content": message.attachment_base64,
                "content_id": "qrcode",
            }],
        })
