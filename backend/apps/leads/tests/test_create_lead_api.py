"""POST /api/v1/leads/ (S2-01, S2-02)."""

from collections.abc import Callable
from contextlib import AbstractContextManager
from datetime import timedelta
from typing import Any

import pytest
from django.test import Client
from django.utils import timezone

from apps.content.models import Category, SiteSettings
from apps.core.enums import SheetStatus
from apps.leads.api.serializers import CITY_REQUIRED, PHONE_INVALID, PRODUCT_REQUIRED
from apps.leads.models import Lead
from apps.leads.tests.factories import make_categories

pytestmark = pytest.mark.django_db
URL = "/api/v1/leads/"
CITIES = "Вологда\nЧереповец"
MaxQueries = Callable[[int], AbstractContextManager[Any]]


@pytest.fixture(autouse=True)
def categories() -> None:
    """Since v15 the kind is a category slug, so the categories have to exist (tech.md, 7)."""
    make_categories()


@pytest.fixture(autouse=True)
def cities() -> None:
    """Since v22 the city list comes from the admin, so the settings row has to exist."""
    SiteSettings.objects.create(id=1, service_cities=CITIES)


def valid_body(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "name": "Тестовый Клиент",
        "phone": "8 (999) 123-45-67",
        "product": "wardrobes",
        "city": "Вологда",
        "dimensions": "2,4 x 0,6 м",
        "comment": "Светлый дуб",
        "consent": True,
        "website": "",
        "source_url": "/catalog/wardrobes",
    }
    return body | overrides


def post(client: Client, settings: Any, body: dict[str, Any], ip: str = "203.0.113.10") -> Any:
    return client.post(
        URL,
        body,
        content_type="application/json",
        headers={"X-Internal-Token": settings.INTERNAL_API_TOKEN, "X-Client-IP": ip},
    )


def test_ac3_valid_lead_is_saved_and_returns_its_public_id(client: Client, settings: Any) -> None:
    before = timezone.now()
    response = post(client, settings, valid_body())
    after = timezone.now()

    assert response.status_code == 201
    lead = Lead.objects.get()
    assert response.json() == {"id": str(lead.public_id)}
    assert lead.phone == "+79991234567"
    assert (lead.name, lead.product) == ("Тестовый Клиент", "wardrobes")
    assert lead.product_label == "Шкафы"
    assert (lead.dimensions, lead.comment) == ("2,4 x 0,6 м", "Светлый дуб")
    assert lead.city == "Вологда"
    assert lead.consent_version == settings.CONSENT_VERSION
    assert before <= lead.consent_at <= after
    assert lead.sheet_status == SheetStatus.PENDING
    assert lead.sheet_attempts == 0
    assert lead.sheet_next_attempt_at <= after + timedelta(seconds=1)


def test_ac3_invalid_phone_is_a_400_not_a_500(client: Client, settings: Any) -> None:
    response = post(client, settings, valid_body(phone="12345"))
    assert response.status_code == 400
    assert response.json() == {"phone": [PHONE_INVALID]}
    assert not Lead.objects.exists()


def test_ac3_the_label_is_a_snapshot_of_the_title(client: Client, settings: Any) -> None:
    assert post(client, settings, valid_body()).status_code == 201

    Category.objects.filter(slug="wardrobes").update(title="Шкафы и стеллажи")

    lead = Lead.objects.get()
    assert (lead.product, lead.product_label) == ("wardrobes", "Шкафы")


def test_ac4_a_kind_without_a_category_is_a_400(client: Client, settings: Any) -> None:
    response = post(client, settings, valid_body(product="spaceship"))

    assert response.status_code == 400
    assert response.json() == {"product": [PRODUCT_REQUIRED]}
    assert not Lead.objects.exists()


def test_ac4_a_hidden_category_still_takes_a_lead(client: Client, settings: Any) -> None:
    """The content manager may uncheck the box while a visitor fills the form (tech.md, 7)."""
    Category.objects.filter(slug="wardrobes").update(is_published=False)

    assert post(client, settings, valid_body()).status_code == 201
    assert Lead.objects.get().product_label == "Шкафы"


def test_ac2_the_city_is_a_snapshot_of_the_choice(client: Client, settings: Any) -> None:
    assert post(client, settings, valid_body()).status_code == 201

    SiteSettings.objects.filter(id=1).update(service_cities="Вельск")

    assert Lead.objects.get().city == "Вологда"


def test_ac3_a_blank_city_is_a_400(client: Client, settings: Any) -> None:
    response = post(client, settings, valid_body(city=""))

    assert response.status_code == 400
    assert response.json() == {"city": [CITY_REQUIRED]}
    assert not Lead.objects.exists()


def test_ac3_a_blank_city_passes_while_the_admin_lists_none(client: Client, settings: Any) -> None:
    """An empty list takes the field off the form, so the lead arrives without a city."""
    SiteSettings.objects.filter(id=1).update(service_cities="")

    assert post(client, settings, valid_body(city="")).status_code == 201
    assert Lead.objects.get().city == ""


def test_ac4_a_city_off_the_list_still_takes_a_lead(client: Client, settings: Any) -> None:
    """The owner edits the list while a visitor fills the form (tech.md, section 7)."""
    assert post(client, settings, valid_body(city="Архангельск")).status_code == 201
    assert Lead.objects.get().city == "Архангельск"


def test_ac4_a_city_longer_than_the_field_is_a_400(client: Client, settings: Any) -> None:
    response = post(client, settings, valid_body(city="Вологда" * 20))

    assert response.status_code == 400
    assert response.json() == {"city": [CITY_REQUIRED]}
    assert not Lead.objects.exists()


def test_ac10_create_lead_query_count(
    client: Client, settings: Any, django_assert_max_num_queries: MaxQueries
) -> None:
    # One insert, one category lookup for the label and one for the city list (v22); the rest is
    # throttle bookkeeping in the database cache (get, then set inside a savepoint with a cull
    # check).
    with django_assert_max_num_queries(9):
        assert post(client, settings, valid_body()).status_code == 201
