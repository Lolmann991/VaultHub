"""Würfelt in der Konsole, bis man aufhört."""
import random

AUGEN = "⚀⚁⚂⚃⚄⚅"

try:
    while True:
        n = random.randint(1, 6)
        print(f"{AUGEN[n - 1]}  {n}")
        if input("Enter = nochmal, q = Ende: ").strip().lower() == "q":
            break
except (EOFError, KeyboardInterrupt):
    print()
