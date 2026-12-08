import unittest
import uuid
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from pydantic import ValidationError

from app.schemas.auth import AvatarColorRequest
from app.services import auth_service, survey_service


class AvatarColorTests(unittest.IsolatedAsyncioTestCase):
    def test_accepts_palette_colours_and_the_default(self):
        self.assertEqual(AvatarColorRequest(color="violet").color, "violet")
        self.assertIsNone(AvatarColorRequest(color=None).color)

    def test_rejects_anything_else(self):
        for value in ("black", "#ff0000", ""):
            with self.subTest(value=value), self.assertRaises(ValidationError):
                AvatarColorRequest(color=value)

    async def test_saves_the_choice(self):
        user = SimpleNamespace(avatar_color=None)
        session = SimpleNamespace(commit=AsyncMock())
        with patch.object(auth_service, "get_profile", AsyncMock(return_value="profile")):
            result = await auth_service.set_avatar_color(session, user, "blue")
        self.assertEqual((user.avatar_color, result), ("blue", "profile"))
        session.commit.assert_awaited_once()

    def test_teammates_see_the_colour_of_an_author(self):
        author = SimpleNamespace(
            id=uuid.uuid4(),
            first_name="Анна",
            last_name="Иванова",
            middle_name=None,
            email="anna@example.com",
            avatar_color="green",
        )
        self.assertEqual(survey_service._to_author(author).avatar_color, "green")


if __name__ == "__main__":
    unittest.main()
