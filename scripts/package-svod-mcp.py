"""Build the public plugin ZIP and separate client/registry files without credentials."""
import json
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "plugins" / "svod"
OUTPUT = ROOT / "artifacts" / "mcp-release"


def save_json(name, data):
    (OUTPUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def build():
    files = {name: (PLUGIN / name).read_bytes() for name in (".codex-plugin/plugin.json", ".mcp.json")}
    plugin = json.loads(files[".codex-plugin/plugin.json"])
    server = json.loads(files[".mcp.json"])["mcpServers"]["svod"]
    url = server["url"]
    auth = server["extensions"]["com.openai"]["auth"]
    if plugin["mcpServers"] != "./.mcp.json" or url != "https://surveys.svodservice.ru/api/mcp":
        raise ValueError("Check the production SVOD endpoint")
    if auth != {
        "type": "oauth", "client": {"mode": "dcr"},
        "authorizationUrl": url + "/oauth/authorize",
        "tokenUrl": url + "/oauth/token",
        "registrationUrl": url + "/oauth/register",
    }:
        raise ValueError("Invalid OAuth metadata")
    metadata = plugin["extensions"]["com.openai"]
    cases = metadata["review"]["test_cases"]
    if len(cases["positive"]) != 5 or len(cases["negative"]) != 3:
        raise ValueError("Expected five positive and three negative review scenarios")

    # Keep the original paths and gradient, with equal padding around the mark.
    logo = (ROOT / "public/brand/logo-icon.svg").read_text(encoding="utf-8")
    svg = ElementTree.fromstring(logo)
    x, y, width, height = map(float, svg.attrib["viewBox"].split())
    side = max(width, height) * 1.15
    view_box = f"{x + (width-side)/2:g} {y + (height-side)/2:g} {side:g} {side:g}"
    ElementTree.register_namespace("", "http://www.w3.org/2000/svg")
    svg.attrib.update(width="512", height="512", viewBox=view_box)
    files["assets/svod.svg"] = ElementTree.tostring(svg, encoding="utf-8")
    for field in ("logo", "composerIcon"):
        if plugin["interface"][field].removeprefix("./") not in files:
            raise ValueError(f"Missing image for {field}")

    OUTPUT.mkdir(parents=True, exist_ok=True)
    with ZipFile(OUTPUT / "svod-chatgpt.zip", "w") as archive:
        for name, data in files.items():
            archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
    save_json("mcp.json", {"mcpServers": {"svod": {"url": url}}})
    save_json("server.json", {
        "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
        "name": "ru.svodservice/svod",
        "title": "СВОД",
        "description": plugin["description"],
        "version": plugin["version"],
        "websiteUrl": plugin["homepage"],
        "remotes": [{"type": "streamable-http", "url": url}],
    })
    print(OUTPUT)


if __name__ == "__main__":
    build()
