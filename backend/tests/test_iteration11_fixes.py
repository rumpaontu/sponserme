"""
Iteration 11 Tests: Admin Dashboard Actions and Profile Sync Fixes
Tests for:
1. Admin Task Review: Approve/Reject task submissions
2. Admin Finance: Approve/Reject deposits, Save fee settings, Save payment numbers
3. Influencer Profile: Save profile with display name, social links, bio, categories
4. Brand Profile: Save profile with company name, tagline, website, description
5. Verification Sync: Admin verifies influencer -> Influencer sees 'Verified' status
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@sponsorme.com"
ADMIN_PASSWORD = "admin123"


class TestAdminAuth:
    """Test admin authentication"""
    
    def test_admin_login(self):
        """Admin can login with correct credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        data = response.json()
        assert "token" in data
        assert data["user"]["role"] == "admin"
        print(f"PASS: Admin login successful")


class TestInfluencerProfileSave:
    """Test influencer profile save functionality"""
    
    @pytest.fixture
    def influencer_session(self):
        """Create a test influencer and return token"""
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_inf_{unique_id}@test.com"
        password = "test123"
        
        # Register influencer
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": password,
            "name": f"Test Influencer {unique_id}",
            "role": "influencer"
        })
        assert response.status_code == 200, f"Registration failed: {response.text}"
        data = response.json()
        return {
            "token": data["token"],
            "user_id": data["user"]["user_id"],
            "email": email
        }
    
    def test_influencer_profile_save(self, influencer_session):
        """Influencer can save profile with display name, social links, bio, categories"""
        token = influencer_session["token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # Update profile
        profile_data = {
            "display_name": "Test Display Name",
            "facebook_url": "https://facebook.com/testuser",
            "instagram_url": "https://instagram.com/testuser",
            "tiktok_url": "https://tiktok.com/@testuser",
            "youtube_url": "https://youtube.com/@testuser",
            "bio": "This is a test bio for the influencer profile",
            "categories": ["Fashion", "Beauty", "Tech"]
        }
        
        response = requests.put(f"{BASE_URL}/api/influencer/profile", 
                               json=profile_data, headers=headers)
        assert response.status_code == 200, f"Profile save failed: {response.text}"
        
        # Verify profile was saved
        get_response = requests.get(f"{BASE_URL}/api/influencer/profile", headers=headers)
        assert get_response.status_code == 200
        saved_profile = get_response.json()
        
        assert saved_profile.get("display_name") == "Test Display Name"
        assert saved_profile.get("facebook_url") == "https://facebook.com/testuser"
        assert saved_profile.get("instagram_url") == "https://instagram.com/testuser"
        assert saved_profile.get("bio") == "This is a test bio for the influencer profile"
        assert "Fashion" in saved_profile.get("categories", [])
        print(f"PASS: Influencer profile save successful")


class TestBrandProfileSave:
    """Test brand profile save functionality"""
    
    @pytest.fixture
    def brand_session(self):
        """Create a test brand and return token"""
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_brand_{unique_id}@test.com"
        password = "test123"
        
        # Register brand
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": password,
            "name": f"Test Brand {unique_id}",
            "role": "brand"
        })
        assert response.status_code == 200, f"Registration failed: {response.text}"
        data = response.json()
        return {
            "token": data["token"],
            "user_id": data["user"]["user_id"],
            "email": email
        }
    
    def test_brand_profile_save(self, brand_session):
        """Brand can save profile with company name, tagline, website, description"""
        token = brand_session["token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # Update profile
        profile_data = {
            "company_name": "Test Company Inc",
            "brand_tagline": "Innovation at its best",
            "website": "https://testcompany.com",
            "description": "This is a test description for the brand profile"
        }
        
        response = requests.put(f"{BASE_URL}/api/brand/profile", 
                               json=profile_data, headers=headers)
        assert response.status_code == 200, f"Profile save failed: {response.text}"
        
        # Verify profile was saved
        get_response = requests.get(f"{BASE_URL}/api/brand/profile", headers=headers)
        assert get_response.status_code == 200
        saved_profile = get_response.json()
        
        assert saved_profile.get("company_name") == "Test Company Inc"
        assert saved_profile.get("brand_tagline") == "Innovation at its best"
        assert saved_profile.get("website") == "https://testcompany.com"
        assert saved_profile.get("description") == "This is a test description for the brand profile"
        print(f"PASS: Brand profile save successful")


class TestAdminFinance:
    """Test admin finance operations"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        return response.json()["token"]
    
    def test_admin_save_fee_settings(self, admin_token):
        """Admin can save fee settings"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # Get current settings
        get_response = requests.get(f"{BASE_URL}/api/admin/finance", headers=headers)
        assert get_response.status_code == 200
        current = get_response.json()
        
        # Update fees
        new_fees = {
            "influencer_fee_percentage": 12,
            "brand_fee_percentage": 11,
            "brand_referral_percentage": 2.5,
            "influencer_referral_percentage": 1.5
        }
        
        response = requests.put(f"{BASE_URL}/api/admin/settings/fees", 
                               json=new_fees, headers=headers)
        assert response.status_code == 200, f"Fee save failed: {response.text}"
        
        # Verify fees were saved
        verify_response = requests.get(f"{BASE_URL}/api/admin/finance", headers=headers)
        assert verify_response.status_code == 200
        updated = verify_response.json()
        
        assert updated.get("influencer_fee_percentage") == 12
        assert updated.get("brand_fee_percentage") == 11
        print(f"PASS: Admin fee settings save successful")
        
        # Restore original settings
        restore_fees = {
            "influencer_fee_percentage": current.get("influencer_fee_percentage", 10),
            "brand_fee_percentage": current.get("brand_fee_percentage", 10),
            "brand_referral_percentage": current.get("brand_referral_percentage", 2),
            "influencer_referral_percentage": current.get("influencer_referral_percentage", 1)
        }
        requests.put(f"{BASE_URL}/api/admin/settings/fees", json=restore_fees, headers=headers)
    
    def test_admin_save_payment_numbers(self, admin_token):
        """Admin can save payment numbers"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # Update payment info
        payment_info = {
            "bkash_number": "01712345678",
            "nagad_number": "01812345678",
            "rocket_number": "01912345678"
        }
        
        response = requests.put(f"{BASE_URL}/api/admin/settings/payment-info", 
                               json=payment_info, headers=headers)
        assert response.status_code == 200, f"Payment info save failed: {response.text}"
        
        # Verify payment info was saved
        verify_response = requests.get(f"{BASE_URL}/api/admin/finance", headers=headers)
        assert verify_response.status_code == 200
        updated = verify_response.json()
        
        assert updated.get("bkash_number") == "01712345678"
        assert updated.get("nagad_number") == "01812345678"
        assert updated.get("rocket_number") == "01912345678"
        print(f"PASS: Admin payment numbers save successful")


class TestAdminDepositApproval:
    """Test admin deposit approval/rejection"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        return response.json()["token"]
    
    @pytest.fixture
    def brand_with_deposit(self):
        """Create a brand and submit a deposit request"""
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_brand_dep_{unique_id}@test.com"
        
        # Register brand
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "test123",
            "name": f"Test Brand Deposit {unique_id}",
            "role": "brand"
        })
        assert reg_response.status_code == 200
        brand_data = reg_response.json()
        brand_token = brand_data["token"]
        
        # Submit deposit request
        headers = {"Authorization": f"Bearer {brand_token}"}
        deposit_response = requests.post(f"{BASE_URL}/api/brand/deposit", json={
            "amount": 1000,
            "payment_method": "bkash",
            "transaction_id": f"TXN{unique_id}"
        }, headers=headers)
        assert deposit_response.status_code == 200, f"Deposit request failed: {deposit_response.text}"
        deposit_data = deposit_response.json()
        
        return {
            "brand_token": brand_token,
            "user_id": brand_data["user"]["user_id"],
            "deposit_id": deposit_data["deposit_id"]
        }
    
    def test_admin_approve_deposit(self, admin_token, brand_with_deposit):
        """Admin can approve a pending deposit"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        deposit_id = brand_with_deposit["deposit_id"]
        
        # Approve deposit
        response = requests.post(f"{BASE_URL}/api/admin/deposits/{deposit_id}/process", 
                                json={"action": "approved"}, headers=headers)
        assert response.status_code == 200, f"Deposit approval failed: {response.text}"
        
        # Verify brand wallet was credited
        brand_headers = {"Authorization": f"Bearer {brand_with_deposit['brand_token']}"}
        wallet_response = requests.get(f"{BASE_URL}/api/brand/wallet", headers=brand_headers)
        assert wallet_response.status_code == 200
        wallet = wallet_response.json()
        
        assert wallet.get("balance") >= 1000, f"Wallet balance not updated: {wallet}"
        print(f"PASS: Admin deposit approval successful, wallet balance: {wallet.get('balance')}")
    
    def test_admin_reject_deposit(self, admin_token):
        """Admin can reject a pending deposit"""
        # Create another brand with deposit
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_brand_rej_{unique_id}@test.com"
        
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "test123",
            "name": f"Test Brand Reject {unique_id}",
            "role": "brand"
        })
        assert reg_response.status_code == 200
        brand_token = reg_response.json()["token"]
        
        # Submit deposit
        brand_headers = {"Authorization": f"Bearer {brand_token}"}
        deposit_response = requests.post(f"{BASE_URL}/api/brand/deposit", json={
            "amount": 500,
            "payment_method": "nagad",
            "transaction_id": f"TXN_REJ_{unique_id}"
        }, headers=brand_headers)
        assert deposit_response.status_code == 200
        deposit_id = deposit_response.json()["deposit_id"]
        
        # Reject deposit
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        response = requests.post(f"{BASE_URL}/api/admin/deposits/{deposit_id}/process", 
                                json={"action": "rejected"}, headers=admin_headers)
        assert response.status_code == 200, f"Deposit rejection failed: {response.text}"
        
        # Verify wallet was NOT credited
        wallet_response = requests.get(f"{BASE_URL}/api/brand/wallet", headers=brand_headers)
        assert wallet_response.status_code == 200
        wallet = wallet_response.json()
        
        assert wallet.get("balance") == 0, f"Wallet should be 0 after rejection: {wallet}"
        print(f"PASS: Admin deposit rejection successful")


class TestVerificationSync:
    """Test verification status sync between admin and influencer"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        return response.json()["token"]
    
    @pytest.fixture
    def influencer_for_verification(self):
        """Create an influencer with social links for verification"""
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_inf_verify_{unique_id}@test.com"
        
        # Register influencer
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "test123",
            "name": f"Test Verify Influencer {unique_id}",
            "role": "influencer"
        })
        assert reg_response.status_code == 200
        data = reg_response.json()
        token = data["token"]
        user_id = data["user"]["user_id"]
        
        # Add social links
        headers = {"Authorization": f"Bearer {token}"}
        profile_update = {
            "display_name": f"Verify Test {unique_id}",
            "facebook_url": "https://facebook.com/verifytest",
            "instagram_url": "https://instagram.com/verifytest",
            "bio": "Test bio for verification"
        }
        requests.put(f"{BASE_URL}/api/influencer/profile", json=profile_update, headers=headers)
        
        return {
            "token": token,
            "user_id": user_id,
            "email": email
        }
    
    def test_admin_verify_influencer_sync(self, admin_token, influencer_for_verification):
        """Admin verifies influencer and influencer sees 'Verified' status"""
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        influencer_headers = {"Authorization": f"Bearer {influencer_for_verification['token']}"}
        user_id = influencer_for_verification["user_id"]
        
        # Check initial status is pending
        initial_response = requests.get(f"{BASE_URL}/api/influencer/profile", headers=influencer_headers)
        assert initial_response.status_code == 200
        initial_profile = initial_response.json()
        assert initial_profile.get("verification_status") == "pending", f"Initial status should be pending: {initial_profile}"
        
        # Admin verifies influencer
        verify_response = requests.post(f"{BASE_URL}/api/admin/verify", json={
            "influencer_id": user_id,
            "action": "approve_5k",
            "platforms": ["facebook", "instagram"]
        }, headers=admin_headers)
        assert verify_response.status_code == 200, f"Verification failed: {verify_response.text}"
        
        # Influencer checks their profile - should see 'verified'
        updated_response = requests.get(f"{BASE_URL}/api/influencer/profile", headers=influencer_headers)
        assert updated_response.status_code == 200
        updated_profile = updated_response.json()
        
        assert updated_profile.get("verification_status") == "verified", f"Status should be verified: {updated_profile}"
        assert updated_profile.get("follower_tier") == "5k+", f"Tier should be 5k+: {updated_profile}"
        assert "facebook" in updated_profile.get("verified_platforms", [])
        assert "instagram" in updated_profile.get("verified_platforms", [])
        print(f"PASS: Verification sync successful - influencer sees 'verified' status")


