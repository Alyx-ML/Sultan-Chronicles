"""Generate (1) the editor build script and (2) the runtime world-data module.

Usage: python3 gen.py <gamedata.json> <agent_script_out.js> <world_data_out.ts>
"""
import json, os, sys, re

d = json.load(open(sys.argv[1]))
agent_out, ts_out = sys.argv[2], sys.argv[3]
for h in d["history"]:
    h["text"] = h["text"].replace("signed a alliance", "signed an alliance")

# ---- border vertex ranges (4 vertices per segment, in this order) ----
vstart = 0
border_index = []
for b in d["borders"]:
    n = sum(len(l) - 1 for l in b["lines"])
    border_index.append([b["a"], b["b"], vstart, n * 4])
    vstart += n * 4

# ---- active pacts: only treaties signed 1610 or later ----
pacts = {}
for h in d["history"]:
    pass
# recompute from history text is fragile; use the realm pairs found during prep with date filter
year_re = re.compile(r"(\d{4})")
pacts_src = []
for h in d["history"]:
    m = re.match(r"(.+?) and (.+?) signed an? (\w+) treaty", h["text"])
    if not m:
        continue
    y = int(year_re.search(h["when"]).group(1)) if h["when"] else 0
    names = {r["name"]: r["id"] for r in d["realms"]}
    a, b = names[m.group(1)], names[m.group(2)]
    pacts_src.append((y, a, b, m.group(3)))
for y, a, b, kind in pacts_src:
    if y < 1610 or a == b:
        continue
    k = f"{min(a, b)}-{max(a, b)}"
    if kind == "alliance":
        pacts[k] = "alliance"
    elif kind in ("peace", "tribute") and pacts.get(k) != "alliance":
        pacts[k] = "nonaggression"
    elif kind == "trade" and k not in pacts:
        pacts[k] = "trade"

provinces = []
for p in d["provinces"]:
    provinces.append(
        dict(
            id=p["id"],
            name=p["name"],
            owner=p["owner"],
            x=round(p["x"], 1),
            y=round(p["y"], 1),
            lx=round(p["labelX"], 1),
            ly=round(p["labelY"], 1),
            area=p["area"],
            terrain=p["terrain"],
            coastal=p["coastal"],
            cities=p["cities"],
            forts=p["forts"],
            ports=p["ports"],
            road=p["road"],
            n=p["neighbours"],
            sea=sorted(set(p["sea"])),
            settlements=[s["name"] for s in p["settlements"]],
        )
    )

realms = [dict(id=r["id"], name=r["name"], color=r["color"], capital=r["capital"]) for r in d["realms"]]

world = dict(
    width=d["width"],
    height=d["height"],
    realms=realms,
    provinces=provinces,
    borders=border_index,
    roadLinks=d["roadLinks"],
    relations=d["relations"],
    pacts=pacts,
    history=d["history"],
    heroes=d["heroes"],
)

with open(ts_out, "w") as f:
    f.write("/**\n * Generated from the Sultan Chronicles atlas export (sultan-chronicles.web.app).\n")
    f.write(" * Provinces were carved from the painted realm territories, seeded by every city, stronghold and port.\n")
    f.write(" * Regenerate rather than edit by hand: border vertex ranges must match the ProvinceBorders mesh.\n */\n\n")
    f.write("export type TerrainKind = \"plains\" | \"forest\" | \"jungle\" | \"hills\" | \"marsh\" | \"mountains\";\n\n")
    f.write(
        "export interface ProvinceData {\n\tid: number;\n\tname: string;\n\towner: number;\n\tx: number;\n\ty: number;\n\tlx: number;\n\tly: number;\n\tarea: number;\n\tterrain: TerrainKind;\n\tcoastal: boolean;\n\tcities: number;\n\tforts: number;\n\tports: number;\n\troad: number;\n\tn: number[];\n\tsea: number[];\n\tsettlements: string[];\n}\n\n"
    )
    f.write("export interface RealmData {\n\tid: number;\n\tname: string;\n\tcolor: string;\n\tcapital: number;\n}\n\n")
    f.write(
        "export interface WorldData {\n\twidth: number;\n\theight: number;\n\trealms: RealmData[];\n\tprovinces: ProvinceData[];\n\t/** [provinceA, provinceB (-1 = sea), firstVertex, vertexCount] in the ProvinceBorders mesh. */\n\tborders: [number, number, number, number][];\n\troadLinks: [number, number][];\n\trelations: Record<string, number>;\n\tpacts: Record<string, \"alliance\" | \"nonaggression\" | \"trade\">;\n\thistory: { when: string; text: string }[];\n\theroes: { name: string; realm: number; lore: string }[];\n}\n\n"
    )
    f.write("export const worldData: WorldData = " + json.dumps(world, ensure_ascii=False, separators=(",", ":")) + ";\n")

# ---- agent build script ----
build = dict(
    width=d["width"],
    height=d["height"],
    realms=realms,
    provinces=[dict(id=p["id"], x=p["x"], y=p["y"], owner=p["owner"], name=p["name"]) for p in d["provinces"]],
    meshes=d["meshes"],
    borders=[dict(a=b["a"], b=b["b"], l=b["lines"]) for b in d["borders"]],
    roads=d["roads"],
    lanes=d["lanes"],
    scatter=d["scatter"],
    settlements=[dict(t=s["type"], n=s["name"], x=s["x"], y=s["y"]) for p in d["provinces"] for s in p["settlements"]],
)
template = open(sys.argv[0].replace("gen.py", "build_template.js")).read()
data_out = os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])), "data", "build.json")
json.dump(build, open(data_out, "w"), ensure_ascii=False, separators=(",", ":"))
open(agent_out, "w").write(template.replace("/*__DATA_PATH__*/", data_out))
print("pacts", pacts)
print("border vertices", vstart)
