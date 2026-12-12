"""S2-23: the from-price of a direction (tech.md, sections 6 and 7)."""

from collections.abc import Callable
from contextlib import AbstractContextManager
from typing import Any

import pytest
from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import Client
from django.urls import reverse
from drf_spectacular.generators import SchemaGenerator

from apps.content.models import Category, SiteImage
from apps.content.services.images import ingest_image
from apps.content.tests.imagegen import image_bytes, upload
from apps.content.tests.test_category_admin import FORM
from apps.content.tests.test_home_gallery import item

pytestmark = pytest.mark.django_db
MaxQueries = Callable[[int], AbstractContextManager[Any]]

CHANGE = "admin:content_category_change"
KITCHEN_PRICE: dict[str, Any] = {"price_from": 25000, "price_unit": "за погонный метр"}


@pytest.fixture(autouse=True)
def reference_rows() -> None:
    call_command("sync_reference_data")


@pytest.fixture
def owner() -> Client:
    client = Client()
    client.force_login(User.objects.create_superuser("owner", "owner@example.com", "x"))
    return client


def api(settings: Any, path: str) -> dict[str, Any]:
    response = Client().get(path, headers={"X-Internal-Token": settings.INTERNAL_API_TOKEN})
    assert response.status_code == 200
    data: dict[str, Any] = response.json()
    return data


def summary(settings: Any, slug: str) -> dict[str, Any]:
    categories = api(settings, "/api/v1/home/")["categories"]
    entry: dict[str, Any] = next(c for c in categories if c["slug"] == slug)
    return entry


def edit(owner: Client, category: Category, **fields: str) -> int:
    """Posts the admin change form of an existing category; the slug is read-only there."""
    data = {key: value for key, value in FORM.items() if key != "slug"}
    data.update(title=category.title, position=str(category.position), **fields)
    return owner.post(reverse(CHANGE, args=[category.pk]), data).status_code


def test_ac1_home_and_category_page_serve_the_price(settings: Any) -> None:
    Category.objects.filter(slug="kitchens").update(**KITCHEN_PRICE)

    for data in (summary(settings, "kitchens"), api(settings, "/api/v1/categories/kitchens/")):
        assert data["price_from"] == 25000
        assert data["price_unit"] == "за погонный метр"


def test_ac1_admin_shows_both_price_fields(owner: Client) -> None:
    kitchens = Category.objects.get(slug="kitchens")
    page = owner.get(reverse(CHANGE, args=[kitchens.pk])).content.decode()
    assert "Цена от, ₽" in page
    assert "Единица цены" in page


def test_ac1_an_admin_edit_reaches_the_api_without_a_deploy(owner: Client, settings: Any) -> None:
    kitchens = Category.objects.get(slug="kitchens")

    status = edit(owner, kitchens, price_from="25000", price_unit="за погонный метр")

    assert status == 302
    entry = summary(settings, "kitchens")
    assert (entry["price_from"], entry["price_unit"]) == (25000, "за погонный метр")


@pytest.mark.parametrize("price", ["0", "-1"])
def test_ac1_admin_refuses_a_price_below_one(owner: Client, price: str) -> None:
    kitchens = Category.objects.get(slug="kitchens")

    status = edit(owner, kitchens, price_from=price)

    assert status == 200  # the form comes back with the error
    kitchens.refresh_from_db()
    assert kitchens.price_from is None


def test_ac5_an_empty_price_travels_as_null(settings: Any) -> None:
    Category.objects.filter(slug="office").update(price_from=None, price_unit="за изделие")

    for data in (summary(settings, "office"), api(settings, "/api/v1/categories/office/")):
        assert data["price_from"] is None
        # The unit travels as is: the front drops it when there is no number.
        assert data["price_unit"] == "за изделие"


def test_ac6_prices_add_no_queries(
    settings: Any, django_assert_max_num_queries: MaxQueries
) -> None:
    Category.objects.update(price_from=15000, price_unit="за изделие")
    for image in [*SiteImage.objects.all(), *Category.objects.all()]:
        ingest_image(image, upload(image_bytes(900, 800)))
        image.save()
    item(Category.objects.get(slug="kitchens"), 1, is_featured=True)

    with django_assert_max_num_queries(4):
        api(settings, "/api/v1/home/")
    with django_assert_max_num_queries(3):
        api(settings, "/api/v1/categories/kitchens/")


def test_ac7_seed_prices_every_demo_category_but_other() -> None:
    call_command("seed_demo")
    prices = dict(Category.objects.values_list("slug", "price_from"))
    assert prices.pop("other") is None
    assert all(price is not None and price >= 1 for price in prices.values())
    assert Category.objects.get(slug="kitchens").price_unit == "за погонный метр"

    call_command("seed_demo")

    again = dict(Category.objects.exclude(slug="other").values_list("slug", "price_from"))
    assert again == prices


def test_ac7_seed_keeps_a_price_set_in_the_admin() -> None:
    call_command("seed_demo")
    Category.objects.filter(slug="kitchens").update(price_from=31000, price_unit="за метр")

    call_command("seed_demo")

    kitchens = Category.objects.get(slug="kitchens")
    assert (kitchens.price_from, kitchens.price_unit) == (31000, "за метр")


def test_ac8_the_schema_declares_both_price_keys() -> None:
    schema: dict[str, Any] = SchemaGenerator().get_schema(request=None, public=True)
    schemas = schema["components"]["schemas"]
    for component in ("CategorySummary", "CategoryDetail"):
        properties = schemas[component]["properties"]
        assert properties["price_from"]["type"] == "integer"
        assert properties["price_from"]["nullable"] is True
        assert properties["price_unit"]["type"] == "string"
        assert {"price_from", "price_unit"} <= set(schemas[component]["required"])
