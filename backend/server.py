from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, BackgroundTasks, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import base64
import httpx
import json as json_module
from pywebpush import webpush, WebPushException

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET_KEY', 'default_secret_key')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 168  # 7 days

# VAPID Configuration for Web Push
VAPID_PRIVATE_KEY = os.environ.get('VAPID_PRIVATE_KEY', '')
VAPID_PUBLIC_KEY = os.environ.get('VAPID_PUBLIC_KEY', '')
VAPID_CLAIMS_EMAIL = os.environ.get('VAPID_CLAIMS_EMAIL', 'admin@sponsorme.com')

# Create the main app
app = FastAPI(title="SponsorMe API")

# ======================== OBJECT STORAGE ========================
import requests as sync_requests

STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "sponsorme"
_storage_key = None

def init_storage(force: bool = False):
    global _storage_key
    if _storage_key and not force:
        return _storage_key
    resp = sync_requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key

def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = sync_requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120
    )
    if resp.status_code == 404:
        key = init_storage(force=True)
        resp = sync_requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type},
            data=data, timeout=120
        )
    resp.raise_for_status()
    return resp.json()

def get_object(path: str):
    key = init_storage()
    resp = sync_requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60
    )
    if resp.status_code == 404:
        key = init_storage(force=True)
        resp = sync_requests.get(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key}, timeout=60
        )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

# Serve uploaded files (under /api/uploads for ingress compatibility — legacy fallback)
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
app.mount("/api/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ======================== ROOT ROUTE ========================

@api_router.get("/")
async def root():
    return {"message": "SponsorMe API", "version": "1.0.0"}

# ======================== MODELS ========================

class UserBase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    email: EmailStr
    name: str
    role: Literal["influencer", "brand", "admin"] = "influencer"

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: Literal["influencer", "brand"] = "influencer"
    referral_code: Optional[str] = None
    security_question: Optional[str] = None
    security_answer: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    role: str
    picture: Optional[str] = None
    referral_code: Optional[str] = None  # This user's referral code
    referred_by: Optional[str] = None  # user_id of referrer
    created_at: datetime

class InfluencerProfile(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    profile_picture: Optional[str] = None
    display_name: Optional[str] = None
    facebook_url: Optional[str] = None
    instagram_url: Optional[str] = None
    tiktok_url: Optional[str] = None
    youtube_url: Optional[str] = None
    verification_status: Literal["pending", "verified", "rejected"] = "pending"
    verified_platforms: List[str] = []
    follower_tier: Optional[Literal["1k+", "5k+", "10k+", "50k+", "100k+"]] = None
    bio: Optional[str] = None

class InfluencerProfileUpdate(BaseModel):
    profile_picture: Optional[str] = None
    display_name: Optional[str] = None
    facebook_url: Optional[str] = None
    instagram_url: Optional[str] = None
    tiktok_url: Optional[str] = None
    youtube_url: Optional[str] = None
    bio: Optional[str] = None
    categories: Optional[List[str]] = None

class BrandProfile(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    profile_picture: Optional[str] = None
    company_name: str
    brand_tagline: Optional[str] = None
    website: Optional[str] = None
    logo_url: Optional[str] = None
    description: Optional[str] = None

class BrandProfileUpdate(BaseModel):
    profile_picture: Optional[str] = None
    company_name: Optional[str] = None
    brand_tagline: Optional[str] = None
    website: Optional[str] = None
    logo_url: Optional[str] = None
    description: Optional[str] = None

class CampaignCreate(BaseModel):
    title: str
    description: str
    brand_logo_url: Optional[str] = None
    target_link: Optional[str] = None
    campaign_image_url: Optional[str] = None
    platforms: List[Literal["facebook", "instagram", "tiktok", "youtube"]]
    min_follower_tier: Literal["1k+", "5k+", "10k+", "50k+", "100k+"]
    payment_model: Literal["fixed", "commission"]
    fixed_pay_amount: Optional[float] = None
    commission_percentage: Optional[float] = None
    total_budget: float
    slots_available: int
    deadline: Optional[datetime] = None
    requirements: Optional[str] = None

class Campaign(BaseModel):
    model_config = ConfigDict(extra="ignore")
    campaign_id: str
    brand_id: str
    brand_name: str
    title: str
    description: str
    brand_logo_url: Optional[str] = None
    platforms: List[str]
    min_follower_tier: str
    payment_model: str
    fixed_pay_amount: Optional[float] = None
    commission_percentage: Optional[float] = None
    total_budget: float
    remaining_budget: float
    slots_available: int
    slots_filled: int = 0
    deadline: Optional[datetime] = None
    requirements: Optional[str] = None
    status: Literal["active", "paused", "completed"] = "active"
    created_at: datetime

class TaskSubmission(BaseModel):
    model_config = ConfigDict(extra="ignore")
    submission_id: str
    campaign_id: str
    influencer_id: str
    influencer_name: str
    screenshot_base64: Optional[str] = None
    tracking_link: Optional[str] = None
    clicks: int = 0
    conversions: int = 0
    ai_verification_status: Literal["pending", "approved", "rejected"] = "pending"
    ai_verification_result: Optional[dict] = None
    amount_earned: float = 0
    status: Literal["pending", "approved", "rejected"] = "pending"
    submitted_at: datetime

class TaskSubmissionCreate(BaseModel):
    campaign_id: str
    screenshot_base64: Optional[str] = None
    screenshot_url: Optional[str] = None

class Wallet(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    balance: float = 0
    total_earned: float = 0
    total_withdrawn: float = 0
    pending_withdrawal: float = 0
    referral_earnings: float = 0  # Earnings from referrals

class BrandWallet(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    balance: float = 0
    total_deposited: float = 0
    total_spent: float = 0
    locked_in_campaigns: float = 0

class AdminWallet(BaseModel):
    model_config = ConfigDict(extra="ignore")
    wallet_id: str = "admin_wallet"
    balance: float = 0
    total_from_brands: float = 0  # Fees from campaign creation
    total_from_influencers: float = 0  # Fees from influencer earnings

class ReferralBonus(BaseModel):
    model_config = ConfigDict(extra="ignore")
    bonus_id: str
    referrer_id: str  # Who gets the bonus
    referred_id: str  # Who was referred
    bonus_type: Literal["brand_campaign", "influencer_earning"]
    source_amount: float  # Original amount that triggered bonus
    bonus_percentage: float  # 1% or 2%
    bonus_amount: float
    created_at: datetime

class DepositRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    deposit_id: str
    user_id: str
    user_name: str
    amount: float
    payment_method: Literal["bkash", "nagad", "rocket"]
    transaction_id: str  # User provides their transaction ID
    status: Literal["pending", "approved", "rejected"] = "pending"
    requested_at: datetime
    processed_at: Optional[datetime] = None

class DepositCreate(BaseModel):
    amount: float
    payment_method: str
    transaction_id: str
    screenshot_url: Optional[str] = None

class WithdrawalRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    withdrawal_id: str
    user_id: str
    user_name: str
    amount: float
    payment_method: Literal["bkash", "nagad", "rocket"]
    payment_number: str
    status: Literal["pending", "paid", "rejected"] = "pending"
    requested_at: datetime
    processed_at: Optional[datetime] = None

class WithdrawalCreate(BaseModel):
    amount: float
    payment_method: Literal["bkash", "nagad", "rocket"]
    payment_number: str

class Notification(BaseModel):
    model_config = ConfigDict(extra="ignore")
    notification_id: str
    user_id: str
    title: str
    message: str
    type: Literal["task_match", "submission_status", "payout", "general", "deposit"]
    is_read: bool = False
    created_at: datetime

class PlatformSettings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    settings_id: str = "global_settings"
    influencer_fee_percentage: float = 10.0  # Fee deducted from influencer earnings
    brand_fee_percentage: float = 10.0  # Fee charged to brand on campaign creation
    bkash_number: str = "01XXXXXXXXX"
    nagad_number: str = "01XXXXXXXXX"
    rocket_number: str = "01XXXXXXXXX"
    updated_at: datetime

class VerificationAction(BaseModel):
    influencer_id: str
    action: Literal["approve_1k", "approve_5k", "approve_10k", "approve_50k", "approve_100k", "reject"]
    platforms: Optional[List[str]] = None

class BrandApprovalAction(BaseModel):
    brand_id: str
    action: Literal["approve", "reject"]

class AdminBroadcast(BaseModel):
    title: str
    body: str
    target: Literal["all", "influencers", "brands", "individual"]
    target_user_id: Optional[str] = None

class UserAccountAction(BaseModel):
    user_id: str
    action: Literal["suspend", "unsuspend", "delete"]
    reason: Optional[str] = None

class PushSubscription(BaseModel):
    endpoint: str
    keys: dict

class PaymentMethodCreate(BaseModel):
    name: str
    account_number: str
    account_type: Literal["personal", "agent", "merchant"]
    logo_url: Optional[str] = None
    is_active: bool = True

class PaymentMethodUpdate(BaseModel):
    name: Optional[str] = None
    account_number: Optional[str] = None
    account_type: Optional[Literal["personal", "agent", "merchant"]] = None
    logo_url: Optional[str] = None
    is_active: Optional[bool] = None

class SupportConfigUpdate(BaseModel):
    whatsapp_number: Optional[str] = None
    live_chat_enabled: Optional[bool] = None

class ChatMessage(BaseModel):
    message: str

# ======================== AUTH HELPERS ========================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    if not hashed or not hashed.startswith("$2"):
        return False
    try:
        return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))
    except (ValueError, Exception):
        return False

def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    # Check cookie first, then header
    token = request.cookies.get("session_token")
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]
    
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        # Try JWT first
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        # Try session token (Google OAuth)
        session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
        if session:
            expires_at = session.get("expires_at")
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at < datetime.now(timezone.utc):
                raise HTTPException(status_code=401, detail="Session expired")
            user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
            if user:
                return user
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        # Try session token
        session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
        if session:
            expires_at = session.get("expires_at")
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at < datetime.now(timezone.utc):
                raise HTTPException(status_code=401, detail="Session expired")
            user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
            if user:
                return user
        raise HTTPException(status_code=401, detail="Invalid token")

async def require_role(request: Request, roles: List[str]) -> dict:
    user = await get_current_user(request)
    if user["role"] not in roles:
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    return user

# ======================== AUTH ROUTES ========================

@api_router.post("/auth/register")
async def register(data: UserCreate):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    referral_code = f"REF{uuid.uuid4().hex[:8].upper()}"
    hashed_pw = hash_password(data.password)
    
    # Check if referral code is valid
    referred_by = None
    if data.referral_code:
        referrer = await db.users.find_one({"referral_code": data.referral_code}, {"_id": 0})
        if referrer:
            referred_by = referrer["user_id"]
    
    # Generate username from name
    username = data.name.lower().replace(" ", "_")
    existing_username = await db.users.find_one({"username": username})
    if existing_username:
        username = f"{username}_{uuid.uuid4().hex[:4]}"
    
    user_doc = {
        "user_id": user_id,
        "email": data.email,
        "name": data.name,
        "username": username,
        "role": data.role,
        "password_hash": hashed_pw,
        "picture": None,
        "referral_code": referral_code,
        "referred_by": referred_by,
        "security_question": data.security_question,
        "security_answer": hash_password(data.security_answer.lower().strip()) if data.security_answer else None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    # Create profile based on role
    if data.role == "influencer":
        profile = {
            "user_id": user_id,
            "verification_status": "pending",
            "verified_platforms": [],
            "follower_tier": None
        }
        await db.influencer_profiles.insert_one(profile)
    elif data.role == "brand":
        profile = {
            "user_id": user_id,
            "company_name": data.name,
            "brand_status": "pending"
        }
        await db.brand_profiles.insert_one(profile)
        # Create brand wallet
        brand_wallet = {"user_id": user_id, "balance": 0, "total_deposited": 0, "total_spent": 0, "locked_in_campaigns": 0}
        await db.brand_wallets.insert_one(brand_wallet)
    
    # Create influencer wallet (for all users)
    wallet = {"user_id": user_id, "balance": 0, "total_earned": 0, "total_withdrawn": 0, "pending_withdrawal": 0, "referral_earnings": 0}
    await db.wallets.insert_one(wallet)
    
    token = create_token(user_id, data.role)
    return {"token": token, "user": {"user_id": user_id, "email": data.email, "name": data.name, "role": data.role, "referral_code": referral_code, "username": username}}

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if user.get("account_status") == "suspended":
        raise HTTPException(status_code=403, detail="Your account has been suspended. Contact admin.")
    
    # Auto-generate username if missing
    username = user.get("username")
    if not username:
        import re
        base = re.sub(r'[^a-z0-9_]', '', user["name"].lower().replace(" ", "_")) or "user"
        existing = await db.users.find_one({"username": base})
        username = base if not existing else f"{base}_{uuid.uuid4().hex[:4]}"
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"username": username}})
    
    token = create_token(user["user_id"], user["role"])
    return {
        "token": token,
        "user": {
            "user_id": user["user_id"],
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
            "picture": user.get("picture"),
            "username": username
        }
    }

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    username = user.get("username")
    if not username:
        import re
        base = re.sub(r'[^a-z0-9_]', '', user["name"].lower().replace(" ", "_")) or "user"
        existing = await db.users.find_one({"username": base})
        username = base if not existing else f"{base}_{uuid.uuid4().hex[:4]}"
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"username": username}})
    return {
        "user_id": user["user_id"],
        "email": user["email"],
        "name": user["name"],
        "role": user["role"],
        "picture": user.get("picture"),
        "username": username
    }

