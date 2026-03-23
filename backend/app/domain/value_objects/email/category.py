from app.domain.value_objects.email.non_productive_category import NonProductiveCategory
from app.domain.value_objects.email.productive_category import ProductiveCategory

EmailCategory = ProductiveCategory | NonProductiveCategory

EMAIL_CATEGORY_VALUES = {
    *(category.value for category in ProductiveCategory),
    *(category.value for category in NonProductiveCategory),
}


def parse_email_category(value: str) -> EmailCategory:
    try:
        return ProductiveCategory(value)
    except ValueError:
        return NonProductiveCategory(value)