class TestAdminTaskReview:
    """Test admin task review (approve/reject submissions)"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        return response.json()["token"]
    
    def test_admin_task_review_queue_endpoint(self, admin_token):
        """Admin can access task review queue"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        response = requests.get(f"{BASE_URL}/api/admin/task-review", headers=headers)
        assert response.status_code == 200, f"Task review queue failed: {response.text}"
        
        # Response should be a list
        data = response.json()
        assert isinstance(data, list), f"Expected list, got: {type(data)}"
        print(f"PASS: Admin task review queue accessible, {len(data)} pending submissions")
    
    def test_admin_task_review_process_endpoint_validation(self, admin_token):
        """Admin task review process endpoint validates action"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # Test with invalid submission ID
        response = requests.post(f"{BASE_URL}/api/admin/task-review/invalid_id/process", 
                                json={"action": "approve"}, headers=headers)
        assert response.status_code == 404, f"Should return 404 for invalid ID: {response.text}"
        
        # Test with invalid action
        response = requests.post(f"{BASE_URL}/api/admin/task-review/invalid_id/process", 
                                json={"action": "invalid_action"}, headers=headers)
        assert response.status_code == 400, f"Should return 400 for invalid action: {response.text}"
        print(f"PASS: Admin task review process endpoint validation working")


class TestToastImports:
    """Verify toast imports are present in frontend files (code review)"""
    
    def test_task_review_has_toast_import(self):
        """TaskReview.js has toast import from sonner"""
        # This is a code verification test - we check the file content
        import subprocess
        result = subprocess.run(
            ["grep", "-c", "import { toast } from 'sonner'", "/app/frontend/src/pages/admin/TaskReview.js"],
            capture_output=True, text=True
        )
        count = int(result.stdout.strip()) if result.returncode == 0 else 0
        assert count >= 1, "TaskReview.js should have toast import from sonner"
        print(f"PASS: TaskReview.js has toast import")
    
    def test_finance_has_toast_import(self):
        """Finance.js has toast import from sonner"""
        import subprocess
        result = subprocess.run(
            ["grep", "-c", "import { toast } from 'sonner'", "/app/frontend/src/pages/admin/Finance.js"],
            capture_output=True, text=True
        )
        count = int(result.stdout.strip()) if result.returncode == 0 else 0
        assert count >= 1, "Finance.js should have toast import from sonner"
        print(f"PASS: Finance.js has toast import")
    
    def test_influencer_profile_has_toast_import(self):
        """Influencer Profile.js has toast import from sonner"""
        import subprocess
        result = subprocess.run(
            ["grep", "-c", "import { toast } from 'sonner'", "/app/frontend/src/pages/influencer/Profile.js"],
            capture_output=True, text=True
        )
        count = int(result.stdout.strip()) if result.returncode == 0 else 0
        assert count >= 1, "Influencer Profile.js should have toast import from sonner"
        print(f"PASS: Influencer Profile.js has toast import")
    
    def test_brand_profile_has_toast_import(self):
        """Brand Profile.js has toast import from sonner"""
        import subprocess
        result = subprocess.run(
            ["grep", "-c", "import { toast } from 'sonner'", "/app/frontend/src/pages/brand/Profile.js"],
            capture_output=True, text=True
        )
        count = int(result.stdout.strip()) if result.returncode == 0 else 0
        assert count >= 1, "Brand Profile.js should have toast import from sonner"
        print(f"PASS: Brand Profile.js has toast import")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
