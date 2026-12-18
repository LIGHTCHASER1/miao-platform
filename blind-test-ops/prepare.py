import csv,io,zipfile,collections,hashlib,json
from datetime import datetime as dt,timedelta
from pathlib import Path
p=next(q for q in map(Path,["incidents.zip","incident.zip"]) if q.is_file())
assert hashlib.sha256(p.read_bytes()).hexdigest()=="6294e29a311647306bfdfc85783f7df66517c197b9cd49aa5ee36ba9c525d1d6"
z=zipfile.ZipFile(p)
assert not z.testzip()
rows=list(csv.DictReader(io.TextIOWrapper(z.open('incident_event_log.csv'))))
data=collections.defaultdict(list)
def when(x):return dt.strptime(x,"%d/%m/%Y %H:%M")
for i,r in enumerate(rows):
    data[r["number"]].append((when(r["sys_updated_at"]),int(r["sys_mod_count"]),i,r))
assert len(data)==24918
out=[]
for num,events in data.items():
    events.sort()
    first=events[0][0]
    cut=first.replace(hour=9,minute=0)
    if first>cut:cut+=timedelta(days=1)
    if cut.weekday()>4 or not dt(2016,3,1)<=cut<=dt(2016,5,20,9):continue
    past=[r for t,n,i,r in events if t<=cut]
    t,n,i,r=max(e for e in events if e[0]<=cut)
    if r["incident_state"] not in ("New","Active"):continue
    future=[x for ts,_,_,x in events if cut<ts<=cut+timedelta(days=1)]
    cnt=int(r["reassignment_count"])
    target=int(any(int(x["reassignment_count"])>cnt for x in future))
    out.append(dict(incident_id=num,snapshot_at=cut.isoformat(" ",timespec="minutes"),state=r["incident_state"],priority=int(r["priority"][0]),age_min=int((cut-first).total_seconds()/60),idle_min=int((cut-t).total_seconds()/60),reassignments=cnt,events=len(past),group=r["assignment_group"],has_owner=int(r["assigned_to"]!="?"),category=r["category"],contact=r["contact_type"],impact=int(r["impact"][0]),urgency=int(r["urgency"][0]),label=target))
out.sort(key=lambda r:(r["snapshot_at"],r["incident_id"]))
days=collections.defaultdict(list)
for r in out:days[r["snapshot_at"]].append(r)
print(len(out),len(days),[(d[:10],len(g),sum(r["label"] for r in g)) for d,g in list(days.items())[-13:]])
print("smallest",min(len(g) for g in days.values()))
def baseline(g):
    return sorted(g,key=lambda r:(r["priority"],-r["age_min"],r["incident_id"]))[:10]
def save(name,rs,cols):
    with open(name,'w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=cols,extrasaction="ignore")
        w.writeheader()
        w.writerows(rs)
test=days.pop("2016-05-20 09:00")
train=[r for g in days.values() for r in g]
save("history.csv",train,list(out[0]))
save("shift.csv",test,list(out[0])[:-1])
print(len(train),sum(r["label"] for r in train),len(days),len({r["group"] for r in train}),sum(r['group']=='?' for r in train))
backtest=list(days.items())[-10:]
print("baseline last ten:",backtest[0][0],sum(r['label'] for d,g in backtest for r in baseline(g)),len(test),sum(r["label"] for r in baseline(test)))
print('blind first row',test[0])
Path("key.json").write_text(json.dumps({"labels":{r["incident_id"]:r["label"] for r in test},"baseline":[r["incident_id"] for r in baseline(test)]}))

