"""`python -m accountable.seed`: empties the local database file and fills it again. It refuses
to run against Supabase, so `npm run seed` can never reset the live data.

--large             load the performance data instead of the sample data
--today YYYY-MM-DD  work the dates out from this day instead of today
"""

import argparse
import time
from datetime import date

from accountable.config import database_url, db_path
from accountable.db import drop_everything, get_engine, migrate


def reset(today: date, large: bool = False) -> None:
    if database_url():
        raise SystemExit("npm run seed only resets the local database file. Unset DATABASE_URL to use it.")
    engine = get_engine()
    drop_everything(engine)
    migrate(engine)
    if large:
        from accountable.seed.large import load_large

        load_large(engine, today)
    else:
        from accountable.seed.sample import load_sample

        load_sample(engine, today)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="npm run seed --", description="Reset Accountable's data.")
    parser.add_argument(
        "--large", action="store_true", help="load about 5,000 contacts, 2,000 deals and 20,000 activities"
    )
    parser.add_argument(
        "--today", type=date.fromisoformat, default=None, help="date the data from this day (YYYY-MM-DD)"
    )
    args = parser.parse_args(argv)
    started = time.perf_counter()
    reset(args.today or date.today(), large=args.large)
    kind = "performance data" if args.large else "sample data"
    print(f"Loaded the {kind} into {db_path()} in {time.perf_counter() - started:.1f}s.")


if __name__ == "__main__":
    main()
