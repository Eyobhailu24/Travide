from pathlib import Path
from secrets import token_urlsafe
from uuid import uuid4

from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal, utc_now
from app.modules.access.models import AccountRole, Permission, Role, RolePermission
from app.modules.access.service import ROLE_PERMISSIONS
from app.modules.accounts.models import Account
from app.modules.accounts.profile_models import AccountProfile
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
        for index, (role, enabled) in enumerate(ROLE_PERMISSIONS.items(), start=1):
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
            profile = db.get(AccountProfile, account.id)
            if profile is None:
                profile = AccountProfile(account_id=account.id)
                db.add(profile)
            if profile.deleted_at is None:
                now = utc_now()
                if not profile.email_verified_at:
                    profile.email_verified_at = now
                if not profile.phone_verified_at:
                    # Reserved fictional numbers: never mark a real contact as verified.
                    profile.phone = f"+120255501{index:02d}"
                    profile.phone_verified_at = now
                if not profile.trial_started_at:
                    profile.trial_started_at = now
    if created:
        with output.open("a", encoding="utf-8") as file:
            file.write("\n".join(created) + "\n")
    print(f"Local development accounts: {output.resolve()}")


if __name__ == "__main__":
    main()
