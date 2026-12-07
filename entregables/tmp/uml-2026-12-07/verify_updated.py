"""Validate a read-only EA database snapshot against the current source matrix.

Usage: python verify_updated.py updated --sources sources.json --expected expected.json
The snapshot directory must contain snapshot.json produced by snapshot.ps1.
"""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter, defaultdict, deque
from pathlib import Path


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def locate(name: str, folder: Path) -> Path:
    for candidate in (folder / name, folder.parent / name, Path(__file__).parent / name):
        if candidate.exists():
            return candidate
    raise FileNotFoundError(f"No se encuentra {name} junto al snapshot ni al script")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path, help="snapshot.json o carpeta que lo contiene")
    parser.add_argument("--sources", type=Path)
    parser.add_argument("--expected", type=Path)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    snapshot_path = args.snapshot / "snapshot.json" if args.snapshot.is_dir() else args.snapshot
    folder = snapshot_path.parent
    sources = read_json(args.sources or locate("sources.json", folder))
    expected = read_json(args.expected or locate("expected.json", folder))
    snapshot = read_json(snapshot_path)
    errors: list[str] = []
    checks: Counter = Counter()

    def check(condition, label, detail=""):
        checks[label] += 1
        if not condition:
            errors.append(label + (": " + str(detail) if detail else ""))

    objects = {o["Object_ID"]: o for o in snapshot["t_object"]}
    diagrams = {d["Diagram_ID"]: d for d in snapshot["t_diagram"]}
    packages = {p["Package_ID"]: p for p in snapshot["t_package"]}
    connectors = {c["Connector_ID"]: c for c in snapshot["t_connector"]}
    guid_objects = {o["ea_guid"]: o for o in objects.values()}
    guid_diagrams = {d["ea_guid"]: d for d in diagrams.values()}
    for table, field in (("t_object", "Object_ID"), ("t_diagram", "Diagram_ID"),
                         ("t_package", "Package_ID"), ("t_connector", "Connector_ID")):
        check(len(snapshot[table]) == len({r[field] for r in snapshot[table]}),
              "Identidades únicas", table)
    for o in objects.values():
        check(o["Package_ID"] in packages or o["Package_ID"] in (0, None),
              "Paquete de objeto válido", o["Object_ID"])
        check(not o.get("ParentID") or o["ParentID"] in objects,
              "Padre de objeto válido", o["Object_ID"])
    for p in packages.values():
        check(not p["Parent_ID"] or p["Parent_ID"] in packages,
              "Padre de paquete válido", p["Package_ID"])
        visited = set()
        current = p
        while current and current.get("Parent_ID"):
            if current["Package_ID"] in visited:
                check(False, "Jerarquía de paquetes sin ciclos", p["Package_ID"])
                break
            visited.add(current["Package_ID"])
            current = packages.get(current["Parent_ID"])
    for d in diagrams.values():
        check(d["Package_ID"] in packages, "Paquete de diagrama válido", d["Diagram_ID"])
        check(not d.get("ParentID") or d["ParentID"] in objects,
              "Comportamiento de diagrama válido", d["Diagram_ID"])
    for c in connectors.values():
        check(c["Start_Object_ID"] in objects and c["End_Object_ID"] in objects,
              "Extremos de conector válidos", c["Connector_ID"])
        check(not c.get("DiagramID") or c["DiagramID"] in diagrams,
              "Diagrama de conector válido", c["Connector_ID"])
    diagram_objects: dict[int, set[int]] = defaultdict(set)
    for o in snapshot["t_diagramobjects"]:
        check(o["Diagram_ID"] in diagrams and o["Object_ID"] in objects,
              "Elemento de diagrama válido", [o["Diagram_ID"], o["Object_ID"]])
        check(o["RectRight"] > o["RectLeft"] and o["RectTop"] > o["RectBottom"],
              "Rectángulo de diagrama válido", [o["Diagram_ID"], o["Object_ID"]])
        diagram_objects[o["Diagram_ID"]].add(o["Object_ID"])
    for link in snapshot["t_diagramlinks"]:
        check(link["DiagramID"] in diagrams and link["ConnectorID"] in connectors,
              "Enlace de diagrama válido", [link["DiagramID"], link["ConnectorID"]])
    for row in snapshot.get("t_attribute", []):
        check(row["Object_ID"] in objects, "Propietario de atributo válido", row.get("ID"))
    operations = {o["OperationID"]: o for o in snapshot.get("t_operation", [])}
    for op in operations.values():
        check(op["Object_ID"] in objects, "Propietario de operación válido", op["OperationID"])
    for param in snapshot.get("t_operationparams", []):
        check(param["OperationID"] in operations, "Operación de parámetro válida", param["OperationID"])

    source_rf = {r["code"]: r for r in sources["rf"]}
    parents = {c: r for c, r in source_rf.items() if re.fullmatch(r"RF-\d+", c)}
    children = {c: r for c, r in source_rf.items() if c not in parents}
    check(len(parents) == 60, "Cantidad de RF principales", len(parents))
    check(len(children) == 222, "Cantidad de subrequisitos", len(children))
    expected_rf = expected["rf"]
    check(set(expected_rf) == set(source_rf), "Cobertura exacta de matriz RF",
          {"faltan": sorted(set(source_rf) - set(expected_rf)),
           "sobran": sorted(set(expected_rf) - set(source_rf))})
    actual_rf = defaultdict(list)
    for o in objects.values():
        if o.get("Object_Type") == "UseCase" and re.fullmatch(r"RF-\d+(?:-\d+)?", o.get("Alias") or ""):
            actual_rf[o["Alias"]].append(o)
    check(set(actual_rf) == set(source_rf), "Identificadores RF sin faltantes ni extras")
    xref_default = defaultdict(list)
    for xref in snapshot["t_xref"]:
        if xref.get("Name") == "DefaultDiagram":
            xref_default[xref["Client"]].append(xref["Supplier"])
    requirement_tags = defaultdict(list)
    for tag in snapshot.get("t_objectproperties", []):
        if tag.get("Property") == "Requisito funcional":
            requirement_tags[tag["Object_ID"]].append(tag)
    module_diagrams = set()
    source_modules = {r["values"][1] for r in parents.values()}
    for code, row in source_rf.items():
        entry = expected_rf.get(code)
        check(entry is not None, "Identidad RF esperada", code)
        if entry is None:
            continue
        entry = {"id": entry} if isinstance(entry, int) else entry
        oid = entry["id"]
        obj = objects.get(oid)
        check(obj is not None, "Objeto RF existente", code)
        check(len(actual_rf.get(code, [])) == 1, "Identificador RF único", code)
        if not obj:
            continue
        values = row["values"]
        check(obj.get("Alias") == code, "Alias RF exacto", code)
        check(obj.get("Name") == code + " " + values[2], "Nombre RF exacto", code)
        check((values[3] or "") in (obj.get("Note") or ""), "Descripción RF exacta en notas", code)
        for continuation in row.get("continuation", []):
            description = continuation["values"][3]
            if description:
                check(description in (obj.get("Note") or ""), "Continuación RF exacta en notas",
                      f"{code}, fila {continuation.get('row')}")
        tags = requirement_tags.get(oid, [])
        check(any(t.get("Value") == code and values[3] in (t.get("Notes") or "") for t in tags),
              "Requisito fuente sincronizado", code)
        if code in parents:
            did = entry.get("diagram")
            mdid = entry.get("moduleDiagram")
            check(not obj.get("ParentID"), "RF principal sin padre", code)
            check(obj.get("NType") == 8, "RF principal compuesto", code)
            check(did in diagrams, "Diagrama hijo de RF existente", code)
            if did in diagrams:
                check(diagrams[did]["ea_guid"] in xref_default[obj["ea_guid"]],
                      "Navegación compuesta DefaultDiagram", code)
                check(diagrams[did].get("ParentID") == oid, "Diagrama hijo vinculado a RF", code)
                sub_ids = {expected_rf[sub]["id"] for sub in children if sub.rsplit("-", 1)[0] == code}
                check(sub_ids <= diagram_objects[did], "Subrequisitos visibles en hijo RF", code)
            check(mdid in diagrams and oid in diagram_objects[mdid], "RF visible en módulo", code)
            if mdid in diagrams:
                module_diagrams.add(mdid)
                check(values[1] in diagrams[mdid]["Name"], "Módulo coincide con matriz", code)
        else:
            parent_code = code.rsplit("-", 1)[0]
            check(obj.get("ParentID") == expected_rf[parent_code]["id"], "SubRF con padre correcto", code)
    check(len(source_modules) == 20, "Cantidad de módulos fuente", len(source_modules))
    check(len(module_diagrams) == len(source_modules), "Un general por módulo", len(module_diagrams))
    for code in parents:
        oid = expected_rf[code]["id"]
        check(sum(oid in diagram_objects[d] for d in module_diagrams) == 1,
              "RF principal visible una vez en generales", code)

    trace_targets = defaultdict(set)
    for c in connectors.values():
        if (c.get("Stereotype") or "").lower() == "trace":
            trace_targets[c["Start_Object_ID"]].add(c["End_Object_ID"])
    activities = expected["activities"]
    check(set(activities) == set(parents), "Una actividad por RF principal")
    flow_types = {"StateNode", "Action", "Decision", "Synchronization", "Activity", "Fork", "Merge"}
    activity_reachability = {}
    for code, item in activities.items():
        did, root = item["diagram"], item["root"]
        check(did in diagrams and diagrams[did]["Diagram_Type"] == "Activity", "Diagrama de actividad válido", code)
        refs = [r for r in source_rf if r == code or r.startswith(code + "-")]
        check({expected_rf[r]["id"] for r in refs} <= trace_targets[root], "Trazabilidad completa de actividad", code)
        nodes = {oid for oid in diagram_objects[did] if objects.get(oid, {}).get("Object_Type") in flow_types}
        starts = [n for n in nodes if objects[n]["Object_Type"] == "StateNode" and objects[n].get("NType") == 100]
        finals = {n for n in nodes if objects[n]["Object_Type"] == "StateNode" and objects[n].get("NType") == 101}
        check(len(starts) == 1, "Inicio único de actividad", code)
        check(bool(finals), "Final de actividad existente", code)
        edges = defaultdict(set)
        for c in connectors.values():
            if c["Connector_Type"] == "ControlFlow" and c["Start_Object_ID"] in nodes:
                check(c["End_Object_ID"] in nodes, "Flujo dentro de actividad", f"{code}: {c['Connector_ID']}")
                edges[c["Start_Object_ID"]].add(c["End_Object_ID"])
        reached = set()
        queue = deque(starts)
        while queue:
            node = queue.popleft()
            if node not in reached:
                reached.add(node)
                queue.extend(edges[node] - reached)
        missing = nodes - reached
        check(not missing, "Todos los nodos de actividad alcanzables", {"rf": code, "nodos": sorted(missing)})
        check(finals <= reached, "Finales de actividad alcanzables", code)
        activity_reachability[code] = {"nodes": len(nodes), "reached": len(reached), "finals": len(finals)}

    sequence_coverage = defaultdict(set)
    sequence_messages = 0
    sequence_order = {}
    sequence_ids = set()
    for item in expected["sequences"]:
        code, did, root = item["code"], item["diagram"], item["interaction"]
        check(did not in sequence_ids, "Diagrama de secuencia único", did)
        sequence_ids.add(did)
        check(did in diagrams and diagrams[did]["Diagram_Type"] == "Sequence", "Diagrama de secuencia válido", did)
        check(root in objects and objects[root]["Object_Type"] == "Interaction", "Interacción de secuencia válida", did)
        check(diagrams.get(did, {}).get("ParentID") == root, "Diagrama vinculado a interacción", did)
        refs = item["refs"]
        check(all(ref in expected_rf for ref in refs), "Referencias de secuencia válidas", did)
        check({expected_rf[r]["id"] for r in refs if r in expected_rf} <= trace_targets[root],
              "Trazabilidad de secuencia completa", did)
        sequence_coverage[code].update(refs)
        messages = sorted((c for c in connectors.values() if c["Connector_Type"] == "Sequence" and c.get("DiagramID") == did),
                          key=lambda c: (c.get("SeqNo") or 0, c["Connector_ID"]))
        sequence_messages += len(messages)
        check(bool(messages), "Secuencia con mensajes", did)
        seq_nos = [c.get("SeqNo") for c in messages]
        check(all(isinstance(n, (int, float)) and n > 0 for n in seq_nos) and len(seq_nos) == len(set(seq_nos)),
              "Numeración de mensajes única y positiva", did)
        positions = [c.get("PtStartY") for c in messages]
        ordered = all(isinstance(y, (int, float)) and y < 0 for y in positions) and all(b < a for a, b in zip(positions, positions[1:]))
        check(ordered, "Orden temporal de secuencia", did)
        for c in messages:
            check(c["Start_Object_ID"] in diagram_objects[did] and c["End_Object_ID"] in diagram_objects[did],
                  "Participantes de mensaje visibles", c["Connector_ID"])
        sequence_order[str(did)] = {"messages": len(messages), "ordered": ordered}
    check(set(sequence_coverage) == set(parents), "Todos los RF con secuencia")
    for code in parents:
        refs = {r for r in source_rf if r == code or r.startswith(code + "-")}
        check(refs <= sequence_coverage[code], "Cobertura de subRF en secuencias", code)

    for name, entry in expected.get("classes", {}).items():
        oid = entry if isinstance(entry, int) else entry.get("id", entry.get("Object_ID"))
        check(oid in objects and objects[oid]["Object_Type"] in ("Class", "Interface"), "Clase esperada existente", name)
        if oid in objects:
            expected_name = entry.get("name", name) if isinstance(entry, dict) else name
            check(objects[oid]["Name"] == expected_name, "Nombre de clase exacto", name)

    result = {
        "estado": "VERIFICADO" if not errors else "FALLOS",
        "snapshot": str(snapshot_path.resolve()),
        "rf": len(parents), "subrequisitos": len(children), "modulos": len(module_diagrams),
        "actividades": len(activities), "secuencias": len(sequence_ids), "mensajes": sequence_messages,
        "comprobaciones": sum(checks.values()), "tipos_comprobados": dict(checks),
        "errores": errors, "actividades_alcanzables": activity_reachability, "orden_secuencias": sequence_order,
    }
    output = args.out or folder / "verification.json"
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: result[k] for k in ("estado", "rf", "subrequisitos", "modulos", "actividades", "secuencias", "mensajes", "comprobaciones")}, ensure_ascii=False))
    if errors:
        print("\n".join(errors[:40]))
        if len(errors) > 40:
            print(f"... {len(errors) - 40} fallos adicionales en {output}")
    print(f"Resultado completo: {output}")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
