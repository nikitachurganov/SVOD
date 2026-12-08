import unittest

from pydantic import ValidationError

from app.core.name_utils import validate_person_name_part
from app.schemas.auth import UpdateProfileRequest


class PersonNameTests(unittest.TestCase):
    def test_accepts_real_names(self):
        for name in ("Иванов", "Анна-Мария", "О'Коннор", "Лукʼянченко", "Ли", "де ла Круз", "John"):
            with self.subTest(name=name):
                self.assertEqual(validate_person_name_part(name), name)

    def test_rejects_what_is_not_a_name(self):
        for name in ("А", "Иван1", "Иван.", "-Иван", "Анна--Мария", "Аааня", "Ивaн"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                validate_person_name_part(name)

    def test_the_profile_form_is_checked(self):
        with self.assertRaises(ValidationError):
            UpdateProfileRequest(first_name="qwe123", last_name="Иванов")
        self.assertIsNone(
            UpdateProfileRequest(first_name="Анна", last_name="Иванова", middle_name=" ").middle_name
        )


if __name__ == "__main__":
    unittest.main()
