#!/usr/bin/env python3
# Builds freeform-comparison.html: the freeform-gradient() editor's models side by side on the same stops. It's the
# editor as tools/build-freeform-gradient-editor.py builds it, so every picture is drawn as the editor draws it, with
# the editor's own page hidden and the parts in tools/freeform-comparison/ in place of its start. Run from anywhere:
# python3 tools/build-freeform-comparison.py [mesh source] [output]
import importlib.util
import os
import sys
import tempfile

tools = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(tools)
parts = os.path.join(tools, "freeform-comparison")
spec = importlib.util.spec_from_file_location("common", os.path.join(tools, "gradient-editor-common", "build.py"))
common = importlib.util.module_from_spec(spec)
spec.loader.exec_module(common)

with tempfile.TemporaryDirectory() as directory:
    editor = os.path.join(directory, "editor.html")
    common.build(os.path.join(tools, "freeform-gradient-editor"), editor,
                 sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, "mesh-gradient-editor.html"))
    page = common.read(editor)


def replace(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)


page = replace(page, "<title>freeform-gradient() Editor</title>", "<title>Freeform gradient models, side by side</title>")
page = replace(page, "</style>\n</head>", common.read(os.path.join(parts, "comparison.css")) + "</style>\n</head>")
page = replace(page, "<body>\n<main>", "<body>\n" + common.read(os.path.join(parts, "comparison.html")) + "<main hidden>")
start, end = page.index("// MARK: - Start\n"), page.rindex("</script>")
page = page[:start] + common.read(os.path.join(parts, "comparison.js")) + page[end:]

output = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, "freeform-comparison.html")
with open(output, "w") as file:
    file.write(page)
print("wrote", output, len(page), "bytes")
