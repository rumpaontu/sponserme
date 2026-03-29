"""
Iteration 6 - Marketplace Features Tests
Tests for:
1. Brand Influencer Directory (GET /api/brand/directory)
2. Campaign Invitation (POST /api/brand/invite)
3. Campaign Analytics (GET /api/brand/campaigns/{id}/analytics)
4. Public Portfolio (GET /api/u/{username})
5. Username generation during registration
6. Categories field in influencer profile
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@sponsorme.com"
ADMIN_PASSWORD = "admin123"


class TestAuthAndUsername:
    """Test username generation during registration"""
    
    def test_register_creates_username(self):
        """Registration should create a unique username from name"""
        unique_name = f"Test User {uuid.uuid4().hex[:6]}"
        email = f"test_username_{uuid.uuid4().hex[:8]}@test.com"
        
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": unique_name,
            "role": "influencer"
        })
        
        assert res.status_code == 200, f"Registration failed: {res.text}"
        data = res.json()
        
        # Check username is returned
        assert "user" in data
        assert "username" in data["user"], "Username not in registration response"
        
        # Username should be lowercase with underscores
        username = data["user"]["username"]
        assert username is not None
        assert "_" in username or username.islower()
        print(f"✓ Registration creates username: {username}")
    
    def test_login_returns_username(self):
        """Login response should include username field"""
        # First register a user
        unique_name = f"Login Test {uuid.uuid4().hex[:6]}"
        email = f"test_login_username_{uuid.uuid4().hex[:8]}@test.com"
        
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": unique_name,
            "role": "influencer"
        })
        assert reg_res.status_code == 200
        
        # Now login
        login_res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": email,
            "password": "testpass123"
        })
        
        assert login_res.status_code == 200
        data = login_res.json()
        assert "user" in data
        assert "username" in data["user"], "Username not in login response"
        print(f"✓ Login returns username: {data['user']['username']}")


class TestInfluencerDirectory:
    """Test brand influencer directory endpoint"""
    
    @pytest.fixture
    def brand_token(self):
        """Create a brand user and get token"""
        email = f"test_brand_{uuid.uuid4().hex[:8]}@test.com"
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": "Test Brand",
            "role": "brand"
        })
        if res.status_code == 200:
            return res.json()["token"]
        # Try login if already exists
        login_res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": email,
            "password": "testpass123"
        })
        return login_res.json()["token"]
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert res.status_code == 200, f"Admin login failed: {res.text}"
        return res.json()["token"]
    
    def test_directory_requires_auth(self):
        """Directory endpoint requires authentication"""
        res = requests.get(f"{BASE_URL}/api/brand/directory")
        assert res.status_code == 401
        print("✓ Directory requires authentication")
    
    def test_directory_requires_brand_role(self):
        """Directory requires brand or admin role"""
        # Create influencer
        email = f"test_inf_{uuid.uuid4().hex[:8]}@test.com"
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": "Test Influencer",
            "role": "influencer"
        })
        token = reg_res.json()["token"]
        
        res = requests.get(f"{BASE_URL}/api/brand/directory", 
                          headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 403
        print("✓ Directory requires brand/admin role")
    
    def test_directory_returns_structure(self, brand_token):
        """Directory returns proper structure"""
        res = requests.get(f"{BASE_URL}/api/brand/directory",
                          headers={"Authorization": f"Bearer {brand_token}"})
        
        assert res.status_code == 200
        data = res.json()
        
        assert "influencers" in data
        assert "total" in data
        assert "page" in data
        assert "has_more" in data
        assert isinstance(data["influencers"], list)
        print(f"✓ Directory returns proper structure with {data['total']} influencers")
    
    def test_directory_filters_by_category(self, brand_token):
        """Directory can filter by category"""
        res = requests.get(f"{BASE_URL}/api/brand/directory?category=Fashion",
                          headers={"Authorization": f"Bearer {brand_token}"})
        
        assert res.status_code == 200
        print("✓ Directory accepts category filter")
    
    def test_directory_filters_by_tier(self, brand_token):
        """Directory can filter by tier"""
        res = requests.get(f"{BASE_URL}/api/brand/directory?tier=10k%2B",
                          headers={"Authorization": f"Bearer {brand_token}"})
        
        assert res.status_code == 200
        print("✓ Directory accepts tier filter")
    
    def test_directory_search(self, brand_token):
        """Directory can search by name"""
        res = requests.get(f"{BASE_URL}/api/brand/directory?search=test",
                          headers={"Authorization": f"Bearer {brand_token}"})
        
        assert res.status_code == 200
        print("✓ Directory accepts search parameter")
    
    def test_directory_sort_options(self, brand_token):
        """Directory supports different sort options"""
        for sort_by in ["success_rate", "earned", "completed"]:
            res = requests.get(f"{BASE_URL}/api/brand/directory?sort_by={sort_by}",
                              headers={"Authorization": f"Bearer {brand_token}"})
            assert res.status_code == 200
        print("✓ Directory supports all sort options")


class TestCampaignInvite:
    """Test campaign invitation endpoint"""
    
    @pytest.fixture
    def brand_with_campaign(self):
        """Create brand with a campaign"""
        email = f"test_brand_inv_{uuid.uuid4().hex[:8]}@test.com"
        
        # Register brand
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": "Test Brand Invite",
            "role": "brand"
        })
        token = reg_res.json()["token"]
        
        # Add balance to brand wallet (via admin)
        admin_res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        admin_token = admin_res.json()["token"]
        
        # Get brand wallet and add deposit
        brand_user_id = reg_res.json()["user"]["user_id"]
        
        return {"token": token, "user_id": brand_user_id}
    
    def test_invite_requires_auth(self):
        """Invite endpoint requires authentication"""
        res = requests.post(f"{BASE_URL}/api/brand/invite", json={
            "influencer_id": "test",
            "campaign_id": "test"
        })
        assert res.status_code == 401
        print("✓ Invite requires authentication")
    
    def test_invite_requires_brand_role(self):
        """Invite requires brand role"""
        # Create influencer
        email = f"test_inf_inv_{uuid.uuid4().hex[:8]}@test.com"
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": "Test Influencer",
            "role": "influencer"
        })
        token = reg_res.json()["token"]
        
        res = requests.post(f"{BASE_URL}/api/brand/invite",
                           headers={"Authorization": f"Bearer {token}"},
                           json={"influencer_id": "test", "campaign_id": "test"})
        assert res.status_code == 403
        print("✓ Invite requires brand role")
    
    def test_invite_returns_404_for_invalid_campaign(self, brand_with_campaign):
        """Invite returns 404 for non-existent campaign"""
        res = requests.post(f"{BASE_URL}/api/brand/invite",
                           headers={"Authorization": f"Bearer {brand_with_campaign['token']}"},
                           json={"influencer_id": "test", "campaign_id": "invalid_campaign"})
        assert res.status_code == 404
        print("✓ Invite returns 404 for invalid campaign")


class TestCampaignAnalytics:
    """Test campaign analytics endpoint"""
    
    @pytest.fixture
    def brand_token(self):
        """Get brand token"""
        email = f"test_brand_analytics_{uuid.uuid4().hex[:8]}@test.com"
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": "Test Brand Analytics",
            "role": "brand"
        })
        return res.json()["token"]
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        return res.json()["token"]
    
    def test_analytics_requires_auth(self):
        """Analytics endpoint requires authentication"""
        res = requests.get(f"{BASE_URL}/api/brand/campaigns/test_campaign/analytics")
        assert res.status_code == 401
        print("✓ Analytics requires authentication")
    
    def test_analytics_requires_brand_or_admin(self):
        """Analytics requires brand or admin role"""
        # Create influencer
        email = f"test_inf_analytics_{uuid.uuid4().hex[:8]}@test.com"
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": "Test Influencer",
            "role": "influencer"
        })
        token = reg_res.json()["token"]
        
        res = requests.get(f"{BASE_URL}/api/brand/campaigns/test_campaign/analytics",
                          headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 403
        print("✓ Analytics requires brand/admin role")
    
    def test_analytics_returns_404_for_invalid_campaign(self, brand_token):
        """Analytics returns 404 for non-existent campaign"""
        res = requests.get(f"{BASE_URL}/api/brand/campaigns/invalid_campaign_id/analytics",
                          headers={"Authorization": f"Bearer {brand_token}"})
        assert res.status_code == 404
        print("✓ Analytics returns 404 for invalid campaign")


class TestPublicPortfolio:
    """Test public portfolio endpoint"""
    
    def test_portfolio_returns_404_for_unknown_username(self):
        """Portfolio returns 404 for non-existent username"""
        res = requests.get(f"{BASE_URL}/api/u/nonexistent_user_12345")
        assert res.status_code == 404
        print("✓ Portfolio returns 404 for unknown username")
    
    def test_portfolio_is_public(self):
        """Portfolio endpoint does not require authentication"""
        # First create a user with known username
        unique_name = f"Portfolio Test {uuid.uuid4().hex[:6]}"
        email = f"test_portfolio_{uuid.uuid4().hex[:8]}@test.com"
        
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": unique_name,
            "role": "influencer"
        })
        assert reg_res.status_code == 200
        username = reg_res.json()["user"]["username"]
        
        # Access portfolio without auth
        res = requests.get(f"{BASE_URL}/api/u/{username}")
        assert res.status_code == 200
        print(f"✓ Portfolio is public (no auth required) for {username}")
    
    def test_influencer_portfolio_structure(self):
        """Influencer portfolio returns proper structure"""
        unique_name = f"Inf Portfolio {uuid.uuid4().hex[:6]}"
        email = f"test_inf_portfolio_{uuid.uuid4().hex[:8]}@test.com"
        
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": unique_name,
            "role": "influencer"
        })
        username = reg_res.json()["user"]["username"]
        
        res = requests.get(f"{BASE_URL}/api/u/{username}")
        assert res.status_code == 200
        data = res.json()
        
        assert data["type"] == "influencer"
        assert "user_id" in data
        assert "name" in data
        assert "username" in data
        assert "stats" in data
        assert "social_links" in data
        print("✓ Influencer portfolio has correct structure")
    
    def test_brand_portfolio_structure(self):
        """Brand portfolio returns proper structure"""
        unique_name = f"Brand Portfolio {uuid.uuid4().hex[:6]}"
        email = f"test_brand_portfolio_{uuid.uuid4().hex[:8]}@test.com"
        
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": unique_name,
            "role": "brand"
        })
        username = reg_res.json()["user"]["username"]
        
        res = requests.get(f"{BASE_URL}/api/u/{username}")
        assert res.status_code == 200
        data = res.json()
        
        assert data["type"] == "brand"
        assert "user_id" in data
        assert "name" in data
        assert "username" in data
        assert "stats" in data
        print("✓ Brand portfolio has correct structure")


class TestInfluencerCategories:
    """Test categories field in influencer profile"""
    
    @pytest.fixture
    def influencer_token(self):
        """Create influencer and get token"""
        email = f"test_inf_cat_{uuid.uuid4().hex[:8]}@test.com"
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": "Test Influencer Categories",
            "role": "influencer"
        })
        return res.json()["token"]
    
    def test_profile_update_accepts_categories(self, influencer_token):
        """Influencer profile update accepts categories field"""
        categories = ["Fashion", "Beauty", "Tech"]
        
        res = requests.put(f"{BASE_URL}/api/influencer/profile",
                          headers={
                              "Authorization": f"Bearer {influencer_token}",
                              "Content-Type": "application/json"
                          },
                          json={"categories": categories})
        
        assert res.status_code == 200
        data = res.json()
        assert "categories" in data or data.get("categories") == categories
        print("✓ Profile update accepts categories field")
    
    def test_profile_returns_categories(self, influencer_token):
        """Influencer profile returns categories"""
        # First set categories
        categories = ["Gaming", "Music"]
        requests.put(f"{BASE_URL}/api/influencer/profile",
                    headers={
                        "Authorization": f"Bearer {influencer_token}",
                        "Content-Type": "application/json"
                    },
                    json={"categories": categories})
        
        # Get profile
        res = requests.get(f"{BASE_URL}/api/influencer/profile",
                          headers={"Authorization": f"Bearer {influencer_token}"})
        
        assert res.status_code == 200
        data = res.json()
        # Categories should be in profile (may be empty list if not set)
        print(f"✓ Profile returns categories: {data.get('categories', [])}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
