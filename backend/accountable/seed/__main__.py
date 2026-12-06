"""`python -m accountable.seed`: empties the database and fills it again.

--large             load the performance data instead of the sample data
--today YYYY-MM-DD  work the dates out from this day instead of today
"""

import argparse
import time
from datetime import date

from accountable.config import db_path
from accountable.db import create_all, drop_all, get_engine


def reset(today: date, large: bool = False) -> None:
    engine = get_engine()
    drop_all(engine)
    create_all(engine)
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
