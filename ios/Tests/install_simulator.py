import subprocess
import sys
import time

device, app = sys.argv[1:]
deadline = time.monotonic() + 180
while time.monotonic() < deadline:
    try:
        result = subprocess.run(
            ["xcrun", "simctl", "install", device, app],
            timeout=15,
            capture_output=True,
            text=True,
        )
        if result.returncode == 0:
            print("iPhone simulator installed Padel Club.", flush=True)
            break
        print(result.stderr.strip(), flush=True)
    except subprocess.TimeoutExpired:
        print("Waiting for the iPhone simulator to finish booting.", flush=True)
    time.sleep(5)
else:
    raise SystemExit("The iPhone simulator was not ready for installation.")
