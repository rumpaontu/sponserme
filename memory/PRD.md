# SponsorMe - Product Requirements Document

## Original Problem Statement
**Project Name**: SponsorMe  
**Tagline**: "Your Content, Our Sponsorship."  
**UI Style**: Premium Minimalist, Stripe-inspired White/Royal Purple/Cyan theme.

### Core Requirements
1. **Multi-Platform Onboarding (Influencer Side)**: Social links, manual verification tier
2. **Brand Campaign Creator**: Follower threshold, Fixed Pay / Commission models, Budgeting
3. **Influencer Portal & Task Feed**: Tier Lockdown, Task submission via screenshots, Wallet
4. **Super Admin Panel**: Verification queue, Global Profit Control, Finance Dashboard, Manual Payouts
5. **AI Automation**: Gemini 3 Flash vision scanning for Brand Logo/Engagement on screenshots

### Currency
- All monetary values use ৳ (Bangladeshi Taka) symbol — targeted for Bangladeshi market
- SendGrid Email Notifications

### Integrations
- JWT & Emergent Google Auth
- Gemini 3 Flash (via Emergent LLM Key)

---

## Architecture
- **Frontend**: React + TailwindCSS + Shadcn UI
- **Backend**: FastAPI (monolithic server.py) + Motor (Async MongoDB)
- **Database**: MongoDB
- **Auth**: JWT + Emergent Google OAuth

### Key DB Collections
- `users`: user_id, email, role, auth_provider, referral_code, referred_by
- `influencer_profiles`: user_id, display_name, platforms, followers, verified_tier
- `brand_profiles`: user_id, company_name, description
- `campaigns`: campaign_id, brand_id, platform, budget, locked_budget
- `submissions`: submission_id, campaign_id, influencer_id, proof_url, ai_verification_status
- `wallets`: user_id, balance, pending_clearance, referral_earnings
- `brand_wallets`: user_id, balance, total_deposited, total_spent, locked_in_campaigns
- `referral_bonuses`: bonus_id, referrer_id, referred_id, bonus_type, bonus_amount

---

## Completed Features

### Phase 1 - Core MVP (DONE)
- Multi-Platform Onboarding & Auth system (JWT + Google OAuth)
- Brand Campaign Creator & Influencer Task Feed
- Super Admin Panel (Verification, Finance, Payouts)
- Profile Pictures & Brand Identity upload
- Dual Commission System (Influencer deductions & Brand service fees)
- Brand Wallet & Deposit Workflow (manual admin approval)

### Phase 2 - Public Profiles & Referrals (DONE - Feb 2026)
- Public Brand Profile page (`/profile/brand/:userId`) with stats
- Public Influencer Profile page (`/profile/influencer/:userId`) with stats
- Referral code system (auto-generated on registration)
- Referral code input on Registration form (supports URL param `?ref=CODE`)
- Referral bonus processing (configurable % for brands and influencers)
- Referral stats display in Influencer & Brand wallets
- Referral code + link display on Influencer Profile and Brand Profile pages
- Clickable profile links in Task Feed and Campaign Submissions
- Admin-configurable referral commission rates in Finance panel (default 2% brand, 1% influencer)
- All currency displayed as ৳ (Bangladeshi Taka)

### Phase 3 - Social Feed (DONE - Feb 2026)
- Social feed (like Facebook/Instagram) accessible from `/feed` for all roles
- Post creation: Text + Image (base64) + up to 5 niche tags
- 18 predefined niche tags (Fashion, Beauty, Tech, Gaming, Food, Fitness, etc.)
- Filter tabs: All / Influencers / Brands / By Niche dropdown
- Like toggle with real-time count update + notifications
- Comment system with threaded display
- Delete own posts (admin can delete any)
- Clickable user profiles in post headers
- Feed sidebar item added for Influencer and Brand dashboards

### Phase 4 - System Improvements (DONE - Feb 2026)
- Screenshot file upload system (`/api/upload/image`) — validates type & 5MB limit, serves from `/uploads/`
- Link tracking for commission campaigns (`/api/t/{submission_id}`) — tracks clicks, returns redirect URL
- Notification system upgrade — unread count badge on bell icon (auto-refreshes 30s), full Notifications page with mark-as-read
- Password reset via security question — 4-step flow (email → security Q → new password → success), no email needed
- Registration now includes security question selection + answer for password recovery
- Login page includes "Forgot password?" link

### Phase 5 - Marketplace & Analytics (DONE - Mar 2026)
- **Brand Influencer Directory** (`/brand/directory`) — searchable, filterable by category/tier/followers, sortable by success rate/earned/completed
- **Campaign Invitations** — brands invite influencers with notification
- **Campaign Analytics Dashboard** (`/brand/campaigns/:id/analytics`) — real-time stats: submissions, AI approval/rejection, budget spent/remaining, clicks
- **Public Portfolio URLs** (`/u/username`) — shareable pages for influencers and brands, auto-generated username
- **Niche/Category Selection** — influencers pick up to 5 categories (Fashion, Tech, etc.) on profile
- **Portfolio Links** — shareable URL displayed on both influencer and brand profile pages
- **AI Vision Enhanced** — auto-notifies brand + influencer on AI verification results (approvals + rejections)
- Currency: ৳ (Bangladeshi Taka) everywhere

