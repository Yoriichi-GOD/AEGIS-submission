"""Update only native chart caches and their embedded literal-data workbook."""
import io
import json
from pathlib import Path
import shutil
import xml.etree.ElementTree as E
import zipfile

ROOT = Path(__file__).resolve().parents[1]
spec = json.loads((ROOT / "runtime/pitch-v2-spec.json").read_text())
source = Path(spec["output"])
build = Path(spec["build"])
shutil.copyfile(source, build / "native-draft.pptx")
ns = {"c": "http://schemas.openxmlformats.org/drawingml/2006/chart", "a": "http://schemas.openxmlformats.org/drawingml/2006/main"}
for prefix, uri in ns.items():
    E.register_namespace(prefix, uri)
E.register_namespace("r", "http://schemas.openxmlformats.org/officeDocument/2006/relationships")
chart_spec = spec["chart"]
with zipfile.ZipFile(source) as package:
    chart = E.fromstring(package.read("ppt/charts/chart1.xml"))
    title = chart.find(".//c:title//a:t", ns)
    title.text = chart_spec["title"]
    for axis in chart.findall(".//c:valAx", ns):
        scaling = axis.find("c:scaling", ns)
        for tag, value in (("min", "0"), ("max", "1")):
            bound = scaling.find("c:" + tag, ns)
            if bound is None:
                bound = E.SubElement(scaling, f"{{{ns['c']}}}{tag}")
            bound.set("val", value)
    series = chart.findall(".//c:barChart/c:ser", ns)
    assert len(series) == 2
    for i, (element, values) in enumerate(zip(series, chart_spec["series"])):
        element.find("c:tx/c:v", ns).text = values["name"]
        color = element.find("c:spPr/a:solidFill/a:srgbClr", ns)
        color.set("val", ["287C74", "D96B56"][i])
        for parent_name, column, kind, points in [("cat", "AC"[i], "str", chart_spec["categories"]), ("val", "BD"[i], "num", values["values"])]:
            reference = element.find(f"c:{parent_name}/c:{kind}Ref", ns)
            reference.find("c:f", ns).text = f"'Chart Data'!${column}$2:${column}$3"
            cache = reference.find(f"c:{kind}Cache", ns)
            for point in list(cache):
                if point.tag != f"{{{ns['c']}}}formatCode":
                    cache.remove(point)
            E.SubElement(cache, f"{{{ns['c']}}}ptCount", {"val": "2"})
            for index, value in enumerate(points):
                point = E.SubElement(cache, f"{{{ns['c']}}}pt", {"idx": str(index)})
                E.SubElement(point, f"{{{ns['c']}}}v").text = str(value)
    # Preserve the existing native workbook package; only replace its simple data sheet.
    workbook_name = "ppt/embeddings/Microsoft_Excel_Worksheet.xlsx"
    sn = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    sheet = E.Element("worksheet", {"xmlns": sn})
    E.SubElement(sheet, "dimension", {"ref": "A1:D3"})
    data = E.SubElement(sheet, "sheetData")
    rows = [["Category", chart_spec["series"][0]["name"], "Category", chart_spec["series"][1]["name"]]]
    rows += [[label, chart_spec["series"][0]["values"][i], label, chart_spec["series"][1]["values"][i]] for i, label in enumerate(chart_spec["categories"])]
    for r, values in enumerate(rows, 1):
        row = E.SubElement(data, "row", {"r": str(r)})
        for column, value in zip("ABCD", values):
            cell = E.SubElement(row, "c", {"r": f"{column}{r}"})
            if isinstance(value, str):
                cell.set("t", "inlineStr")
                E.SubElement(E.SubElement(cell, "is"), "t").text = value
            else:
                E.SubElement(cell, "v").text = repr(value)
    result = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(package.read(workbook_name))) as workbook, zipfile.ZipFile(result, "w", zipfile.ZIP_DEFLATED) as output:
        for entry in workbook.infolist():
            output.writestr(entry, E.tostring(sheet, encoding="utf-8", xml_declaration=True) if entry.filename == "xl/worksheets/sheet1.xml" else workbook.read(entry.filename))
    candidate = build / "candidate.pptx"
    with zipfile.ZipFile(candidate, "w", zipfile.ZIP_DEFLATED) as output:
        for entry in package.infolist():
            content = E.tostring(chart, encoding="utf-8", xml_declaration=True) if entry.filename == "ppt/charts/chart1.xml" else result.getvalue() if entry.filename == workbook_name else package.read(entry.filename)
            output.writestr(entry, content)
print(candidate)
