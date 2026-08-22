import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.demo_readiness import main


if __name__ == "__main__":
    sys.argv.insert(1, "manifest")
    raise SystemExit(main())
