# SponsorMe - Product Requirements Document

## Project Overview
**Name:** SponsorMe  
**Tagline:** "Your Content, Our Sponsorship."  
**Created:** January 2026  
**Status:** MVP Complete

## Original Problem Statement
Build a premium influencer sponsorship platform with:
- Multi-Platform Onboarding (Influencer Side) with Facebook, Instagram, TikTok, YouTube
- Manual Verification with Tier Assignment (1k+, 5k+, 10k+, 50k+, 100k+)
- Brand Campaign Creator with targeting and dual payment models
- Influencer Portal with tier-locked task feed
- Super Admin Panel with verification queue, finance dashboard, and payouts
- AI Vision for screenshot verification (Gemini 3 Flash)
- Notification system (in-app + email)

## User Personas

### 1. Influencer
- Signs up and connects social profiles
- Waits for admin verification
- Browses tasks matching their tier
- Submits screenshots or gets tracking links
- Earns through fixed pay or commissions
- Withdraws earnings via bKash/Nagad/Rocket

### 2. Brand
- Creates marketing campaigns
- Sets targeting criteria (platform, follower tier)
- Chooses payment model (fixed or commission)
- Reviews and approves influencer submissions
- Tracks campaign performance

### 3. Admin
- Reviews verification queue
- Assigns tiers to influencers
- Manages platform service fee
- Processes withdrawal requests
- Monitors platform finances

## Core Requirements (Static)

### Authentication
- [x] JWT-based email/password login
- [x] Emergent-managed Google OAuth
- [x] Role-based access (influencer, brand, admin)
- [x] Protected routes with role verification

### Influencer Features
- [x] Profile management with social links
- [x] Verification status display
- [x] Task feed with tier lockdown
- [x] Screenshot upload for submissions
- [x] Tracking link generation
- [x] Digital wallet with balance
- [x] Withdrawal requests

### Brand Features
- [x] Campaign creation with targeting
- [x] Platform selection (FB, IG, TikTok, YouTube)
- [x] Follower tier targeting
- [x] Fixed pay and commission models
- [x] Budget and slots management
- [x] Submission review and approval

### Admin Features
- [x] Verification queue with tier buttons
- [x] Global service fee slider (5-50%)
- [x] Finance dashboard
- [x] Payout management (mark as paid)
- [x] Platform statistics

### AI Integration
- [x] Gemini 3 Flash for screenshot analysis
- [x] Brand logo detection
- [x] Public post verification
- [x] Engagement estimation

## What's Been Implemented

### January 2026 - MVP Release
- Complete backend API (FastAPI + MongoDB)
- React frontend with Shadcn UI components
- Premium minimalist design (Royal Purple #6C63FF, Cyan #00D2FF)
- JWT authentication + Google OAuth support
- Full CRUD for all entities
- AI screenshot verification (Gemini 3 Flash)
- Responsive dashboard layouts

### API Endpoints
- Auth: register, login, session, logout, me
- Influencer: profile CRUD, tasks, submissions, wallet
- Brand: profile, campaigns CRUD, submissions review
- Admin: verification queue, verify action, finance, payouts, stats
- Wallet: balance, withdraw, history
- Notifications: list, mark read

## Prioritized Backlog

### P0 - Critical (Next Sprint)
- [ ] Email notifications when tasks match tier (SendGrid integration needs API key)
- [ ] Campaign deadline enforcement
- [ ] Submission rejection with reason

### P1 - High Priority
- [ ] Real payment gateway integration (bKash/Nagad API)
- [ ] Campaign analytics dashboard for brands
- [ ] Influencer search for brands
- [ ] Push notifications

### P2 - Medium Priority
- [ ] Campaign scheduling
- [ ] Bulk verification
- [ ] Export financial reports
- [ ] Multi-language support (Bengali)

### P3 - Nice to Have
- [ ] Direct messaging between brands and influencers
- [ ] Campaign templates
- [ ] Influencer recommendations
- [ ] Social media API integration for follower verification

## Tech Stack
- **Backend:** FastAPI, Motor (async MongoDB), Pydantic
- **Frontend:** React 19, Tailwind CSS, Shadcn UI
- **Database:** MongoDB
- **Auth:** JWT + Emergent Google OAuth
- **AI:** Gemini 3 Flash via Emergent Integrations

## Test Credentials
- **Admin:** admin@sponsorme.com / admin123
- See `/app/memory/test_credentials.md` for full list

## Next Action Items
1. Configure SendGrid API key for email notifications
2. Add campaign analytics for brands
3. Implement campaign deadline checks
4. Add submission rejection flow with reason
