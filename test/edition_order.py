"""Orden de los manifiestos en los comparadores de XDC de dos ediciones."""
import re


def edition_order(s):
    pre = re.fullmatch(r"pre-1\.0(?:\.([1-9]\d{0,5}))?", s)
    if pre:
        return (1, 0, -1, 0, int(pre[1] or 0))
    a = re.fullmatch(r"1\.0\.0-alpha\.([1-9]\d{0,5})", s)
    if a:
        return (1, 0, -1, 1, int(a[1]))
    if re.fullmatch(r"(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}", s):
        return tuple(map(int, s.split(".")))
    raise ValueError("Edición no reconocida: " + s)
