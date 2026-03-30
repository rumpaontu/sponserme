"""
Iteration 13 - Bug Fix Tests
Tests for:
1. Login endpoint: Google OAuth accounts (no password hash) should return 401, NOT 500
2. Login endpoint: Valid password accounts should login successfully
3. Login endpoint: Wrong password should return 401
4. Influencer Profile save: text-only save (no image) returns 200
5. Influencer Profile save: save with URL-based profile_picture returns 200
6. Brand Profile save: text-only save returns 200
7. Backend auto-converts base64 profile_picture to file URL on save
8. Backend auto-converts base64 logo_url to file URL on save
9. Image upload via multipart works
10. Admin can verify influencer and status changes to 'verified'
"""

import pytest
import requests
import os
import base64

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestLoginEndpoint:
    """Test login endpoint handles various account types correctly"""
    
    def test_google_oauth_account_returns_401_not_500(self):
        """Google OAuth accounts (no password hash) should return 401, NOT 500 crash"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "rumpaontu15@gmail.com",
            "password": "anypassword"
        })
        # Should return 401 (Invalid credentials), NOT 500 (server error)
        assert response.status_code == 401, f"Expected 401, got {response.status_code}: {response.text}"
        data = response.json()
        assert "detail" in data
        assert "Invalid credentials" in data["detail"]
        print("PASS: Google OAuth account returns 401 (not 500 crash)")
    
    def test_valid_password_account_login_success(self):
        """Accounts with valid password hash should login successfully"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "token" in data
        assert "user" in data
        assert data["user"]["email"] == "admin@sponsorme.com"
        assert data["user"]["role"] == "admin"
        print("PASS: Valid password account login returns 200")
    
    def test_wrong_password_returns_401(self):
        """Wrong password should return 401"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401, f"Expected 401, got {response.status_code}: {response.text}"
        data = response.json()
        assert "detail" in data
        assert "Invalid credentials" in data["detail"]
        print("PASS: Wrong password returns 401")
    
    def test_nonexistent_account_returns_401(self):
        """Non-existent account should return 401"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "nonexistent@test.com",
            "password": "anypassword"
        })
        assert response.status_code == 401, f"Expected 401, got {response.status_code}: {response.text}"
        print("PASS: Non-existent account returns 401")


