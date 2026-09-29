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
- `users`: user_id, email, role, auth_provider, referral_code, referred_by
- `influencer_profiles`: user_id, display_name, platforms, followers, verified_tier
- `brand_profiles`: user_id, company_name, description
- `campaigns`: campaign_id, brand_id, platform, budget, locked_budget, admin_fee_paid
- `submissions`: submission_id, campaign_id, influencer_id, proof_url, gross_amount, admin_fee, fee_percentage, amount_earned
- `wallets`: user_id, balance, pending_clearance, referral_earnings, total_earned
- `brand_wallets`: user_id, balance, total_deposited, total_spent, locked_in_campaigns
- `admin_wallet`: wallet_id, balance, total_from_brands, total_from_influencers
- `transactions`: transaction_id, type, campaign_id, brand_id, influencer_id, gross_amount, admin_fee, fee details (AUDIT TRAIL)
- `referral_bonuses`: bonus_id, referrer_id, referred_id, bonus_type, bonus_amount
- `platform_settings`: influencer_fee_percentage, brand_fee_percentage, referral percentages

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
- Public Brand/Influencer Profile pages
- Referral code system (auto-generated on registration)
- Referral bonus processing (configurable % for brands and influencers)
- Admin-configurable referral commission rates

### Phase 3 - Social Feed (DONE - Feb 2026)
- Social feed with post creation, likes, comments
- Niche tag filtering (18 predefined tags)
- Role-based filter tabs

### Phase 4 - System Improvements (DONE - Feb 2026)
- Screenshot file upload system
- Link tracking for commission campaigns
- Notification system with unread badges
- Password reset via security question

### Phase 5 - Marketplace & Analytics (DONE - Mar 2026)
- Brand Influencer Directory
- Campaign Invitations & Analytics Dashboard
- Public Portfolio URLs
- AI Vision Enhanced

### Phase 6 - Admin Verification Enhancement (DONE - Mar 2026)
- Enhanced Verification Queue with social media links

### Phase 7 - Admin Dashboard & Push Notifications (DONE - Mar 2026)
- Redesigned Admin Dashboard, Brand Approval, User Management
- Web Push Notifications, Sound Alerts
- Notification Composer (broadcast)

### Phase 8 - Campaign Upgrade & Premium Deposit (DONE - Mar 2026)
- Multi-Format Campaign Creation (target_link, campaign_image)
- Manual Admin Task Review (replaced AI auto-verification)
- Premium Deposit UI (3-step modal)

### Phase 9 - Currency Fix & Admin Payment Settings (DONE - Mar 2026)
- Universal ৳ (BDT) currency
- Admin Payment Settings CRUD

### Phase 10 - Support System (DONE - Mar 2026)
- Admin Support Center (Inbox + Settings)
- User Support Widget (Live Chat + WhatsApp)

### Phase 11 - Smart Match Score & Invitation System (DONE - Mar 2026)
- Smart Match Score (0-100%) on task cards
- Invitation modal (accept/decline)

### Database Reset & Object Storage Migration (DONE - Mar 2026)
- Database wiped for fresh launch
- Emergent Object Storage integration

### Two-Way Commission System Fix (DONE - Sep 2026)
- **Bug Fix**: `approve_submission` now correctly increments `brand_wallets.total_spent` (was missing)
- **Bug Fix**: `process_task_review` referral bonus now uses net_amount instead of gross pay_amount
- **Enhancement**: Both approval endpoints now store full fee breakdown in submission records (gross_amount, admin_fee, fee_percentage)
- **Enhancement**: Transaction audit trail - all fee collections recorded in `transactions` collection with full breakdown
- **Enhancement**: New `GET /api/admin/transactions` endpoint for transaction history
- **Enhancement**: Finance Dashboard now shows `total_fees_collected` computed field and `total_gross_paid`
- **Enhancement**: New "Transaction Log" tab in Admin Finance page showing all recorded transactions with type, amounts, and fee details
- **Testing**: 26/26 tests passed (100% backend + frontend)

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
- Refactor `server.py` (>3200 lines) into modular FastAPI routers

---

## Key API Endpoints
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/influencer/profile`, `PUT /api/influencer/profile`
- `GET /api/influencer/tasks`, `POST /api/influencer/submit`
- `POST /api/brand/campaigns`, `GET /api/brand/campaigns`
- `POST /api/brand/submissions/{id}/approve` (brand approves — triggers influencer fee)
- `POST /api/brand/deposit`, `GET /api/brand/wallet`
- `GET /api/admin/finance` (includes total_fees_collected)
- `GET /api/admin/transactions` (transaction audit trail)
- `PUT /api/admin/settings/fees` (update fee percentages)
- `POST /api/admin/task-review/{id}/process` (admin approves/rejects — triggers influencer fee)
- `POST /api/admin/deposits/{id}/process` (approve/reject deposit)
- `GET /api/profile/brand/{user_id}`, `GET /api/profile/influencer/{user_id}`
- `GET /api/support/config`, `GET /api/chat/conversations`
