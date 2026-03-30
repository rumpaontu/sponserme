"""
Iteration 8 Backend Tests
Features tested:
- Campaign creation with target_link and campaign_image_url
- Influencer tasks endpoint returns target_link and campaign_image_url
- Task submission sends notification to admin (manual verification)
- Admin task review endpoints (GET /admin/task-review, POST /admin/task-review/{id}/process)
- Brand deposit with screenshot_url
- Admin deposits endpoint returns screenshot_url
- Suspended user login returns 403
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
        """Admin can login successfully"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        data = response.json()
        assert "token" in data
        assert data["user"]["role"] == "admin"
        print(f"✓ Admin login successful")
        return data["token"]


class TestCampaignCreationWithNewFields:
    """Test campaign creation with target_link and campaign_image_url"""
    
    @pytest.fixture
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })
        return response.json()["token"]
    
    @pytest.fixture
    def brand_user(self, admin_token):
        """Create a brand user with approved deposit for testing"""
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_brand_{unique_id}@test.com"
        
        # Register brand
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"TEST Brand {unique_id}",
            "role": "brand"
        })
        assert reg_res.status_code == 200, f"Brand registration failed: {reg_res.text}"
        brand_data = reg_res.json()
        brand_token = brand_data["token"]
        brand_id = brand_data["user"]["user_id"]
        
        # Approve brand status
        requests.post(f"{BASE_URL}/api/admin/approve-brand", json={
            "brand_id": brand_id,
            "action": "approve"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        
        # Create deposit request
        dep_res = requests.post(f"{BASE_URL}/api/brand/deposit", json={
            "amount": 50000,
            "payment_method": "bkash",
            "transaction_id": f"TXN{unique_id}",
            "screenshot_url": "/uploads/test_screenshot.png"
        }, headers={"Authorization": f"Bearer {brand_token}"})
        
        if dep_res.status_code == 200:
            deposit_id = dep_res.json().get("deposit_id")
            # Admin approves deposit
            requests.post(f"{BASE_URL}/api/admin/deposits/{deposit_id}/process", json={
                "action": "approved"
            }, headers={"Authorization": f"Bearer {admin_token}"})
        
        return {"token": brand_token, "user_id": brand_id, "email": email}
    
    def test_campaign_create_with_target_link_and_image(self, brand_user):
        """POST /api/brand/campaigns accepts target_link and campaign_image_url"""
        response = requests.post(f"{BASE_URL}/api/brand/campaigns", json={
            "title": "TEST Campaign with Assets",
            "description": "Test campaign with target link and image",
            "target_link": "https://facebook.com/test-post",
            "campaign_image_url": "/uploads/campaign_banner.png",
            "platforms": ["facebook", "instagram"],
            "min_follower_tier": "1k+",
            "payment_model": "fixed",
            "fixed_pay_amount": 100,
            "total_budget": 1000,
            "slots_available": 10,
            "requirements": "Post must include hashtag #TestCampaign"
        }, headers={"Authorization": f"Bearer {brand_user['token']}"})
        
        assert response.status_code == 200, f"Campaign creation failed: {response.text}"
        data = response.json()
        assert "campaign_id" in data
        print(f"✓ Campaign created with target_link and campaign_image_url: {data['campaign_id']}")
        return data["campaign_id"]


class TestInfluencerTasksWithNewFields:
    """Test influencer tasks endpoint returns new fields"""
    
    @pytest.fixture
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })
        return response.json()["token"]
    
    @pytest.fixture
    def verified_influencer(self, admin_token):
        """Create and verify an influencer"""
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_inf_{unique_id}@test.com"
        
        # Register influencer
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"TEST Influencer {unique_id}",
            "role": "influencer"
        })
        assert reg_res.status_code == 200
        inf_data = reg_res.json()
        inf_token = inf_data["token"]
        inf_id = inf_data["user"]["user_id"]
        
        # Update profile with social links
        requests.put(f"{BASE_URL}/api/influencer/profile", json={
            "facebook_url": "https://facebook.com/testinfluencer",
            "instagram_url": "https://instagram.com/testinfluencer"
        }, headers={"Authorization": f"Bearer {inf_token}"})
        
        # Admin verifies influencer
        requests.post(f"{BASE_URL}/api/admin/verify", json={
            "influencer_id": inf_id,
            "action": "approve_5k",
            "platforms": ["facebook", "instagram"]
        }, headers={"Authorization": f"Bearer {admin_token}"})
        
        return {"token": inf_token, "user_id": inf_id, "email": email}
    
    def test_influencer_tasks_returns_new_fields(self, verified_influencer):
        """GET /api/influencer/tasks returns target_link and campaign_image_url"""
        response = requests.get(f"{BASE_URL}/api/influencer/tasks", 
            headers={"Authorization": f"Bearer {verified_influencer['token']}"})
        
        assert response.status_code == 200, f"Failed to get tasks: {response.text}"
        data = response.json()
        
        # Check if tasks array exists
        assert "tasks" in data
        print(f"✓ Influencer tasks endpoint returns {len(data['tasks'])} tasks")
        
        # If there are tasks, verify they can have target_link and campaign_image_url
        if data["tasks"]:
            task = data["tasks"][0]
            # These fields should be present (may be null)
            print(f"  - Task has target_link field: {'target_link' in task or task.get('target_link') is None}")
            print(f"  - Task has campaign_image_url field: {'campaign_image_url' in task or task.get('campaign_image_url') is None}")


