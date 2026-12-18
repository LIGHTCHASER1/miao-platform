"""From the project root run python experiments/fetch_public.py. Only fetch pinned, public inputs."""
import hashlib
from pathlib import Path
import tempfile
from urllib.request import urlopen

ROOT = Path("runtime/public")
ROOT.mkdir(parents=True,exist_ok=True)
BANK = "https://raw.githubusercontent.com/PolyAI-LDN/task-specific-datasets/master/banking_data/"
GSM = "https://raw.githubusercontent.com/openai/grade-school-math/master/"
UCI = "https://archive.ics.uci.edu/static/public/"
urls = {"train.csv": BANK+"train.csv", "test.csv": BANK+"test.csv",
        "test.jsonl": GSM+"grade_school_math/data/test.jsonl", "LICENSE": GSM+"LICENSE"}
for n,name in [(198,"steel+plates+faults.zip"),(275,"bike+sharing+dataset.zip"),(468,"online+shoppers+purchasing+intention+dataset.zip")]:
    urls[name]=UCI+str(n)+"/"+name
expected = {
    "train.csv": "b06e26ac675513959a63135f11b94ea7786ed02da65db93a5650d8838cbc664b",
    "test.csv": "d12d6e3bc4c3103966ae786dc435913c0c563dfa328f5a3646d0e62cfeeb474d",
    "steel+plates+faults.zip": "cb8eb9859198b63f053e443513036b401746fa517ef58bd17c846c6741c93919",
    "bike+sharing+dataset.zip": "b70182d0d0508e9abbb79306ce5c0cec34869000f8220175ac83d11dbe845401",
    "test.jsonl": "3730d312f6e3440559ace48831e51066acaca737f6eabec99bccb9e4b3c39d14",
    "online+shoppers+purchasing+intention+dataset.zip": "2972e6184d3ad7beaaa831d9fc2b059dc3ee29df69d1ec593c466a5cd8485d14",
    "LICENSE": "86bbb73e855821d7c401912fd4bf82e34313e6e3b6fd6f909f2b6cc9e209a53b"
}
for name,url in urls.items():
    target=ROOT/name
    if target.exists():
        data=target.read_bytes()
    else:
        with urlopen(url,timeout=90) as res:
            data=res.read(10_000_000)
    if hashlib.sha256(data).hexdigest()!=expected[name]:
        raise ValueError(f"SHA-256 mismatch: {name}. Check source revision before replacing files.")
    if not target.exists():
        with tempfile.NamedTemporaryFile(dir=ROOT,delete=False) as f:
            f.write(data)
        Path(f.name).replace(target)
    print("verified",name)
