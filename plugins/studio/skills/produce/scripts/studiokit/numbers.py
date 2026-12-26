"""How a stat scene writes its number. No Pillow needed."""


def fmt_number(value: float, shown: float | None = None) -> str:
    """The number as the viewer reads it: thousands separators from 10,000 up, so a year like 1925 stays 1925.

    `shown` is the value mid count-up; it keeps the final value's decimals so the width does not jump.
    """
    shown = value if shown is None else shown
    decimals = 0 if float(value).is_integer() else min(2, len(str(value).split(".")[1]))
    sep = "," if abs(value) >= 10_000 else ""
    return f"{shown:{sep}.{decimals}f}"
