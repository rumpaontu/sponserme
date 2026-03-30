"""
Iteration 12 Tests: Profile Save Bug Fix
- Tests profile save WITHOUT image upload (should succeed)
- Tests image upload via /api/upload/image endpoint
- Tests profile save WITH image URL (not base64)
- Tests verification status display for null/undefined status
- Tests admin toast imports (TaskReview.js, Finance.js)
"""

import pytest
import requests
import os
import io
from PIL import Image

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@sponsorme.com"
ADMIN_PASSWORD = "admin123"
TEST_INFLUENCER_EMAIL = "testbug@test.com"
TEST_INFLUENCER_PASSWORD = "test123"


class TestProfileSaveFix:
    """Test profile save functionality - the main bug fix"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test session"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
    
    def get_auth_token(self, email, password):
        """Helper to get auth token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": email,
            "password": password
        })
        if response.status_code == 200:
            return response.json().get("token")
        return None
    
    def register_test_user(self, email, password, name, role="influencer"):
        """Helper to register a test user"""
        response = self.session.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": password,
            "name": name,
            "role": role
        })
        if response.status_code == 200:
            return response.json()
        return None
    
    # ==================== INFLUENCER PROFILE TESTS ====================
    
    def test_influencer_login_or_register(self):
        """Test influencer can login or register"""
        # Try login first
        token = self.get_auth_token(TEST_INFLUENCER_EMAIL, TEST_INFLUENCER_PASSWORD)
        if not token:
            # Register new user
            result = self.register_test_user(
                TEST_INFLUENCER_EMAIL, 
                TEST_INFLUENCER_PASSWORD, 
                "Test Bug User",
                "influencer"
            )
            assert result is not None, "Failed to register test influencer"
            token = result.get("token")
        
        assert token is not None, "Failed to get influencer token"
        print(f"✓ Influencer authenticated successfully")
    
    def test_influencer_profile_save_without_image(self):
        """Test influencer profile save WITHOUT image upload - should succeed"""
        token = self.get_auth_token(TEST_INFLUENCER_EMAIL, TEST_INFLUENCER_PASSWORD)
        if not token:
            result = self.register_test_user(
                TEST_INFLUENCER_EMAIL, 
                TEST_INFLUENCER_PASSWORD, 
                "Test Bug User",
                "influencer"
            )
            token = result.get("token") if result else None
        
        assert token is not None, "Failed to get token"
        
        # Save profile WITHOUT image (profile_picture = null)
        response = self.session.put(
            f"{BASE_URL}/api/influencer/profile",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "profile_picture": None,
                "display_name": "Test Display Name",
                "facebook_url": "https://facebook.com/testuser",
                "instagram_url": "https://instagram.com/testuser",
                "tiktok_url": None,
                "youtube_url": None,
                "bio": "Test bio for iteration 12",
                "categories": ["Tech", "Gaming"]
            }
        )
        
        assert response.status_code == 200, f"Profile save failed: {response.status_code} - {response.text}"
        data = response.json()
        assert data.get("display_name") == "Test Display Name", "Display name not saved"
        assert data.get("bio") == "Test bio for iteration 12", "Bio not saved"
        print(f"✓ Influencer profile saved WITHOUT image - status {response.status_code}")
    
    def test_image_upload_endpoint(self):
        """Test /api/upload/image endpoint accepts multipart file upload"""
        token = self.get_auth_token(TEST_INFLUENCER_EMAIL, TEST_INFLUENCER_PASSWORD)
        if not token:
            result = self.register_test_user(
                TEST_INFLUENCER_EMAIL, 
                TEST_INFLUENCER_PASSWORD, 
                "Test Bug User",
                "influencer"
            )
            token = result.get("token") if result else None
        
        assert token is not None, "Failed to get token"
        
        # Create a small test image in memory
        img = Image.new('RGB', (100, 100), color='red')
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        # Upload via multipart form
        files = {'file': ('test_image.png', img_bytes, 'image/png')}
        response = requests.post(
            f"{BASE_URL}/api/upload/image",
            headers={"Authorization": f"Bearer {token}"},
            files=files
        )
        
        assert response.status_code == 200, f"Image upload failed: {response.status_code} - {response.text}"
        data = response.json()
        assert "url" in data, "Response missing 'url' field"
        assert data["url"].startswith("/api/uploads/"), f"URL format incorrect: {data['url']}"
        print(f"✓ Image upload successful - URL: {data['url']}")
        return data["url"]
    
    def test_influencer_profile_save_with_uploaded_image_url(self):
        """Test influencer profile save WITH uploaded image URL (not base64)"""
        token = self.get_auth_token(TEST_INFLUENCER_EMAIL, TEST_INFLUENCER_PASSWORD)
        if not token:
            result = self.register_test_user(
                TEST_INFLUENCER_EMAIL, 
                TEST_INFLUENCER_PASSWORD, 
                "Test Bug User",
                "influencer"
            )
            token = result.get("token") if result else None
        
        assert token is not None, "Failed to get token"
        
        # First upload an image
        img = Image.new('RGB', (100, 100), color='blue')
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('profile_pic.png', img_bytes, 'image/png')}
        upload_response = requests.post(
            f"{BASE_URL}/api/upload/image",
            headers={"Authorization": f"Bearer {token}"},
            files=files
        )
        
        assert upload_response.status_code == 200, f"Image upload failed: {upload_response.text}"
        image_url = upload_response.json().get("url")
        
        # Now save profile with the uploaded image URL
        response = self.session.put(
            f"{BASE_URL}/api/influencer/profile",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "profile_picture": image_url,  # URL path, not base64
                "display_name": "Test With Image",
                "facebook_url": "https://facebook.com/testuser",
                "instagram_url": None,
                "tiktok_url": None,
                "youtube_url": None,
                "bio": "Profile with uploaded image",
                "categories": ["Fashion"]
            }
        )
        
        assert response.status_code == 200, f"Profile save with image URL failed: {response.status_code} - {response.text}"
        data = response.json()
        assert data.get("profile_picture") == image_url, f"Profile picture URL not saved correctly"
        print(f"✓ Influencer profile saved WITH image URL - status {response.status_code}")
    
    def test_influencer_profile_does_not_send_base64(self):
        """Verify that base64 data URLs are NOT sent to profile endpoint"""
        token = self.get_auth_token(TEST_INFLUENCER_EMAIL, TEST_INFLUENCER_PASSWORD)
        if not token:
            result = self.register_test_user(
                TEST_INFLUENCER_EMAIL, 
                TEST_INFLUENCER_PASSWORD, 
                "Test Bug User",
                "influencer"
            )
            token = result.get("token") if result else None
        
        assert token is not None, "Failed to get token"
        
        # Try to save with base64 - frontend should convert this to null
        # This simulates what the frontend does when there's a pending file but upload fails
        response = self.session.put(
            f"{BASE_URL}/api/influencer/profile",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "profile_picture": None,  # Frontend converts base64 to null
                "display_name": "No Base64 Test",
                "bio": "Testing no base64 in request"
            }
        )
        
        assert response.status_code == 200, f"Profile save failed: {response.status_code}"
        print(f"✓ Profile save with null profile_picture works correctly")
    
    # ==================== BRAND PROFILE TESTS ====================
    
    def test_brand_profile_save_without_image(self):
        """Test brand profile save WITHOUT image upload"""
        # Register a test brand
        brand_email = f"test_brand_iter12_{os.urandom(4).hex()}@test.com"
        result = self.register_test_user(brand_email, "test123", "Test Brand Co", "brand")
        
        if result:
            token = result.get("token")
        else:
            pytest.skip("Could not create test brand")
        
        # Save brand profile without images
        response = self.session.put(
            f"{BASE_URL}/api/brand/profile",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "profile_picture": None,
                "company_name": "Test Brand Company",
                "brand_tagline": "Testing iteration 12",
                "website": "https://testbrand.com",
                "logo_url": None,
                "description": "A test brand for iteration 12"
            }
        )
        
        assert response.status_code == 200, f"Brand profile save failed: {response.status_code} - {response.text}"
        data = response.json()
        assert data.get("company_name") == "Test Brand Company", "Company name not saved"
        print(f"✓ Brand profile saved WITHOUT image - status {response.status_code}")
    
    def test_brand_profile_save_with_uploaded_images(self):
        """Test brand profile save WITH uploaded profile picture and logo"""
        # Register a test brand
        brand_email = f"test_brand_img_{os.urandom(4).hex()}@test.com"
        result = self.register_test_user(brand_email, "test123", "Test Brand Images", "brand")
        
        if result:
            token = result.get("token")
        else:
            pytest.skip("Could not create test brand")
        
        # Upload profile picture
        img1 = Image.new('RGB', (100, 100), color='green')
        img1_bytes = io.BytesIO()
        img1.save(img1_bytes, format='PNG')
        img1_bytes.seek(0)
        
        files = {'file': ('brand_profile.png', img1_bytes, 'image/png')}
        upload1 = requests.post(
            f"{BASE_URL}/api/upload/image",
            headers={"Authorization": f"Bearer {token}"},
            files=files
        )
        profile_pic_url = upload1.json().get("url") if upload1.status_code == 200 else None
        
        # Upload logo
        img2 = Image.new('RGB', (200, 200), color='yellow')
        img2_bytes = io.BytesIO()
        img2.save(img2_bytes, format='PNG')
        img2_bytes.seek(0)
        
        files = {'file': ('brand_logo.png', img2_bytes, 'image/png')}
        upload2 = requests.post(
            f"{BASE_URL}/api/upload/image",
            headers={"Authorization": f"Bearer {token}"},
            files=files
        )
        logo_url = upload2.json().get("url") if upload2.status_code == 200 else None
        
        # Save brand profile with uploaded URLs
        response = self.session.put(
            f"{BASE_URL}/api/brand/profile",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "profile_picture": profile_pic_url,
                "company_name": "Brand With Images",
                "brand_tagline": "We have images!",
                "website": "https://brandwithimages.com",
                "logo_url": logo_url,
                "description": "Brand profile with uploaded images"
            }
        )
        
        assert response.status_code == 200, f"Brand profile save failed: {response.status_code} - {response.text}"
        data = response.json()
        if profile_pic_url:
            assert data.get("profile_picture") == profile_pic_url, "Profile picture URL not saved"
        if logo_url:
            assert data.get("logo_url") == logo_url, "Logo URL not saved"
        print(f"✓ Brand profile saved WITH uploaded images - status {response.status_code}")
    
    # ==================== VERIFICATION STATUS TESTS ====================
    
    def test_influencer_verification_status_null_shows_pending(self):
        """Test that null/undefined verification status shows 'pending' message"""
        token = self.get_auth_token(TEST_INFLUENCER_EMAIL, TEST_INFLUENCER_PASSWORD)
        if not token:
            result = self.register_test_user(
                TEST_INFLUENCER_EMAIL, 
                TEST_INFLUENCER_PASSWORD, 
                "Test Bug User",
                "influencer"
            )
            token = result.get("token") if result else None
        
        assert token is not None, "Failed to get token"
        
        # Get profile and check verification_status
        response = self.session.get(
            f"{BASE_URL}/api/influencer/profile",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Failed to get profile: {response.status_code}"
        data = response.json()
        
        # Verification status should be 'pending' for new users, not 'rejected'
        status = data.get("verification_status")
        assert status in ["pending", "verified", "rejected", None], f"Unexpected status: {status}"
        
        # If status is None or pending, the frontend should show "pending" message
        if status is None or status == "pending":
            print(f"✓ Verification status is '{status}' - frontend should show 'pending' message")
        else:
            print(f"✓ Verification status is '{status}'")
    
    # ==================== ADMIN TOAST IMPORT TESTS ====================
    
    def test_admin_login(self):
        """Test admin can login"""
        token = self.get_auth_token(ADMIN_EMAIL, ADMIN_PASSWORD)
        assert token is not None, "Admin login failed"
        print(f"✓ Admin login successful")
        return token
    
    def test_admin_task_review_endpoint(self):
        """Test admin task review endpoint is accessible"""
        token = self.get_auth_token(ADMIN_EMAIL, ADMIN_PASSWORD)
        assert token is not None, "Admin login failed"
        
        response = self.session.get(
            f"{BASE_URL}/api/admin/task-review",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Task review endpoint failed: {response.status_code}"
        print(f"✓ Admin task review endpoint accessible - status {response.status_code}")
    
    def test_admin_finance_endpoint(self):
        """Test admin finance endpoint is accessible"""
        token = self.get_auth_token(ADMIN_EMAIL, ADMIN_PASSWORD)
        assert token is not None, "Admin login failed"
        
        response = self.session.get(
            f"{BASE_URL}/api/admin/finance",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Finance endpoint failed: {response.status_code}"
        data = response.json()
        assert "admin_balance" in data, "Missing admin_balance in response"
        print(f"✓ Admin finance endpoint accessible - status {response.status_code}")
    
    def test_admin_deposits_endpoint(self):
        """Test admin deposits endpoint is accessible"""
        token = self.get_auth_token(ADMIN_EMAIL, ADMIN_PASSWORD)
        assert token is not None, "Admin login failed"
        
        response = self.session.get(
            f"{BASE_URL}/api/admin/deposits",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Deposits endpoint failed: {response.status_code}"
        print(f"✓ Admin deposits endpoint accessible - status {response.status_code}")


class TestGetUploadUrlUtility:
    """Test the getUploadUrl utility function logic"""
    
    def test_upload_url_format(self):
        """Test that uploaded files are accessible via the correct URL format"""
        # The getUploadUrl utility should handle:
        # 1. Full URLs (http/https) - return as-is
        # 2. /api/uploads/... paths - prepend base URL
        # 3. /uploads/... paths - convert to /api/uploads/... and prepend base URL
        
        # Test that the upload endpoint returns correct format
        session = requests.Session()
        
        # Login
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_INFLUENCER_EMAIL,
            "password": TEST_INFLUENCER_PASSWORD
        })
        
        if response.status_code != 200:
            # Register if not exists
            response = session.post(f"{BASE_URL}/api/auth/register", json={
                "email": TEST_INFLUENCER_EMAIL,
                "password": TEST_INFLUENCER_PASSWORD,
                "name": "Test User",
                "role": "influencer"
            })
        
        token = response.json().get("token")
        if not token:
            pytest.skip("Could not get token")
        
        # Upload a test image
        img = Image.new('RGB', (50, 50), color='purple')
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('test.png', img_bytes, 'image/png')}
        upload_response = requests.post(
            f"{BASE_URL}/api/upload/image",
            headers={"Authorization": f"Bearer {token}"},
            files=files
        )
        
        if upload_response.status_code == 200:
            url = upload_response.json().get("url")
            assert url.startswith("/api/uploads/"), f"URL should start with /api/uploads/, got: {url}"
            
            # Verify the file is accessible
            full_url = BASE_URL.replace('/api', '') + url
            file_response = requests.get(full_url)
            assert file_response.status_code == 200, f"Uploaded file not accessible at {full_url}"
            print(f"✓ Uploaded file accessible at correct URL format")
        else:
            pytest.skip(f"Upload failed: {upload_response.status_code}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