### Phase 6 - Admin Verification Enhancement (DONE - Mar 2026)
- **Enhanced Verification Queue** — redesigned admin verification cards with:
  - Prominent social media link buttons (Facebook/Instagram/TikTok/YouTube) with platform-colored styling
  - "View Profile" button linking to public portfolio (`/u/username`)
  - Bio, categories, and username display
  - Profile picture support
  - "No social media links submitted" indicator when links are missing
  - Clean "Assign Tier & Approve" footer section
- Backend enriched to include `username`, `profile_picture`, and `categories` in verification queue API

### Phase 7 - Admin Dashboard Upgrade & Push Notifications (DONE - Mar 2026)
- **Redesigned Admin Dashboard** — quick action cards with live counts for Influencer Approval, Brand Approval, User Management, Broadcast, Revenue, Payouts
- **Brand Approval System** — dedicated approval queue for new brand signups (`brand_status: pending/approved/rejected`), backfilled existing brands as approved
- **User Management** — full user table with search, role/status filters, Suspend/Unsuspend/Delete actions with confirmation dialogs
- **Suspended users blocked from login** (403 response)
- **Notification Composer** — admin can broadcast messages to All Users, Influencers Only, Brands Only, or Individual User with search, confirmation dialog, and sent history
- **Web Push Notifications** — VAPID key-based push subscriptions, service worker (`sw-push.js`), auto-subscribe on login, push delivery via `pywebpush`
- **Sound Alerts** — premium synthesized ping sound (Web Audio API, zero-file) plays when new notifications arrive (15s polling)
- **Updated Sidebar** — 8 admin nav items: Dashboard, Influencer Approval, Brand Approval, Task Review, User Management, Broadcast, Finance, Payouts

### Phase 8 - Campaign Upgrade, Manual Verification & Premium Deposit (DONE - Mar 2026)
- **Multi-Format Campaign Creation** — new `target_link` field (social media URL) and `campaign_image_url` field (banner/product image upload) in campaign creation
- **Influencer Task Feed** — shows target link as clickable external link and campaign image with click-to-enlarge
- **Manual Admin Task Review** — replaced AI Vision auto-verification with manual admin review:
  - `GET /admin/task-review`: split-panel view (campaign requirements vs influencer screenshot)
  - `POST /admin/task-review/{id}/process`: approve (auto-credits wallet, deducts budget, applies fees) or reject (frees slot, notifies influencer)
  - Admin receives in-app notification when influencer submits
- **Premium Deposit UI** — 3-step modal flow:
  1. Select Payment Method (dynamic from admin settings)
  2. See Number & Send Money (copy to clipboard, instructions)
  3. Submit Proof (Transaction ID + mandatory payment screenshot upload)
- **Enhanced Deposit Proof** — admin deposit review now shows payment screenshots with click-to-enlarge
- **Click-to-Enlarge** — implemented across Task Review, Finance deposits, and Influencer Tasks pages

### Phase 9 - Currency Fix & Admin Payment Settings (DONE - Mar 2026)
- **Removed ALL `$` symbols** — replaced `DollarSign` lucide-react icon with `Banknote` across all pages (Landing, Brand Dashboard, Campaigns, Influencer Tasks, Admin Finance, Payouts, DashboardLayout)
- **Fixed backend `$` strings** — withdrawal notification messages now use `৳` instead of `$`
- **Universal ৳ (BDT) currency** — verified clean format (`৳100`, `৳500`) across the entire platform
- **Admin Payment Settings** (`/admin/payment-settings`):
  - CRUD for payment methods: Add, Edit, Delete with dialog form
  - Fields: Method Name, Account Number, Account Type (Personal/Agent/Merchant), Logo upload, Active/Disabled toggle
  - Default seed: bKash, Nagad, Rocket on first startup
- **Dynamic Brand Deposit** — deposit page fetches only active methods from `/api/payment-methods/active`
  - Admin-uploaded logos rendered next to method names
  - "Deposit temporarily unavailable" safety message when all methods disabled
  - Account number with copy-to-clipboard in Step 2

---

### Bug Fix - Admin Actions & Profile Sync (DONE - Mar 2026)
- **Fixed Task Approval/Rejection**: Added missing `toast` import to `TaskReview.js`
- **Fixed Deposit Approval/Rejection**: Added missing `toast` import to `Finance.js`
- **Fixed Login Crash (500→401)**: `verify_password()` crashed with `ValueError: Invalid salt` for Google OAuth accounts (no password hash). Added null check + try/except.
- **Fixed Google OAuth Token (CRITICAL)**: `/api/auth/session` was NOT returning a JWT token. All API calls after Google login used `Bearer null` → 401. Now generates JWT and stores in localStorage.
- **Fixed Mobile Profile Save**: Base64 in JSON body exceeded CDN limit. Three-layer fix: frontend compresses + uploads via multipart, backend auto-converts base64→file, DB cleanup.
- **Fixed Verification Status Display**: Null/undefined status now shows "Pending" not "Rejected"