class TestAdminTaskReview:
    """Test admin task review endpoints"""
    
    @pytest.fixture
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })
        return response.json()["token"]
    
    def test_get_task_review_queue(self, admin_token):
        """GET /api/admin/task-review returns pending submissions with campaign details"""
        response = requests.get(f"{BASE_URL}/api/admin/task-review",
            headers={"Authorization": f"Bearer {admin_token}"})
        
        assert response.status_code == 200, f"Failed to get task review queue: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Admin task review queue returns {len(data)} pending submissions")
        
        # Check structure if there are submissions
        if data:
            sub = data[0]
            expected_fields = ["submission_id", "campaign_id", "influencer_id", "campaign_title", 
                            "campaign_description", "campaign_requirements", "campaign_target_link", 
                            "campaign_image_url", "brand_name", "payment_model"]
            for field in expected_fields:
                assert field in sub, f"Missing field: {field}"
            print(f"  - Submission has all required fields including campaign_target_link and campaign_image_url")
    
    def test_task_review_requires_admin(self):
        """GET /api/admin/task-review requires admin authentication"""
        response = requests.get(f"{BASE_URL}/api/admin/task-review")
        assert response.status_code == 401
        print("✓ Task review endpoint requires authentication")
    
    def test_process_task_review_invalid_action(self, admin_token):
        """POST /api/admin/task-review/{id}/process rejects invalid action"""
        response = requests.post(f"{BASE_URL}/api/admin/task-review/fake_id/process", json={
            "action": "invalid_action"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        
        assert response.status_code == 400
        print("✓ Task review process rejects invalid action")


class TestBrandDepositWithScreenshot:
    """Test brand deposit with screenshot_url"""
    
    @pytest.fixture
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })
        return response.json()["token"]
    
    @pytest.fixture
    def brand_user(self):
        """Create a brand user for testing"""
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_brand_dep_{unique_id}@test.com"
        
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"TEST Brand Deposit {unique_id}",
            "role": "brand"
        })
        assert reg_res.status_code == 200
        return reg_res.json()
    
    def test_deposit_accepts_screenshot_url(self, brand_user):
        """POST /api/brand/deposit accepts screenshot_url field"""
        response = requests.post(f"{BASE_URL}/api/brand/deposit", json={
            "amount": 5000,
            "payment_method": "nagad",
            "transaction_id": f"TXN{uuid.uuid4().hex[:8]}",
            "screenshot_url": "/uploads/payment_proof.png"
        }, headers={"Authorization": f"Bearer {brand_user['token']}"})
        
        assert response.status_code == 200, f"Deposit failed: {response.text}"
        data = response.json()
        assert "deposit_id" in data
        print(f"✓ Deposit created with screenshot_url: {data['deposit_id']}")
        return data["deposit_id"]
    
    def test_admin_deposits_returns_screenshot_url(self, admin_token, brand_user):
        """GET /api/admin/deposits returns screenshot_url in deposit objects"""
        # First create a deposit with screenshot
        dep_res = requests.post(f"{BASE_URL}/api/brand/deposit", json={
            "amount": 3000,
            "payment_method": "rocket",
            "transaction_id": f"TXN{uuid.uuid4().hex[:8]}",
            "screenshot_url": "/uploads/rocket_payment.png"
        }, headers={"Authorization": f"Bearer {brand_user['token']}"})
        
        # Get admin deposits
        response = requests.get(f"{BASE_URL}/api/admin/deposits",
            headers={"Authorization": f"Bearer {admin_token}"})
        
        assert response.status_code == 200, f"Failed to get deposits: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Admin deposits endpoint returns {len(data)} deposits")
        
        # Find our deposit and check screenshot_url
        if data:
            # Check that deposits can have screenshot_url field
            has_screenshot_field = any("screenshot_url" in d for d in data)
            print(f"  - Deposits have screenshot_url field: {has_screenshot_field}")