@api_router.post("/auth/session")
async def process_session(request: Request):
    """Process Google OAuth session_id from Emergent Auth"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    # Call Emergent Auth to get session data
    async with httpx.AsyncClient() as client_http:
        try:
            response = await client_http.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            if response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            auth_data = response.json()
        except Exception as e:
            logger.error(f"Auth error: {e}")
            raise HTTPException(status_code=500, detail="Authentication failed")
    
    email = auth_data["email"]
    name = auth_data.get("name", email.split("@")[0])
    picture = auth_data.get("picture")
    session_token = auth_data["session_token"]
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        role = existing_user["role"]
        # Update picture if changed
        if picture and picture != existing_user.get("picture"):
            await db.users.update_one({"user_id": user_id}, {"$set": {"picture": picture}})
    else:
        # Create new user as influencer by default
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        role = "influencer"
        user_doc = {
            "user_id": user_id,
            "email": email,
            "name": name,
            "role": role,
            "picture": picture,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user_doc)
        
        # Create influencer profile
        profile = {
            "user_id": user_id,
            "verification_status": "pending",
            "verified_platforms": [],
            "follower_tier": None
        }
        await db.influencer_profiles.insert_one(profile)
        
        # Create wallet
        wallet = {"user_id": user_id, "balance": 0, "total_earned": 0, "total_withdrawn": 0, "pending_withdrawal": 0}
        await db.wallets.insert_one(wallet)
    
    # Store session
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.update_one(
        {"user_id": user_id},
        {"$set": {
            "session_token": session_token,
            "expires_at": expires_at.isoformat(),
            "created_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    
    # Generate JWT token for frontend use
    jwt_token = create_token(user_id, role)
    
    response = JSONResponse({
        "user_id": user_id,
        "email": email,
        "name": name,
        "role": role,
        "picture": picture,
        "token": jwt_token
    })
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    return response

@api_router.post("/auth/logout")
async def logout(request: Request):
    user = await get_current_user(request)
    await db.user_sessions.delete_one({"user_id": user["user_id"]})
    response = JSONResponse({"message": "Logged out"})
    response.delete_cookie("session_token", path="/")
    return response

# ======================== INFLUENCER ROUTES ========================

@api_router.get("/influencer/profile")
async def get_influencer_profile(request: Request):
    user = await require_role(request, ["influencer", "admin"])
    profile = await db.influencer_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile

@api_router.put("/influencer/profile")
async def update_influencer_profile(data: InfluencerProfileUpdate, request: Request):
    user = await require_role(request, ["influencer"])
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    # Auto-convert base64 profile picture to file
    if "profile_picture" in update_data and update_data["profile_picture"].startswith("data:"):
        try:
            import base64 as b64mod
            header, b64_data = update_data["profile_picture"].split(",", 1)
            ext = "png" if "png" in header else "jpg"
            raw = b64mod.b64decode(b64_data)
            fname = f"{user['user_id']}_{uuid.uuid4().hex[:8]}.{ext}"
            ct = "image/png" if ext == "png" else "image/jpeg"
            storage_path = f"{APP_NAME}/uploads/{fname}"
            result = put_object(storage_path, raw, ct)
            update_data["profile_picture"] = f"/api/files/{result['path']}"
        except Exception:
            del update_data["profile_picture"]
    if update_data:
        await db.influencer_profiles.update_one({"user_id": user["user_id"]}, {"$set": update_data})
    profile = await db.influencer_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return profile

@api_router.get("/influencer/tasks")
async def get_matching_tasks(request: Request):
    user = await require_role(request, ["influencer"])
    profile = await db.influencer_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    
    if not profile or profile.get("verification_status") != "verified":
        return {"tasks": [], "message": "Complete verification to see tasks"}
    
    tier_order = {"1k+": 1, "5k+": 2, "10k+": 3, "50k+": 4, "100k+": 5}
    user_tier = (profile.get("follower_tier") or "").strip().lower()
    user_tier_val = tier_order.get(user_tier, 0)
    
    # Detect platforms from BOTH verified_platforms AND social URLs
    user_platforms = set(p.lower().strip() for p in (profile.get("verified_platforms") or []) if p)
    url_map = {
        "facebook_url": "facebook",
        "instagram_url": "instagram",
        "youtube_url": "youtube",
        "tiktok_url": "tiktok"
    }
    for field, platform in url_map.items():
        url_val = (profile.get(field) or "").strip()
        if url_val and len(url_val) > 5:
            user_platforms.add(platform)
    
    user_categories = set(c.lower().strip() for c in (profile.get("categories") or []) if c)
    
    campaigns = await db.campaigns.find({"status": "active"}, {"_id": 0}).to_list(200)
    results = []
    
    for c in campaigns:
        if c.get("slots_filled", 0) >= c.get("slots_available", 0):
            continue
        
        score = 0
        max_score = 0
        missing = []
        
        # Tier check (40 points)
        max_score += 40
        campaign_tier = (c.get("min_follower_tier") or "1k+").strip().lower()
        campaign_tier_val = tier_order.get(campaign_tier, 0)
        if user_tier_val >= campaign_tier_val:
            score += 40
        else:
            missing.append(f"Requires {c.get('min_follower_tier', '1k+')} followers; You have {profile.get('follower_tier') or 'none'}")
        
        # Platform check (40 points) — at least ONE overlap is enough
        max_score += 40
        campaign_platforms = set(p.lower().strip() for p in (c.get("platforms") or []) if p)
        platform_overlap = user_platforms & campaign_platforms
        if not campaign_platforms:
            score += 40  # No platform restriction
        elif platform_overlap:
            score += 40  # Has at least one matching platform
            if platform_overlap != campaign_platforms:
                diff = campaign_platforms - user_platforms
                missing.append(f"Also needs: {', '.join(diff)} (optional)")
        else:
            missing.append(f"Requires platforms: {', '.join(campaign_platforms)}; You have: {', '.join(user_platforms) if user_platforms else 'none'}")
        
        # Category check (20 points)
        max_score += 20
        campaign_cats = set(cat.lower().strip() for cat in (c.get("categories") or []) if cat)
        if not campaign_cats:
            score += 20  # No category restriction
        elif user_categories:
            cat_overlap = user_categories & campaign_cats
            if cat_overlap:
                score += int(20 * len(cat_overlap) / len(campaign_cats))
        
        match_pct = int((score / max_score) * 100) if max_score > 0 else 0
        # can_apply: tier must match, platform needs at least one overlap (or no restriction)
        can_apply = user_tier_val >= campaign_tier_val and bool(platform_overlap if campaign_platforms else True)
        
        c["match_score"] = match_pct
        c["match_details"] = missing
        c["can_apply"] = can_apply
        results.append(c)
    
    # Sort: featured first, then by match_score descending
    results.sort(key=lambda x: (x.get("is_featured", False), x["match_score"]), reverse=True)
    return {"tasks": results}

@api_router.get("/influencer/submissions")
async def get_my_submissions(request: Request):
    user = await require_role(request, ["influencer"])
    submissions = await db.submissions.find({"influencer_id": user["user_id"]}, {"_id": 0}).to_list(100)
    return submissions

@api_router.post("/influencer/submit")
async def submit_task(data: TaskSubmissionCreate, request: Request, background_tasks: BackgroundTasks):
    user = await require_role(request, ["influencer"])
    
    # Get campaign
    campaign = await db.campaigns.find_one({"campaign_id": data.campaign_id}, {"_id": 0})
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    if campaign.get("slots_filled", 0) >= campaign.get("slots_available", 0):
        raise HTTPException(status_code=400, detail="Campaign slots are full")
    
    # Check if already submitted
    existing = await db.submissions.find_one({
        "campaign_id": data.campaign_id,
        "influencer_id": user["user_id"]
    })
    if existing:
        raise HTTPException(status_code=400, detail="Already submitted to this campaign")
    
    submission_id = f"sub_{uuid.uuid4().hex[:12]}"
    tracking_link = None
    
    if campaign.get("payment_model") == "commission":
        tracking_link = f"/api/t/{submission_id}"
    
    submission = {
        "submission_id": submission_id,
        "campaign_id": data.campaign_id,
        "influencer_id": user["user_id"],
        "influencer_name": user["name"],
        "screenshot_base64": data.screenshot_base64,
        "screenshot_url": data.screenshot_url,
        "tracking_link": tracking_link,
        "clicks": 0,
        "conversions": 0,
        "ai_verification_status": "pending",
        "ai_verification_result": None,
        "amount_earned": 0,
        "status": "pending",
        "submitted_at": datetime.now(timezone.utc).isoformat()
    }
    await db.submissions.insert_one(submission)
    
    # Increment slots filled
    await db.campaigns.update_one(
        {"campaign_id": data.campaign_id},
        {"$inc": {"slots_filled": 1}}
    )
    
    # Manual admin verification mode — AI verification disabled
    # Notify admin about new submission for review
    admins = await db.users.find({"role": "admin"}, {"_id": 0, "user_id": 1}).to_list(10)
    for admin in admins:
        await create_notification(
            admin["user_id"],
            "New Task Submission",
            f"{user['name']} submitted proof for '{campaign['title']}'. Review in Task Review.",
            "submission"
        )
    
    return {"submission_id": submission_id, "tracking_link": tracking_link, "status": "pending"}

# ======================== BRAND ROUTES ========================

@api_router.get("/brand/directory")
async def get_influencer_directory(
    request: Request,
    category: str = None,
    tier: str = None,
    min_followers: str = None,
    search: str = None,
    sort_by: str = "success_rate",
    page: int = 1,
    limit: int = 20
):
    """Searchable influencer directory for brands"""
    await require_role(request, ["brand", "admin"])
    
    query = {"verification_status": "verified"}
    
    if category:
        query["categories"] = category
    if tier:
        query["follower_tier"] = tier
    
    profiles = await db.influencer_profiles.find(query, {"_id": 0}).to_list(500)
    
    # Enrich with stats
    enriched = []
    for p in profiles:
        uid = p["user_id"]
        user = await db.users.find_one({"user_id": uid}, {"_id": 0, "password_hash": 0, "security_answer": 0})
        
        total_subs = await db.submissions.count_documents({"influencer_id": uid})
        approved_subs = await db.submissions.count_documents({"influencer_id": uid, "status": "approved"})
        success_rate = round((approved_subs / total_subs * 100) if total_subs > 0 else 0)
        
        wallet = await db.wallets.find_one({"user_id": uid}, {"_id": 0})
        total_earned = wallet.get("total_earned", 0) if wallet else 0
        
        # Search filter
        name = p.get("display_name") or user.get("name", "")
        if search and search.lower() not in name.lower():
            continue
        
        # Min followers filter
        tier_order = {"1k+": 1000, "5k+": 5000, "10k+": 10000, "50k+": 50000, "100k+": 100000}
        if min_followers:
            user_count = tier_order.get(p.get("follower_tier"), 0)
            min_count = tier_order.get(min_followers, 0)
            if user_count < min_count:
                continue
        
        enriched.append({
            "user_id": uid,
            "display_name": name,
            "profile_picture": p.get("profile_picture"),
            "bio": p.get("bio", ""),
            "follower_tier": p.get("follower_tier"),
            "tier_color": p.get("tier_color"),
            "tier_label": p.get("tier_label"),
            "verified_platforms": p.get("verified_platforms", []),
            "categories": p.get("categories", []),
            "social_links": {
                "facebook": p.get("facebook_url"),
                "instagram": p.get("instagram_url"),
                "tiktok": p.get("tiktok_url"),
                "youtube": p.get("youtube_url")
            },
            "stats": {
                "total_completed": approved_subs,
                "total_submissions": total_subs,
                "success_rate": success_rate,
                "total_earned": total_earned
            },
            "member_since": user.get("created_at") if user else None
        })
    
    # Sort
    if sort_by == "success_rate":
        enriched.sort(key=lambda x: x["stats"]["success_rate"], reverse=True)
    elif sort_by == "earned":
        enriched.sort(key=lambda x: x["stats"]["total_earned"], reverse=True)
    elif sort_by == "completed":
        enriched.sort(key=lambda x: x["stats"]["total_completed"], reverse=True)
    
    total = len(enriched)
    skip = (page - 1) * limit
    return {
        "influencers": enriched[skip:skip + limit],
        "total": total,
        "page": page,
        "has_more": skip + limit < total
    }

@api_router.post("/brand/invite")
async def invite_influencer_to_campaign(request: Request):
    """Brand invites an influencer to a specific campaign"""
    user = await require_role(request, ["brand"])
    body = await request.json()
    influencer_id = body.get("influencer_id")
    campaign_id = body.get("campaign_id")
    
    campaign = await db.campaigns.find_one({"campaign_id": campaign_id, "brand_id": user["user_id"]}, {"_id": 0})
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    inf_profile = await db.influencer_profiles.find_one({"user_id": influencer_id}, {"_id": 0})
    if not inf_profile:
        raise HTTPException(status_code=404, detail="Influencer not found")
    
    existing = await db.campaign_invites.find_one({"campaign_id": campaign_id, "influencer_id": influencer_id})
    if existing:
        raise HTTPException(status_code=400, detail="Already invited")
    
    invite = {
        "invite_id": f"inv_{uuid.uuid4().hex[:12]}",
        "campaign_id": campaign_id,
        "brand_id": user["user_id"],
        "influencer_id": influencer_id,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.campaign_invites.insert_one(invite)
    
    brand_name = campaign.get("brand_name", "A brand")
    await create_notification(
        influencer_id,
        "Campaign Invitation!",
        f"{brand_name} invited you to campaign: {campaign['title']}",
        "task_match",
        {"invite_id": invite["invite_id"], "campaign_id": campaign_id}
    )
    
    return {"message": "Invitation sent", "invite_id": invite["invite_id"]}

@api_router.get("/influencer/invitations")
async def get_influencer_invitations(request: Request):
    user = await require_role(request, ["influencer"])
    invites = await db.campaign_invites.find(
        {"influencer_id": user["user_id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    
    for inv in invites:
        campaign = await db.campaigns.find_one({"campaign_id": inv["campaign_id"]}, {"_id": 0})
        if campaign:
            brand_profile = await db.brand_profiles.find_one({"user_id": campaign.get("brand_id")}, {"_id": 0})
            inv["campaign"] = {
                "title": campaign.get("title"),
                "description": campaign.get("description"),
                "requirements": campaign.get("requirements"),
                "payment_model": campaign.get("payment_model"),
                "fixed_pay_amount": campaign.get("fixed_pay_amount", 0),
                "commission_percentage": campaign.get("commission_percentage", 0),
                "total_budget": campaign.get("total_budget", 0),
                "deadline": campaign.get("deadline"),
                "platforms": campaign.get("platforms", []),
                "target_link": campaign.get("target_link"),
                "campaign_image_url": campaign.get("campaign_image_url"),
                "brand_name": campaign.get("brand_name", ""),
                "brand_logo": (brand_profile or {}).get("logo_url") or (brand_profile or {}).get("profile_picture"),
            }
    return invites

@api_router.post("/influencer/invitations/{invite_id}/respond")
async def respond_to_invitation(invite_id: str, request: Request):
    user = await require_role(request, ["influencer"])
    body = await request.json()
    action = body.get("action")  # "accept" or "decline"
    decline_reason = body.get("decline_reason", "")
    
    invite = await db.campaign_invites.find_one(
        {"invite_id": invite_id, "influencer_id": user["user_id"]}, {"_id": 0}
    )
    if not invite:
        raise HTTPException(status_code=404, detail="Invitation not found")
    if invite.get("status") != "pending":
        raise HTTPException(status_code=400, detail=f"Invitation already {invite['status']}")
    
    if action == "accept":
        await db.campaign_invites.update_one(
            {"invite_id": invite_id},
            {"$set": {"status": "accepted", "responded_at": datetime.now(timezone.utc).isoformat()}}
        )
        # Notify the brand
        campaign = await db.campaigns.find_one({"campaign_id": invite["campaign_id"]}, {"_id": 0})
        inf_profile = await db.influencer_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
        inf_name = (inf_profile or {}).get("display_name", "An influencer")
        await create_notification(
            invite["brand_id"],
            "Invitation Accepted!",
            f"{inf_name} accepted your invitation for: {(campaign or {}).get('title', 'Campaign')}",
            "submission_status"
        )
        return {"message": "Invitation accepted"}
    
    elif action == "decline":
        await db.campaign_invites.update_one(
            {"invite_id": invite_id},
            {"$set": {
                "status": "declined",
                "decline_reason": decline_reason,
                "responded_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        campaign = await db.campaigns.find_one({"campaign_id": invite["campaign_id"]}, {"_id": 0})
        inf_profile = await db.influencer_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
        inf_name = (inf_profile or {}).get("display_name", "An influencer")
        reason_text = f" Reason: {decline_reason}" if decline_reason else ""
        await create_notification(
            invite["brand_id"],
            "Invitation Declined",
            f"{inf_name} declined your invitation for: {(campaign or {}).get('title', 'Campaign')}.{reason_text}",
            "submission_status"
        )
        return {"message": "Invitation declined"}
    
    raise HTTPException(status_code=400, detail="Action must be 'accept' or 'decline'")

@api_router.get("/brand/campaigns/{campaign_id}/analytics")
async def get_campaign_analytics(campaign_id: str, request: Request):
    """Detailed analytics for a brand campaign"""
    user = await require_role(request, ["brand", "admin"])
    
    query = {"campaign_id": campaign_id}
    if user["role"] == "brand":
        query["brand_id"] = user["user_id"]
    
    campaign = await db.campaigns.find_one(query, {"_id": 0})
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    submissions = await db.submissions.find({"campaign_id": campaign_id}, {"_id": 0}).to_list(500)
    
    total_subs = len(submissions)
    approved = [s for s in submissions if s.get("status") == "approved"]
    rejected = [s for s in submissions if s.get("status") == "rejected"]
    pending = [s for s in submissions if s.get("status") == "pending"]
    
    ai_approved = [s for s in submissions if s.get("ai_verification_status") == "approved"]
    ai_rejected = [s for s in submissions if s.get("ai_verification_status") == "rejected"]
    ai_pending = [s for s in submissions if s.get("ai_verification_status") == "pending"]
    
    total_paid = sum(s.get("amount_earned", 0) for s in approved)
    total_clicks = sum(s.get("clicks", 0) for s in submissions)
    
    budget_spent = campaign.get("total_budget", 0) - campaign.get("remaining_budget", 0)
    
    submission_details = []
    for s in submissions:
        submission_details.append({
            "submission_id": s["submission_id"],
            "influencer_id": s["influencer_id"],
            "influencer_name": s.get("influencer_name"),
            "status": s.get("status"),
            "ai_status": s.get("ai_verification_status"),
            "ai_result": s.get("ai_verification_result"),
            "amount_earned": s.get("amount_earned", 0),
            "screenshot_url": s.get("screenshot_url"),
            "tracking_link": s.get("tracking_link"),
            "clicks": s.get("clicks", 0),
            "submitted_at": s.get("submitted_at")
        })
    
    return {
        "campaign": {
            "campaign_id": campaign["campaign_id"],
            "title": campaign["title"],
            "status": campaign.get("status"),
            "total_budget": campaign.get("total_budget", 0),
            "remaining_budget": campaign.get("remaining_budget", 0),
            "budget_spent": budget_spent,
            "slots_available": campaign.get("slots_available", 0),
            "slots_filled": campaign.get("slots_filled", 0),
            "created_at": campaign.get("created_at"),
            "deadline": campaign.get("deadline")
        },
        "summary": {
            "total_submissions": total_subs,
            "approved": len(approved),
            "rejected": len(rejected),
            "pending": len(pending),
            "ai_approved": len(ai_approved),
            "ai_rejected": len(ai_rejected),
            "ai_pending": len(ai_pending),
            "total_paid": total_paid,
            "total_clicks": total_clicks,
            "budget_utilization": round((budget_spent / campaign.get("total_budget", 1)) * 100, 1)
        },
        "submissions": submission_details
    }

# ======================== PUBLIC PORTFOLIO ========================

@api_router.get("/u/{username}")
async def get_public_portfolio(username: str):
    """Public portfolio page by username"""
    # Try exact username match
    user = await db.users.find_one({"username": username}, {"_id": 0, "password_hash": 0, "security_answer": 0})
    
    # Fallback: try case-insensitive username
    if not user:
        user = await db.users.find_one({"username": {"$regex": f"^{username}$", "$options": "i"}}, {"_id": 0, "password_hash": 0, "security_answer": 0})
    
    # Fallback: try display_name match from influencer_profiles
    if not user:
        inf_profile = await db.influencer_profiles.find_one({"display_name": {"$regex": f"^{username}$", "$options": "i"}}, {"_id": 0})
        if inf_profile:
            user = await db.users.find_one({"user_id": inf_profile["user_id"]}, {"_id": 0, "password_hash": 0, "security_answer": 0})
    
    if not user:
        raise HTTPException(status_code=404, detail="Profile not found")
    
    uid = user["user_id"]
    
    if user["role"] == "influencer":
        profile = await db.influencer_profiles.find_one({"user_id": uid}, {"_id": 0})
        total_subs = await db.submissions.count_documents({"influencer_id": uid})
        approved_subs = await db.submissions.count_documents({"influencer_id": uid, "status": "approved"})
        success_rate = round((approved_subs / total_subs * 100) if total_subs > 0 else 0)
        
        wallet = await db.wallets.find_one({"user_id": uid}, {"_id": 0})
        
        completed_campaigns = await db.submissions.find({"influencer_id": uid, "status": "approved"}, {"_id": 0}).to_list(100)
        campaign_ids = list(set(s["campaign_id"] for s in completed_campaigns))
        campaigns = await db.campaigns.find({"campaign_id": {"$in": campaign_ids}}, {"_id": 0}).to_list(100)
        
        return {
            "type": "influencer",
            "user_id": uid,
            "name": profile.get("display_name") or user.get("name"),
            "username": user.get("username", username),
            "profile_picture": profile.get("profile_picture") if profile else None,
            "bio": profile.get("bio", "") if profile else "",
            "follower_tier": profile.get("follower_tier") if profile else None,
            "verified_platforms": profile.get("verified_platforms", []) if profile else [],
            "categories": profile.get("categories", []) if profile else [],
            "verification_status": profile.get("verification_status") if profile else "pending",
            "social_links": {
                "facebook": profile.get("facebook_url"),
                "instagram": profile.get("instagram_url"),
                "tiktok": profile.get("tiktok_url"),
                "youtube": profile.get("youtube_url")
            } if profile else {},
            "stats": {
                "total_completed": approved_subs,
                "total_submissions": total_subs,
                "success_rate": success_rate,
                "total_earned": wallet.get("total_earned", 0) if wallet else 0,
                "campaigns_worked": len(campaign_ids)
            },
            "completed_campaigns": [{
                "title": c.get("title"),
                "brand_name": c.get("brand_name"),
                "platform": c.get("platforms", []),
            } for c in campaigns[:10]],
            "member_since": user.get("created_at")
        }
    elif user["role"] == "brand":
        profile = await db.brand_profiles.find_one({"user_id": uid}, {"_id": 0})
        total_campaigns = await db.campaigns.count_documents({"brand_id": uid})
        active_campaigns = await db.campaigns.count_documents({"brand_id": uid, "status": "active"})
        
        return {
            "type": "brand",
            "user_id": uid,
            "name": profile.get("company_name") or user.get("name"),
            "username": user.get("username", username),
            "profile_picture": profile.get("profile_picture") if profile else None,
            "description": profile.get("description", "") if profile else "",
            "website": profile.get("website") if profile else None,
            "logo_url": profile.get("logo_url") if profile else None,
            "stats": {
                "total_campaigns": total_campaigns,
                "active_campaigns": active_campaigns
            },
            "member_since": user.get("created_at")
        }
    
    raise HTTPException(status_code=404, detail="Profile not found")

@api_router.get("/brand/profile")
async def get_brand_profile(request: Request):
    user = await require_role(request, ["brand", "admin"])
    profile = await db.brand_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile

@api_router.put("/brand/profile")
async def update_brand_profile(data: BrandProfileUpdate, request: Request):
    user = await require_role(request, ["brand"])
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    # Auto-convert base64 images to files
    for field in ["profile_picture", "logo_url"]:
        if field in update_data and update_data[field].startswith("data:"):
            try:
                import base64 as b64mod
                header, b64_data = update_data[field].split(",", 1)
                ext = "png" if "png" in header else "jpg"
                raw = b64mod.b64decode(b64_data)
                fname = f"{user['user_id']}_{uuid.uuid4().hex[:8]}.{ext}"
                ct = "image/png" if ext == "png" else "image/jpeg"
                storage_path = f"{APP_NAME}/uploads/{fname}"
                result = put_object(storage_path, raw, ct)
                update_data[field] = f"/api/files/{result['path']}"
            except Exception:
                del update_data[field]
    if update_data:
        await db.brand_profiles.update_one({"user_id": user["user_id"]}, {"$set": update_data})
    profile = await db.brand_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return profile

@api_router.post("/brand/campaigns")
async def create_campaign(data: CampaignCreate, request: Request):
    user = await require_role(request, ["brand"])
    brand_profile = await db.brand_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    
    # Get platform settings for brand fee
    settings = await db.platform_settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    brand_fee = settings.get("brand_fee_percentage", 10) if settings else 10
    
    # Calculate total required (campaign budget + admin fee)
    admin_fee_amount = data.total_budget * (brand_fee / 100)
    total_required = data.total_budget + admin_fee_amount
    
    # Check brand wallet balance
    brand_wallet = await db.brand_wallets.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not brand_wallet:
        brand_wallet = {"user_id": user["user_id"], "balance": 0, "total_deposited": 0, "total_spent": 0, "locked_in_campaigns": 0}
        await db.brand_wallets.insert_one(brand_wallet)
    
    if brand_wallet.get("balance", 0) < total_required:
        raise HTTPException(
            status_code=400, 
            detail=f"Insufficient balance. Required: {total_required:.2f} (Budget: {data.total_budget:.2f} + {brand_fee}% Fee: {admin_fee_amount:.2f}). Your balance: {brand_wallet.get('balance', 0):.2f}"
        )
    
    campaign_id = f"camp_{uuid.uuid4().hex[:12]}"
    campaign = {
        "campaign_id": campaign_id,
        "brand_id": user["user_id"],
        "brand_name": brand_profile.get("company_name", user["name"]) if brand_profile else user["name"],
        "title": data.title,
        "description": data.description,
        "brand_logo_url": brand_profile.get("logo_url") if brand_profile else data.brand_logo_url,
        "target_link": data.target_link,
        "campaign_image_url": data.campaign_image_url,
        "platforms": data.platforms,
        "min_follower_tier": data.min_follower_tier,
        "payment_model": data.payment_model,
        "fixed_pay_amount": data.fixed_pay_amount,
        "commission_percentage": data.commission_percentage,
        "total_budget": data.total_budget,
        "remaining_budget": data.total_budget,
        "admin_fee_paid": admin_fee_amount,
        "slots_available": data.slots_available,
        "slots_filled": 0,
        "deadline": data.deadline.isoformat() if data.deadline else None,
        "requirements": data.requirements,
        "status": "active",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.campaigns.insert_one(campaign)
    
    # Deduct from brand wallet (budget locked + fee taken)
    await db.brand_wallets.update_one(
        {"user_id": user["user_id"]},
        {"$inc": {
            "balance": -total_required,
            "locked_in_campaigns": data.total_budget,
            "total_spent": admin_fee_amount
        }}
    )
    
    # Add admin fee to admin wallet
    await db.admin_wallet.update_one(
        {"wallet_id": "admin_wallet"},
        {"$inc": {"balance": admin_fee_amount, "total_from_brands": admin_fee_amount}},
        upsert=True
    )
    
    # Record transaction for audit trail
    await db.transactions.insert_one({
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "type": "campaign_creation_fee",
        "campaign_id": campaign_id,
        "campaign_title": data.title,
        "brand_id": user["user_id"],
        "campaign_budget": data.total_budget,
        "brand_fee_percentage": brand_fee,
        "admin_fee": admin_fee_amount,
        "total_charged": total_required,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Process referral bonus for brand (2% of campaign budget)
    await process_referral_bonus(user["user_id"], data.total_budget, "brand_campaign")
    
    # Notify matching influencers
    await notify_matching_influencers(campaign)
    
    return {
        "campaign_id": campaign_id, 
        "message": "Campaign created",
        "budget": data.total_budget,
        "brand_fee_percentage": brand_fee,
        "admin_fee": admin_fee_amount,
        "total_charged": total_required
    }

@api_router.get("/brand/campaigns")
async def get_brand_campaigns(request: Request):
    user = await require_role(request, ["brand"])
    campaigns = await db.campaigns.find({"brand_id": user["user_id"]}, {"_id": 0}).to_list(100)
    return campaigns

@api_router.get("/brand/featured-fee")
async def get_featured_fee(request: Request):
    """Get the current featured campaign fee for brands"""
    await require_role(request, ["brand"])
    settings = await db.platform_settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    fee = settings.get("featured_campaign_fee", 500) if settings else 500
    return {"featured_campaign_fee": fee}

@api_router.post("/brand/campaigns/{campaign_id}/feature")
async def brand_request_feature(campaign_id: str, request: Request):
    """Brand pays to feature/boost a campaign"""
    user = await require_role(request, ["brand"])
    
    campaign = await db.campaigns.find_one({"campaign_id": campaign_id, "brand_id": user["user_id"]}, {"_id": 0})
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    if campaign.get("status") != "active":
        raise HTTPException(status_code=400, detail="Only active campaigns can be featured")
    if campaign.get("is_featured"):
        raise HTTPException(status_code=400, detail="Campaign is already featured")
    
    # Get featured fee from settings
    settings = await db.platform_settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    featured_fee = settings.get("featured_campaign_fee", 500) if settings else 500
    
    # Check brand wallet
    brand_wallet = await db.brand_wallets.find_one({"user_id": user["user_id"]}, {"_id": 0})
    balance = brand_wallet.get("balance", 0) if brand_wallet else 0
    if balance < featured_fee:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient balance. Featured fee: ৳{featured_fee:.2f}. Your balance: ৳{balance:.2f}"
        )
    
    body = await request.json()
    days = body.get("days", 7)
    featured_until = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()
    now = datetime.now(timezone.utc).isoformat()
    
    # Deduct fee from brand wallet
    await db.brand_wallets.update_one(
        {"user_id": user["user_id"]},
        {"$inc": {"balance": -featured_fee, "total_spent": featured_fee}}
    )
    
    # Credit admin wallet
    await db.admin_wallet.update_one(
        {"wallet_id": "admin_wallet"},
        {"$inc": {"balance": featured_fee, "total_from_brands": featured_fee}},
        upsert=True
    )
    
    # Mark campaign as featured
    await db.campaigns.update_one(
        {"campaign_id": campaign_id},
        {"$set": {
            "is_featured": True,
            "featured_until": featured_until,
            "featured_fee_paid": featured_fee,
            "featured_requested_at": now,
            "featured_approved": True
        }}
    )
    
    # Record transaction
    await db.transactions.insert_one({
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "type": "featured_campaign_fee",
        "campaign_id": campaign_id,
        "campaign_title": campaign.get("title", ""),
        "brand_id": user["user_id"],
        "admin_fee": featured_fee,
        "featured_days": days,
        "created_at": now
    })
    
    # Notify admin
    admin = await db.users.find_one({"role": "admin"}, {"_id": 0})
    if admin:
        await create_notification(
            admin["user_id"],
            "Campaign Boosted!",
            f"Brand '{campaign.get('brand_name', '')}' boosted campaign '{campaign['title']}' for {days} days (৳{featured_fee:.2f}).",
            "general"
        )
    
    return {
        "message": "Campaign featured!",
        "featured_until": featured_until,
        "fee_paid": featured_fee
    }

@api_router.get("/brand/campaigns/{campaign_id}/submissions")
async def get_campaign_submissions(campaign_id: str, request: Request):
    user = await require_role(request, ["brand"])
    campaign = await db.campaigns.find_one({"campaign_id": campaign_id, "brand_id": user["user_id"]}, {"_id": 0})
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    submissions = await db.submissions.find({"campaign_id": campaign_id}, {"_id": 0}).to_list(100)
    return submissions

@api_router.post("/brand/submissions/{submission_id}/approve")
async def approve_submission(submission_id: str, request: Request):
    user = await require_role(request, ["brand"])
    submission = await db.submissions.find_one({"submission_id": submission_id}, {"_id": 0})
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    
    if submission.get("status") == "approved":
        raise HTTPException(status_code=400, detail="Submission already approved")
    
    campaign = await db.campaigns.find_one({"campaign_id": submission["campaign_id"], "brand_id": user["user_id"]}, {"_id": 0})
    if not campaign:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Get platform settings for influencer fee
    settings = await db.platform_settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    influencer_fee = settings.get("influencer_fee_percentage", 10) if settings else 10
    
    amount = campaign.get("fixed_pay_amount", 0)
    admin_cut = amount * (influencer_fee / 100)
    influencer_amount = amount - admin_cut
    
    # Check if campaign has remaining budget
    if campaign.get("remaining_budget", 0) < amount:
        raise HTTPException(status_code=400, detail="Campaign budget exhausted")
    
    now = datetime.now(timezone.utc).isoformat()
    
    # Update submission status with full fee breakdown
    await db.submissions.update_one(
        {"submission_id": submission_id},
        {"$set": {
            "status": "approved",
            "amount_earned": influencer_amount,
            "gross_amount": amount,
            "admin_fee": admin_cut,
            "fee_percentage": influencer_fee,
            "processed_at": now
        }}
    )
    
    # Update influencer wallet (credit net amount)
    await db.wallets.update_one(
        {"user_id": submission["influencer_id"]},
        {"$inc": {"balance": influencer_amount, "total_earned": influencer_amount}},
        upsert=True
    )
    
    # Update campaign remaining budget (deduct gross amount)
    await db.campaigns.update_one(
        {"campaign_id": submission["campaign_id"]},
        {"$inc": {"remaining_budget": -amount}}
    )
    
    # Release locked amount from brand wallet and track spending
    await db.brand_wallets.update_one(
        {"user_id": campaign["brand_id"]},
        {"$inc": {"locked_in_campaigns": -amount, "total_spent": amount}}
    )
    
    # Add influencer fee to admin wallet
    await db.admin_wallet.update_one(
        {"wallet_id": "admin_wallet"},
        {"$inc": {"balance": admin_cut, "total_from_influencers": admin_cut}},
        upsert=True
    )
    
    # Record transaction for audit trail
    await db.transactions.insert_one({
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "type": "submission_approval",
        "submission_id": submission_id,
        "campaign_id": submission["campaign_id"],
        "campaign_title": campaign.get("title", ""),
        "brand_id": campaign["brand_id"],
        "influencer_id": submission["influencer_id"],
        "gross_amount": amount,
        "influencer_fee_percentage": influencer_fee,
        "admin_fee": admin_cut,
        "influencer_received": influencer_amount,
        "approved_by": "brand",
        "created_at": now
    })
    
    # Process referral bonus for influencer (based on net earnings)
    await process_referral_bonus(submission["influencer_id"], influencer_amount, "influencer_earning")
    
    # Create notification for influencer
    await create_notification(
        submission["influencer_id"],
        "Submission Approved!",
        f"Your submission for '{campaign['title']}' was approved. ৳{influencer_amount:.2f} added to wallet (৳{amount:.2f} gross - {influencer_fee}% platform fee).",
        "submission_status"
    )
    
    return {
        "message": "Submission approved", 
        "gross_amount": amount,
        "fee_percentage": influencer_fee,
        "admin_fee": admin_cut,
        "influencer_received": influencer_amount
    }

# ======================== WALLET ROUTES ========================

@api_router.get("/wallet")
async def get_wallet(request: Request):
    user = await get_current_user(request)
    wallet = await db.wallets.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not wallet:
        wallet = {"user_id": user["user_id"], "balance": 0, "total_earned": 0, "total_withdrawn": 0, "pending_withdrawal": 0}
        await db.wallets.insert_one(wallet)
        wallet.pop("_id", None)
    return wallet

@api_router.get("/brand/wallet")
async def get_brand_wallet(request: Request):
    user = await require_role(request, ["brand"])
    wallet = await db.brand_wallets.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not wallet:
        wallet = {"user_id": user["user_id"], "balance": 0, "total_deposited": 0, "total_spent": 0, "locked_in_campaigns": 0}
        await db.brand_wallets.insert_one(wallet)
        wallet.pop("_id", None)
    
    # Get payment info for deposits
    settings = await db.platform_settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    wallet["payment_info"] = {
        "bkash_number": settings.get("bkash_number", "01XXXXXXXXX") if settings else "01XXXXXXXXX",
        "nagad_number": settings.get("nagad_number", "01XXXXXXXXX") if settings else "01XXXXXXXXX",
        "rocket_number": settings.get("rocket_number", "01XXXXXXXXX") if settings else "01XXXXXXXXX",
        "brand_fee_percentage": settings.get("brand_fee_percentage", 10) if settings else 10
    }
    return wallet

@api_router.post("/brand/deposit")
async def request_deposit(data: DepositCreate, request: Request):
    user = await require_role(request, ["brand"])
    
    if data.amount <= 0:
        raise HTTPException(status_code=400, detail="Invalid amount")
    
    deposit_id = f"dep_{uuid.uuid4().hex[:12]}"
    deposit = {
        "deposit_id": deposit_id,
        "user_id": user["user_id"],
        "user_name": user["name"],
        "amount": data.amount,
        "payment_method": data.payment_method,
        "transaction_id": data.transaction_id,
        "screenshot_url": data.screenshot_url,
        "status": "pending",
        "requested_at": datetime.now(timezone.utc).isoformat(),
        "processed_at": None
    }
    await db.deposits.insert_one(deposit)
    
    return {"deposit_id": deposit_id, "status": "pending", "message": "Deposit request submitted. Admin will verify and approve."}

@api_router.get("/brand/deposits")
async def get_my_deposits(request: Request):
    user = await require_role(request, ["brand"])
    deposits = await db.deposits.find({"user_id": user["user_id"]}, {"_id": 0}).sort("requested_at", -1).to_list(100)
    return deposits

@api_router.post("/wallet/withdraw")
async def request_withdrawal(data: WithdrawalCreate, request: Request):
    user = await get_current_user(request)
    wallet = await db.wallets.find_one({"user_id": user["user_id"]}, {"_id": 0})
    
    if not wallet or wallet.get("balance", 0) < data.amount:
        raise HTTPException(status_code=400, detail="Insufficient balance")
    
    if data.amount <= 0:
        raise HTTPException(status_code=400, detail="Invalid amount")
    
    withdrawal_id = f"wd_{uuid.uuid4().hex[:12]}"
    withdrawal = {
        "withdrawal_id": withdrawal_id,
        "user_id": user["user_id"],
        "user_name": user["name"],
        "amount": data.amount,
        "payment_method": data.payment_method,
        "payment_number": data.payment_number,
        "status": "pending",
        "requested_at": datetime.now(timezone.utc).isoformat(),
        "processed_at": None
    }
    await db.withdrawals.insert_one(withdrawal)
    
    # Update wallet
    await db.wallets.update_one(
        {"user_id": user["user_id"]},
        {"$inc": {"balance": -data.amount, "pending_withdrawal": data.amount}}
    )
    
    return {"withdrawal_id": withdrawal_id, "status": "pending"}

@api_router.get("/wallet/withdrawals")
async def get_my_withdrawals(request: Request):
    user = await get_current_user(request)
    withdrawals = await db.withdrawals.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(100)
    return withdrawals

# ======================== NOTIFICATION ROUTES ========================

@api_router.get("/notifications")
async def get_notifications(request: Request):
    user = await get_current_user(request)
    notifications = await db.notifications.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    return notifications

@api_router.post("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, request: Request):
    user = await get_current_user(request)
    await db.notifications.update_one(
        {"notification_id": notification_id, "user_id": user["user_id"]},
        {"$set": {"is_read": True}}
    )
    return {"message": "Marked as read"}

@api_router.post("/notifications/read-all")
async def mark_all_read(request: Request):
    user = await get_current_user(request)
    await db.notifications.update_many(
        {"user_id": user["user_id"]},
        {"$set": {"is_read": True}}
    )
    return {"message": "All marked as read"}

@api_router.get("/notifications/unread-count")
async def get_unread_count(request: Request):
    user = await get_current_user(request)
    count = await db.notifications.count_documents({"user_id": user["user_id"], "is_read": False})
    return {"unread_count": count}

# ======================== PASSWORD RESET ========================

@api_router.post("/auth/forgot-password/check")
async def check_security_question(request: Request):
    body = await request.json()
    email = body.get("email", "").strip()
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Email not found")
    
    question = user.get("security_question")
    if not question:
        raise HTTPException(status_code=400, detail="No security question set for this account. Contact admin.")
    
    return {"security_question": question, "user_id": user["user_id"]}

@api_router.post("/auth/forgot-password/verify")
async def verify_security_answer(request: Request):
    body = await request.json()
    user_id = body.get("user_id")
    answer = body.get("answer", "").strip().lower()
    
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    stored_answer = user.get("security_answer")
    if not stored_answer or not verify_password(answer, stored_answer):
        raise HTTPException(status_code=400, detail="Incorrect answer")
    
    # Generate a one-time reset token
    reset_token = uuid.uuid4().hex
    await db.password_resets.insert_one({
        "user_id": user_id,
        "reset_token": reset_token,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "used": False
    })
    return {"reset_token": reset_token}

@api_router.post("/auth/forgot-password/reset")
async def reset_password(request: Request):
    body = await request.json()
    reset_token = body.get("reset_token")
    new_password = body.get("new_password", "")
    
    if len(new_password) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters")
    
    reset_doc = await db.password_resets.find_one({"reset_token": reset_token, "used": False}, {"_id": 0})
    if not reset_doc:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    
    # Check if token is less than 15 minutes old
    created = datetime.fromisoformat(reset_doc["created_at"]).replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) - created > timedelta(minutes=15):
        raise HTTPException(status_code=400, detail="Reset token expired")
    
    new_hash = hash_password(new_password)
    await db.users.update_one({"user_id": reset_doc["user_id"]}, {"$set": {"password_hash": new_hash}})
    await db.password_resets.update_one({"reset_token": reset_token}, {"$set": {"used": True}})
    return {"message": "Password reset successful"}

# ======================== FILE UPLOAD ========================

@api_router.post("/upload/image")
async def upload_image(request: Request, file: UploadFile = File(...)):
    user = await get_current_user(request)
    
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files allowed")
    
    contents = await file.read()
    if len(contents) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File must be under 5MB")
    
    ext = file.filename.split(".")[-1] if "." in file.filename else "png"
    filename = f"{user['user_id']}_{uuid.uuid4().hex[:8]}.{ext}"
    storage_path = f"{APP_NAME}/uploads/{filename}"
    
    try:
        result = put_object(storage_path, contents, file.content_type or "image/png")
        file_url = f"/api/files/{result['path']}"
    except Exception as e:
        logger.error(f"Object storage upload failed: {e}")
        raise HTTPException(status_code=500, detail="File upload failed")
    
    return {"url": file_url, "filename": filename}

@api_router.get("/files/{path:path}")
async def serve_file(path: str):
    """Serve files from object storage"""
    try:
        data, content_type = get_object(path)
        from fastapi.responses import Response
        return Response(content=data, media_type=content_type)
    except Exception:
        raise HTTPException(status_code=404, detail="File not found")

# ======================== LINK TRACKING ========================

@api_router.get("/t/{submission_id}")
async def track_link(submission_id: str):
    """Track clicks on commission-based tracking links"""
    submission = await db.submissions.find_one({"submission_id": submission_id}, {"_id": 0})
    if not submission:
        raise HTTPException(status_code=404, detail="Link not found")
    
    await db.submissions.update_one(
        {"submission_id": submission_id},
        {"$inc": {"clicks": 1}}
    )
    
    # Get campaign for redirect URL
    campaign = await db.campaigns.find_one({"campaign_id": submission["campaign_id"]}, {"_id": 0})
    brand_website = ""
    if campaign:
        brand_profile = await db.brand_profiles.find_one({"user_id": campaign["brand_id"]}, {"_id": 0})
        brand_website = brand_profile.get("website", "") if brand_profile else ""
    
    redirect_url = brand_website if brand_website else "/"
    return {"redirect_url": redirect_url, "clicks": submission.get("clicks", 0) + 1}

# ======================== ADMIN ROUTES ========================

@api_router.get("/admin/verification-queue")
async def get_verification_queue(request: Request):
    user = await require_role(request, ["admin"])
    profiles = await db.influencer_profiles.find({"verification_status": "pending"}, {"_id": 0}).to_list(100)
    
    # Enrich with user data
    result = []
    for p in profiles:
        user_doc = await db.users.find_one({"user_id": p["user_id"]}, {"_id": 0})
        if user_doc:
            result.append({
                **p,
                "email": user_doc["email"],
                "name": user_doc["name"],
                "username": user_doc.get("username"),
                "profile_picture": p.get("profile_picture"),
                "categories": p.get("categories", []),
            })
    
    return result

@api_router.post("/admin/verify")
async def verify_influencer(data: VerificationAction, request: Request):
    user = await require_role(request, ["admin"])
    
    tier_map = {
        "approve_1k": "1k+",
        "approve_5k": "5k+",
        "approve_10k": "10k+",
        "approve_50k": "50k+",
        "approve_100k": "100k+"
    }
    
    if data.action == "reject":
        await db.influencer_profiles.update_one(
            {"user_id": data.influencer_id},
            {"$set": {"verification_status": "rejected"}}
        )
        await create_notification(data.influencer_id, "Verification Rejected", "Your profile verification was rejected.", "general")
    else:
        tier = tier_map.get(data.action)
        platforms = data.platforms or []
        
        # Auto-detect platforms from URLs
        profile = await db.influencer_profiles.find_one({"user_id": data.influencer_id}, {"_id": 0})
        if profile:
            if profile.get("facebook_url"):
                platforms.append("facebook")
            if profile.get("instagram_url"):
                platforms.append("instagram")
            if profile.get("tiktok_url"):
                platforms.append("tiktok")
            if profile.get("youtube_url"):
                platforms.append("youtube")
        
        platforms = list(set(platforms))
        
        # Look up dynamic tier from DB
        tier_doc = await db.influencer_tiers.find_one({"name": {"$regex": f"^{tier.replace('+', '')}\\+?$", "$options": "i"}}, {"_id": 0}) if tier else None
        
        update_fields = {
            "verification_status": "verified",
            "follower_tier": tier,
            "verified_platforms": platforms
        }
        if tier_doc:
            update_fields["tier_id"] = tier_doc["tier_id"]
            update_fields["tier_name"] = tier_doc["name"]
            update_fields["tier_color"] = tier_doc["color"]
            update_fields["tier_label"] = tier_doc["label"]
        
        await db.influencer_profiles.update_one(
            {"user_id": data.influencer_id},
            {"$set": update_fields}
        )
        await create_notification(
            data.influencer_id,
            "Profile Verified!",
            f"Congratulations! You're now verified as a {tier} influencer.",
            "general"
        )
    
    return {"message": "Verification updated"}

@api_router.get("/admin/finance")
async def get_finance_dashboard(request: Request):
    user = await require_role(request, ["admin"])
    
    # Get platform settings
    settings = await db.platform_settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    influencer_fee = settings.get("influencer_fee_percentage", 10) if settings else 10
    brand_fee = settings.get("brand_fee_percentage", 10) if settings else 10
    
    # Get admin wallet
    admin_wallet = await db.admin_wallet.find_one({"wallet_id": "admin_wallet"}, {"_id": 0})
    if not admin_wallet:
        admin_wallet = {"balance": 0, "total_from_brands": 0, "total_from_influencers": 0}
    
    # Calculate totals
    submissions = await db.submissions.find({"status": "approved"}, {"_id": 0}).to_list(1000)
    total_paid_to_influencers = sum(s.get("amount_earned", 0) for s in submissions)
    
    campaigns = await db.campaigns.find({}, {"_id": 0}).to_list(1000)
    total_brand_budget = sum(c.get("total_budget", 0) for c in campaigns)
    
    pending_withdrawals = await db.withdrawals.find({"status": "pending"}, {"_id": 0}).to_list(100)
    pending_amount = sum(w.get("amount", 0) for w in pending_withdrawals)
    
    pending_deposits = await db.deposits.find({"status": "pending"}, {"_id": 0}).to_list(100)
    pending_deposit_amount = sum(d.get("amount", 0) for d in pending_deposits)
    
    return {
        "admin_balance": admin_wallet.get("balance", 0),
        "total_from_brands": admin_wallet.get("total_from_brands", 0),
        "total_from_influencers": admin_wallet.get("total_from_influencers", 0),
        "total_fees_collected": admin_wallet.get("total_from_brands", 0) + admin_wallet.get("total_from_influencers", 0),
        "total_paid_to_influencers": total_paid_to_influencers,
        "total_gross_paid": sum(s.get("gross_amount", s.get("amount_earned", 0)) for s in submissions),
        "total_brand_budget": total_brand_budget,
        "pending_payouts": pending_amount,
        "pending_deposits": pending_deposit_amount,
        "influencer_fee_percentage": influencer_fee,
        "brand_fee_percentage": brand_fee,
        "bkash_number": settings.get("bkash_number", "01XXXXXXXXX") if settings else "01XXXXXXXXX",
        "nagad_number": settings.get("nagad_number", "01XXXXXXXXX") if settings else "01XXXXXXXXX",
        "rocket_number": settings.get("rocket_number", "01XXXXXXXXX") if settings else "01XXXXXXXXX",
        "brand_referral_percentage": settings.get("brand_referral_percentage", 2.0) if settings else 2.0,
        "influencer_referral_percentage": settings.get("influencer_referral_percentage", 1.0) if settings else 1.0,
        "featured_campaign_fee": settings.get("featured_campaign_fee", 500) if settings else 500
    }

@api_router.get("/admin/transactions")
async def get_transaction_history(request: Request):
    """Get platform transaction audit trail"""
    await require_role(request, ["admin"])
    transactions = await db.transactions.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return transactions

@api_router.put("/admin/settings/fees")
async def update_platform_fees(request: Request):
    user = await require_role(request, ["admin"])
    body = await request.json()
    influencer_fee = body.get("influencer_fee_percentage", 10)
    brand_fee = body.get("brand_fee_percentage", 10)
    brand_referral = body.get("brand_referral_percentage")
    influencer_referral = body.get("influencer_referral_percentage")
    featured_fee = body.get("featured_campaign_fee")
    
    update_data = {
        "influencer_fee_percentage": influencer_fee,
        "brand_fee_percentage": brand_fee,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    if brand_referral is not None:
        update_data["brand_referral_percentage"] = brand_referral
    if influencer_referral is not None:
        update_data["influencer_referral_percentage"] = influencer_referral
    if featured_fee is not None:
        update_data["featured_campaign_fee"] = featured_fee
    
    await db.platform_settings.update_one(
        {"settings_id": "global_settings"},
        {"$set": update_data},
        upsert=True
    )
    return {
        "message": "Fees updated",
        "influencer_fee_percentage": influencer_fee,
        "brand_fee_percentage": brand_fee,
        "brand_referral_percentage": brand_referral,
        "influencer_referral_percentage": influencer_referral,
        "featured_campaign_fee": featured_fee
    }

@api_router.put("/admin/settings/payment-info")
async def update_payment_info(request: Request):
    user = await require_role(request, ["admin"])
    body = await request.json()
    
    update_data = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if "bkash_number" in body:
        update_data["bkash_number"] = body["bkash_number"]
    if "nagad_number" in body:
        update_data["nagad_number"] = body["nagad_number"]
    if "rocket_number" in body:
        update_data["rocket_number"] = body["rocket_number"]
    
    await db.platform_settings.update_one(
        {"settings_id": "global_settings"},
        {"$set": update_data},
        upsert=True
    )
    return {"message": "Payment info updated"}

@api_router.get("/admin/deposits")
async def get_all_deposits(request: Request):
    user = await require_role(request, ["admin"])
    deposits = await db.deposits.find({}, {"_id": 0}).sort("requested_at", -1).to_list(100)
    return deposits

@api_router.post("/admin/deposits/{deposit_id}/process")
async def process_deposit(deposit_id: str, request: Request):
    user = await require_role(request, ["admin"])
    body = await request.json()
    action = body.get("action", "approved")
    
    deposit = await db.deposits.find_one({"deposit_id": deposit_id}, {"_id": 0})
    if not deposit:
        raise HTTPException(status_code=404, detail="Deposit not found")
    
    if deposit.get("status") != "pending":
        raise HTTPException(status_code=400, detail="Deposit already processed")
    
    if action == "approved":
        # Update deposit status
        await db.deposits.update_one(
            {"deposit_id": deposit_id},
            {"$set": {"status": "approved", "processed_at": datetime.now(timezone.utc).isoformat()}}
        )
        
        # Add to brand wallet
        await db.brand_wallets.update_one(
            {"user_id": deposit["user_id"]},
            {"$inc": {"balance": deposit["amount"], "total_deposited": deposit["amount"]}},
            upsert=True
        )
        
        # Notify brand
        await create_notification(
            deposit["user_id"],
            "Deposit Approved!",
            f"৳{deposit['amount']:.2f} has been added to your wallet.",
            "deposit"
        )
    else:
        await db.deposits.update_one(
            {"deposit_id": deposit_id},
            {"$set": {"status": "rejected", "processed_at": datetime.now(timezone.utc).isoformat()}}
        )
        
        await create_notification(
            deposit["user_id"],
            "Deposit Rejected",
            f"Your deposit of ৳{deposit['amount']:.2f} was rejected. Please contact support.",
            "deposit"
        )
    
    return {"message": f"Deposit {action}"}

# Keep old endpoint for compatibility
@api_router.put("/admin/settings/service-fee")
async def update_service_fee(request: Request):
    user = await require_role(request, ["admin"])
    body = await request.json()
    fee = body.get("service_fee_percentage", 15)
    
    # Split old service fee 60/40 between influencer/brand fees
    influencer_fee = fee * 0.6
    brand_fee = fee * 0.4
    
    await db.platform_settings.update_one(
        {"settings_id": "global_settings"},
        {"$set": {
            "influencer_fee_percentage": influencer_fee,
            "brand_fee_percentage": brand_fee,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    return {"message": "Service fee updated", "new_fee": fee}

@api_router.get("/admin/withdrawals")
async def get_all_withdrawals(request: Request):
    user = await require_role(request, ["admin"])
    withdrawals = await db.withdrawals.find({}, {"_id": 0}).sort("requested_at", -1).to_list(100)
    return withdrawals

@api_router.post("/admin/withdrawals/{withdrawal_id}/process")
async def process_withdrawal(withdrawal_id: str, request: Request):
    user = await require_role(request, ["admin"])
    body = await request.json()
    action = body.get("action", "paid")
    
    withdrawal = await db.withdrawals.find_one({"withdrawal_id": withdrawal_id}, {"_id": 0})
    if not withdrawal:
        raise HTTPException(status_code=404, detail="Withdrawal not found")
    
    if action == "paid":
        await db.withdrawals.update_one(
            {"withdrawal_id": withdrawal_id},
            {"$set": {"status": "paid", "processed_at": datetime.now(timezone.utc).isoformat()}}
        )
        await db.wallets.update_one(
            {"user_id": withdrawal["user_id"]},
            {"$inc": {"pending_withdrawal": -withdrawal["amount"], "total_withdrawn": withdrawal["amount"]}}
        )
        await create_notification(
            withdrawal["user_id"],
            "Withdrawal Processed!",
            f"৳{withdrawal['amount']:.2f} has been sent to your {withdrawal['payment_method']}.",
            "payout"
        )
    else:
        await db.withdrawals.update_one(
            {"withdrawal_id": withdrawal_id},
            {"$set": {"status": "rejected", "processed_at": datetime.now(timezone.utc).isoformat()}}
        )
        await db.wallets.update_one(
            {"user_id": withdrawal["user_id"]},
            {"$inc": {"pending_withdrawal": -withdrawal["amount"], "balance": withdrawal["amount"]}}
        )
        await create_notification(
            withdrawal["user_id"],
            "Withdrawal Rejected",
            f"Your withdrawal of ৳{withdrawal['amount']:.2f} was rejected. Balance refunded.",
            "payout"
        )
    
    return {"message": f"Withdrawal {action}"}

@api_router.get("/admin/stats")
async def get_admin_stats(request: Request):
    user = await require_role(request, ["admin"])
    
    total_users = await db.users.count_documents({"role": {"$ne": "admin"}})
    total_influencers = await db.users.count_documents({"role": "influencer"})
    total_brands = await db.users.count_documents({"role": "brand"})
    pending_verifications = await db.influencer_profiles.count_documents({"verification_status": "pending"})
    pending_brands = await db.brand_profiles.count_documents({"brand_status": "pending"})
    suspended_users = await db.users.count_documents({"account_status": "suspended"})
    active_campaigns = await db.campaigns.count_documents({"status": "active"})
    total_submissions = await db.submissions.count_documents({})
    
    return {
        "total_users": total_users,
        "total_influencers": total_influencers,
        "total_brands": total_brands,
        "pending_verifications": pending_verifications,
        "pending_brands": pending_brands,
        "suspended_users": suspended_users,
        "active_campaigns": active_campaigns,
        "total_submissions": total_submissions
    }

@api_router.get("/admin/campaigns")
async def get_all_campaigns(request: Request):
    user = await require_role(request, ["admin"])
    campaigns = await db.campaigns.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return campaigns

@api_router.post("/admin/campaigns/{campaign_id}/feature")
async def admin_toggle_featured(campaign_id: str, request: Request):
    """Admin toggles featured status of a campaign"""
    await require_role(request, ["admin"])
    body = await request.json()
    action = body.get("action")  # "activate" or "remove"
    
    campaign = await db.campaigns.find_one({"campaign_id": campaign_id}, {"_id": 0})
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    if action == "activate":
        days = body.get("days", 7)
        featured_until = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()
        await db.campaigns.update_one(
            {"campaign_id": campaign_id},
            {"$set": {"is_featured": True, "featured_until": featured_until, "featured_approved": True}}
        )
        await create_notification(
            campaign["brand_id"],
            "Campaign Featured!",
            f"Your campaign '{campaign['title']}' is now featured for {days} days!",
            "general"
        )
        return {"message": "Campaign featured", "featured_until": featured_until}
    elif action == "remove":
        await db.campaigns.update_one(
            {"campaign_id": campaign_id},
            {"$set": {"is_featured": False, "featured_until": None, "featured_approved": False}}
        )
        return {"message": "Featured status removed"}
    else:
        raise HTTPException(status_code=400, detail="Invalid action. Use 'activate' or 'remove'")

# ======================== ADMIN USER MANAGEMENT ========================

@api_router.get("/admin/users")
async def get_all_users(request: Request, role: str = None, status: str = None, search: str = None):
    user = await require_role(request, ["admin"])
    query = {"role": {"$ne": "admin"}}
    if role:
        query["role"] = role
    if status == "suspended":
        query["account_status"] = "suspended"
    elif status == "active":
        query["$or"] = [{"account_status": {"$exists": False}}, {"account_status": "active"}]
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"username": {"$regex": search, "$options": "i"}}
        ]
        if role:
            query["role"] = role
    
    users = await db.users.find(query, {"_id": 0, "password_hash": 0, "security_answer": 0}).sort("created_at", -1).to_list(200)
    
    enriched = []
    for u in users:
        item = {
            "user_id": u["user_id"],
            "name": u.get("name"),
            "email": u.get("email"),
            "username": u.get("username"),
            "role": u["role"],
            "account_status": u.get("account_status", "active"),
            "created_at": u.get("created_at"),
        }
        if u["role"] == "influencer":
            profile = await db.influencer_profiles.find_one({"user_id": u["user_id"]}, {"_id": 0})
            if profile:
                item["verification_status"] = profile.get("verification_status", "pending")
                item["follower_tier"] = profile.get("follower_tier")
                item["tier_id"] = profile.get("tier_id")
                item["tier_color"] = profile.get("tier_color")
                item["tier_label"] = profile.get("tier_label")
        elif u["role"] == "brand":
            profile = await db.brand_profiles.find_one({"user_id": u["user_id"]}, {"_id": 0})
            if profile:
                item["company_name"] = profile.get("company_name")
                item["brand_status"] = profile.get("brand_status", "pending")
        enriched.append(item)
    return enriched

@api_router.post("/admin/users/action")
async def admin_user_action(data: UserAccountAction, request: Request):
    user = await require_role(request, ["admin"])
    target = await db.users.find_one({"user_id": data.user_id}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.get("role") == "admin":
        raise HTTPException(status_code=403, detail="Cannot modify admin accounts")
    
    if data.action == "suspend":
        await db.users.update_one({"user_id": data.user_id}, {"$set": {"account_status": "suspended"}})
        await create_notification(data.user_id, "Account Suspended", data.reason or "Your account has been suspended by the administrator.", "general")
        return {"message": f"User {target.get('name')} suspended"}
    
    elif data.action == "unsuspend":
        await db.users.update_one({"user_id": data.user_id}, {"$set": {"account_status": "active"}})
        await create_notification(data.user_id, "Account Reactivated", "Your account has been reactivated.", "general")
        return {"message": f"User {target.get('name')} reactivated"}
    
    elif data.action == "delete":
        uid = data.user_id
        await db.users.delete_one({"user_id": uid})
        await db.influencer_profiles.delete_one({"user_id": uid})
        await db.brand_profiles.delete_one({"user_id": uid})
        await db.wallets.delete_one({"user_id": uid})
        await db.brand_wallets.delete_one({"user_id": uid})
        await db.notifications.delete_many({"user_id": uid})
        await db.push_subscriptions.delete_many({"user_id": uid})
        return {"message": f"User {target.get('name')} deleted permanently"}

# ======================== BRAND APPROVAL ========================

@api_router.get("/admin/brand-approval-queue")
async def get_brand_approval_queue(request: Request):
    user = await require_role(request, ["admin"])
    profiles = await db.brand_profiles.find({"brand_status": "pending"}, {"_id": 0}).to_list(100)
    result = []
    for p in profiles:
        user_doc = await db.users.find_one({"user_id": p["user_id"]}, {"_id": 0})
        if user_doc:
            result.append({
                "user_id": p["user_id"],
                "company_name": p.get("company_name"),
                "description": p.get("description"),
                "website": p.get("website"),
                "logo_url": p.get("logo_url"),
                "profile_picture": p.get("profile_picture"),
                "email": user_doc["email"],
                "name": user_doc["name"],
                "username": user_doc.get("username"),
                "created_at": user_doc.get("created_at"),
            })
    return result

@api_router.post("/admin/approve-brand")
async def approve_brand(data: BrandApprovalAction, request: Request):
    user = await require_role(request, ["admin"])
    if data.action == "approve":
        await db.brand_profiles.update_one(
            {"user_id": data.brand_id},
            {"$set": {"brand_status": "approved"}}
        )
        await create_notification(data.brand_id, "Brand Approved!", "Your brand account has been approved. You can now create campaigns.", "general")
        return {"message": "Brand approved"}
    else:
        await db.brand_profiles.update_one(
            {"user_id": data.brand_id},
            {"$set": {"brand_status": "rejected"}}
        )
        await create_notification(data.brand_id, "Brand Application Rejected", "Your brand account application was not approved.", "general")
        return {"message": "Brand rejected"}

# ======================== ADMIN BROADCAST NOTIFICATIONS ========================

@api_router.post("/admin/broadcast")
async def admin_broadcast(data: AdminBroadcast, request: Request):
    user = await require_role(request, ["admin"])
    
    if data.target == "individual":
        if not data.target_user_id:
            raise HTTPException(status_code=400, detail="target_user_id required for individual messages")
        await create_notification(data.target_user_id, data.title, data.body, "general")
        return {"message": "Notification sent to user", "count": 1}
    
    query = {"role": {"$ne": "admin"}}
    if data.target == "influencers":
        query["role"] = "influencer"
    elif data.target == "brands":
        query["role"] = "brand"
    
    users = await db.users.find(query, {"_id": 0, "user_id": 1}).to_list(5000)
    count = 0
    for u in users:
        await create_notification(u["user_id"], data.title, data.body, "general")
        count += 1
    
    return {"message": f"Broadcast sent to {count} users", "count": count}

@api_router.get("/admin/user-search")
async def admin_user_search(request: Request, q: str = ""):
    """Search users for individual notification targeting"""
    await require_role(request, ["admin"])
    if len(q) < 2:
        return []
    query = {
        "role": {"$ne": "admin"},
        "$or": [
            {"name": {"$regex": q, "$options": "i"}},
            {"email": {"$regex": q, "$options": "i"}},
            {"username": {"$regex": q, "$options": "i"}}
        ]
    }
    users = await db.users.find(query, {"_id": 0, "password_hash": 0, "security_answer": 0}).limit(10).to_list(10)
    return [{"user_id": u["user_id"], "name": u.get("name"), "email": u.get("email"), "role": u["role"]} for u in users]

# ======================== PUSH SUBSCRIPTION ========================

@api_router.get("/push/vapid-key")
async def get_vapid_key():
    return {"public_key": VAPID_PUBLIC_KEY}

@api_router.post("/push/subscribe")
async def push_subscribe(data: PushSubscription, request: Request):
    user = await get_current_user(request)
    existing = await db.push_subscriptions.find_one({"endpoint": data.endpoint})
    if existing:
        await db.push_subscriptions.update_one(
            {"endpoint": data.endpoint},
            {"$set": {"user_id": user["user_id"], "keys": data.keys}}
        )
    else:
        await db.push_subscriptions.insert_one({
            "user_id": user["user_id"],
            "endpoint": data.endpoint,
            "keys": data.keys,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    return {"message": "Subscribed to push notifications"}

@api_router.post("/push/unsubscribe")
async def push_unsubscribe(request: Request):
    user = await get_current_user(request)
    body = await request.json()
    await db.push_subscriptions.delete_one({"endpoint": body.get("endpoint"), "user_id": user["user_id"]})
    return {"message": "Unsubscribed"}

# ======================== ADMIN PAYMENT METHODS MANAGEMENT ========================

@api_router.get("/admin/payment-methods")
async def get_payment_methods_admin(request: Request):
    """Admin: get all payment methods including disabled"""
    await require_role(request, ["admin"])
    methods = await db.payment_methods.find({}, {"_id": 0}).sort("created_at", 1).to_list(50)
    return methods

@api_router.post("/admin/payment-methods")
async def create_payment_method(data: PaymentMethodCreate, request: Request):
    await require_role(request, ["admin"])
    method_id = f"pm_{uuid.uuid4().hex[:12]}"
    doc = {
        "method_id": method_id,
        "name": data.name,
        "slug": data.name.lower().replace(" ", "_"),
        "account_number": data.account_number,
        "account_type": data.account_type,
        "logo_url": data.logo_url,
        "is_active": data.is_active,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    await db.payment_methods.insert_one(doc)
    return {"message": "Payment method created", "method_id": method_id}

@api_router.put("/admin/payment-methods/{method_id}")
async def update_payment_method(method_id: str, data: PaymentMethodUpdate, request: Request):
    await require_role(request, ["admin"])
    update_fields = {k: v for k, v in data.dict().items() if v is not None}
    if not update_fields:
        raise HTTPException(status_code=400, detail="No fields to update")
    update_fields["updated_at"] = datetime.now(timezone.utc).isoformat()
    if "name" in update_fields:
        update_fields["slug"] = update_fields["name"].lower().replace(" ", "_")
    result = await db.payment_methods.update_one(
        {"method_id": method_id},
        {"$set": update_fields}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Method not found")
    return {"message": "Payment method updated"}

@api_router.delete("/admin/payment-methods/{method_id}")
async def delete_payment_method(method_id: str, request: Request):
    await require_role(request, ["admin"])
    result = await db.payment_methods.delete_one({"method_id": method_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Method not found")
    return {"message": "Payment method deleted"}

@api_router.get("/payment-methods/active")
async def get_active_payment_methods():
    """Public: get only active payment methods for deposit page"""
    methods = await db.payment_methods.find({"is_active": True}, {"_id": 0}).sort("created_at", 1).to_list(50)
    return methods

# ======================== SUPPORT CONFIGURATION ========================

@api_router.get("/support/config")
async def get_support_config():
    """Public: get support config for user-side widget"""
    config = await db.support_config.find_one({"config_id": "support"}, {"_id": 0})
    if not config:
        config = {"whatsapp_number": "", "live_chat_enabled": True}
    return {"whatsapp_number": config.get("whatsapp_number", ""), "live_chat_enabled": config.get("live_chat_enabled", True)}

@api_router.get("/admin/support-config")
async def get_admin_support_config(request: Request):
    await require_role(request, ["admin"])
    config = await db.support_config.find_one({"config_id": "support"}, {"_id": 0})
    if not config:
        config = {"config_id": "support", "whatsapp_number": "", "live_chat_enabled": True}
    return config

@api_router.put("/admin/support-config")
async def update_support_config(data: SupportConfigUpdate, request: Request):
    await require_role(request, ["admin"])
    update_fields = {k: v for k, v in data.dict().items() if v is not None}
    update_fields["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.support_config.update_one(
        {"config_id": "support"},
        {"$set": update_fields},
        upsert=True
    )
    return {"message": "Support config updated"}

# ======================== LIVE CHAT ========================

@api_router.get("/chat/conversations")
async def get_admin_conversations(request: Request):
    """Admin: list all chat conversations with last message and unread count"""
    await require_role(request, ["admin"])
    convos = await db.chat_conversations.find({}, {"_id": 0}).sort("last_message_at", -1).to_list(100)
    enriched = []
    for c in convos:
        user_doc = await db.users.find_one({"user_id": c["user_id"]}, {"_id": 0, "password_hash": 0})
        if user_doc:
            unread = await db.chat_messages.count_documents({"conversation_id": c["conversation_id"], "sender": "user", "read_by_admin": False})
            enriched.append({
                **c,
                "user_name": user_doc.get("name"),
                "user_email": user_doc.get("email"),
                "user_role": user_doc.get("role"),
                "unread_count": unread
            })
    return enriched

@api_router.get("/chat/messages/{conversation_id}")
async def get_chat_messages(conversation_id: str, request: Request):
    """Get messages for a conversation (admin or the owning user)"""
    user = await get_current_user(request)
    convo = await db.chat_conversations.find_one({"conversation_id": conversation_id}, {"_id": 0})
    if not convo:
        raise HTTPException(status_code=404, detail="Conversation not found")
    if user["role"] != "admin" and convo["user_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    messages = await db.chat_messages.find({"conversation_id": conversation_id}, {"_id": 0}).sort("created_at", 1).to_list(200)
    
    # Mark messages as read
    if user["role"] == "admin":
        await db.chat_messages.update_many(
            {"conversation_id": conversation_id, "sender": "user", "read_by_admin": False},
            {"$set": {"read_by_admin": True}}
        )
    else:
        await db.chat_messages.update_many(
            {"conversation_id": conversation_id, "sender": "admin", "read_by_user": False},
            {"$set": {"read_by_user": True}}
        )
    
    return messages

@api_router.post("/chat/send")
async def user_send_message(data: ChatMessage, request: Request):
    """User sends a message (creates conversation if first time)"""
    user = await get_current_user(request)
    
    convo = await db.chat_conversations.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not convo:
        convo_id = f"conv_{uuid.uuid4().hex[:12]}"
        convo = {
            "conversation_id": convo_id,
            "user_id": user["user_id"],
            "created_at": datetime.now(timezone.utc).isoformat(),
            "last_message_at": datetime.now(timezone.utc).isoformat(),
            "last_message": data.message[:100]
        }
        await db.chat_conversations.insert_one(convo)
    else:
        convo_id = convo["conversation_id"]
        await db.chat_conversations.update_one(
            {"conversation_id": convo_id},
            {"$set": {"last_message_at": datetime.now(timezone.utc).isoformat(), "last_message": data.message[:100]}}
        )
    
    msg = {
        "message_id": f"msg_{uuid.uuid4().hex[:12]}",
        "conversation_id": convo_id,
        "sender": "user",
        "sender_id": user["user_id"],
        "sender_name": user["name"],
        "message": data.message,
        "read_by_admin": False,
        "read_by_user": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.chat_messages.insert_one(msg)
    
    # Notify admins
    admins = await db.users.find({"role": "admin"}, {"_id": 0, "user_id": 1}).to_list(10)
    for admin in admins:
        await create_notification(admin["user_id"], "New Support Message", f"{user['name']}: {data.message[:60]}", "chat")
    
    return {"message": "Sent", "conversation_id": convo_id}

@api_router.post("/chat/admin/reply/{conversation_id}")
async def admin_reply(conversation_id: str, data: ChatMessage, request: Request):
    """Admin replies to a conversation"""
    admin = await require_role(request, ["admin"])
    
    convo = await db.chat_conversations.find_one({"conversation_id": conversation_id}, {"_id": 0})
    if not convo:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    await db.chat_conversations.update_one(
        {"conversation_id": conversation_id},
        {"$set": {"last_message_at": datetime.now(timezone.utc).isoformat(), "last_message": f"Admin: {data.message[:80]}"}}
    )
    
    msg = {
        "message_id": f"msg_{uuid.uuid4().hex[:12]}",
        "conversation_id": conversation_id,
        "sender": "admin",
        "sender_id": admin["user_id"],
        "sender_name": "Support Team",
        "message": data.message,
        "read_by_admin": True,
        "read_by_user": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.chat_messages.insert_one(msg)
    
    # Notify user
    await create_notification(convo["user_id"], "Support Reply", data.message[:80], "chat")
    
    return {"message": "Reply sent"}

@api_router.get("/chat/my-conversation")
async def get_my_conversation(request: Request):
    """User: get their own conversation"""
    user = await get_current_user(request)
    convo = await db.chat_conversations.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not convo:
        return {"conversation_id": None, "messages": []}
    messages = await db.chat_messages.find({"conversation_id": convo["conversation_id"]}, {"_id": 0}).sort("created_at", 1).to_list(200)
    # Mark admin messages as read
    await db.chat_messages.update_many(
        {"conversation_id": convo["conversation_id"], "sender": "admin", "read_by_user": False},
        {"$set": {"read_by_user": True}}
    )
    unread = await db.chat_messages.count_documents({"conversation_id": convo["conversation_id"], "sender": "admin", "read_by_user": False})
    return {"conversation_id": convo["conversation_id"], "messages": messages, "unread_count": unread}

@api_router.get("/chat/admin/unread-total")
async def admin_unread_total(request: Request):
    """Admin: get total unread chat messages"""
    await require_role(request, ["admin"])
    total = await db.chat_messages.count_documents({"sender": "user", "read_by_admin": False})
    return {"unread_total": total}

# ======================== ADMIN TASK REVIEW (Manual Verification) ========================

@api_router.get("/admin/task-review")
async def get_task_review_queue(request: Request):
    """Get all pending submissions for admin manual review"""
    await require_role(request, ["admin"])
    submissions = await db.submissions.find({"status": "pending"}, {"_id": 0}).sort("submitted_at", -1).to_list(200)
    
    enriched = []
    for sub in submissions:
        campaign = await db.campaigns.find_one({"campaign_id": sub["campaign_id"]}, {"_id": 0})
        if campaign:
            enriched.append({
                "submission_id": sub["submission_id"],
                "campaign_id": sub["campaign_id"],
                "influencer_id": sub["influencer_id"],
                "influencer_name": sub.get("influencer_name"),
                "screenshot_url": sub.get("screenshot_url"),
                "screenshot_base64": sub.get("screenshot_base64"),
                "submitted_at": sub.get("submitted_at"),
                "status": sub.get("status"),
                "campaign_title": campaign.get("title"),
                "campaign_description": campaign.get("description"),
                "campaign_requirements": campaign.get("requirements"),
                "campaign_target_link": campaign.get("target_link"),
                "campaign_image_url": campaign.get("campaign_image_url"),
                "brand_name": campaign.get("brand_name"),
                "payment_model": campaign.get("payment_model"),
                "fixed_pay_amount": campaign.get("fixed_pay_amount"),
                "commission_percentage": campaign.get("commission_percentage"),
                "platforms": campaign.get("platforms", []),
            })
    return enriched

@api_router.post("/admin/task-review/{submission_id}/process")
async def process_task_review(submission_id: str, request: Request):
    """Admin manually approves or rejects a task submission"""
    await require_role(request, ["admin"])
    body = await request.json()
    action = body.get("action")  # "approve" or "reject"
    
    if action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="Invalid action")
    
    submission = await db.submissions.find_one({"submission_id": submission_id}, {"_id": 0})
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    if submission.get("status") != "pending":
        raise HTTPException(status_code=400, detail="Submission already processed")
    
    campaign = await db.campaigns.find_one({"campaign_id": submission["campaign_id"]}, {"_id": 0})
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    if action == "approve":
        pay_amount = campaign.get("fixed_pay_amount", 0) if campaign.get("payment_model") == "fixed" else 0
        
        # Get platform settings for influencer fee
        settings = await db.platform_settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
        influencer_fee_pct = settings.get("influencer_fee_percentage", 10) if settings else 10
        fee = pay_amount * (influencer_fee_pct / 100)
        net_amount = pay_amount - fee
        
        now = datetime.now(timezone.utc).isoformat()
        
        # Update submission with full fee breakdown
        await db.submissions.update_one(
            {"submission_id": submission_id},
            {"$set": {
                "status": "approved",
                "ai_verification_status": "approved",
                "amount_earned": net_amount,
                "gross_amount": pay_amount,
                "admin_fee": fee,
                "fee_percentage": influencer_fee_pct,
                "processed_at": now
            }}
        )
        
        # Credit influencer wallet (net amount after fee)
        await db.wallets.update_one(
            {"user_id": submission["influencer_id"]},
            {"$inc": {"balance": net_amount, "total_earned": net_amount}},
            upsert=True
        )
        
        # Deduct from campaign budget (gross amount)
        await db.campaigns.update_one(
            {"campaign_id": submission["campaign_id"]},
            {"$inc": {"remaining_budget": -pay_amount}}
        )
        
        # Deduct from brand locked budget and track spending
        await db.brand_wallets.update_one(
            {"user_id": campaign["brand_id"]},
            {"$inc": {"locked_in_campaigns": -pay_amount, "total_spent": pay_amount}}
        )
        
        # Add fee to admin wallet
        await db.admin_wallet.update_one(
            {"wallet_id": "admin_wallet"},
            {"$inc": {"balance": fee, "total_from_influencers": fee}},
            upsert=True
        )
        
        # Record transaction for audit trail
        await db.transactions.insert_one({
            "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
            "type": "submission_approval",
            "submission_id": submission_id,
            "campaign_id": submission["campaign_id"],
            "campaign_title": campaign.get("title", ""),
            "brand_id": campaign["brand_id"],
            "influencer_id": submission["influencer_id"],
            "gross_amount": pay_amount,
            "influencer_fee_percentage": influencer_fee_pct,
            "admin_fee": fee,
            "influencer_received": net_amount,
            "approved_by": "admin",
            "created_at": now
        })
        
        # Process referral bonus (based on net earnings)
        await process_referral_bonus(submission["influencer_id"], net_amount, "influencer_earning")
        
        # Notify influencer
        await create_notification(
            submission["influencer_id"],
            "Task Approved!",
            f"Your submission for '{campaign['title']}' was approved! ৳{net_amount:.2f} credited to your wallet (৳{pay_amount:.2f} gross - {influencer_fee_pct}% platform fee).",
            "submission"
        )
        
        return {
            "message": "Submission approved",
            "gross_amount": pay_amount,
            "fee_percentage": influencer_fee_pct,
            "admin_fee": fee,
            "influencer_received": net_amount
        }
    
    else:
        await db.submissions.update_one(
            {"submission_id": submission_id},
            {"$set": {
                "status": "rejected",
                "ai_verification_status": "rejected",
                "processed_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        # Free up the slot
        await db.campaigns.update_one(
            {"campaign_id": submission["campaign_id"]},
            {"$inc": {"slots_filled": -1}}
        )
        
        await create_notification(
            submission["influencer_id"],
            "Task Rejected",
            f"Your submission for '{campaign['title']}' was rejected. Please re-submit with valid proof.",
            "submission"
        )
        
        return {"message": "Submission rejected"}

# ======================== PUBLIC ROUTES ========================

@api_router.get("/campaigns/public")
async def get_public_campaigns():
    """Get active campaigns for public view"""
    campaigns = await db.campaigns.find({"status": "active"}, {"_id": 0}).to_list(20)
    return campaigns

@api_router.get("/v1/stats/live")
async def get_live_stats():
    """Public endpoint for live platform metrics"""
    creators = await db.users.count_documents({"role": "influencer"})
    brands = await db.users.count_documents({"role": "brand"})
    campaigns = await db.campaigns.count_documents({})
    pipeline = [{"$group": {"_id": None, "total": {"$sum": "$total_earned"}}}]
    result = await db.wallets.aggregate(pipeline).to_list(1)
    total_paid = result[0]["total"] if result else 0
    return {
        "creators": creators,
        "brands": brands,
        "campaigns": campaigns,
        "total_paid": round(total_paid, 2)
    }

# ======================== PUBLIC PROFILE ROUTES ========================

@api_router.get("/profile/brand/{user_id}")
async def get_brand_public_profile(user_id: str, request: Request):
    """Get public brand profile for influencers to view"""
    await get_current_user(request)  # Must be logged in
    
    user = await db.users.find_one({"user_id": user_id, "role": "brand"}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Brand not found")
    
    profile = await db.brand_profiles.find_one({"user_id": user_id}, {"_id": 0})
    campaigns = await db.campaigns.find({"brand_id": user_id}, {"_id": 0}).to_list(100)
    
    total_campaigns = len(campaigns)
    active_campaigns = len([c for c in campaigns if c.get("status") == "active"])
    completed_campaigns = len([c for c in campaigns if c.get("status") == "completed"])
    total_budget_spent = sum(c.get("total_budget", 0) - c.get("remaining_budget", 0) for c in campaigns)
    total_slots_filled = sum(c.get("slots_filled", 0) for c in campaigns)
    
    # Get approved submissions count for this brand's campaigns
    campaign_ids = [c["campaign_id"] for c in campaigns]
    approved_submissions = await db.submissions.count_documents({
        "campaign_id": {"$in": campaign_ids},
        "status": "approved"
    })
    
    return {
        "user_id": user_id,
        "name": user.get("name"),
        "company_name": profile.get("company_name") if profile else None,
        "brand_tagline": profile.get("brand_tagline") if profile else None,
        "profile_picture": profile.get("profile_picture") if profile else None,
        "logo_url": profile.get("logo_url") if profile else None,
        "website": profile.get("website") if profile else None,
        "description": profile.get("description") if profile else None,
        "member_since": user.get("created_at"),
        "stats": {
            "total_campaigns": total_campaigns,
            "active_campaigns": active_campaigns,
            "completed_campaigns": completed_campaigns,
            "total_budget_spent": total_budget_spent,
            "total_influencers_hired": total_slots_filled,
            "approved_submissions": approved_submissions
        }
    }

@api_router.get("/profile/influencer/{user_id}")
async def get_influencer_public_profile(user_id: str, request: Request):
    """Get public influencer profile for brands to view"""
    await get_current_user(request)  # Must be logged in
    
    user = await db.users.find_one({"user_id": user_id, "role": "influencer"}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Influencer not found")
    
    profile = await db.influencer_profiles.find_one({"user_id": user_id}, {"_id": 0})
    submissions = await db.submissions.find({"influencer_id": user_id}, {"_id": 0}).to_list(100)
    
    total_submissions = len(submissions)
    approved_submissions = len([s for s in submissions if s.get("status") == "approved"])
    pending_submissions = len([s for s in submissions if s.get("status") == "pending"])
    total_earned = sum(s.get("amount_earned", 0) for s in submissions if s.get("status") == "approved")
    
    success_rate = (approved_submissions / total_submissions * 100) if total_submissions > 0 else 0
    
    return {
        "user_id": user_id,
        "name": user.get("name"),
        "display_name": profile.get("display_name") if profile else None,
        "profile_picture": profile.get("profile_picture") if profile else user.get("picture"),
        "bio": profile.get("bio") if profile else None,
        "verification_status": profile.get("verification_status") if profile else "pending",
        "follower_tier": profile.get("follower_tier") if profile else None,
        "tier_id": profile.get("tier_id") if profile else None,
        "tier_name": profile.get("tier_name") if profile else None,
        "tier_color": profile.get("tier_color") if profile else None,
        "tier_label": profile.get("tier_label") if profile else None,
        "verified_platforms": profile.get("verified_platforms") if profile else [],
        "social_links": {
            "facebook": profile.get("facebook_url") if profile else None,
            "instagram": profile.get("instagram_url") if profile else None,
            "tiktok": profile.get("tiktok_url") if profile else None,
            "youtube": profile.get("youtube_url") if profile else None
        },
        "member_since": user.get("created_at"),
        "stats": {
            "total_tasks_completed": approved_submissions,
            "total_submissions": total_submissions,
            "pending_submissions": pending_submissions,
            "success_rate": round(success_rate, 1),
            "total_earned": total_earned
        }
    }

# ======================== REFERRAL ROUTES ========================

@api_router.get("/referral/stats")
async def get_referral_stats(request: Request):
    """Get referral statistics for current user"""
    user = await get_current_user(request)
    
    # Get users referred by this user
    referred_users = await db.users.find(
        {"referred_by": user["user_id"]}, 
        {"_id": 0, "password_hash": 0}
    ).to_list(100)
    
    referred_influencers = [u for u in referred_users if u.get("role") == "influencer"]
    referred_brands = [u for u in referred_users if u.get("role") == "brand"]
    
    # Get referral bonuses
    bonuses = await db.referral_bonuses.find(
        {"referrer_id": user["user_id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    total_bonus_earned = sum(b.get("bonus_amount", 0) for b in bonuses)
    
    # Get wallet for referral earnings
    wallet = await db.wallets.find_one({"user_id": user["user_id"]}, {"_id": 0})
    
    return {
        "referral_code": user.get("referral_code"),
        "total_referrals": len(referred_users),
        "referred_influencers": len(referred_influencers),
        "referred_brands": len(referred_brands),
        "total_bonus_earned": total_bonus_earned,
        "referral_earnings_balance": wallet.get("referral_earnings", 0) if wallet else 0,
        "recent_bonuses": bonuses[:10],
        "referred_users": [
            {
                "user_id": u["user_id"],
                "name": u["name"],
                "role": u["role"],
                "joined": u.get("created_at")
            } for u in referred_users[:20]
        ]
    }

# ======================== AI VERIFICATION ========================

async def verify_screenshot_ai(submission_id: str, screenshot_base64: str, campaign: dict):
    """Use Gemini 3 Flash to verify screenshot"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
        
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        if not api_key:
            logger.error("EMERGENT_LLM_KEY not found")
            return
        
        chat = LlmChat(
            api_key=api_key,
            session_id=f"verify_{submission_id}",
            system_message="""You are an AI assistant that verifies social media post screenshots for brand campaigns.
            Analyze the screenshot and verify:
            1. Is this a public post (not private/story)?
            2. Is the brand logo or product visible?
            3. What is the approximate engagement (likes, comments)?
            
            Respond in JSON format:
            {
                "is_public": true/false,
                "brand_visible": true/false,
                "engagement_count": number,
                "confidence": 0-100,
                "notes": "any observations"
            }"""
        ).with_model("gemini", "gemini-3-flash-preview")
        
        image_content = ImageContent(image_base64=screenshot_base64)
        
        brand_name = campaign.get("brand_name", "the brand")
        message = UserMessage(
            text=f"Verify this screenshot for a campaign by {brand_name}. Check if the post is public, if {brand_name} branding is visible, and estimate engagement.",
            file_contents=[image_content]
        )
        
        response = await chat.send_message(message)
        
        # Parse response
        import json
        try:
            # Extract JSON from response
            json_str = response
            if "```json" in response:
                json_str = response.split("```json")[1].split("```")[0]
            elif "```" in response:
                json_str = response.split("```")[1].split("```")[0]
            
            result = json.loads(json_str.strip())
        except Exception:
            result = {"raw_response": response, "confidence": 0}
        
        # Determine approval status
        approved = result.get("is_public", False) and result.get("brand_visible", False) and result.get("confidence", 0) >= 70
        
        new_status = "approved" if approved else "rejected"
        
        await db.submissions.update_one(
            {"submission_id": submission_id},
            {"$set": {
                "ai_verification_status": new_status,
                "ai_verification_result": result
            }}
        )
        
        # Auto-credit wallet if AI approved
        if approved:
            submission = await db.submissions.find_one({"submission_id": submission_id}, {"_id": 0})
            if submission and submission.get("status") == "pending":
                # Notify brand about AI approval for their review
                campaign_doc = await db.campaigns.find_one({"campaign_id": campaign.get("campaign_id")}, {"_id": 0})
                if campaign_doc:
                    await create_notification(
                        campaign_doc["brand_id"],
                        "AI Verified Submission",
                        f"A submission for '{campaign_doc['title']}' passed AI verification ({result.get('confidence', 0)}% confidence). Please review.",
                        "submission_status"
                    )
                
                await create_notification(
                    submission["influencer_id"],
                    "AI Verification Passed!",
                    f"Your submission passed AI verification with {result.get('confidence', 0)}% confidence.",
                    "submission_status"
                )
        else:
            submission = await db.submissions.find_one({"submission_id": submission_id}, {"_id": 0})
            if submission:
                notes = result.get("notes", "Does not meet verification criteria")
                await create_notification(
                    submission["influencer_id"],
                    "AI Verification Failed",
                    f"Your submission did not pass AI verification. Reason: {notes[:100]}",
                    "submission_status"
                )
                campaign_doc = await db.campaigns.find_one({"campaign_id": campaign.get("campaign_id")}, {"_id": 0})
                if campaign_doc:
                    await create_notification(
                        campaign_doc["brand_id"],
                        "AI Rejected Submission",
                        f"A submission for '{campaign_doc['title']}' failed AI verification. Reason: {notes[:80]}",
                        "submission_status"
                    )
        
        logger.info(f"AI verification complete for {submission_id}: {new_status}")
        
    except Exception as e:
        logger.error(f"AI verification error: {e}")
        await db.submissions.update_one(
            {"submission_id": submission_id},
            {"$set": {"ai_verification_status": "pending", "ai_verification_result": {"error": str(e)}}}
        )

