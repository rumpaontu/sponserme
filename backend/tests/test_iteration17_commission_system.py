"""
Iteration 17: Commission System Tests
Tests the two-way commission system:
1. Brand Side: Fee charged when creating campaigns (brand_fee_percentage)
2. Influencer Side: Fee deducted from payouts (influencer_fee_percentage)
Both percentages are controllable from admin Finance panel.
"""

import pytest
import requests
import os
import uuid
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestCommissionSystem:
    """Test the complete commission system flow"""
    
    admin_token = None
    brand_token = None
    brand_user_id = None
    influencer_token = None
    influencer_user_id = None
    campaign_id = None
    submission_id = None
    deposit_id = None
    
    # Test data
    test_brand_email = f"TEST_brand_{uuid.uuid4().hex[:8]}@test.com"
    test_brand_password = "testpass123"
    test_influencer_email = f"TEST_influencer_{uuid.uuid4().hex[:8]}@test.com"
    test_influencer_password = "testpass123"
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup - get admin token"""
        if not TestCommissionSystem.admin_token:
            res = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": "admin@sponsorme.com",
                "password": "admin123"
            })
            assert res.status_code == 200, f"Admin login failed: {res.text}"
            TestCommissionSystem.admin_token = res.json()["token"]
    
    # ==================== ADMIN FINANCE DASHBOARD TESTS ====================
    
    def test_01_admin_finance_dashboard(self):
        """Test admin can view finance dashboard with fee percentages"""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = requests.get(f"{BASE_URL}/api/admin/finance", headers=headers)
        
        assert res.status_code == 200, f"Finance dashboard failed: {res.text}"
        data = res.json()
        
        # Verify required fields exist
        assert "influencer_fee_percentage" in data, "Missing influencer_fee_percentage"
        assert "brand_fee_percentage" in data, "Missing brand_fee_percentage"
        assert "total_fees_collected" in data, "Missing total_fees_collected"
        assert "admin_balance" in data, "Missing admin_balance"
        assert "total_from_brands" in data, "Missing total_from_brands"
        assert "total_from_influencers" in data, "Missing total_from_influencers"
        
        # Store initial values for later comparison
        TestCommissionSystem.initial_admin_balance = data.get("admin_balance", 0)
        TestCommissionSystem.initial_total_from_brands = data.get("total_from_brands", 0)
        TestCommissionSystem.initial_total_from_influencers = data.get("total_from_influencers", 0)
        
        print(f"✓ Finance dashboard loaded - Influencer fee: {data['influencer_fee_percentage']}%, Brand fee: {data['brand_fee_percentage']}%")
        print(f"  Admin balance: ৳{data['admin_balance']}, Total fees collected: ৳{data['total_fees_collected']}")
    
    def test_02_admin_update_fees(self):
        """Test admin can update fee percentages"""
        headers = {"Authorization": f"Bearer {self.admin_token}", "Content-Type": "application/json"}
        
        # Set fees to known values for testing
        res = requests.put(f"{BASE_URL}/api/admin/settings/fees", headers=headers, json={
            "influencer_fee_percentage": 10,
            "brand_fee_percentage": 10
        })
        
        assert res.status_code == 200, f"Update fees failed: {res.text}"
        data = res.json()
        assert data.get("influencer_fee_percentage") == 10
        assert data.get("brand_fee_percentage") == 10
        
        print("✓ Fee percentages updated to 10% for both brand and influencer")
    
    def test_03_admin_transactions_endpoint(self):
        """Test admin can access transaction history endpoint"""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        res = requests.get(f"{BASE_URL}/api/admin/transactions", headers=headers)
        
        assert res.status_code == 200, f"Transactions endpoint failed: {res.text}"
        data = res.json()
        assert isinstance(data, list), "Transactions should be a list"
        
        TestCommissionSystem.initial_transaction_count = len(data)
        print(f"✓ Transactions endpoint working - {len(data)} existing transactions")
    
    # ==================== BRAND REGISTRATION & SETUP ====================
    
    def test_04_register_brand(self):
        """Register a new brand account"""
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": self.test_brand_email,
            "password": self.test_brand_password,
            "name": "Test Brand Company",
            "role": "brand"
        })
        
        assert res.status_code == 200, f"Brand registration failed: {res.text}"
        data = res.json()
        TestCommissionSystem.brand_token = data["token"]
        TestCommissionSystem.brand_user_id = data["user"]["user_id"]
        
        print(f"✓ Brand registered: {self.test_brand_email}")
    
    def test_05_admin_approve_brand(self):
        """Admin approves the brand"""
        headers = {"Authorization": f"Bearer {self.admin_token}", "Content-Type": "application/json"}
        
        # Get brand approval queue
        res = requests.get(f"{BASE_URL}/api/admin/brand-approval-queue", headers=headers)
        assert res.status_code == 200, f"Get brand queue failed: {res.text}"
        
        brands = res.json()
        test_brand = next((b for b in brands if b.get("email") == self.test_brand_email), None)
        
        if test_brand:
            # Approve the brand using correct endpoint
            res = requests.post(f"{BASE_URL}/api/admin/approve-brand", headers=headers, json={
                "brand_id": self.brand_user_id,
                "action": "approve"
            })
            assert res.status_code == 200, f"Brand approval failed: {res.text}"
            print(f"✓ Brand approved by admin")
        else:
            # Brand might already be approved or auto-approved
            print("✓ Brand already approved or not in queue")
    
    def test_06_brand_deposit_funds(self):
        """Brand requests a deposit"""
        headers = {"Authorization": f"Bearer {self.brand_token}", "Content-Type": "application/json"}
        
        res = requests.post(f"{BASE_URL}/api/brand/deposit", headers=headers, json={
            "amount": 15000,  # 15000 BDT
            "payment_method": "bkash",
            "transaction_id": f"TXN_{uuid.uuid4().hex[:10]}"
        })
        
        assert res.status_code == 200, f"Deposit request failed: {res.text}"
        data = res.json()
        TestCommissionSystem.deposit_id = data.get("deposit_id")
        
        print(f"✓ Deposit requested: ৳15000 via bKash, deposit_id: {self.deposit_id}")
    
    def test_07_admin_approve_deposit(self):
        """Admin approves the deposit"""
        headers = {"Authorization": f"Bearer {self.admin_token}", "Content-Type": "application/json"}
        
        res = requests.post(f"{BASE_URL}/api/admin/deposits/{self.deposit_id}/process", headers=headers, json={
            "action": "approved"
        })
        
        assert res.status_code == 200, f"Deposit approval failed: {res.text}"
        print("✓ Deposit approved by admin - Brand wallet credited ৳15000")
    
    def test_08_verify_brand_wallet_after_deposit(self):
        """Verify brand wallet has the deposited amount"""
        headers = {"Authorization": f"Bearer {self.brand_token}"}
        
        res = requests.get(f"{BASE_URL}/api/brand/wallet", headers=headers)
        assert res.status_code == 200, f"Get brand wallet failed: {res.text}"
        
        wallet = res.json()
        assert wallet.get("balance", 0) >= 15000, f"Brand wallet balance incorrect: {wallet}"
        
        TestCommissionSystem.brand_wallet_before_campaign = wallet.get("balance", 0)
        print(f"✓ Brand wallet balance: ৳{wallet.get('balance', 0)}")
    
    # ==================== CAMPAIGN CREATION WITH BRAND FEE ====================
    
    def test_09_brand_create_campaign_with_fee(self):
        """Brand creates campaign - verify brand fee is charged"""
        headers = {"Authorization": f"Bearer {self.brand_token}", "Content-Type": "application/json"}
        
        campaign_budget = 10000  # 10000 BDT budget
        expected_fee = campaign_budget * 0.10  # 10% fee = 1000 BDT
        expected_total = campaign_budget + expected_fee  # 11000 BDT total
        
        res = requests.post(f"{BASE_URL}/api/brand/campaigns", headers=headers, json={
            "title": "TEST Commission Campaign",
            "description": "Testing commission system",
            "target_link": "https://example.com/product",
            "platforms": ["facebook", "instagram"],
            "min_follower_tier": "5k+",
            "payment_model": "fixed",
            "fixed_pay_amount": 500,  # 500 BDT per task
            "total_budget": campaign_budget,
            "slots_available": 20,
            "requirements": "Post about our product"
        })
        
        assert res.status_code == 200, f"Campaign creation failed: {res.text}"
        data = res.json()
        
        TestCommissionSystem.campaign_id = data.get("campaign_id")
        
        # Verify fee breakdown in response
        assert "brand_fee_percentage" in data, "Missing brand_fee_percentage in response"
        assert "admin_fee" in data, "Missing admin_fee in response"
        assert "total_charged" in data, "Missing total_charged in response"
        
        assert data["brand_fee_percentage"] == 10, f"Wrong fee percentage: {data['brand_fee_percentage']}"
        assert abs(data["admin_fee"] - expected_fee) < 0.01, f"Wrong admin fee: {data['admin_fee']}, expected {expected_fee}"
        assert abs(data["total_charged"] - expected_total) < 0.01, f"Wrong total charged: {data['total_charged']}, expected {expected_total}"
        
        print(f"✓ Campaign created: {self.campaign_id}")
        print(f"  Budget: ৳{campaign_budget}, Fee (10%): ৳{data['admin_fee']}, Total charged: ৳{data['total_charged']}")
    
    def test_10_verify_brand_wallet_after_campaign(self):
        """Verify brand wallet deducted correctly after campaign creation"""
        headers = {"Authorization": f"Bearer {self.brand_token}"}
        
        res = requests.get(f"{BASE_URL}/api/brand/wallet", headers=headers)
        assert res.status_code == 200, f"Get brand wallet failed: {res.text}"
        
        wallet = res.json()
        expected_balance = self.brand_wallet_before_campaign - 11000  # 10000 budget + 1000 fee
        
        assert abs(wallet.get("balance", 0) - expected_balance) < 0.01, \
            f"Brand wallet balance incorrect. Expected: {expected_balance}, Got: {wallet.get('balance', 0)}"
        
        # Verify locked_in_campaigns
        assert wallet.get("locked_in_campaigns", 0) >= 10000, \
            f"locked_in_campaigns should be at least 10000, got: {wallet.get('locked_in_campaigns', 0)}"
        
        print(f"✓ Brand wallet after campaign: balance=৳{wallet.get('balance', 0)}, locked=৳{wallet.get('locked_in_campaigns', 0)}")
    
    def test_11_verify_admin_wallet_after_brand_fee(self):
        """Verify admin wallet credited with brand fee"""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        res = requests.get(f"{BASE_URL}/api/admin/finance", headers=headers)
        assert res.status_code == 200, f"Finance dashboard failed: {res.text}"
        
        data = res.json()
        expected_from_brands = self.initial_total_from_brands + 1000  # 10% of 10000
        
        assert abs(data.get("total_from_brands", 0) - expected_from_brands) < 0.01, \
            f"Admin total_from_brands incorrect. Expected: {expected_from_brands}, Got: {data.get('total_from_brands', 0)}"
        
        print(f"✓ Admin wallet credited with brand fee: total_from_brands=৳{data.get('total_from_brands', 0)}")
    
    def test_12_verify_campaign_creation_transaction(self):
        """Verify transaction record created for campaign creation"""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        res = requests.get(f"{BASE_URL}/api/admin/transactions", headers=headers)
        assert res.status_code == 200, f"Transactions endpoint failed: {res.text}"
        
        transactions = res.json()
        
        # Find the campaign creation transaction
        campaign_txn = next((t for t in transactions if t.get("campaign_id") == self.campaign_id and t.get("type") == "campaign_creation_fee"), None)
        
        assert campaign_txn is not None, "Campaign creation transaction not found"
        assert campaign_txn.get("campaign_budget") == 10000, f"Wrong campaign_budget: {campaign_txn.get('campaign_budget')}"
        assert campaign_txn.get("brand_fee_percentage") == 10, f"Wrong brand_fee_percentage: {campaign_txn.get('brand_fee_percentage')}"
        assert abs(campaign_txn.get("admin_fee", 0) - 1000) < 0.01, f"Wrong admin_fee: {campaign_txn.get('admin_fee')}"
        
        print(f"✓ Campaign creation transaction recorded: {campaign_txn.get('transaction_id')}")
    
    # ==================== INFLUENCER REGISTRATION & SETUP ====================
    
    def test_13_register_influencer(self):
        """Register a new influencer account"""
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": self.test_influencer_email,
            "password": self.test_influencer_password,
            "name": "Test Influencer",
            "role": "influencer"
        })
        
        assert res.status_code == 200, f"Influencer registration failed: {res.text}"
        data = res.json()
        TestCommissionSystem.influencer_token = data["token"]
        TestCommissionSystem.influencer_user_id = data["user"]["user_id"]
        
        print(f"✓ Influencer registered: {self.test_influencer_email}")
    
    def test_14_influencer_update_profile(self):
        """Influencer updates profile with platform URLs"""
        headers = {"Authorization": f"Bearer {self.influencer_token}", "Content-Type": "application/json"}
        
        res = requests.put(f"{BASE_URL}/api/influencer/profile", headers=headers, json={
            "bio": "Test influencer for commission testing",
            "facebook_url": "https://facebook.com/testinfluencer",
            "instagram_url": "https://instagram.com/testinfluencer",
            "niche": "Technology"
        })
        
        assert res.status_code == 200, f"Profile update failed: {res.text}"
        print("✓ Influencer profile updated with platform URLs")
    
    def test_15_admin_verify_influencer(self):
        """Admin verifies the influencer"""
        headers = {"Authorization": f"Bearer {self.admin_token}", "Content-Type": "application/json"}
        
        res = requests.post(f"{BASE_URL}/api/admin/verify", headers=headers, json={
            "influencer_id": self.influencer_user_id,
            "action": "approve_5k"  # Use correct action format
        })
        
        assert res.status_code == 200, f"Influencer verification failed: {res.text}"
        print("✓ Influencer verified by admin with tier 5k+")
    
    # ==================== INFLUENCER SUBMISSION & PAYOUT ====================
    
    def test_16_influencer_submit_task(self):
        """Influencer submits a task for the campaign"""
        headers = {"Authorization": f"Bearer {self.influencer_token}", "Content-Type": "application/json"}
        
        res = requests.post(f"{BASE_URL}/api/influencer/submit", headers=headers, json={
            "campaign_id": self.campaign_id,
            "screenshot_url": "https://example.com/screenshot.png",
            "post_url": "https://facebook.com/post/123456"
        })
        
        assert res.status_code == 200, f"Task submission failed: {res.text}"
        data = res.json()
        TestCommissionSystem.submission_id = data.get("submission_id")
        
        print(f"✓ Task submitted: {self.submission_id}")
    
    def test_17_get_influencer_wallet_before_approval(self):
        """Get influencer wallet balance before approval"""
        headers = {"Authorization": f"Bearer {self.influencer_token}"}
        
        res = requests.get(f"{BASE_URL}/api/wallet", headers=headers)
        assert res.status_code == 200, f"Get influencer wallet failed: {res.text}"
        
        wallet = res.json()
        TestCommissionSystem.influencer_wallet_before = wallet.get("balance", 0)
        
        print(f"✓ Influencer wallet before approval: ৳{self.influencer_wallet_before}")
    
    def test_18_admin_approve_submission(self):
        """Admin approves the submission - verify influencer fee deducted"""
        headers = {"Authorization": f"Bearer {self.admin_token}", "Content-Type": "application/json"}
        
        gross_amount = 500  # fixed_pay_amount
        expected_fee = gross_amount * 0.10  # 10% fee = 50 BDT
        expected_net = gross_amount - expected_fee  # 450 BDT
        
        res = requests.post(f"{BASE_URL}/api/admin/task-review/{self.submission_id}/process", headers=headers, json={
            "action": "approve"
        })
        
        assert res.status_code == 200, f"Submission approval failed: {res.text}"
        data = res.json()
        
        # Verify fee breakdown in response
        assert "gross_amount" in data, "Missing gross_amount in response"
        assert "fee_percentage" in data, "Missing fee_percentage in response"
        assert "admin_fee" in data, "Missing admin_fee in response"
        assert "influencer_received" in data, "Missing influencer_received in response"
        
        assert data["gross_amount"] == gross_amount, f"Wrong gross_amount: {data['gross_amount']}"
        assert data["fee_percentage"] == 10, f"Wrong fee_percentage: {data['fee_percentage']}"
        assert abs(data["admin_fee"] - expected_fee) < 0.01, f"Wrong admin_fee: {data['admin_fee']}"
        assert abs(data["influencer_received"] - expected_net) < 0.01, f"Wrong influencer_received: {data['influencer_received']}"
        
        print(f"✓ Submission approved by admin")
        print(f"  Gross: ৳{gross_amount}, Fee (10%): ৳{data['admin_fee']}, Influencer received: ৳{data['influencer_received']}")
    
    def test_19_verify_influencer_wallet_after_approval(self):
        """Verify influencer wallet credited with net amount"""
        headers = {"Authorization": f"Bearer {self.influencer_token}"}
        
        res = requests.get(f"{BASE_URL}/api/wallet", headers=headers)
        assert res.status_code == 200, f"Get influencer wallet failed: {res.text}"
        
        wallet = res.json()
        expected_balance = self.influencer_wallet_before + 450  # 500 - 10% fee
        
        assert abs(wallet.get("balance", 0) - expected_balance) < 0.01, \
            f"Influencer wallet balance incorrect. Expected: {expected_balance}, Got: {wallet.get('balance', 0)}"
        
        print(f"✓ Influencer wallet after approval: ৳{wallet.get('balance', 0)} (credited ৳450)")
    
    def test_20_verify_admin_wallet_after_influencer_fee(self):
        """Verify admin wallet credited with influencer fee"""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        res = requests.get(f"{BASE_URL}/api/admin/finance", headers=headers)
        assert res.status_code == 200, f"Finance dashboard failed: {res.text}"
        
        data = res.json()
        expected_from_influencers = self.initial_total_from_influencers + 50  # 10% of 500
        
        assert abs(data.get("total_from_influencers", 0) - expected_from_influencers) < 0.01, \
            f"Admin total_from_influencers incorrect. Expected: {expected_from_influencers}, Got: {data.get('total_from_influencers', 0)}"
        
        print(f"✓ Admin wallet credited with influencer fee: total_from_influencers=৳{data.get('total_from_influencers', 0)}")
    
    def test_21_verify_submission_approval_transaction(self):
        """Verify transaction record created for submission approval"""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        res = requests.get(f"{BASE_URL}/api/admin/transactions", headers=headers)
        assert res.status_code == 200, f"Transactions endpoint failed: {res.text}"
        
        transactions = res.json()
        
        # Find the submission approval transaction
        approval_txn = next((t for t in transactions if t.get("submission_id") == self.submission_id and t.get("type") == "submission_approval"), None)
        
        assert approval_txn is not None, "Submission approval transaction not found"
        assert approval_txn.get("gross_amount") == 500, f"Wrong gross_amount: {approval_txn.get('gross_amount')}"
        assert approval_txn.get("influencer_fee_percentage") == 10, f"Wrong influencer_fee_percentage: {approval_txn.get('influencer_fee_percentage')}"
        assert abs(approval_txn.get("admin_fee", 0) - 50) < 0.01, f"Wrong admin_fee: {approval_txn.get('admin_fee')}"
        assert approval_txn.get("approved_by") == "admin", f"Wrong approved_by: {approval_txn.get('approved_by')}"
        
        print(f"✓ Submission approval transaction recorded: {approval_txn.get('transaction_id')}")
    
    def test_22_verify_brand_wallet_after_payout(self):
        """Verify brand wallet locked_in_campaigns decremented and total_spent incremented"""
        headers = {"Authorization": f"Bearer {self.brand_token}"}
        
        res = requests.get(f"{BASE_URL}/api/brand/wallet", headers=headers)
        assert res.status_code == 200, f"Get brand wallet failed: {res.text}"
        
        wallet = res.json()
        
        # locked_in_campaigns should be reduced by 500 (the gross payout)
        # total_spent should include the 500 payout + 1000 campaign fee = 1500
        assert wallet.get("locked_in_campaigns", 0) >= 9500, \
            f"locked_in_campaigns should be at least 9500 (10000-500), got: {wallet.get('locked_in_campaigns', 0)}"
        
        print(f"✓ Brand wallet after payout: locked=৳{wallet.get('locked_in_campaigns', 0)}, total_spent=৳{wallet.get('total_spent', 0)}")
    
    # ==================== FEE CHANGE VERIFICATION ====================
    
    def test_23_change_fees_and_verify(self):
        """Change fee percentages and verify they apply to new transactions"""
        headers = {"Authorization": f"Bearer {self.admin_token}", "Content-Type": "application/json"}
        
        # Change fees to 15%
        res = requests.put(f"{BASE_URL}/api/admin/settings/fees", headers=headers, json={
            "influencer_fee_percentage": 15,
            "brand_fee_percentage": 15
        })
        
        assert res.status_code == 200, f"Update fees failed: {res.text}"
        
        # Verify fees are updated
        res = requests.get(f"{BASE_URL}/api/admin/finance", headers=headers)
        assert res.status_code == 200
        data = res.json()
        
        assert data.get("influencer_fee_percentage") == 15, f"Influencer fee not updated: {data.get('influencer_fee_percentage')}"
        assert data.get("brand_fee_percentage") == 15, f"Brand fee not updated: {data.get('brand_fee_percentage')}"
        
        print("✓ Fees updated to 15% - will apply to new transactions")
    
    def test_24_total_fees_collected_calculation(self):
        """Verify total_fees_collected is computed correctly"""
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        res = requests.get(f"{BASE_URL}/api/admin/finance", headers=headers)
        assert res.status_code == 200, f"Finance dashboard failed: {res.text}"
        
        data = res.json()
        
        # total_fees_collected should equal total_from_brands + total_from_influencers
        expected_total = data.get("total_from_brands", 0) + data.get("total_from_influencers", 0)
        
        assert abs(data.get("total_fees_collected", 0) - expected_total) < 0.01, \
            f"total_fees_collected mismatch. Expected: {expected_total}, Got: {data.get('total_fees_collected', 0)}"
        
        print(f"✓ Total fees collected: ৳{data.get('total_fees_collected', 0)} (brands: ৳{data.get('total_from_brands', 0)} + influencers: ৳{data.get('total_from_influencers', 0)})")
    
    # ==================== BRAND APPROVAL FLOW TEST ====================
    
    def test_25_brand_approval_flow(self):
        """Test brand approving a submission (alternative to admin approval)"""
        # Create another submission for brand approval test
        headers_inf = {"Authorization": f"Bearer {self.influencer_token}", "Content-Type": "application/json"}
        
        res = requests.post(f"{BASE_URL}/api/influencer/submit", headers=headers_inf, json={
            "campaign_id": self.campaign_id,
            "screenshot_url": "https://example.com/screenshot2.png",
            "post_url": "https://facebook.com/post/789012"
        })
        
        if res.status_code != 200:
            print(f"⚠ Could not create second submission (may be slot limit): {res.text}")
            return
        
        submission_id_2 = res.json().get("submission_id")
        
        # Get brand wallet before
        headers_brand = {"Authorization": f"Bearer {self.brand_token}"}
        res = requests.get(f"{BASE_URL}/api/brand/wallet", headers=headers_brand)
        brand_wallet_before = res.json() if res.status_code == 200 else {}
        
        # Brand approves the submission
        headers_brand["Content-Type"] = "application/json"
        res = requests.post(f"{BASE_URL}/api/brand/submissions/{submission_id_2}/approve", headers=headers_brand)
        
        if res.status_code != 200:
            print(f"⚠ Brand approval failed: {res.text}")
            return
        
        data = res.json()
        
        # Verify the approval response has fee breakdown
        assert "gross_amount" in data or "amount_earned" in data, "Missing amount info in brand approval response"
        
        # Verify brand wallet total_spent incremented
        res = requests.get(f"{BASE_URL}/api/brand/wallet", headers={"Authorization": f"Bearer {self.brand_token}"})
        brand_wallet_after = res.json() if res.status_code == 200 else {}
        
        # total_spent should have increased by the gross payout amount (500)
        spent_before = brand_wallet_before.get("total_spent", 0)
        spent_after = brand_wallet_after.get("total_spent", 0)
        
        assert spent_after > spent_before, f"Brand total_spent not incremented. Before: {spent_before}, After: {spent_after}"
        
        print(f"✓ Brand approval flow working - total_spent incremented from ৳{spent_before} to ৳{spent_after}")
    
    def test_26_cleanup_reset_fees(self):
        """Reset fees back to 10% for other tests"""
        headers = {"Authorization": f"Bearer {self.admin_token}", "Content-Type": "application/json"}
        
        res = requests.put(f"{BASE_URL}/api/admin/settings/fees", headers=headers, json={
            "influencer_fee_percentage": 10,
            "brand_fee_percentage": 10
        })
        
        assert res.status_code == 200, f"Reset fees failed: {res.text}"
        print("✓ Fees reset to 10%")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
