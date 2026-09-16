import random
from typing import Type
from beanie import Document

async def generate_unique_sku(prefix: str, model_class: Type[Document]) -> str:
    """
    Generates a unique SKU of the format PREFIX-XXXXXX where X is a digit.
    Validates uniqueness in the MongoDB database using the given Beanie Document class.
    """
    prefix = prefix.upper().strip()
    while True:
        # Generate a 6-digit random number
        digits = "".join(str(random.randint(0, 9)) for _ in range(6))
        sku = f"{prefix}-{digits}"
        
        # Query Beanie model to check for existence
        existing = await model_class.find_one({"sku": sku})
        if not existing:
            return sku
