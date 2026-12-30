"""Operator report and explicitly selected cleanup of old restore copies."""

import argparse
import json


def main():
    parser = argparse.ArgumentParser(
        description="Report appearance copies created by the old restore action. Read-only unless --delete-id is supplied."
    )
    parser.add_argument(
        "--delete-id",
        action="append",
        default=[],
        help="Explicit candidate ID to delete; repeat for multiple candidates.",
    )
    parser.add_argument(
        "--actor-email",
        help="Existing administrator responsible for an explicitly selected cleanup.",
    )
    args = parser.parse_args()
    from sqlalchemy import select
    from sqlalchemy.exc import SQLAlchemyError
    from app.api.dependencies import Actor
    from app.api.router import router  # noqa: F401 - register the complete model graph
    from app.core.database import SessionLocal
    from app.core.problems import Problem
    from app.modules.access.service import effective_permissions
    from app.modules.accounts.models import Account
    from app.modules.content.duplicates import appearance_duplicate_report
    from app.modules.content.models import AppearancePreset
    from app.modules.content.services import delete_content

    try:
        with SessionLocal() as db:
            candidates = appearance_duplicate_report(db)
            if not args.delete_id:
                print(json.dumps(candidates, ensure_ascii=False, indent=2))
                return
            if not args.actor_email:
                parser.error("--actor-email is required for deletion.")
            account = db.scalar(
                select(Account).where(
                    Account.email == args.actor_email.strip().lower(),
                    Account.active.is_(True),
                )
            )
            permissions = effective_permissions(db, account.id) if account else set()
            if (
                not {"staff.enter", "appearance.publish", "records.delete"}
                <= permissions
            ):
                parser.error(
                    "Choose an existing active administrator with appearance and deletion permissions."
                )
            selected = {row["id"]: row for row in candidates}
            if any(
                key not in selected or not selected[key]["can_delete"]
                for key in args.delete_id
            ):
                parser.error(
                    "Every selected ID must be an unused, inactive candidate from the report."
                )
            actor = Actor(account, permissions, "")
            for key in dict.fromkeys(args.delete_id):
                delete_content(
                    db, actor, AppearancePreset, key, selected[key]["version"]
                )
            print(json.dumps({"deleted": list(dict.fromkeys(args.delete_id))}))
    except Problem as error:
        parser.exit(1, error.detail + "\n")
    except SQLAlchemyError:
        parser.exit(
            1,
            "Database access failed. Check database availability and apply the migrations before running this command.\n",
        )


if __name__ == "__main__":
    main()
