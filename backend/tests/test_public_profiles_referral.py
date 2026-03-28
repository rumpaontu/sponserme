"""
Test suite for Public Profiles and Referral System
Tests: Registration with/without referral code, Public Profile APIs, Referral Stats API
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test data
TEST_PREFIX = f"TEST_{uuid.uuid4().hex[:6]}"

class TestRegistrationWithReferral:
    """Test registration with and without referral codes"""
    
    referrer_data = None
    referred_data = None
    
    def test_register_influencer_without_referral(self):
        """Register an influencer without referral code - should work"""
        email = f"{TEST_PREFIX}_inf1@test.com"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"{TEST_PREFIX} Influencer 1",
            "role": "influencer"
        })
        
        assert response.status_code == 200, f"Registration failed: {response.text}"
        data = response.json()
        
        # Verify response structure
        assert "token" in data, "Token missing from response"
        assert "user" in data, "User missing from response"
        assert data["user"]["email"] == email
        assert data["user"]["role"] == "influencer"
        assert "referral_code" in data["user"], "Referral code missing from response"
        assert data["user"]["referral_code"].startswith("REF"), "Referral code format incorrect"
        
        # Store for later tests
        TestRegistrationWithReferral.referrer_data = {
            "token": data["token"],
            "user_id": data["user"]["user_id"],
            "referral_code": data["user"]["referral_code"]
        }
        print(f"✓ Registered influencer with referral code: {data['user']['referral_code']}")
    
    def test_register_brand_without_referral(self):
        """Register a brand without referral code - should work"""
        email = f"{TEST_PREFIX}_brand1@test.com"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"{TEST_PREFIX} Brand 1",
            "role": "brand"
        })
        
        assert response.status_code == 200, f"Registration failed: {response.text}"
        data = response.json()
        
        assert "token" in data
        assert data["user"]["role"] == "brand"
        assert "referral_code" in data["user"]
        print(f"✓ Registered brand with referral code: {data['user']['referral_code']}")
    
    def test_register_with_valid_referral_code(self):
        """Register a new user with a valid referral code"""
        # First ensure we have a referrer
        if not TestRegistrationWithReferral.referrer_data:
            pytest.skip("Referrer not created in previous test")
        
        referral_code = TestRegistrationWithReferral.referrer_data["referral_code"]
        email = f"{TEST_PREFIX}_referred@test.com"
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"{TEST_PREFIX} Referred User",
            "role": "influencer",
            "referral_code": referral_code
        })
        
        assert response.status_code == 200, f"Registration with referral failed: {response.text}"
        data = response.json()
        
        assert "token" in data
        assert data["user"]["email"] == email
        
        TestRegistrationWithReferral.referred_data = {
            "token": data["token"],
            "user_id": data["user"]["user_id"]
        }
        print(f"✓ Registered user with referral code: {referral_code}")
    
    def test_register_with_invalid_referral_code(self):
        """Register with invalid referral code - should still work (code ignored)"""
        email = f"{TEST_PREFIX}_invalid_ref@test.com"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"{TEST_PREFIX} Invalid Ref User",
            "role": "influencer",
            "referral_code": "INVALID123"
        })
        
        # Should still succeed - invalid referral codes are ignored
        assert response.status_code == 200, f"Registration failed: {response.text}"
        print("✓ Registration with invalid referral code succeeded (code ignored)")
    
    def test_duplicate_email_registration(self):
        """Attempt to register with existing email - should fail"""
        if not TestRegistrationWithReferral.referrer_data:
            pytest.skip("No existing user to test duplicate")
        
        email = f"{TEST_PREFIX}_inf1@test.com"  # Same as first test
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": "Duplicate User",
            "role": "influencer"
        })
        
        assert response.status_code == 400, "Should reject duplicate email"
        print("✓ Duplicate email registration correctly rejected")


class TestReferralStats:
    """Test referral stats API"""
    
    def test_referral_stats_for_referrer(self):
        """Check referral stats for user who referred someone"""
        if not TestRegistrationWithReferral.referrer_data:
            pytest.skip("Referrer not created")
        
        token = TestRegistrationWithReferral.referrer_data["token"]
        response = requests.get(
            f"{BASE_URL}/api/referral/stats",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Failed to get referral stats: {response.text}"
        data = response.json()
        
        # Verify response structure
        assert "referral_code" in data, "referral_code missing"
        assert "total_referrals" in data, "total_referrals missing"
        assert "referred_influencers" in data, "referred_influencers missing"
        assert "referred_brands" in data, "referred_brands missing"
        assert "total_bonus_earned" in data, "total_bonus_earned missing"
        assert "referral_earnings_balance" in data, "referral_earnings_balance missing"
        assert "referred_users" in data, "referred_users missing"
        
        # If we registered a referred user, check count
        if TestRegistrationWithReferral.referred_data:
            assert data["total_referrals"] >= 1, "Should have at least 1 referral"
            print(f"✓ Referral stats: {data['total_referrals']} referrals, ${data['total_bonus_earned']} earned")
        else:
            print(f"✓ Referral stats retrieved: {data['total_referrals']} referrals")
    
    def test_referral_stats_unauthorized(self):
        """Referral stats should require authentication"""
        response = requests.get(f"{BASE_URL}/api/referral/stats")
        assert response.status_code in [401, 403], "Should require auth"
        print("✓ Referral stats correctly requires authentication")


class TestPublicBrandProfile:
    """Test public brand profile API"""
    
    brand_data = None
    
    @classmethod
    def setup_class(cls):
        """Create a brand for testing"""
        email = f"{TEST_PREFIX}_brand_profile@test.com"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"{TEST_PREFIX} Test Brand",
            "role": "brand"
        })
        if response.status_code == 200:
            data = response.json()
            cls.brand_data = {
                "token": data["token"],
                "user_id": data["user"]["user_id"]
            }
    
    def test_get_brand_public_profile(self):
        """Get public brand profile with valid auth"""
        if not self.brand_data:
            pytest.skip("Brand not created")
        
        response = requests.get(
            f"{BASE_URL}/api/profile/brand/{self.brand_data['user_id']}",
            headers={"Authorization": f"Bearer {self.brand_data['token']}"}
        )
        
        assert response.status_code == 200, f"Failed to get brand profile: {response.text}"
        data = response.json()
        
        # Verify response structure
        assert "user_id" in data
        assert "name" in data
        assert "stats" in data
        assert "total_campaigns" in data["stats"]
        assert "active_campaigns" in data["stats"]
        assert "completed_campaigns" in data["stats"]
        assert "total_budget_spent" in data["stats"]
        assert "total_influencers_hired" in data["stats"]
        
        print(f"✓ Brand profile retrieved: {data['name']}, {data['stats']['total_campaigns']} campaigns")
    
    def test_brand_profile_not_found(self):
        """Get profile for non-existent brand"""
        if not self.brand_data:
            pytest.skip("No auth token available")
        
        response = requests.get(
            f"{BASE_URL}/api/profile/brand/nonexistent_user_123",
            headers={"Authorization": f"Bearer {self.brand_data['token']}"}
        )
        
        assert response.status_code == 404, "Should return 404 for non-existent brand"
        print("✓ Non-existent brand correctly returns 404")
    
    def test_brand_profile_unauthorized(self):
        """Brand profile should require authentication"""
        if not self.brand_data:
            pytest.skip("No brand to test")
        
        response = requests.get(f"{BASE_URL}/api/profile/brand/{self.brand_data['user_id']}")
        assert response.status_code in [401, 403], "Should require auth"
        print("✓ Brand profile correctly requires authentication")


class TestPublicInfluencerProfile:
    """Test public influencer profile API"""
    
    influencer_data = None
    
    @classmethod
    def setup_class(cls):
        """Create an influencer for testing"""
        email = f"{TEST_PREFIX}_inf_profile@test.com"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"{TEST_PREFIX} Test Influencer",
            "role": "influencer"
        })
        if response.status_code == 200:
            data = response.json()
            cls.influencer_data = {
                "token": data["token"],
                "user_id": data["user"]["user_id"]
            }
    
    def test_get_influencer_public_profile(self):
        """Get public influencer profile with valid auth"""
        if not self.influencer_data:
            pytest.skip("Influencer not created")
        
        response = requests.get(
            f"{BASE_URL}/api/profile/influencer/{self.influencer_data['user_id']}",
            headers={"Authorization": f"Bearer {self.influencer_data['token']}"}
        )
        
        assert response.status_code == 200, f"Failed to get influencer profile: {response.text}"
        data = response.json()
        
        # Verify response structure
        assert "user_id" in data
        assert "name" in data
        assert "verification_status" in data
        assert "stats" in data
        assert "total_tasks_completed" in data["stats"]
        assert "total_submissions" in data["stats"]
        assert "success_rate" in data["stats"]
        assert "total_earned" in data["stats"]
        assert "social_links" in data
        
        print(f"✓ Influencer profile retrieved: {data['name']}, status: {data['verification_status']}")
    
    def test_influencer_profile_not_found(self):
        """Get profile for non-existent influencer"""
        if not self.influencer_data:
            pytest.skip("No auth token available")
        
        response = requests.get(
            f"{BASE_URL}/api/profile/influencer/nonexistent_user_456",
            headers={"Authorization": f"Bearer {self.influencer_data['token']}"}
        )
        
        assert response.status_code == 404, "Should return 404 for non-existent influencer"
        print("✓ Non-existent influencer correctly returns 404")
    
    def test_influencer_profile_unauthorized(self):
        """Influencer profile should require authentication"""
        if not self.influencer_data:
            pytest.skip("No influencer to test")
        
        response = requests.get(f"{BASE_URL}/api/profile/influencer/{self.influencer_data['user_id']}")
        assert response.status_code in [401, 403], "Should require auth"
        print("✓ Influencer profile correctly requires authentication")


class TestAdminLogin:
    """Test admin login for wallet testing"""
    
    admin_token = None
    
    def test_admin_login(self):
        """Login as admin"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "admin123"
        })
        
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        data = response.json()
        assert data["user"]["role"] == "admin"
        TestAdminLogin.admin_token = data["token"]
        print("✓ Admin login successful")


class TestWalletReferralSection:
    """Test wallet endpoints that include referral data"""
    
    def test_influencer_wallet_with_referral(self):
        """Test influencer wallet endpoint"""
        if not TestRegistrationWithReferral.referrer_data:
            pytest.skip("No influencer token available")
        
        token = TestRegistrationWithReferral.referrer_data["token"]
        response = requests.get(
            f"{BASE_URL}/api/wallet",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Failed to get wallet: {response.text}"
        data = response.json()
        
        assert "balance" in data
        assert "total_earned" in data
        assert "referral_earnings" in data
        print(f"✓ Influencer wallet: balance=${data['balance']}, referral_earnings=${data['referral_earnings']}")
    
    def test_brand_wallet_endpoint(self):
        """Test brand wallet endpoint"""
        if not TestPublicBrandProfile.brand_data:
            pytest.skip("No brand token available")
        
        token = TestPublicBrandProfile.brand_data["token"]
        response = requests.get(
            f"{BASE_URL}/api/brand/wallet",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Failed to get brand wallet: {response.text}"
        data = response.json()
        
        assert "balance" in data
        assert "total_deposited" in data
        print(f"✓ Brand wallet: balance={data['balance']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
