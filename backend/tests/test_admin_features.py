"""
Test Admin Dashboard Features - Iteration 7
Tests for:
- Admin user management (GET /api/admin/users, POST /api/admin/users/action)
- Brand approval queue (GET /api/admin/brand-approval-queue, POST /api/admin/approve-brand)
- Admin broadcast notifications (POST /api/admin/broadcast, GET /api/admin/user-search)
- Push notification endpoints (GET /api/push/vapid-key, POST /api/push/subscribe)
- Suspended user login check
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
    """Admin authentication tests"""
    
    def test_admin_login_success(self):
        """Admin can login with correct credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "token" in data
        assert data["user"]["role"] == "admin"
        print(f"✓ Admin login successful, user_id: {data['user']['user_id']}")


class TestAdminUserManagement:
    """Admin user management endpoint tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get admin token for authenticated requests"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        self.token = response.json()["token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}
    
    def test_get_all_users(self):
        """GET /api/admin/users returns list of non-admin users"""
        response = requests.get(f"{BASE_URL}/api/admin/users", headers=self.headers)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        # Verify no admin users in response
        for user in data:
            assert user.get("role") != "admin", "Admin users should not be in the list"
            assert "user_id" in user
            assert "role" in user
            assert "account_status" in user
        print(f"✓ GET /api/admin/users returned {len(data)} users")
    
    def test_get_users_filter_by_influencer(self):
        """GET /api/admin/users?role=influencer filters by influencer only"""
        response = requests.get(f"{BASE_URL}/api/admin/users?role=influencer", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        for user in data:
            assert user["role"] == "influencer", f"Expected influencer, got {user['role']}"
        print(f"✓ Filter by influencer returned {len(data)} users")
    
    def test_get_users_filter_by_brand(self):
        """GET /api/admin/users?role=brand filters by brand only"""
        response = requests.get(f"{BASE_URL}/api/admin/users?role=brand", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        for user in data:
            assert user["role"] == "brand", f"Expected brand, got {user['role']}"
        print(f"✓ Filter by brand returned {len(data)} users")
    
    def test_get_users_requires_admin(self):
        """GET /api/admin/users requires admin role"""
        response = requests.get(f"{BASE_URL}/api/admin/users")
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print("✓ GET /api/admin/users requires authentication")


class TestUserSuspendUnsuspend:
    """Test suspend/unsuspend/delete user actions"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get admin token and create a test user"""
        # Admin login
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        self.admin_token = response.json()["token"]
        self.admin_headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        # Create test user for suspend/unsuspend tests
        self.test_email = f"TEST_suspend_{uuid.uuid4().hex[:6]}@test.com"
        self.test_password = "testpass123"
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": self.test_email,
            "password": self.test_password,
            "name": "TEST Suspend User",
            "role": "influencer"
        })
        if reg_response.status_code == 200:
            self.test_user_id = reg_response.json()["user"]["user_id"]
        else:
            self.test_user_id = None
    
    def test_suspend_user(self):
        """POST /api/admin/users/action with action=suspend suspends a user"""
        if not self.test_user_id:
            pytest.skip("Test user not created")
        
        response = requests.post(f"{BASE_URL}/api/admin/users/action", 
            headers=self.admin_headers,
            json={
                "user_id": self.test_user_id,
                "action": "suspend",
                "reason": "Test suspension"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "suspended" in data["message"].lower() or "suspend" in data["message"].lower()
        print(f"✓ User {self.test_user_id} suspended successfully")
    
    def test_suspended_user_cannot_login(self):
        """Suspended user cannot login (returns 403)"""
        if not self.test_user_id:
            pytest.skip("Test user not created")
        
        # First suspend the user
        requests.post(f"{BASE_URL}/api/admin/users/action", 
            headers=self.admin_headers,
            json={"user_id": self.test_user_id, "action": "suspend"}
        )
        
        # Try to login as suspended user
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": self.test_email,
            "password": self.test_password
        })
        assert response.status_code == 403, f"Expected 403 for suspended user, got {response.status_code}: {response.text}"
        print("✓ Suspended user cannot login (403)")
    
    def test_unsuspend_user(self):
        """POST /api/admin/users/action with action=unsuspend reactivates a user"""
        if not self.test_user_id:
            pytest.skip("Test user not created")
        
        # First suspend
        requests.post(f"{BASE_URL}/api/admin/users/action", 
            headers=self.admin_headers,
            json={"user_id": self.test_user_id, "action": "suspend"}
        )
        
        # Then unsuspend
        response = requests.post(f"{BASE_URL}/api/admin/users/action", 
            headers=self.admin_headers,
            json={"user_id": self.test_user_id, "action": "unsuspend"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Verify user can login again
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": self.test_email,
            "password": self.test_password
        })
        assert login_response.status_code == 200, f"Unsuspended user should be able to login, got {login_response.status_code}"
        print("✓ User unsuspended and can login again")
    
    def test_delete_user(self):
        """POST /api/admin/users/action with action=delete removes all user data"""
        # Create a new user specifically for deletion
        delete_email = f"TEST_delete_{uuid.uuid4().hex[:6]}@test.com"
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": delete_email,
            "password": "testpass123",
            "name": "TEST Delete User",
            "role": "influencer"
        })
        if reg_response.status_code != 200:
            pytest.skip("Could not create test user for deletion")
        
        delete_user_id = reg_response.json()["user"]["user_id"]
        
        # Delete the user
        response = requests.post(f"{BASE_URL}/api/admin/users/action", 
            headers=self.admin_headers,
            json={"user_id": delete_user_id, "action": "delete"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Verify user cannot login (should get 401 for invalid credentials)
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": delete_email,
            "password": "testpass123"
        })
        assert login_response.status_code == 401, f"Deleted user should not exist, got {login_response.status_code}"
        print("✓ User deleted successfully")


