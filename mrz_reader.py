import sys
import json
import os
import shutil
import pytesseract
from passporteye import read_mrz

# Locate Tesseract: use it from PATH (Linux/Mac). On Windows, fall back to the
# default install location so the same script runs on every member's machine.
_WIN_TESS = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
if shutil.which('tesseract') is None and os.path.exists(_WIN_TESS):
    pytesseract.pytesseract.tesseract_cmd = _WIN_TESS
    os.environ['TESSDATA_PREFIX'] = r'C:\Program Files\Tesseract-OCR\tessdata'

def fix_nationality(raw):
    # Fix common substitutions in 3-char nationality codes
    subs = {'0': 'O', '1': 'I', '3': 'A', '8': 'B', '6': 'G', '5': 'S'}
    return ''.join(subs.get(c, c) for c in raw.upper()[:3])

def clean_name(raw):
    # MRZ fillers use '<' as separator/padding; turn them into spaces, collapse
    # repeats and trim. No character substitution is applied, so names are
    # preserved exactly as read (the old H->M rule corrupted names like JOHNSON).
    return ' '.join((raw or '').replace('<', ' ').split())

def split_name(first, last):
    """Guarantee both first and last name are populated.

    - If the OCR already separated given names and surname, keep them.
    - Otherwise everything sits in one field: the last whitespace-separated word
      becomes the surname and everything before it the given name(s).
    - A single word is used for both so neither field is ever left empty.
    """
    first = clean_name(first)
    last  = clean_name(last)

    if first and last:
        return first, last

    full = (first + ' ' + last).strip()
    tokens = full.split()
    if len(tokens) >= 2:
        return ' '.join(tokens[:-1]), tokens[-1]
    if len(tokens) == 1:
        return tokens[0], tokens[0]
    return '', ''

def parse_dob(raw):
    # MRZ dates of birth are YYMMDD — keep the full date instead of forcing 01-01.
    digits = ''.join(c for c in raw if c.isdigit())
    if len(digits) < 6:
        return None
    yy, mm, dd = digits[0:2], digits[2:4], digits[4:6]
    yyyy = f"19{yy}" if int(yy) >= 30 else f"20{yy}"
    mm = mm if 1 <= int(mm) <= 12 else "01"
    dd = dd if 1 <= int(dd) <= 31 else "01"
    return f"{yyyy}-{mm}-{dd}"

def parse_expiry(raw):
    raw = raw.upper().replace('F', '5').replace('S', '5').replace('O', '0').replace('I', '1').replace('B', '8')
    digits = ''.join(c for c in raw if c.isdigit())
    if len(digits) < 6:
        return None
    yy = digits[0:2]
    mm = digits[2:4]
    dd = digits[4:6]
    yyyy = f"20{yy}"
    mm = mm if 1 <= int(mm) <= 12 else "01"
    dd = dd if 1 <= int(dd) <= 31 else "01"
    return f"{yyyy}-{mm}-{dd}"

image_path = sys.argv[1]
mrz = read_mrz(image_path, extra_cmdline_params='--oem 0')

if mrz is None:
    print(json.dumps({"error": "No MRZ detected"}))
else:
    d = mrz.to_dict()
    first_name, last_name = split_name(d.get("names", ""), d.get("surname", ""))
    print(json.dumps({
        "firstName":      first_name,
        "lastName":       last_name,
        "passportNumber": d.get("number", "").strip(),
        "nationality":    fix_nationality(d.get("nationality", "")),
        "dateOfBirth":    parse_dob(d.get("date_of_birth", "")),
        "passportExpiry": parse_expiry(d.get("expiration_date", "")),
    }))
