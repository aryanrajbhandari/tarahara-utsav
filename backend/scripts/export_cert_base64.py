"""
Utility script to encode the ConnectIPS certificate (.pfx/.p12) to base64.
Use this to set CONNECTIPS_CERT_BASE64 in Render, Railway, or Heroku environment variables.
"""

import base64
import sys
from pathlib import Path

def main():
    backend_dir = Path(__file__).resolve().parent.parent
    cert_path = backend_dir / "AMAAD.pfx"

    if len(sys.argv) > 1:
        cert_path = Path(sys.argv[1])

    if not cert_path.exists():
        print(f"Error: Certificate file not found at {cert_path}")
        sys.exit(1)

    with open(cert_path, "rb") as f:
        encoded = base64.b64encode(f.read()).decode("utf-8")

    print(f"\nSuccessfully encoded {cert_path.name} ({len(encoded)} chars).")
    print("\n--- COPY THE VALUE BELOW FOR CONNECTIPS_CERT_BASE64 ---")
    print(encoded)
    print("--- END OF VALUE ---\n")

if __name__ == "__main__":
    main()