class TestBrandApproval:
    """Brand approval queue tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        self.token = response.json()["token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}
    
    def test_get_brand_approval_queue(self):
        """GET /api/admin/brand-approval-queue returns pending brands"""
        response = requests.get(f"{BASE_URL}/api/admin/brand-approval-queue", headers=self.headers)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Brand approval queue returned {len(data)} pending brands")
    
    def test_approve_brand(self):
        """POST /api/admin/approve-brand with action=approve changes brand_status to approved"""
        # Create a new brand for testing
        brand_email = f"TEST_brand_{uuid.uuid4().hex[:6]}@test.com"
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": brand_email,
            "password": "testpass123",
            "name": "TEST Brand Company",
            "role": "brand"
        })
        if reg_response.status_code != 200:
            pytest.skip("Could not create test brand")
        
        brand_user_id = reg_response.json()["user"]["user_id"]
        
        # Approve the brand
        response = requests.post(f"{BASE_URL}/api/admin/approve-brand", 
            headers=self.headers,
            json={"brand_id": brand_user_id, "action": "approve"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Verify brand is no longer in pending queue
        queue_response = requests.get(f"{BASE_URL}/api/admin/brand-approval-queue", headers=self.headers)
        queue = queue_response.json()
        pending_ids = [b["user_id"] for b in queue]
        assert brand_user_id not in pending_ids, "Approved brand should not be in pending queue"
        print(f"✓ Brand {brand_user_id} approved successfully")
        
        # Cleanup - delete the test brand
        requests.post(f"{BASE_URL}/api/admin/users/action", 
            headers=self.headers,
            json={"user_id": brand_user_id, "action": "delete"}
        )


class TestAdminBroadcast:
    """Admin broadcast notification tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        self.token = response.json()["token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}
    
    def test_broadcast_to_all(self):
        """POST /api/admin/broadcast with target=all sends to all non-admin users"""
        response = requests.post(f"{BASE_URL}/api/admin/broadcast", 
            headers=self.headers,
            json={
                "title": "TEST Broadcast",
                "body": "This is a test broadcast message",
                "target": "all"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "count" in data
        print(f"✓ Broadcast sent to {data['count']} users")
    
    def test_broadcast_to_individual(self):
        """POST /api/admin/broadcast with target=individual sends to specific user"""
        # First get a user to send to
        users_response = requests.get(f"{BASE_URL}/api/admin/users", headers=self.headers)
        users = users_response.json()
        if not users:
            pytest.skip("No users to send individual notification to")
        
        target_user_id = users[0]["user_id"]
        
        response = requests.post(f"{BASE_URL}/api/admin/broadcast", 
            headers=self.headers,
            json={
                "title": "TEST Individual Message",
                "body": "This is a test individual message",
                "target": "individual",
                "target_user_id": target_user_id
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data["count"] == 1
        print(f"✓ Individual notification sent to user {target_user_id}")
    
    def test_broadcast_individual_requires_user_id(self):
        """POST /api/admin/broadcast with target=individual requires target_user_id"""
        response = requests.post(f"{BASE_URL}/api/admin/broadcast", 
            headers=self.headers,
            json={
                "title": "TEST",
                "body": "Test",
                "target": "individual"
                # Missing target_user_id
            }
        )
        assert response.status_code == 400, f"Expected 400 without target_user_id, got {response.status_code}"
        print("✓ Individual broadcast requires target_user_id")


class TestAdminUserSearch:
    """Admin user search endpoint tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        self.token = response.json()["token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}
    
    def test_user_search(self):
        """GET /api/admin/user-search?q=test returns matching users"""
        response = requests.get(f"{BASE_URL}/api/admin/user-search?q=test", headers=self.headers)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        for user in data:
            assert "user_id" in user
            assert "name" in user
            assert "email" in user
            assert "role" in user
        print(f"✓ User search returned {len(data)} results")
    
    def test_user_search_short_query(self):
        """GET /api/admin/user-search with short query returns empty"""
        response = requests.get(f"{BASE_URL}/api/admin/user-search?q=a", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert data == [], "Short query should return empty list"
        print("✓ Short search query returns empty list")


class TestPushNotifications:
    """Push notification endpoint tests"""
    
    def test_get_vapid_key(self):
        """GET /api/push/vapid-key returns the VAPID public key"""
        response = requests.get(f"{BASE_URL}/api/push/vapid-key")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "public_key" in data
        assert len(data["public_key"]) > 0
        print(f"✓ VAPID public key returned: {data['public_key'][:20]}...")
    
    def test_push_subscribe_requires_auth(self):
        """POST /api/push/subscribe requires authentication"""
        response = requests.post(f"{BASE_URL}/api/push/subscribe", json={
            "endpoint": "https://test.endpoint.com",
            "keys": {"p256dh": "test", "auth": "test"}
        })
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print("✓ Push subscribe requires authentication")
    
    def test_push_subscribe_with_auth(self):
        """POST /api/push/subscribe stores push subscription for authenticated user"""
        # Login first
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = login_response.json()["token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        response = requests.post(f"{BASE_URL}/api/push/subscribe", 
            headers=headers,
            json={
                "endpoint": f"https://test.endpoint.com/{uuid.uuid4().hex}",
                "keys": {"p256dh": "test_p256dh_key", "auth": "test_auth_key"}
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "message" in data
        print("✓ Push subscription stored successfully")


class TestAdminStats:
    """Admin stats endpoint tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        self.token = response.json()["token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}
    
    def test_admin_stats(self):
        """GET /api/admin/stats returns dashboard statistics"""
        response = requests.get(f"{BASE_URL}/api/admin/stats", headers=self.headers)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        # Verify expected fields
        expected_fields = ["total_users", "total_influencers", "total_brands", "pending_verifications", "pending_brands", "suspended_users"]
        for field in expected_fields:
            assert field in data, f"Missing field: {field}"
        print(f"✓ Admin stats: {data['total_users']} users, {data['pending_brands']} pending brands")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
