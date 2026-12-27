import httpx
from app.core.config import settings


class PushProviderError(Exception):
    pass


class ExpoPushClient:
    def __init__(self):
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if settings().expo_push_access_token:
            headers["Authorization"] = "Bearer " + settings().expo_push_access_token
        self.client = httpx.Client(
            base_url="https://exp.host/--/api/v2/push/", headers=headers, timeout=15
        )

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.client.close()

    def send(self, messages):
        response = self.client.post("send", json=messages)
        response.raise_for_status()
        data = response.json().get("data")
        if not isinstance(data, list) or len(data) != len(messages):
            raise PushProviderError("Unexpected ticket response")
        return data

    def receipts(self, ids):
        response = self.client.post("getReceipts", json={"ids": ids})
        response.raise_for_status()
        data = response.json().get("data")
        if not isinstance(data, dict):
            raise PushProviderError("Unexpected receipt response")
        return data
