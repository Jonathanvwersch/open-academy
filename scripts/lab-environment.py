"""Prepare the lab dependencies or run Vitest with the lab interpreter."""

import os
from pathlib import Path
import shutil
import subprocess
import sys
import venv

ROOT = Path(__file__).resolve().parents[1]
ENV = ROOT / ".venv"
BIN = ENV / "bin"
PYTHON = BIN / "python3"


def main():
    os.chdir(ROOT)
    if sys.argv[1:] == ["setup"]:
        venv.create(ENV, with_pip=True)
        requirements = sorted((ROOT / "labs").glob("*/requirements.txt"))
        arguments = [arg for file in requirements for arg in ("-r", str(file))]
        subprocess.run([PYTHON, "-m", "pip", "install", *arguments], check=True)
        return

    env = os.environ.copy()
    if PYTHON.is_file():
        env["PATH"] = str(BIN) + os.pathsep + env["PATH"]
        env["VIRTUAL_ENV"] = str(ENV)
    python = shutil.which("python3", path=env["PATH"])
    probe = subprocess.run(
        [python, "-c", "from numpy import array, random; import matplotlib.pyplot, yaml"],
        capture_output=True, text=True, env=env,
    )
    if probe.returncode:
        sys.exit(f"{probe.stderr.strip()}\nRun pnpm labs:setup to install the Python lab dependencies.")
    os.execvpe("vitest", ["vitest", "run", *sys.argv[1:]], env)


if __name__ == "__main__":
    main()
