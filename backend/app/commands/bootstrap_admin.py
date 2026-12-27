from getpass import getpass
from uuid import uuid4

from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.modules.access.models import AccountRole
from app.modules.accounts.models import Account
from app.modules.accounts.services.sessions import passwords


def main():
    settings().validate_runtime()
    email = input("Initial administrator email: ").strip().lower()
    password = getpass("Initial administrator password: ")
    if "@" not in email or not 16 <= len(password) <= 256 or password != getpass("Confirm password: "):
        raise SystemExit("Enter a valid email and a matching password of at least 16 characters.")
    with SessionLocal.begin() as db:
        if db.scalar(select(AccountRole.account_id).where(AccountRole.role_code == "admin").limit(1)):
            raise SystemExit("An administrator has already been set up.")
        if db.scalar(select(Account.id).where(Account.email == email)):
            raise SystemExit("Use an address that does not already belong to an account.")
        account = Account(id=str(uuid4()), email=email, display_name="Administrator", password_hash=passwords.hash(password))
        db.add(account)
        db.flush()
        db.add(AccountRole(account_id=account.id, role_code="admin"))
    print("Administrator created.")


if __name__ == "__main__":
    main()