# ======================== NOTIFICATION HELPERS ========================

async def create_notification(user_id: str, title: str, message: str, notif_type: str, metadata: dict = None):
    notification = {
        "notification_id": f"notif_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "title": title,
        "message": message,
        "type": notif_type,
        "is_read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    if metadata:
        notification["metadata"] = metadata
    await db.notifications.insert_one(notification)
    # Trigger push notification in background
    try:
        await send_push_to_user(user_id, title, message)
    except Exception as e:
        logger.debug(f"Push notification failed for {user_id}: {e}")

async def send_push_to_user(user_id: str, title: str, body: str):
    """Send web push notification to all subscriptions for a user"""
    subs = await db.push_subscriptions.find({"user_id": user_id}, {"_id": 0}).to_list(10)
    if not subs or not VAPID_PRIVATE_KEY:
        return
    for sub in subs:
        try:
            webpush(
                subscription_info={"endpoint": sub["endpoint"], "keys": sub["keys"]},
                data=json_module.dumps({"title": title, "body": body, "icon": "/logo192.png"}),
                vapid_private_key=VAPID_PRIVATE_KEY,
                vapid_claims={"sub": f"mailto:{VAPID_CLAIMS_EMAIL}"}
            )
        except WebPushException as e:
            if e.response and e.response.status_code in (404, 410):
                await db.push_subscriptions.delete_one({"endpoint": sub["endpoint"]})
        except Exception:
            pass

async def process_referral_bonus(user_id: str, amount: float, bonus_type: str):
    """Process referral bonus when a user earns money or creates campaign"""
    # Find if this user was referred by someone
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user or not user.get("referred_by"):
        return
    
    referrer_id = user["referred_by"]
    referrer = await db.users.find_one({"user_id": referrer_id}, {"_id": 0})
    if not referrer:
        return
    
    # Get configurable referral percentages from platform settings
    settings = await db.platform_settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    brand_referral_pct = settings.get("brand_referral_percentage", 2.0) if settings else 2.0
    influencer_referral_pct = settings.get("influencer_referral_percentage", 1.0) if settings else 1.0
    
    bonus_percentage = brand_referral_pct if bonus_type == "brand_campaign" else influencer_referral_pct
    bonus_amount = amount * (bonus_percentage / 100)
    
    if bonus_amount <= 0:
        return
    
    # Create bonus record
    bonus = {
        "bonus_id": f"bonus_{uuid.uuid4().hex[:12]}",
        "referrer_id": referrer_id,
        "referred_id": user_id,
        "bonus_type": bonus_type,
        "source_amount": amount,
        "bonus_percentage": bonus_percentage,
        "bonus_amount": bonus_amount,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.referral_bonuses.insert_one(bonus)
    
    # Add to referrer's wallet
    await db.wallets.update_one(
        {"user_id": referrer_id},
        {"$inc": {"balance": bonus_amount, "referral_earnings": bonus_amount}},
        upsert=True
    )
    
    # Notify referrer
    referred_name = user.get("name", "Someone you referred")
    await create_notification(
        referrer_id,
        "Referral Bonus!",
        f"You earned ৳{bonus_amount:.2f} ({bonus_percentage}%) from {referred_name}'s activity!",
        "payout"
    )

async def notify_matching_influencers(campaign: dict):
    """Notify influencers that match campaign criteria"""
    tier_order = {"1k+": 1, "5k+": 2, "10k+": 3, "50k+": 4, "100k+": 5}
    min_tier = campaign.get("min_follower_tier")
    platforms = campaign.get("platforms", [])
    
    profiles = await db.influencer_profiles.find({"verification_status": "verified"}, {"_id": 0}).to_list(1000)
    
    for profile in profiles:
        user_tier = profile.get("follower_tier")
        user_platforms = profile.get("verified_platforms", [])
        
        if user_tier and tier_order.get(user_tier, 0) >= tier_order.get(min_tier, 0):
            if any(p in user_platforms for p in platforms):
                await create_notification(
                    profile["user_id"],
                    "New Task Available!",
                    f"A new campaign '{campaign['title']}' matches your profile. Check it out!",
                    "task_match"
                )

# ======================== SEED ADMIN ========================

@app.on_event("startup")
async def startup_event():
    try:
        init_storage()
        logger.info("Object storage initialized")
    except Exception as e:
        logger.warning(f"Object storage init deferred: {e}")
    
    # Create admin user if not exists
    admin_email = "admin@sponsorme.com"
    admin = await db.users.find_one({"email": admin_email})
    if not admin:
        admin_id = f"user_{uuid.uuid4().hex[:12]}"
        admin_doc = {
            "user_id": admin_id,
            "email": admin_email,
            "name": "Super Admin",
            "role": "admin",
            "password_hash": hash_password("admin123"),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(admin_doc)
        logger.info("Admin user created: admin@sponsorme.com / admin123")
    
    # Create platform settings if not exists or update to dual fee system
    settings = await db.platform_settings.find_one({"settings_id": "global_settings"})
    if not settings:
        await db.platform_settings.insert_one({
            "settings_id": "global_settings",
            "influencer_fee_percentage": 10.0,
            "brand_fee_percentage": 5.0,
            "updated_at": datetime.now(timezone.utc).isoformat()
        })
    elif "influencer_fee_percentage" not in settings:
        # Migrate from old single fee to dual fee
        old_fee = settings.get("service_fee_percentage", 15)
        await db.platform_settings.update_one(
            {"settings_id": "global_settings"},
            {"$set": {
                "influencer_fee_percentage": old_fee * 0.6,
                "brand_fee_percentage": old_fee * 0.4,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
    
    # Backfill featured_campaign_fee if missing
    if settings and "featured_campaign_fee" not in settings:
        await db.platform_settings.update_one(
            {"settings_id": "global_settings"},
            {"$set": {"featured_campaign_fee": 500}}
        )
    
    # Backfill brand_status for existing brands
    await db.brand_profiles.update_many(
        {"brand_status": {"$exists": False}},
        {"$set": {"brand_status": "approved"}}
    )
    
    # Seed default payment methods if none exist
    pm_count = await db.payment_methods.count_documents({})
    if pm_count == 0:
        default_methods = [
            {"method_id": "pm_bkash", "name": "bKash", "slug": "bkash", "account_number": "01XXXXXXXXX", "account_type": "personal", "logo_url": None, "is_active": True, "created_at": datetime.now(timezone.utc).isoformat(), "updated_at": datetime.now(timezone.utc).isoformat()},
            {"method_id": "pm_nagad", "name": "Nagad", "slug": "nagad", "account_number": "01XXXXXXXXX", "account_type": "personal", "logo_url": None, "is_active": True, "created_at": datetime.now(timezone.utc).isoformat(), "updated_at": datetime.now(timezone.utc).isoformat()},
            {"method_id": "pm_rocket", "name": "Rocket", "slug": "rocket", "account_number": "01XXXXXXXXX", "account_type": "personal", "logo_url": None, "is_active": True, "created_at": datetime.now(timezone.utc).isoformat(), "updated_at": datetime.now(timezone.utc).isoformat()},
        ]
        await db.payment_methods.insert_many(default_methods)
    
    # Seed default influencer tiers if none exist
    tier_count = await db.influencer_tiers.count_documents({})
    if tier_count == 0:
        for t in DEFAULT_TIERS:
            t["created_at"] = datetime.now(timezone.utc).isoformat()
        await db.influencer_tiers.insert_many([dict(t) for t in DEFAULT_TIERS])
        logger.info("Default influencer tiers seeded")

# Include the router
# ======================== INFLUENCER TIERS ========================

DEFAULT_TIERS = [
    {"tier_id": "tier_1k", "name": "1K+", "label": "1K+ Followers", "min_followers": 1000, "sort_order": 1, "color": "#6C63FF", "theme": "indigo", "is_active": True},
    {"tier_id": "tier_5k", "name": "5K+", "label": "5K+ Followers", "min_followers": 5000, "sort_order": 2, "color": "#3B82F6", "theme": "blue", "is_active": True},
    {"tier_id": "tier_10k", "name": "10K+", "label": "10K+ Followers", "min_followers": 10000, "sort_order": 3, "color": "#8B5CF6", "theme": "purple", "is_active": True},
    {"tier_id": "tier_50k", "name": "50K+", "label": "50K+ Followers", "min_followers": 50000, "sort_order": 4, "color": "#10B981", "theme": "emerald", "is_active": True},
    {"tier_id": "tier_100k", "name": "100K+", "label": "100K+ Followers", "min_followers": 100000, "sort_order": 5, "color": "#F59E0B", "theme": "gold", "is_active": True},
]

@api_router.get("/tiers")
async def get_public_tiers():
    """Public: get all active tiers for homepage display"""
    tiers = await db.influencer_tiers.find({"is_active": True}, {"_id": 0}).sort("sort_order", 1).to_list(50)
    return tiers

@api_router.get("/admin/tiers")
async def admin_get_tiers(request: Request):
    await require_role(request, ["admin"])
    tiers = await db.influencer_tiers.find({}, {"_id": 0}).sort("sort_order", 1).to_list(50)
    return tiers

@api_router.post("/admin/tiers")
async def admin_create_tier(request: Request):
    await require_role(request, ["admin"])
    body = await request.json()
    tier_id = f"tier_{uuid.uuid4().hex[:8]}"
    max_order = await db.influencer_tiers.find_one(sort=[("sort_order", -1)])
    next_order = (max_order.get("sort_order", 0) + 1) if max_order else 1
    tier = {
        "tier_id": tier_id,
        "name": body["name"],
        "label": body.get("label", f"{body['name']} Followers"),
        "min_followers": body.get("min_followers", 0),
        "sort_order": body.get("sort_order", next_order),
        "color": body.get("color", "#6C63FF"),
        "theme": body.get("theme", "indigo"),
        "is_active": body.get("is_active", True),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.influencer_tiers.insert_one(tier)
    return {"message": "Tier created", "tier_id": tier_id}

@api_router.put("/admin/tiers/{tier_id}")
async def admin_update_tier(tier_id: str, request: Request):
    await require_role(request, ["admin"])
    body = await request.json()
    update = {}
    for field in ["name", "label", "min_followers", "sort_order", "color", "theme", "is_active"]:
        if field in body:
            update[field] = body[field]
    if not update:
        raise HTTPException(status_code=400, detail="No fields to update")
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.influencer_tiers.update_one({"tier_id": tier_id}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Tier not found")
    return {"message": "Tier updated"}

@api_router.delete("/admin/tiers/{tier_id}")
async def admin_delete_tier(tier_id: str, request: Request):
    await require_role(request, ["admin"])
    result = await db.influencer_tiers.delete_one({"tier_id": tier_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Tier not found")
    # Clear tier from influencers who had this tier
    await db.influencer_profiles.update_many(
        {"tier_id": tier_id},
        {"$unset": {"tier_id": ""}, "$set": {"follower_tier": None}}
    )
    return {"message": "Tier deleted"}

@api_router.post("/admin/assign-tier")
async def admin_assign_tier(request: Request):
    """Admin assigns/overrides a tier for an influencer"""
    await require_role(request, ["admin"])
    body = await request.json()
    influencer_id = body.get("influencer_id")
    tier_id = body.get("tier_id")  # can be null to remove tier
    
    profile = await db.influencer_profiles.find_one({"user_id": influencer_id}, {"_id": 0})
    if not profile:
        raise HTTPException(status_code=404, detail="Influencer not found")
    
    if tier_id:
        tier = await db.influencer_tiers.find_one({"tier_id": tier_id}, {"_id": 0})
        if not tier:
            raise HTTPException(status_code=404, detail="Tier not found")
        await db.influencer_profiles.update_one(
            {"user_id": influencer_id},
            {"$set": {
                "tier_id": tier_id,
                "follower_tier": tier["name"].lower() + "+",
                "tier_name": tier["name"],
                "tier_color": tier["color"],
                "tier_label": tier["label"],
                "verification_status": "verified"
            }}
        )
        await create_notification(influencer_id, "Tier Updated!", f"You've been assigned the {tier['label']} badge!", "general")
        return {"message": f"Assigned {tier['label']} tier"}
    else:
        await db.influencer_profiles.update_one(
            {"user_id": influencer_id},
            {"$unset": {"tier_id": "", "tier_name": "", "tier_color": "", "tier_label": ""}, "$set": {"follower_tier": None}}
        )
        return {"message": "Tier removed"}

# ======================== SOCIAL FEED ========================

NICHE_TAGS = [
    "Fashion", "Beauty", "Tech", "Gaming", "Food", "Fitness",
    "Travel", "Lifestyle", "Education", "Music", "Comedy", "Business",
    "Health", "Photography", "Art", "Sports", "Finance", "Entertainment"
]

@api_router.get("/feed/niches")
async def get_niche_tags():
    return NICHE_TAGS

@api_router.post("/feed/posts")
async def create_feed_post(request: Request):
    user = await get_current_user(request)
    body = await request.json()
    
    text = body.get("text", "").strip()
    image_base64 = body.get("image_base64")
    tags = body.get("tags", [])
    
    if not text and not image_base64:
        raise HTTPException(status_code=400, detail="Post must have text or image")
    
    # Get user profile info
    display_name = user.get("name", "User")
    profile_picture = user.get("picture")
    
    if user["role"] == "influencer":
        profile = await db.influencer_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
        if profile:
            display_name = profile.get("display_name") or display_name
            profile_picture = profile.get("profile_picture") or profile_picture
    elif user["role"] == "brand":
        profile = await db.brand_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
        if profile:
            display_name = profile.get("company_name") or display_name
            profile_picture = profile.get("profile_picture") or profile_picture
    
    post = {
        "post_id": f"post_{uuid.uuid4().hex[:12]}",
        "user_id": user["user_id"],
        "user_role": user["role"],
        "user_name": display_name,
        "user_picture": profile_picture,
        "text": text,
        "image_base64": image_base64,
        "tags": [t for t in tags if t in NICHE_TAGS][:5],
        "likes": [],
        "like_count": 0,
        "comment_count": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.feed_posts.insert_one(post)
    post.pop("_id", None)
    return post

@api_router.get("/feed/posts")
async def get_feed_posts(request: Request, filter_type: str = "all", niche: str = None, page: int = 1, limit: int = 20):
    user = await get_current_user(request)
    
    query = {}
    if filter_type == "influencer":
        query["user_role"] = "influencer"
    elif filter_type == "brand":
        query["user_role"] = "brand"
    
    if niche and niche in NICHE_TAGS:
        query["tags"] = niche
    
    skip = (page - 1) * limit
    total = await db.feed_posts.count_documents(query)
    posts = await db.feed_posts.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    # Add user's like status
    for post in posts:
        post["is_liked"] = user["user_id"] in post.get("likes", [])
        post.pop("likes", None)  # Don't send full likes array
    
    return {
        "posts": posts,
        "total": total,
        "page": page,
        "has_more": skip + limit < total
    }

@api_router.post("/feed/posts/{post_id}/like")
async def toggle_like_post(post_id: str, request: Request):
    user = await get_current_user(request)
    
    post = await db.feed_posts.find_one({"post_id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    likes = post.get("likes", [])
    if user["user_id"] in likes:
        await db.feed_posts.update_one(
            {"post_id": post_id},
            {"$pull": {"likes": user["user_id"]}, "$inc": {"like_count": -1}}
        )
        return {"liked": False, "like_count": post.get("like_count", 1) - 1}
    else:
        await db.feed_posts.update_one(
            {"post_id": post_id},
            {"$push": {"likes": user["user_id"]}, "$inc": {"like_count": 1}}
        )
        # Notify post owner
        if post["user_id"] != user["user_id"]:
            liker_name = user.get("name", "Someone")
            await create_notification(
                post["user_id"],
                "New Like",
                f"{liker_name} liked your post",
                "system"
            )
        return {"liked": True, "like_count": post.get("like_count", 0) + 1}

@api_router.post("/feed/posts/{post_id}/comments")
async def add_comment(post_id: str, request: Request):
    user = await get_current_user(request)
    body = await request.json()
    
    text = body.get("text", "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Comment text is required")
    
    post = await db.feed_posts.find_one({"post_id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    # Get commenter profile
    display_name = user.get("name", "User")
    profile_picture = user.get("picture")
    if user["role"] == "influencer":
        profile = await db.influencer_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
        if profile:
            display_name = profile.get("display_name") or display_name
            profile_picture = profile.get("profile_picture") or profile_picture
    elif user["role"] == "brand":
        profile = await db.brand_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
        if profile:
            display_name = profile.get("company_name") or display_name
            profile_picture = profile.get("profile_picture") or profile_picture
    
    comment = {
        "comment_id": f"cmt_{uuid.uuid4().hex[:12]}",
        "post_id": post_id,
        "user_id": user["user_id"],
        "user_role": user["role"],
        "user_name": display_name,
        "user_picture": profile_picture,
        "text": text,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.feed_comments.insert_one(comment)
    await db.feed_posts.update_one({"post_id": post_id}, {"$inc": {"comment_count": 1}})
    
    # Notify post owner
    if post["user_id"] != user["user_id"]:
        await create_notification(
            post["user_id"],
            "New Comment",
            f"{display_name} commented on your post",
            "system"
        )
    
    comment.pop("_id", None)
    return comment

@api_router.get("/feed/posts/{post_id}/comments")
async def get_comments(post_id: str, request: Request):
    await get_current_user(request)
    comments = await db.feed_comments.find({"post_id": post_id}, {"_id": 0}).sort("created_at", 1).to_list(100)
    return comments

@api_router.delete("/feed/posts/{post_id}")
async def delete_feed_post(post_id: str, request: Request):
    user = await get_current_user(request)
    
    post = await db.feed_posts.find_one({"post_id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    if post["user_id"] != user["user_id"] and user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to delete this post")
    
    await db.feed_posts.delete_one({"post_id": post_id})
    await db.feed_comments.delete_many({"post_id": post_id})
    return {"message": "Post deleted"}

@api_router.delete("/feed/comments/{comment_id}")
async def delete_feed_comment(comment_id: str, request: Request):
    """Delete a comment — allowed by comment author, post owner, or admin"""
    user = await get_current_user(request)
    comment = await db.feed_comments.find_one({"comment_id": comment_id}, {"_id": 0})
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    post = await db.feed_posts.find_one({"post_id": comment["post_id"]}, {"_id": 0})
    is_comment_author = comment["user_id"] == user["user_id"]
    is_post_owner = post and post["user_id"] == user["user_id"]
    is_admin = user["role"] == "admin"
    
    if not (is_comment_author or is_post_owner or is_admin):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.feed_comments.delete_one({"comment_id": comment_id})
    await db.feed_posts.update_one({"post_id": comment["post_id"]}, {"$inc": {"comment_count": -1}})
    return {"message": "Comment deleted"}

@api_router.post("/feed/report")
async def report_content(request: Request):
    """Report a post or comment"""
    user = await get_current_user(request)
    body = await request.json()
    content_type = body.get("content_type")  # "post" or "comment"
    content_id = body.get("content_id")
    reason = body.get("reason", "")
    
    if content_type not in ("post", "comment") or not content_id or not reason:
        raise HTTPException(status_code=400, detail="content_type, content_id, and reason required")
    
    # Prevent duplicate reports
    existing = await db.reports.find_one({"content_id": content_id, "reporter_id": user["user_id"]})
    if existing:
        raise HTTPException(status_code=400, detail="You already reported this content")
    
    # Fetch content snapshot
    if content_type == "post":
        content = await db.feed_posts.find_one({"post_id": content_id}, {"_id": 0})
    else:
        content = await db.feed_comments.find_one({"comment_id": content_id}, {"_id": 0})
    if not content:
        raise HTTPException(status_code=404, detail="Content not found")
    
    report = {
        "report_id": f"rpt_{uuid.uuid4().hex[:10]}",
        "content_type": content_type,
        "content_id": content_id,
        "content_text": content.get("text", ""),
        "content_user_id": content.get("user_id"),
        "content_user_name": content.get("user_name"),
        "reporter_id": user["user_id"],
        "reporter_name": user.get("name", ""),
        "reason": reason,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.reports.insert_one(report)
    return {"message": "Report submitted. Our team will review it."}

@api_router.get("/admin/reports")
async def admin_get_reports(request: Request):
    await require_role(request, ["admin"])
    reports = await db.reports.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return reports

@api_router.post("/admin/reports/{report_id}/resolve")
async def admin_resolve_report(report_id: str, request: Request):
    await require_role(request, ["admin"])
    body = await request.json()
    action = body.get("action")  # "dismiss", "delete_content", "delete_and_ban"
    
    report = await db.reports.find_one({"report_id": report_id}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    if action == "delete_content":
        if report["content_type"] == "post":
            await db.feed_posts.delete_one({"post_id": report["content_id"]})
            await db.feed_comments.delete_many({"post_id": report["content_id"]})
        else:
            cmt = await db.feed_comments.find_one({"comment_id": report["content_id"]})
            if cmt:
                await db.feed_comments.delete_one({"comment_id": report["content_id"]})
                await db.feed_posts.update_one({"post_id": cmt["post_id"]}, {"$inc": {"comment_count": -1}})
    
    await db.reports.update_many(
        {"content_id": report["content_id"]},
        {"$set": {"status": "resolved", "resolved_action": action, "resolved_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": f"Report resolved with action: {action}"}

app.include_router(api_router, prefix="/api")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