### Database Reset & Object Storage Migration (DONE - Mar 2026)
- **Database Reset**: Cleared all test data (113 users, 56 profiles, 10 campaigns, 232 notifications, etc.). Preserved admin account, payment methods, platform settings, support config.
- **Emergent Object Storage**: Migrated file uploads from ephemeral local filesystem to persistent cloud object storage. New files served via `/api/files/...`, legacy local files still served via `/api/uploads/...`.

### Bug Fix - checkEligibility Matching Logic (DONE - Mar 2026)
- **Platform Detection Fallback**: When `verified_platforms` is empty, platforms are now detected from social URL fields (facebook_url→facebook, instagram_url→instagram, etc.)
- **Case-Insensitive Matching**: All tier, platform, and category comparisons normalized to lowercase
- **Flexible Platform Matching**: At least ONE platform overlap grants full platform score (not proportional). Only completely missing platforms block application.
- **Specific Failure Reasons**: `match_details` array lists exact missing requirements (e.g., "Requires 10k+ followers; You have 5k+")

### Phase 11 - Smart Match Score & Invitation System (DONE - Mar 2026)
- **Smart Match Score**: All active campaigns visible to verified influencers regardless of tier. Each card shows match_score (0-100%) badge. Score = tier(40pts) + platform(40pts) + category(20pts).
- **Conditional Apply Button**: Matching campaigns have active "Submit Screenshot" button. Non-matching show "Requirements Not Met" with popover listing missing requirements.
- **Invitation System**: `GET /api/influencer/invitations` returns invitations with full campaign details. `POST /api/influencer/invitations/{id}/respond` accepts/declines with reason. Modal shows brand logo, budget, deadline, deliverables, Accept/Decline buttons.
- **Decline Reason Sync**: Decline reason sent to backend and included in brand notification.
- **Notification Navigation**: Clicking invitation notification navigates to /influencer/tasks.
- **Toast Import Sweep**: Fixed missing toast imports in brand/Wallet.js, influencer/Tasks.js, admin/PaymentSettings.js, brand/CreateCampaign.js.

### Phase 10 - Support System (DONE - Mar 2026)
- **Admin Support Center** (`/admin/support`) — dual-tab interface (Inbox + Settings)
  - Settings: WhatsApp number config + Live Chat toggle (enable/disable widget)
  - Inbox: Real-time conversation list with unread badges, click to view messages, send replies
  - Read receipts (single check = sent, double check = read)
  - Sound alerts when new messages arrive (8s polling for conversations, 6s for messages)
- **User Support Widget** — floating chat bubble (bottom-right) for influencer/brand users
  - Menu with Live Chat + WhatsApp options
  - Live Chat: real-time messaging with admin, unread badge when widget closed
  - WhatsApp: opens wa.me link with admin-configured number
  - Hidden for admin users, hidden when both options disabled
  - Sound alerts for new admin replies (5s polling when open, 15s when closed)
- **Backend**: Support config (`support_config` collection), Chat conversations + messages (`chat_conversations`, `chat_messages`)

---

## Pending / Upcoming Tasks

### P0 - AI Vision E2E (DONE - Mar 2026)
- AI Vision (Gemini 3 Flash) fully integrated and tested E2E
- Auto-notifies both on approvals and rejections

### P1 - Link Tracking Frontend (NOT STARTED)
- Build UI for commission/affiliate campaign link tracking (backend endpoints exist)

### P2 - SendGrid Email Notifications (NOT STARTED — Needs API Key)
- Email notifications for task matching
- Influencer receive emails when campaigns match their tier
- Requires user's SendGrid API key

### P3 - Additional Features (NOT STARTED)
- In-app messaging between Brand & Influencer
- Video post support in Social Feed
- Trending posts section in Social Feed

### P4 - Refactoring (NOT STARTED)
- Refactor `server.py` (>2800 lines) into modular FastAPI routers

---

## Key API Endpoints
- `POST /api/auth/register` (with optional referral_code)
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/influencer/profile`, `PUT /api/influencer/profile`
- `GET /api/influencer/tasks`, `POST /api/influencer/submit`
- `POST /api/brand/campaigns`, `GET /api/brand/campaigns`
- `POST /api/brand/deposit`, `GET /api/brand/wallet`
- `GET /api/admin/finance`, `PUT /api/admin/finance/settings`
- `GET /api/profile/brand/{user_id}` (public profile)
- `GET /api/profile/influencer/{user_id}` (public profile)
- `GET /api/referral/stats`
- `GET /api/support/config` (public)
- `GET /api/admin/support-config`, `PUT /api/admin/support-config`
- `GET /api/chat/conversations`, `GET /api/chat/messages/{id}`, `POST /api/chat/admin/reply/{id}`
- `POST /api/chat/send`, `GET /api/chat/my-conversation`
