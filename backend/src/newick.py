"""Devika cell 15. Read only the specified family."""
from pathlib import Path
import re
# ---- parser Newick (mendukung label bertanda kutip yang mengandung spasi / tanda baca) ----
def _skip_ws(s, i):
    while i < len(s) and s[i].isspace():
        i += 1
    return i

def _read_label(s, i):
    i = _skip_ws(s, i)
    if i < len(s) and s[i] == "'":
        j, buf = i + 1, []
        while j < len(s):
            if s[j] == "'":
                if j + 1 < len(s) and s[j + 1] == "'":
                    buf.append("'"); j += 2; continue
                break
            buf.append(s[j]); j += 1
        return "".join(buf), j + 1
    j = i
    while j < len(s) and s[j] not in ",():;":
        j += 1
    return s[i:j].strip(), j

def parse_subtree(s, i=0):
    children = []
    i = _skip_ws(s, i)
    if i < len(s) and s[i] == "(":
        i += 1
        while True:
            child, i = parse_subtree(s, i)
            children.append(child)
            i = _skip_ws(s, i)
            if s[i] == ",":
                i += 1; continue
            if s[i] == ")":
                i += 1; break
            raise ValueError(f"Newick tidak valid di posisi {i}")
    label, i = _read_label(s, i)
    if i < len(s) and s[i] == ":":                      # buang panjang cabang
        while i < len(s) and s[i] not in ",();":
            i += 1
    return (label, children), i

CODE_RE = re.compile(r"\[([a-z]{4}\d{4})\]")
def split_label(label):
    m = CODE_RE.search(label)
    name = re.sub(r"\s*\[.*$", "", label).strip()
    return name, (m.group(1) if m else None)

def collect_paths(node, prefix, out):
    name, code = split_label(node[0])
    path = prefix + [name]
    if code:
        out[code] = path
    for ch in node[1]:
        collect_paths(ch, path, out)

def load_family_paths(newick_path, family_code):
    text = Path(newick_path).read_text(encoding="utf-8")
    for chunk in text.split(";"):
        c = chunk.strip()
        if c and f"[{family_code}]" in c[-150:]:         # label akar pohon ada di ujung baris
            tree, _ = parse_subtree(c, 0)
            out = {}
            collect_paths(tree, [], out)
            return out
    raise ValueError(f"Keluarga [{family_code}] tidak ditemukan di {newick_path}")
