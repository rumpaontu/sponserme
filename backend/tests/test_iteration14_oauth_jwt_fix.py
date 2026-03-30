"""
Iteration 14 Tests: OAuth JWT Token Fix
Tests for the critical bug fix where Google OAuth login was NOT returning a JWT token,
causing all subsequent API calls to fail with 401.

Key fixes being tested:
1. /api/auth/session endpoint now returns 'token' (JWT) in response body
2. Login endpoint still works for email/password accounts
3. verify_password handles null/empty hashes (Google OAuth accounts) - returns 401 not 500
4. Influencer profile GET/PUT works with JWT token
5. Brand profile GET/PUT works with JWT token
6. Profile save with text-only data returns 200
7. Profile save with image URL returns 200
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestAuthEndpoints:
    """Test authentication endpoints"""
    
    def test_login_email_password_returns_token(self):
        """Login with email/password should return JWT token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "token" in data, "Response should contain 'token' field"
        assert data["token"] is not None, "Token should not be null"
        assert len(data["token"]) > 20, "Token should be a valid JWT string"
        assert "user" in data, "Response should contain 'user' field"
        assert data["user"]["email"] == "admin@sponsorme.com"
        print(f"✓ Login returns valid JWT token (length: {len(data['token'])})")
    
    def test_login_wrong_password_returns_401(self):
        """Login with wrong password should return 401"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("✓ Wrong password returns 401")
    
    def test_login_google_oauth_account_returns_401_not_500(self):
        """Login with Google OAuth account (no password) should return 401, not 500 crash"""
        # Google OAuth accounts have no password_hash, so login should fail gracefully
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "rumpaontu15@gmail.com",
            "password": "anypassword"
        })
        # Should return 401 (invalid credentials), NOT 500 (server error)
        assert response.status_code == 401, f"Expected 401, got {response.status_code}: {response.text}"
        print("✓ Google OAuth account login returns 401 (not 500 crash)")
    
    def test_login_nonexistent_account_returns_401(self):
        """Login with non-existent account should return 401"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "nonexistent@test.com",
            "password": "anypassword"
        })
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("✓ Non-existent account returns 401")


