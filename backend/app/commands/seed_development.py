from pathlib import Path
from secrets import token_urlsafe
from uuid import uuid4

from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.modules.access.models import AccountRole, Permission, Role, RolePermission
from app.modules.access.service import ROLE_PERMISSIONS
from app.modules.accounts.models import Account
from app.modules.accounts.services.sessions import passwords


def main() -> None:
    config = settings()
    if config.app_env != "development" or not config.sqlalchemy_url.startswith("sqlite"):
        raise SystemExit("Development seeding is limited to the local SQLite database.")
    output = Path(".data/dev-accounts.txt")
    output.parent.mkdir(parents=True, exist_ok=True)
    created = []
    with SessionLocal.begin() as db:
        for permission in set().union(*ROLE_PERMISSIONS.values()):
            if not db.get(Permission, permission):
                db.add(Permission(code=permission))
        db.flush()
        for role, enabled in ROLE_PERMISSIONS.items():
            if not db.get(Role, role):
                db.add(Role(code=role, label=role.capitalize()))
                db.flush()
            for permission in enabled:
                if not db.get(RolePermission, (role, permission)):
                    db.add(RolePermission(role_code=role, permission_code=permission))
            email = f"{role}@travide.example"
            account = db.scalar(select(Account).where(Account.email == email))
            if account is None:
                password = token_urlsafe(18)
                account = Account(id=str(uuid4()), email=email, display_name=role.capitalize(),
                                  password_hash=passwords.hash(password))
                db.add(account)
                db.flush()
                created.append(f"{email}  {password}")
            if not db.get(AccountRole, (account.id, role)):
                db.add(AccountRole(account_id=account.id, role_code=role))
    if created:
        with output.open("a", encoding="utf-8") as file:
            file.write("\n".join(created) + "\n")
    print(f"Local development accounts: {output.resolve()}")


if __name__ == "__main__":
    main()
