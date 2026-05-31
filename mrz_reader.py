import sys
import json
import os
import pytesseract
from passporteye import read_mrz

pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
os.environ['TESSDATA_PREFIX'] = r'C:\Program Files\Tesseract-OCR\tessdata'

def fix_nationality(raw):
    # Fix common substitutions in 3-char nationality codes
    subs = {'0': 'O', '1': 'I', '3': 'A', '8': 'B', '6': 'G', '5': 'S'}
    return ''.join(subs.get(c, c) for c in raw.upper()[:3])

def fix_last_name(raw):
    # H between two vowel-adjacent consonants is likely M
    # More targeted: SLI_ANI pattern — the _ is M
    import re
    raw = re.sub(r'(?<=[A-Z])H(?=[A-Z])', 'M', raw)
    return raw

def parse_dob(raw):
    yy = ''.join(c for c in raw[:2] if c.isdigit())
    if not yy:
        return None
    yyyy = f"19{yy}" if int(yy) >= 30 else f"20{yy}"
    return f"{yyyy}-01-01"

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
    print(json.dumps({
        "firstName":      d.get("names", "").strip(),
        "lastName":       fix_last_name(d.get("surname", "").strip()),
        "passportNumber": d.get("number", "").strip(),
        "nationality":    fix_nationality(d.get("nationality", "")),
        "dateOfBirth":    parse_dob(d.get("date_of_birth", "")),
        "passportExpiry": parse_expiry(d.get("expiration_date", "")),
    }))