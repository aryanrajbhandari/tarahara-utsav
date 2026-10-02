import asyncio
import os
import secrets
from app.database.connection import connect_db
from app.models import User
from app.auth.jwt import hash_password

async def main():
    print("Connecting to database...")
    await connect_db()
    
    admin_email = os.getenv("ADMIN_EMAIL", "admin@taraharautsav.com")
    admin_pass = os.getenv("ADMIN_SEED_PASSWORD")
    is_generated = False
    if not admin_pass:
        admin_pass = secrets.token_urlsafe(16)
        is_generated = True

    user = await User.find_one(User.email == admin_email)
    
    if not user:
        print(f"Admin user {admin_email} not found. Creating a new one...")
        from app.models.user import UserRole
        user = User(
            email=admin_email,
            hashed_password=hash_password(admin_pass),
            first_name="Platform",
            last_name="Admin",
            role=UserRole.admin,
            is_active=True,
            is_verified=True,
        )
        await user.insert()
        print("Admin user created successfully!")
    else:
        print(f"Found admin user. Resetting password...")
        user.hashed_password = hash_password(admin_pass)
        # Ensure user is active and verified
        user.is_active = True
        user.is_verified = True
        await user.save()
        print("Admin password reset successfully!")

    if is_generated:
        print(f"\n[SECURITY NOTICE] Generated temporary password for {admin_email}: {admin_pass}")
        print("Please record this password or set ADMIN_SEED_PASSWORD in your environment.\n")

if __name__ == "__main__":
    asyncio.run(main())