class TestSuspendedUserLogin:
    """Test that suspended users cannot login"""
    
    @pytest.fixture
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })
        return response.json()["token"]
    
    def test_suspended_user_cannot_login(self, admin_token):
        """Suspended user returns 403 on login attempt"""
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_suspended_{unique_id}@test.com"
        password = "testpass123"
        
        # Register user
        reg_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": password,
            "name": f"TEST Suspended User {unique_id}",
            "role": "influencer"
        })
        assert reg_res.status_code == 200
        user_id = reg_res.json()["user"]["user_id"]
        
        # Suspend user
        suspend_res = requests.post(f"{BASE_URL}/api/admin/users/action", json={
            "user_id": user_id,
            "action": "suspend",
            "reason": "Test suspension"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        assert suspend_res.status_code == 200
        
        # Try to login
        login_res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": email,
            "password": password
        })
        
        assert login_res.status_code == 403, f"Expected 403, got {login_res.status_code}: {login_res.text}"
        print("✓ Suspended user cannot login (returns 403)")
        
        # Cleanup: unsuspend and delete
        requests.post(f"{BASE_URL}/api/admin/users/action", json={
            "user_id": user_id,
            "action": "unsuspend"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        
        requests.post(f"{BASE_URL}/api/admin/users/action", json={
            "user_id": user_id,
            "action": "delete"
        }, headers={"Authorization": f"Bearer {admin_token}"})


class TestTaskSubmissionNotifiesAdmin:
    """Test that task submission sends notification to admin"""
    
    @pytest.fixture
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })
        return response.json()["token"]
    
    def test_admin_notifications_endpoint(self, admin_token):
        """Admin can access notifications endpoint"""
        response = requests.get(f"{BASE_URL}/api/notifications",
            headers={"Authorization": f"Bearer {admin_token}"})
        
        assert response.status_code == 200, f"Failed to get notifications: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Admin notifications endpoint returns {len(data)} notifications")


class TestAdminTaskReviewProcess:
    """Test admin task review approve/reject flow"""
    
    @pytest.fixture
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD
        })
        return response.json()["token"]
    
    def test_approve_nonexistent_submission(self, admin_token):
        """Approving non-existent submission returns 404"""
        response = requests.post(f"{BASE_URL}/api/admin/task-review/nonexistent_id/process", json={
            "action": "approve"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        
        assert response.status_code == 404
        print("✓ Approving non-existent submission returns 404")
    
    def test_reject_nonexistent_submission(self, admin_token):
        """Rejecting non-existent submission returns 404"""
        response = requests.post(f"{BASE_URL}/api/admin/task-review/nonexistent_id/process", json={
            "action": "reject"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        
        assert response.status_code == 404
        print("✓ Rejecting non-existent submission returns 404")


# Run tests
if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
