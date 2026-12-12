"""Read side of content: plain dicts shaped as the section 7 DTOs."""

from typing import Any

from apps.content.models import Category, GalleryItem, SiteImage, SiteSettings
from apps.content.services.images import to_image_asset
from apps.core.enums import SiteImageSlot
from apps.core.phone import format_phone_display


def get_site_settings() -> dict[str, Any]:
    row = (
        SiteSettings.objects.prefetch_related("social_links").filter(id=1).first() or SiteSettings()
    )
    links = row.social_links.all() if row.pk else []
    return {
        "phone": row.phone,
        "phone_display": format_phone_display(row.phone),
        "max_phone": row.max_phone,
        "max_phone_display": format_phone_display(row.max_phone),
        "vk_url": row.vk_url,
        "email": row.email,
        "city": row.city,
        "address": row.address,
        "work_hours": row.work_hours,
        "map_url": row.map_url,
        "social_links": [{"label": link.label, "url": link.url} for link in links],
        "service_cities": parse_cities(row.service_cities),
        "product_options": product_options(),
    }


def parse_cities(raw: str) -> list[str]:
    """Cities of the admin field: order kept, blanks and repeats dropped (tech.md, 7, v21).

    A newline is the only separator: a name like "Вельск, Архангельская область" holds a comma.
    """
    unique: dict[str, None] = {}
    for line in raw.splitlines():
        city = line.strip()
        if city:
            unique.setdefault(city, None)
    return list(unique)


def service_cities() -> list[str]:
    """Cities of work from the admin: the city list of the lead form (tech.md, 7, v22)."""
    raw = SiteSettings.objects.filter(id=1).values_list("service_cities", flat=True).first()
    return parse_cities(raw or "")


def product_options() -> list[dict[str, str]]:
    """Kind list of the lead form: published categories by position (tech.md, 7, v15)."""
    rows = Category.objects.filter(is_published=True).values_list("slug", "title")
    return [{"value": slug, "label": title} for slug, title in rows]


def category_label(slug: str) -> str | None:
    """Title of an existing category, published or hidden. None means there is no such kind."""
    return Category.objects.filter(slug=slug).values_list("title", flat=True).first()


FEATURED_LIMIT = 12


def get_home_content() -> dict[str, Any]:
    return {"slots": _slots(), "categories": _categories(), "featured": _featured()}


def _category_summary(category: Category) -> dict[str, Any]:
    return {
        "slug": category.slug,
        "title": category.title,
        "short_description": category.short_description,
        "cover": to_image_asset(category, category.title),
        "updated_at": category.updated_at,
        "price_from": category.price_from,
        "price_unit": category.price_unit,
    }


def _categories() -> list[dict[str, Any]]:
    return [_category_summary(c) for c in Category.objects.filter(is_published=True)]


def _slots() -> dict[str, dict[str, Any] | None]:
    images = {image.slot: image for image in SiteImage.objects.all()}
    return {
        slot: to_image_asset(images[slot], f"Фабрика Уюта: {label}") if slot in images else None
        for slot, label in SiteImageSlot.choices
    }


def get_category_detail(slug: str) -> dict[str, Any] | None:
    """A published category with its published works; None means 404."""
    category = Category.objects.filter(slug=slug, is_published=True).first()
    if category is None:
        return None
    works = (
        gallery_item(work, category) for work in category.gallery_items.filter(is_published=True)
    )
    return {
        **_category_summary(category),
        "description": category.description,
        "seo_title": category.seo_title or category.title,
        "seo_description": category.seo_description or category.short_description,
        "gallery": [work for work in works if work is not None],
    }


def gallery_item(item: GalleryItem, category: Category) -> dict[str, Any] | None:
    image = to_image_asset(item, item.title or category.title)
    if image is None:
        return None
    return {
        "id": item.pk,
        "category": category.slug,
        "category_title": category.title,
        "title": item.title,
        "caption": item.caption,
        "image": image,
    }


def _featured() -> list[dict[str, Any]]:
    items = GalleryItem.objects.filter(is_featured=True, is_published=True).select_related(
        "category"
    )[:FEATURED_LIMIT]
    entries = (gallery_item(item, item.category) for item in items)
    return [entry for entry in entries if entry is not None]
