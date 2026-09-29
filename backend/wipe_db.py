import asyncio, os
from motor.motor_asyncio import AsyncIOMotorClient

async def wipe():
    client = AsyncIOMotorClient(os.environ.get("MONGO_URL"))
    db = client[os.environ.get("DB_NAME", "sponsorme")]

    drop_all = [
        "transactions", "submissions", "campaigns", "deposits", "withdrawals",
        "posts", "comments", "notifications", "referral_bonuses",
        "support_chats", "wallets", "brand_wallets"
    ]
    for col in drop_all:
        r = await db[col].delete_many({})
        print(f"  {col}: {r.deleted_count} deleted")

    r = await db.users.delete_many({"role": {"$ne": "admin"}})
    print(f"  users (non-admin): {r.deleted_count} deleted")
    for col in ["influencer_profiles", "brand_profiles"]:
        r = await db[col].delete_many({})
        print(f"  {col}: {r.deleted_count} deleted")

    await db.admin_wallet.update_one(
        {"wallet_id": "admin_wallet"},
        {"$set": {"balance": 0, "total_from_brands": 0, "total_from_influencers": 0}},
        upsert=True
    )
    print("  admin_wallet: reset to 0")

    admin = await db.users.find_one({"role": "admin"}, {"_id": 0, "email": 1})
    print(f"  Admin preserved: {admin['email']}")

    print("\n  Final state:")
    for col in sorted(await db.list_collection_names()):
        count = await db[col].count_documents({})
        print(f"    {col}: {count} docs")

asyncio.run(wipe())
