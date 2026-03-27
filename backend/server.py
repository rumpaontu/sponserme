from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, BackgroundTasks, Request
from fastapi.responses import JSONResponse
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

# Create the main app
app = FastAPI(title="SponsorMe API")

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

class Wallet(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    balance: float = 0
    total_earned: float = 0
    total_withdrawn: float = 0
    pending_withdrawal: float = 0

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
    type: Literal["task_match", "submission_status", "payout", "general"]
    is_read: bool = False
    created_at: datetime

class PlatformSettings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    settings_id: str = "global_settings"
    influencer_fee_percentage: float = 10.0  # Fee deducted from influencer earnings
    brand_fee_percentage: float = 5.0  # Fee charged to brand on top of budget
    updated_at: datetime

class VerificationAction(BaseModel):
    influencer_id: str
    action: Literal["approve_1k", "approve_5k", "approve_10k", "approve_50k", "approve_100k", "reject"]
    platforms: Optional[List[str]] = None

# ======================== AUTH HELPERS ========================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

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
    hashed_pw = hash_password(data.password)
    
    user_doc = {
        "user_id": user_id,
        "email": data.email,
        "name": data.name,
        "role": data.role,
        "password_hash": hashed_pw,
        "picture": None,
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
            "company_name": data.name
        }
        await db.brand_profiles.insert_one(profile)
    
    # Create wallet
    wallet = {"user_id": user_id, "balance": 0, "total_earned": 0, "total_withdrawn": 0, "pending_withdrawal": 0}
    await db.wallets.insert_one(wallet)
    
    token = create_token(user_id, data.role)
    return {"token": token, "user": {"user_id": user_id, "email": data.email, "name": data.name, "role": data.role}}

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["user_id"], user["role"])
    return {
        "token": token,
        "user": {
            "user_id": user["user_id"],
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
            "picture": user.get("picture")
        }
    }

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return {
        "user_id": user["user_id"],
        "email": user["email"],
        "name": user["name"],
        "role": user["role"],
        "picture": user.get("picture")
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
    
    response = JSONResponse({
        "user_id": user_id,
        "email": email,
        "name": name,
        "role": role,
        "picture": picture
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
    user_tier = profile.get("follower_tier")
    user_platforms = profile.get("verified_platforms", [])
    
    if not user_tier or not user_platforms:
        return {"tasks": [], "message": "No verified platforms"}
    
    # Find campaigns matching user's tier and platforms
    campaigns = await db.campaigns.find({"status": "active"}, {"_id": 0}).to_list(100)
    matching = []
    
    for c in campaigns:
        campaign_tier = c.get("min_follower_tier")
        if tier_order.get(user_tier, 0) >= tier_order.get(campaign_tier, 0):
            platform_match = any(p in user_platforms for p in c.get("platforms", []))
            if platform_match and c.get("slots_filled", 0) < c.get("slots_available", 0):
                matching.append(c)
    
    return {"tasks": matching}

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
        tracking_link = f"https://sponsorme.app/t/{submission_id}"
    
    submission = {
        "submission_id": submission_id,
        "campaign_id": data.campaign_id,
        "influencer_id": user["user_id"],
        "influencer_name": user["name"],
        "screenshot_base64": data.screenshot_base64,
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
    
    # Schedule AI verification if screenshot provided
    if data.screenshot_base64:
        background_tasks.add_task(verify_screenshot_ai, submission_id, data.screenshot_base64, campaign)
    
    return {"submission_id": submission_id, "tracking_link": tracking_link, "status": "pending"}

# ======================== BRAND ROUTES ========================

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
    if update_data:
        await db.brand_profiles.update_one({"user_id": user["user_id"]}, {"$set": update_data})
    profile = await db.brand_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return profile

@api_router.post("/brand/campaigns")
async def create_campaign(data: CampaignCreate, request: Request):
    user = await require_role(request, ["brand"])
    brand_profile = await db.brand_profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    
    campaign_id = f"camp_{uuid.uuid4().hex[:12]}"
    campaign = {
        "campaign_id": campaign_id,
        "brand_id": user["user_id"],
        "brand_name": brand_profile.get("company_name", user["name"]) if brand_profile else user["name"],
        "title": data.title,
        "description": data.description,
        "brand_logo_url": data.brand_logo_url,
        "platforms": data.platforms,
        "min_follower_tier": data.min_follower_tier,
        "payment_model": data.payment_model,
        "fixed_pay_amount": data.fixed_pay_amount,
        "commission_percentage": data.commission_percentage,
        "total_budget": data.total_budget,
        "remaining_budget": data.total_budget,
        "slots_available": data.slots_available,
        "slots_filled": 0,
        "deadline": data.deadline.isoformat() if data.deadline else None,
        "requirements": data.requirements,
        "status": "active",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.campaigns.insert_one(campaign)
    
    # Notify matching influencers
    await notify_matching_influencers(campaign)
    
    return {"campaign_id": campaign_id, "message": "Campaign created"}

@api_router.get("/brand/campaigns")
async def get_brand_campaigns(request: Request):
    user = await require_role(request, ["brand"])
    campaigns = await db.campaigns.find({"brand_id": user["user_id"]}, {"_id": 0}).to_list(100)
    return campaigns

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
    
    campaign = await db.campaigns.find_one({"campaign_id": submission["campaign_id"], "brand_id": user["user_id"]}, {"_id": 0})
    if not campaign:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Get platform settings for dual fee system
    settings = await db.platform_settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    influencer_fee = settings.get("influencer_fee_percentage", 10) if settings else 10
    
    amount = campaign.get("fixed_pay_amount", 0)
    influencer_amount = amount * (1 - influencer_fee / 100)
    
    await db.submissions.update_one(
        {"submission_id": submission_id},
        {"$set": {"status": "approved", "amount_earned": influencer_amount}}
    )
    
    # Update influencer wallet
    await db.wallets.update_one(
        {"user_id": submission["influencer_id"]},
        {"$inc": {"balance": influencer_amount, "total_earned": influencer_amount}}
    )
    
    # Update campaign budget
    await db.campaigns.update_one(
        {"campaign_id": submission["campaign_id"]},
        {"$inc": {"remaining_budget": -amount}}
    )
    
    # Create notification
    await create_notification(
        submission["influencer_id"],
        "Submission Approved!",
        f"Your submission for '{campaign['title']}' was approved. ${influencer_amount:.2f} added to wallet.",
        "submission_status"
    )
    
    return {"message": "Submission approved", "amount_paid": influencer_amount, "fee_deducted": amount - influencer_amount}

# ======================== WALLET ROUTES ========================

@api_router.get("/wallet")
async def get_wallet(request: Request):
    user = await get_current_user(request)
    wallet = await db.wallets.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not wallet:
        wallet = {"user_id": user["user_id"], "balance": 0, "total_earned": 0, "total_withdrawn": 0, "pending_withdrawal": 0}
        await db.wallets.insert_one(wallet)
    return wallet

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
            result.append({**p, "email": user_doc["email"], "name": user_doc["name"]})
    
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
        
        await db.influencer_profiles.update_one(
            {"user_id": data.influencer_id},
            {"$set": {
                "verification_status": "verified",
                "follower_tier": tier,
                "verified_platforms": platforms
            }}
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
    brand_fee = settings.get("brand_fee_percentage", 5) if settings else 5
    
    # Calculate totals
    submissions = await db.submissions.find({"status": "approved"}, {"_id": 0}).to_list(1000)
    total_paid_to_influencers = sum(s.get("amount_earned", 0) for s in submissions)
    
    # Calculate fees collected
    campaigns = await db.campaigns.find({}, {"_id": 0}).to_list(1000)
    total_brand_budget = sum(c.get("total_budget", 0) for c in campaigns)
    brand_fees_collected = total_brand_budget * (brand_fee / 100)
    
    # Influencer fees (based on gross amounts before deduction)
    gross_influencer_earnings = total_paid_to_influencers / (1 - influencer_fee/100) if influencer_fee < 100 else 0
    influencer_fees_collected = gross_influencer_earnings - total_paid_to_influencers
    
    total_platform_profit = influencer_fees_collected + brand_fees_collected
    
    pending_withdrawals = await db.withdrawals.find({"status": "pending"}, {"_id": 0}).to_list(100)
    pending_amount = sum(w.get("amount", 0) for w in pending_withdrawals)
    
    return {
        "total_revenue": total_paid_to_influencers + total_platform_profit,
        "platform_profit": total_platform_profit,
        "influencer_fees_collected": influencer_fees_collected,
        "brand_fees_collected": brand_fees_collected,
        "total_paid_to_influencers": total_paid_to_influencers,
        "total_brand_budget": total_brand_budget,
        "pending_payouts": pending_amount,
        "influencer_fee_percentage": influencer_fee,
        "brand_fee_percentage": brand_fee
    }

@api_router.put("/admin/settings/fees")
async def update_platform_fees(request: Request):
    user = await require_role(request, ["admin"])
    body = await request.json()
    influencer_fee = body.get("influencer_fee_percentage", 10)
    brand_fee = body.get("brand_fee_percentage", 5)
    
    await db.platform_settings.update_one(
        {"settings_id": "global_settings"},
        {"$set": {
            "influencer_fee_percentage": influencer_fee,
            "brand_fee_percentage": brand_fee,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    return {
        "message": "Fees updated",
        "influencer_fee_percentage": influencer_fee,
        "brand_fee_percentage": brand_fee
    }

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
            f"${withdrawal['amount']:.2f} has been sent to your {withdrawal['payment_method']}.",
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
            f"Your withdrawal of ${withdrawal['amount']:.2f} was rejected. Balance refunded.",
            "payout"
        )
    
    return {"message": f"Withdrawal {action}"}

@api_router.get("/admin/stats")
async def get_admin_stats(request: Request):
    user = await require_role(request, ["admin"])
    
    total_users = await db.users.count_documents({})
    total_influencers = await db.users.count_documents({"role": "influencer"})
    total_brands = await db.users.count_documents({"role": "brand"})
    pending_verifications = await db.influencer_profiles.count_documents({"verification_status": "pending"})
    active_campaigns = await db.campaigns.count_documents({"status": "active"})
    total_submissions = await db.submissions.count_documents({})
    
    return {
        "total_users": total_users,
        "total_influencers": total_influencers,
        "total_brands": total_brands,
        "pending_verifications": pending_verifications,
        "active_campaigns": active_campaigns,
        "total_submissions": total_submissions
    }

@api_router.get("/admin/campaigns")
async def get_all_campaigns(request: Request):
    user = await require_role(request, ["admin"])
    campaigns = await db.campaigns.find({}, {"_id": 0}).to_list(100)
    return campaigns

# ======================== PUBLIC ROUTES ========================

@api_router.get("/campaigns/public")
async def get_public_campaigns():
    """Get active campaigns for public view"""
    campaigns = await db.campaigns.find({"status": "active"}, {"_id": 0}).to_list(20)
    return campaigns

@api_router.get("/track/{submission_id}")
async def track_link(submission_id: str):
    """Track clicks on commission links"""
    await db.submissions.update_one(
        {"submission_id": submission_id},
        {"$inc": {"clicks": 1}}
    )
    return {"tracked": True}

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
        except:
            result = {"raw_response": response, "confidence": 0}
        
        # Determine approval status
        approved = result.get("is_public", False) and result.get("brand_visible", False) and result.get("confidence", 0) >= 70
        
        await db.submissions.update_one(
            {"submission_id": submission_id},
            {"$set": {
                "ai_verification_status": "approved" if approved else "rejected",
                "ai_verification_result": result
            }}
        )
        
        logger.info(f"AI verification complete for {submission_id}: {'approved' if approved else 'rejected'}")
        
    except Exception as e:
        logger.error(f"AI verification error: {e}")
        await db.submissions.update_one(
            {"submission_id": submission_id},
            {"$set": {"ai_verification_status": "pending", "ai_verification_result": {"error": str(e)}}}
        )

# ======================== NOTIFICATION HELPERS ========================

async def create_notification(user_id: str, title: str, message: str, notif_type: str):
    notification = {
        "notification_id": f"notif_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "title": title,
        "message": message,
        "type": notif_type,
        "is_read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.notifications.insert_one(notification)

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

# Include the router
app.include_router(api_router)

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