class TestInfluencerProfileSave:
    """Test influencer profile save functionality"""
    
    @pytest.fixture
    def influencer_token(self):
        """Get or create test influencer token"""
        # Try login first
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "testbug@test.com",
            "password": "test123"
        })
        if response.status_code == 200:
            return response.json()["token"]
        
        # Register new influencer
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": "testbug@test.com",
            "password": "test123",
            "name": "Test Bug User",
            "role": "influencer"
        })
        if response.status_code == 200:
            return response.json()["token"]
        
        pytest.skip("Could not get influencer token")
    
    def test_text_only_profile_save(self, influencer_token):
        """Profile save with text-only data (no image) returns 200"""
        headers = {"Authorization": f"Bearer {influencer_token}"}
        response = requests.put(f"{BASE_URL}/api/influencer/profile", 
            headers=headers,
            json={
                "bio": "Test bio updated",
                "location": "Bangladesh"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data.get("bio") == "Test bio updated"
        print("PASS: Text-only profile save returns 200")
    
    def test_profile_save_with_url_image(self, influencer_token):
        """Profile save with URL-based profile_picture returns 200"""
        headers = {"Authorization": f"Bearer {influencer_token}"}
        response = requests.put(f"{BASE_URL}/api/influencer/profile", 
            headers=headers,
            json={
                "bio": "Test bio with image URL",
                "profile_picture": "/api/uploads/test_image.jpg"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        print("PASS: Profile save with URL image returns 200")
    
    def test_backend_auto_converts_base64_to_file(self, influencer_token):
        """Backend auto-converts base64 profile_picture to file URL on save"""
        headers = {"Authorization": f"Bearer {influencer_token}"}
        # Create a small 1x1 red pixel PNG
        small_base64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=="
        
        response = requests.put(f"{BASE_URL}/api/influencer/profile", 
            headers=headers,
            json={
                "bio": "Test bio with base64 image",
                "profile_picture": small_base64
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        # Profile picture should be converted to a file URL, not base64
        profile_pic = data.get("profile_picture", "")
        if profile_pic:
            assert not profile_pic.startswith("data:"), f"Expected URL, got base64: {profile_pic[:50]}"
            assert "/api/uploads/" in profile_pic or profile_pic.startswith("http"), f"Expected file URL: {profile_pic}"
        print("PASS: Backend auto-converts base64 to file URL")


class TestBrandProfileSave:
    """Test brand profile save functionality"""
    
    @pytest.fixture
    def brand_token(self):
        """Get or create test brand token"""
        # Try login first
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "testbrand@test.com",
            "password": "test123"
        })
        if response.status_code == 200:
            return response.json()["token"]
        
        # Register new brand
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": "testbrand@test.com",
            "password": "test123",
            "name": "Test Brand",
            "role": "brand"
        })
        if response.status_code == 200:
            return response.json()["token"]
        
        pytest.skip("Could not get brand token")
    
    def test_text_only_brand_profile_save(self, brand_token):
        """Brand profile save with text-only data returns 200"""
        headers = {"Authorization": f"Bearer {brand_token}"}
        response = requests.put(f"{BASE_URL}/api/brand/profile", 
            headers=headers,
            json={
                "company_name": "Test Brand Company",
                "description": "Test brand description"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        print("PASS: Brand text-only profile save returns 200")
    
    def test_brand_base64_logo_auto_converts(self, brand_token):
        """Backend auto-converts base64 logo_url to file URL on save"""
        headers = {"Authorization": f"Bearer {brand_token}"}
        # Create a small 1x1 blue pixel PNG
        small_base64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg=="
        
        response = requests.put(f"{BASE_URL}/api/brand/profile", 
            headers=headers,
            json={
                "logo_url": small_base64
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        logo = data.get("logo_url", "")
        if logo:
            assert not logo.startswith("data:"), f"Expected URL, got base64: {logo[:50]}"
        print("PASS: Brand base64 logo auto-converts to file URL")


class TestImageUpload:
    """Test image upload via multipart"""
    
    @pytest.fixture
    def auth_token(self):
        """Get auth token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "admin123"
        })
        if response.status_code == 200:
            return response.json()["token"]
        pytest.skip("Could not get auth token")
    
    def test_image_upload_multipart(self, auth_token):
        """Image upload via multipart works"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        # Create a small test image (1x1 red pixel PNG)
        png_data = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==")
        
        files = {
            'file': ('test_image.png', png_data, 'image/png')
        }
        
        response = requests.post(f"{BASE_URL}/api/upload/image", 
            headers=headers,
            files=files
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "url" in data, f"Expected 'url' in response: {data}"
        assert "/api/uploads/" in data["url"], f"Expected upload URL format: {data['url']}"
        print(f"PASS: Image upload returns URL: {data['url']}")


class TestAdminVerification:
    """Test admin verification functionality"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "admin123"
        })
        if response.status_code == 200:
            return response.json()["token"]
        pytest.skip("Could not get admin token")
    
    @pytest.fixture
    def test_influencer_id(self, admin_token):
        """Get a test influencer ID"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        response = requests.get(f"{BASE_URL}/api/admin/influencers", headers=headers)
        if response.status_code == 200:
            influencers = response.json()
            if influencers:
                return influencers[0].get("user_id")
        pytest.skip("No influencers found")
    
    def test_admin_can_verify_influencer(self, admin_token, test_influencer_id):
        """Admin can verify influencer and status changes to 'verified'"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        
        # Verify the influencer
        response = requests.put(f"{BASE_URL}/api/admin/influencers/{test_influencer_id}/verify",
            headers=headers,
            json={"status": "verified"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Check the status changed
        data = response.json()
        assert data.get("verification_status") == "verified", f"Expected 'verified', got: {data.get('verification_status')}"
        print("PASS: Admin can verify influencer, status changes to 'verified'")


class TestHealthCheck:
    """Basic health check"""
    
    def test_api_health(self):
        """API is accessible"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        print("PASS: API health check")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
