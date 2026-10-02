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

### Integrations
- JWT & Emergent Google Auth
- Gemini 3 Flash (via Emergent LLM Key)
- Emergent Object Storage

---

## Architecture
- **Frontend**: React + TailwindCSS + Shadcn UI
- **Backend**: FastAPI (monolithic server.py) + Motor (Async MongoDB)
- **Database**: MongoDB
- **Auth**: JWT + Emergent Google OAuth
- **Storage**: Emergent Object Storage

### Key DB Collections
- `users`, `influencer_profiles`, `brand_profiles`
- `campaigns`: includes `is_featured`, `featured_until`, `featured_approved`, `featured_fee_paid`, `admin_fee_paid`
- `submissions`: includes `gross_amount`, `admin_fee`, `fee_percentage`, `amount_earned`
- `wallets`, `brand_wallets`, `admin_wallet`
- `transactions`: audit trail (types: `campaign_creation_fee`, `submission_approval`, `featured_campaign_fee`)
- `platform_settings`: `influencer_fee_percentage`, `brand_fee_percentage`, `featured_campaign_fee`, referral percentages
- `referral_bonuses`, `deposits`, `withdrawals`, `notifications`

---

## Completed Features

### Phase 1-9 (DONE - Mar 2026)
- Core MVP: Auth (JWT + Google OAuth), Campaign Creator, Task Feed, Admin Panel
- Public Profiles & Referrals, Social Feed, System Improvements
- Marketplace & Analytics, Admin Verification, Push Notifications
- Campaign Upgrade, Premium Deposit, Currency Fix, Payment Settings

### Phase 10-11 (DONE - Mar 2026)
- Support System (Admin Live Chat + WhatsApp Widget)
- Smart Match Score & Invitation System

### Database Reset & Object Storage Migration (DONE - Mar 2026)

### Two-Way Commission System Fix (DONE - Sep 2026)
- Fixed `approve_submission` total_spent tracking & referral bonus consistency
- Transaction audit trail in `transactions` collection
- Finance Dashboard shows `total_fees_collected`, Transaction Log tab
- All 26 tests passed (iteration 17)

### Featured/Boosted Campaign System (DONE - Sep 2026)
- **Admin Campaign Management Page** (`/admin/campaigns`): Search, filter (All/Featured/Active/Completed), Feature/Remove toggle buttons
- **Brand Boost Action**: `POST /api/brand/campaigns/{id}/feature` — pays flat fee (default ৳500) from wallet, credits admin, marks campaign as featured for 7 days
- **Feed Sorting**: Influencer task feed sorts featured campaigns to the very top (before high match-score non-featured)
- **Featured Campaign Banner**: Orange gradient banner with sparkle icon on influencer task cards
- **Admin Controls**: `POST /api/admin/campaigns/{id}/feature` — manually activate/remove featured status
- **Configurable Fee**: `featured_campaign_fee` in Admin Finance → Fee Settings (default ৳500 per 7-day boost)
- **Transaction Logging**: `featured_campaign_fee` type in Transaction Log with campaign details & boost days
- **Brand UI**: "Boost" button (amber star) on active non-featured campaigns, "Boosted" badge on featured ones
- All 12+ tests passed (iteration 18)

### Live Platform Metrics Banner (DONE - Oct 2026)
- `LiveStatsBanner` component with CountUp animation + intersection observer
- Public `GET /api/v1/stats/live` endpoint (no auth required)
- 4 stats: Creators, Brands, Campaigns, Total Paid Out (৳)
- Responsive: 4-col desktop, 2x2 mobile
- Animated indigo pulse dot header badge

### Dynamic Influencer Tier Badge System (DONE - Oct 2026)
- **Admin Tier Management** (`/admin/tiers`): Full CRUD — add, edit, delete tiers with name, label, min_followers, color theme (8 presets), sort order, active toggle
- **Default Tiers Seeded**: 1K+ (Indigo), 5K+ (Blue), 10K+ (Purple), 50K+ (Emerald), 100K+ (Gold)
- **Admin Tier Assignment**: Admin can assign/override any influencer's tier from User Management table via dropdown
- **Homepage Dynamic Badges**: Replaced hardcoded tiers with DB-fetched colored badges under "Verified Influencer Tiers"
- **Profile Integration**: Influencer Profile, Public Portfolio, Brand Directory all show dynamic colored tier badges
- **DB Collections**: `influencer_tiers` (CRUD), `influencer_profiles` updated with `tier_id`, `tier_name`, `tier_color`, `tier_label`
- All 13+ tests passed (iteration 19)

---

## Pending / Upcoming Tasks

### P1 - Link Tracking Frontend (NOT STARTED)
- Build UI for commission/affiliate campaign link tracking (backend endpoints exist)

### P2 - SendGrid Email Notifications (NOT STARTED — Needs API Key)
- Email notifications for task matching

### P3 - Additional Features (NOT STARTED)
- In-app messaging between Brand & Influencer
- Video post support in Social Feed
- Trending posts section in Social Feed

### P4 - Refactoring (NOT STARTED)
- Refactor `server.py` (>3400 lines) into modular FastAPI routers

---

## Key API Endpoints
- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- Influencer: `GET /api/influencer/tasks` (featured-first sort), `POST /api/influencer/submit`
- Brand: `POST /api/brand/campaigns`, `POST /api/brand/campaigns/{id}/feature`, `GET /api/brand/featured-fee`
- Brand Approval: `POST /api/brand/submissions/{id}/approve`
- Admin Finance: `GET /api/admin/finance`, `PUT /api/admin/settings/fees`, `GET /api/admin/transactions`
- Admin Campaigns: `GET /api/admin/campaigns`, `POST /api/admin/campaigns/{id}/feature`
- Admin Tasks: `POST /api/admin/task-review/{id}/process`
- Deposits/Withdrawals: `POST /api/admin/deposits/{id}/process`, `POST /api/admin/withdrawals/{id}/process`