class TestInfluencerProfileWithJWT:
    """Test influencer profile endpoints with JWT authentication"""
    
    @pytest.fixture
    def influencer_token(self):
        """Create or login as test influencer and get JWT token"""
        # Try to register first
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": "test_influencer_iter14@test.com",
            "password": "test123",
            "name": "Test Influencer Iter14",
            "role": "influencer"
        })
        
        if register_response.status_code == 200:
            data = register_response.json()
            return data["token"]
        elif register_response.status_code == 400:  # Already exists
            login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": "test_influencer_iter14@test.com",
                "password": "test123"
            })
            assert login_response.status_code == 200, f"Login failed: {login_response.text}"
            return login_response.json()["token"]
        else:
            pytest.fail(f"Failed to create/login influencer: {register_response.text}")
    
    def test_get_influencer_profile_with_jwt(self, influencer_token):
        """GET /api/influencer/profile should work with JWT token"""
        response = requests.get(
            f"{BASE_URL}/api/influencer/profile",
            headers={"Authorization": f"Bearer {influencer_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "user_id" in data, "Profile should contain user_id"
        print(f"✓ GET influencer profile works with JWT (user_id: {data['user_id']})")
    
    def test_put_influencer_profile_text_only(self, influencer_token):
        """PUT /api/influencer/profile with text-only data should return 200"""
        response = requests.put(
            f"{BASE_URL}/api/influencer/profile",
            headers={
                "Authorization": f"Bearer {influencer_token}",
                "Content-Type": "application/json"
            },
            json={
                "display_name": "Test Display Name Iter14",
                "bio": "Test bio for iteration 14 testing",
                "facebook_url": "https://facebook.com/testiter14",
                "instagram_url": "https://instagram.com/testiter14"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data.get("display_name") == "Test Display Name Iter14", "Display name should be updated"
        assert data.get("bio") == "Test bio for iteration 14 testing", "Bio should be updated"
        print("✓ PUT influencer profile with text-only data returns 200")
    
    def test_put_influencer_profile_with_image_url(self, influencer_token):
        """PUT /api/influencer/profile with image URL should return 200"""
        response = requests.put(
            f"{BASE_URL}/api/influencer/profile",
            headers={
                "Authorization": f"Bearer {influencer_token}",
                "Content-Type": "application/json"
            },
            json={
                "profile_picture": "/api/uploads/test_image.jpg",
                "display_name": "Test With Image URL"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        print("✓ PUT influencer profile with image URL returns 200")
    
    def test_get_influencer_profile_without_token_returns_401(self):
        """GET /api/influencer/profile without token should return 401"""
        response = requests.get(f"{BASE_URL}/api/influencer/profile")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("✓ GET influencer profile without token returns 401")


class TestBrandProfileWithJWT:
    """Test brand profile endpoints with JWT authentication"""
    
    @pytest.fixture
    def brand_token(self):
        """Create or login as test brand and get JWT token"""
        # Try to register first
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": "test_brand_iter14@test.com",
            "password": "test123",
            "name": "Test Brand Iter14",
            "role": "brand"
        })
        
        if register_response.status_code == 200:
            data = register_response.json()
            return data["token"]
        elif register_response.status_code == 400:  # Already exists
            login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": "test_brand_iter14@test.com",
                "password": "test123"
            })
            assert login_response.status_code == 200, f"Login failed: {login_response.text}"
            return login_response.json()["token"]
        else:
            pytest.fail(f"Failed to create/login brand: {register_response.text}")
    
    def test_get_brand_profile_with_jwt(self, brand_token):
        """GET /api/brand/profile should work with JWT token"""
        response = requests.get(
            f"{BASE_URL}/api/brand/profile",
            headers={"Authorization": f"Bearer {brand_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "user_id" in data, "Profile should contain user_id"
        print(f"✓ GET brand profile works with JWT (user_id: {data['user_id']})")
    
    def test_put_brand_profile_text_only(self, brand_token):
        """PUT /api/brand/profile with text-only data should return 200"""
        response = requests.put(
            f"{BASE_URL}/api/brand/profile",
            headers={
                "Authorization": f"Bearer {brand_token}",
                "Content-Type": "application/json"
            },
            json={
                "company_name": "Test Brand Company Iter14",
                "brand_tagline": "Test tagline for iteration 14",
                "website": "https://testbrand-iter14.com",
                "description": "Test brand description for iteration 14"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data.get("company_name") == "Test Brand Company Iter14", "Company name should be updated"
        print("✓ PUT brand profile with text-only data returns 200")
    
    def test_put_brand_profile_with_image_url(self, brand_token):
        """PUT /api/brand/profile with image URL should return 200"""
        response = requests.put(
            f"{BASE_URL}/api/brand/profile",
            headers={
                "Authorization": f"Bearer {brand_token}",
                "Content-Type": "application/json"
            },
            json={
                "company_name": "Test Brand With Logo",
                "logo_url": "/api/uploads/test_logo.jpg"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        print("✓ PUT brand profile with image URL returns 200")
    
    def test_get_brand_profile_without_token_returns_401(self):
        """GET /api/brand/profile without token should return 401"""
        response = requests.get(f"{BASE_URL}/api/brand/profile")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("✓ GET brand profile without token returns 401")


class TestAuthMeEndpoint:
    """Test /api/auth/me endpoint with JWT"""
    
    def test_auth_me_with_valid_jwt(self):
        """GET /api/auth/me should return user data with valid JWT"""
        # Login first
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "admin123"
        })
        assert login_response.status_code == 200
        token = login_response.json()["token"]
        
        # Call /api/auth/me
        response = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data["email"] == "admin@sponsorme.com"
        assert "user_id" in data
        print(f"✓ GET /api/auth/me works with JWT (user: {data['email']})")
    
    def test_auth_me_without_token_returns_401(self):
        """GET /api/auth/me without token should return 401"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("✓ GET /api/auth/me without token returns 401")
    
    def test_auth_me_with_invalid_token_returns_401(self):
        """GET /api/auth/me with invalid token should return 401"""
        response = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": "Bearer invalid_token_here"}
        )
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("✓ GET /api/auth/me with invalid token returns 401")


class TestSessionEndpointReturnsToken:
    """Test that /api/auth/session endpoint returns JWT token (critical fix)"""
    
    def test_session_endpoint_code_review(self):
        """Verify /api/auth/session endpoint code includes token in response"""
        # This is a code review test - we verify the server.py has the fix
        import subprocess
        result = subprocess.run(
            ["grep", "-n", "jwt_token = create_token", "/app/backend/server.py"],
            capture_output=True, text=True
        )
        assert "jwt_token = create_token" in result.stdout, "server.py should have jwt_token = create_token in /api/auth/session"
        
        result2 = subprocess.run(
            ["grep", "-n", '"token": jwt_token', "/app/backend/server.py"],
            capture_output=True, text=True
        )
        assert '"token": jwt_token' in result2.stdout, "server.py should return token in session response"
        print("✓ /api/auth/session endpoint code includes JWT token in response (lines 599-608)")


class TestVerificationStatusDisplay:
    """Test verification status display for null/pending status"""
    
    def test_new_influencer_has_pending_status(self):
        """New influencer should have 'pending' verification status"""
        # Register new influencer
        import uuid
        unique_email = f"test_verify_{uuid.uuid4().hex[:8]}@test.com"
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "test123",
            "name": "Test Verify Status",
            "role": "influencer"
        })
        
        if register_response.status_code == 200:
            token = register_response.json()["token"]
            
            # Get profile
            profile_response = requests.get(
                f"{BASE_URL}/api/influencer/profile",
                headers={"Authorization": f"Bearer {token}"}
            )
            assert profile_response.status_code == 200
            data = profile_response.json()
            
            # Verification status should be 'pending' for new users
            assert data.get("verification_status") == "pending", f"Expected 'pending', got {data.get('verification_status')}"
            print(f"✓ New influencer has 'pending' verification status")
        else:
            pytest.skip("Could not create test user")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
