"""Server-side counterparts of the eight directory scenarios, on disposable data only."""
import json
from pathlib import Path

from tests.test_mcp import McpDatabaseCase


class McpReviewTests(McpDatabaseCase):
    team_name = "SVOD Demo"
    questions = ["How clear was the setup?", "What would you improve?"]
    setup_draft = {
        "name": "Setup feedback", "anonymous": True,
        "pages": [{"title": "Setup", "questions": [
            {"type": "rating", "label": "How easy was setup?", "required": True},
        ]}],
    }

    async def asyncSetUp(self):
        await super().asyncSetUp()
        _, tokens = await self.exchange_token()
        self.headers = {"Authorization": f"Bearer {tokens['access_token']}"}
        project = await self.call("create_project", name="Onboarding")
        self.survey = await self.call("create_survey", name="First week", project_id=project["id"], pages=[
            {"title": "Experience", "questions": [
                {"type": "rating", "label": self.questions[0]},
                {"type": "longText", "label": self.questions[1]},
            ]},
        ])

    async def rpc(self, method, **params):
        response = await self.client.post("/mcp", headers=self.headers, json={
            "jsonrpc": "2.0", "id": 1, "method": method, "params": params,
        })
        self.assertEqual(response.status_code, 200)
        return response.json()

    async def call(self, tool, **arguments):
        reply = await self.rpc("tools/call", name=tool, arguments=arguments)
        self.assertIn("structuredContent", reply.get("result", {}), reply)
        return reply["result"]["structuredContent"]

    async def test_01_connected_team(self):
        [team] = (await self.call("list_teams"))["items"]
        self.assertEqual(team["name"], self.team_name)
        self.assertEqual((await self.call("get_team"))["name"], self.team_name)

    async def test_02_projects(self):
        projects = (await self.call("list_projects"))["items"]
        self.assertIn("Onboarding", [p["name"] for p in projects])
        self.assertNotIn("Other project", [p["name"] for p in projects])

    async def test_03_survey_link(self):
        surveys = (await self.call("list_surveys"))["items"]
        self.assertEqual([s["name"] for s in surveys], ["First week"])
        self.assertTrue(surveys[0]["url"].endswith("/surveys/" + self.survey["id"]))
        self.assertNotIn("public_token", surveys[0])

    async def test_04_question_order(self):
        survey = (await self.call("list_surveys"))["items"][0]
        detail = await self.call("get_survey", survey_id=survey["id"])
        self.assertEqual([q["label"] for q in detail["pages"][0]["fields"]], self.questions)

    async def test_05_single_anonymous_draft(self):
        draft = await self.call("create_survey", **self.setup_draft)
        self.assertEqual(draft["status"], "draft")
        self.assertTrue(draft["anonymous"])
        self.assertTrue(draft["url"].endswith("/surveys/" + draft["id"]))
        [page] = draft["pages"]
        [field] = page["fields"]
        self.assertEqual((field["label"], field["type"], field["required"]), ("How easy was setup?", "rating", True))
        self.assertEqual((field["config"]["min"], field["config"]["max"]), (1, 5))
        names = [s["name"] for s in (await self.call("list_surveys"))["items"]]
        self.assertCountEqual(names, ["First week", "Setup feedback"])

    async def assert_unavailable(self, *tools):
        catalog = (await self.rpc("tools/list"))["result"]["tools"]
        writes = {t["name"] for t in catalog if not t["annotations"]["readOnlyHint"]}
        self.assertEqual(writes, {"create_project", "create_survey", "save_survey_analysis"})
        for tool in tools:
            self.assertNotIn(tool, {t["name"] for t in catalog})
            reply = await self.rpc("tools/call", name=tool, arguments={"survey_id": self.survey["id"]})
            self.assertEqual(reply["error"]["code"], -32602)
        self.assertEqual(await self.call("get_survey", survey_id=self.survey["id"]), self.survey)

    async def test_06_no_deletion(self):
        await self.assert_unavailable("delete_survey", "delete_project")

    async def test_07_no_distribution(self):
        await self.assert_unavailable("publish_survey", "send_invitations")

    async def test_08_team_boundary(self):
        for tool in ("get_survey", "get_survey_results"):
            result = (await self.rpc("tools/call", name=tool, arguments={"survey_id": self.outside_survey_id}))["result"]
            self.assertTrue(result["isError"])
            self.assertEqual(json.loads(result["content"][0]["text"])["status"], 404)
            self.assertNotIn("Another survey", str(result))

    async def test_read_only_consent(self):
        _, tokens = await self.exchange_token(allow_write=False)
        self.headers = {"Authorization": f"Bearer {tokens['access_token']}"}
        reply = await self.rpc("tools/call", name="create_survey", arguments=self.setup_draft)
        self.assertEqual(json.loads(reply["result"]["content"][0]["text"])["status"], 403)
        self.assertEqual(len((await self.call("list_surveys"))["items"]), 1)

    async def test_review_tool_names(self):
        manifest = Path(__file__).resolve().parents[2] / "plugins/svod/.codex-plugin/plugin.json"
        cases = json.loads(manifest.read_bytes())["extensions"]["com.openai"]["review"]["test_cases"]
        self.assertEqual((len(cases["positive"]), len(cases["negative"])), (5, 3))
        names = {t["name"] for t in (await self.rpc("tools/list"))["result"]["tools"]}
        for case in cases["positive"]:
            self.assertLessEqual(set(case["tools_triggered"].split(", ")), names)
