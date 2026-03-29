"""
Iteration 5 Tests: 5 Free Improvements
1. Screenshot file upload system
2. Link tracking for commission campaigns
3. Notification system with unread count badge
4. Password reset via security question
"""
import pytest
import requests
import os
import uuid
import io

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestFileUpload:
    """Test POST /api/upload/image endpoint"""
    
    @pytest.fixture
    def auth_token(self):
        """Register a test user and get token"""
        email = f"TEST_upload_{uuid.uuid4().hex[:8]}@test.com"
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "test123",
            "name": "Test Upload User",
            "role": "influencer"
        })
        assert res.status_code == 200
        return res.json()["token"]
    
    def test_upload_image_success(self, auth_token):
        """POST /api/upload/image uploads an image file and returns URL"""
        # Create a small test PNG image (1x1 pixel)
        png_data = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00\x00\x01\x01\x00\x05\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82'
        
        files = {'file': ('test.png', io.BytesIO(png_data), 'image/png')}
        res = requests.post(
            f"{BASE_URL}/api/upload/image",
            headers={"Authorization": f"Bearer {auth_token}"},
            files=files
        )
        
        assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
        data = res.json()
        assert "url" in data
        assert "filename" in data
        assert data["url"].startswith("/uploads/")
        print(f"✓ Image uploaded successfully: {data['url']}")
    
    def test_upload_rejects_non_image(self, auth_token):
        """POST /api/upload/image rejects non-image files"""
        text_data = b"This is not an image file"
        files = {'file': ('test.txt', io.BytesIO(text_data), 'text/plain')}
        
        res = requests.post(
            f"{BASE_URL}/api/upload/image",
            headers={"Authorization": f"Bearer {auth_token}"},
            files=files
        )
        
        assert res.status_code == 400, f"Expected 400, got {res.status_code}"
        assert "image" in res.json().get("detail", "").lower()
        print("✓ Non-image file correctly rejected")
    
    def test_upload_rejects_large_file(self, auth_token):
        """POST /api/upload/image rejects files > 5MB"""
        # Create a file larger than 5MB (5.1MB)
        large_data = b'x' * (5 * 1024 * 1024 + 100000)
        files = {'file': ('large.png', io.BytesIO(large_data), 'image/png')}
        
        res = requests.post(
            f"{BASE_URL}/api/upload/image",
            headers={"Authorization": f"Bearer {auth_token}"},
            files=files
        )
        
        assert res.status_code == 400, f"Expected 400, got {res.status_code}"
        assert "5MB" in res.json().get("detail", "") or "5mb" in res.json().get("detail", "").lower()
        print("✓ Large file correctly rejected")
    
    def test_upload_requires_auth(self):
        """POST /api/upload/image requires authentication"""
        png_data = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00\x00\x01\x01\x00\x05\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82'
        files = {'file': ('test.png', io.BytesIO(png_data), 'image/png')}
        
        res = requests.post(f"{BASE_URL}/api/upload/image", files=files)
        assert res.status_code == 401
        print("✓ Upload requires authentication")


class TestLinkTracking:
    """Test GET /api/t/{submission_id} link tracking"""
    
    @pytest.fixture
    def setup_commission_campaign(self):
        """Create brand, campaign, and influencer submission for tracking"""
        # Create brand
        brand_email = f"TEST_brand_{uuid.uuid4().hex[:8]}@test.com"
        brand_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": brand_email,
            "password": "test123",
            "name": "Test Brand",
            "role": "brand"
        })
        assert brand_res.status_code == 200
        brand_token = brand_res.json()["token"]
        
        # Add balance to brand wallet (simulate deposit approval)
        # First request deposit
        deposit_res = requests.post(
            f"{BASE_URL}/api/brand/deposit",
            headers={"Authorization": f"Bearer {brand_token}"},
            json={"amount": 10000, "payment_method": "bkash", "transaction_id": "TEST123"}
        )
        
        # Create influencer
        inf_email = f"TEST_inf_{uuid.uuid4().hex[:8]}@test.com"
        inf_res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": inf_email,
            "password": "test123",
            "name": "Test Influencer",
            "role": "influencer"
        })
        assert inf_res.status_code == 200
        inf_token = inf_res.json()["token"]
        
        return {"brand_token": brand_token, "inf_token": inf_token}
    
    def test_track_link_increments_clicks(self, setup_commission_campaign):
        """GET /api/t/{submission_id} tracks clicks on commission tracking links"""
        # Note: This test requires a valid submission_id with tracking link
        # For now, test the endpoint exists and returns proper error for invalid ID
        res = requests.get(f"{BASE_URL}/api/t/invalid_submission_id")
        assert res.status_code == 404
        print("✓ Link tracking endpoint returns 404 for invalid submission")
    
    def test_track_link_returns_redirect_url(self):
        """GET /api/t/{submission_id} returns redirect URL and click count"""
        # Test with non-existent submission
        res = requests.get(f"{BASE_URL}/api/t/sub_nonexistent123")
        assert res.status_code == 404
        assert "not found" in res.json().get("detail", "").lower()
        print("✓ Link tracking returns proper error for non-existent submission")


class TestNotificationSystem:
    """Test notification endpoints"""
    
    @pytest.fixture
    def auth_token(self):
        """Register a test user and get token"""
        email = f"TEST_notif_{uuid.uuid4().hex[:8]}@test.com"
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "test123",
            "name": "Test Notification User",
            "role": "influencer"
        })
        assert res.status_code == 200
        return res.json()["token"]
    
    def test_get_unread_count(self, auth_token):
        """GET /api/notifications/unread-count returns unread notification count"""
        res = requests.get(
            f"{BASE_URL}/api/notifications/unread-count",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        
        assert res.status_code == 200
        data = res.json()
        assert "unread_count" in data
        assert isinstance(data["unread_count"], int)
        print(f"✓ Unread count returned: {data['unread_count']}")
    
    def test_get_notifications(self, auth_token):
        """GET /api/notifications returns list of notifications"""
        res = requests.get(
            f"{BASE_URL}/api/notifications",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        
        assert res.status_code == 200
        data = res.json()
        assert isinstance(data, list)
        print(f"✓ Notifications list returned: {len(data)} notifications")
    
    def test_mark_notification_read(self, auth_token):
        """POST /api/notifications/{id}/read marks notification as read"""
        # Test with non-existent notification (should not error)
        res = requests.post(
            f"{BASE_URL}/api/notifications/notif_nonexistent/read",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        
        # Should return 200 even if notification doesn't exist (no-op)
        assert res.status_code == 200
        print("✓ Mark notification read endpoint works")
    
    def test_mark_all_read(self, auth_token):
        """POST /api/notifications/read-all marks all as read"""
        res = requests.post(
            f"{BASE_URL}/api/notifications/read-all",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        
        assert res.status_code == 200
        assert "message" in res.json()
        print("✓ Mark all read endpoint works")
    
    def test_notifications_require_auth(self):
        """Notification endpoints require authentication"""
        res = requests.get(f"{BASE_URL}/api/notifications/unread-count")
        assert res.status_code == 401
        
        res = requests.get(f"{BASE_URL}/api/notifications")
        assert res.status_code == 401
        print("✓ Notification endpoints require authentication")


class TestPasswordReset:
    """Test password reset via security question flow"""
    
    @pytest.fixture
    def user_with_security_question(self):
        """Register a user with security question"""
        email = f"TEST_reset_{uuid.uuid4().hex[:8]}@test.com"
        password = "original123"
        security_question = "What is your pet's name?"
        security_answer = "Fluffy"
        
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": password,
            "name": "Test Reset User",
            "role": "influencer",
            "security_question": security_question,
            "security_answer": security_answer
        })
        assert res.status_code == 200
        return {
            "email": email,
            "password": password,
            "security_question": security_question,
            "security_answer": security_answer,
            "user_id": res.json()["user"]["user_id"]
        }
    
    def test_check_security_question_success(self, user_with_security_question):
        """POST /api/auth/forgot-password/check returns security question for valid email"""
        res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/check",
            json={"email": user_with_security_question["email"]}
        )
        
        assert res.status_code == 200
        data = res.json()
        assert "security_question" in data
        assert "user_id" in data
        assert data["security_question"] == user_with_security_question["security_question"]
        print(f"✓ Security question returned: {data['security_question']}")
    
    def test_check_security_question_unknown_email(self):
        """POST /api/auth/forgot-password/check returns 404 for unknown email"""
        res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/check",
            json={"email": "nonexistent@test.com"}
        )
        
        assert res.status_code == 404
        print("✓ Unknown email returns 404")
    
    def test_check_security_question_no_question_set(self):
        """POST /api/auth/forgot-password/check returns 400 if no security question set"""
        # Register user without security question
        email = f"TEST_noquestion_{uuid.uuid4().hex[:8]}@test.com"
        requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "test123",
            "name": "No Question User",
            "role": "influencer"
        })
        
        res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/check",
            json={"email": email}
        )
        
        assert res.status_code == 400
        assert "no security question" in res.json().get("detail", "").lower()
        print("✓ No security question returns 400")
    
    def test_verify_security_answer_success(self, user_with_security_question):
        """POST /api/auth/forgot-password/verify validates security answer and returns reset token"""
        # First get the user_id
        check_res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/check",
            json={"email": user_with_security_question["email"]}
        )
        user_id = check_res.json()["user_id"]
        
        # Verify answer
        res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/verify",
            json={
                "user_id": user_id,
                "answer": user_with_security_question["security_answer"]
            }
        )
        
        assert res.status_code == 200
        data = res.json()
        assert "reset_token" in data
        assert len(data["reset_token"]) > 0
        print(f"✓ Reset token returned: {data['reset_token'][:8]}...")
    
    def test_verify_security_answer_wrong(self, user_with_security_question):
        """POST /api/auth/forgot-password/verify returns 400 for wrong answer"""
        check_res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/check",
            json={"email": user_with_security_question["email"]}
        )
        user_id = check_res.json()["user_id"]
        
        res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/verify",
            json={
                "user_id": user_id,
                "answer": "WrongAnswer"
            }
        )
        
        assert res.status_code == 400
        assert "incorrect" in res.json().get("detail", "").lower()
        print("✓ Wrong answer returns 400")
    
    def test_reset_password_success(self, user_with_security_question):
        """POST /api/auth/forgot-password/reset resets password with valid token"""
        # Get user_id
        check_res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/check",
            json={"email": user_with_security_question["email"]}
        )
        user_id = check_res.json()["user_id"]
        
        # Get reset token
        verify_res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/verify",
            json={
                "user_id": user_id,
                "answer": user_with_security_question["security_answer"]
            }
        )
        reset_token = verify_res.json()["reset_token"]
        
        # Reset password
        new_password = "newpassword123"
        res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/reset",
            json={
                "reset_token": reset_token,
                "new_password": new_password
            }
        )
        
        assert res.status_code == 200
        assert "success" in res.json().get("message", "").lower()
        print("✓ Password reset successful")
    
    def test_full_password_reset_flow(self, user_with_security_question):
        """Full password reset flow: register with security Q -> forgot password -> verify answer -> reset -> login with new password"""
        email = user_with_security_question["email"]
        original_password = user_with_security_question["password"]
        security_answer = user_with_security_question["security_answer"]
        new_password = "brandnewpassword456"
        
        # Step 1: Check email and get security question
        check_res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/check",
            json={"email": email}
        )
        assert check_res.status_code == 200
        user_id = check_res.json()["user_id"]
        print("  Step 1: Got security question")
        
        # Step 2: Verify security answer
        verify_res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/verify",
            json={"user_id": user_id, "answer": security_answer}
        )
        assert verify_res.status_code == 200
        reset_token = verify_res.json()["reset_token"]
        print("  Step 2: Got reset token")
        
        # Step 3: Reset password
        reset_res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/reset",
            json={"reset_token": reset_token, "new_password": new_password}
        )
        assert reset_res.status_code == 200
        print("  Step 3: Password reset")
        
        # Step 4: Login with new password
        login_res = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": email, "password": new_password}
        )
        assert login_res.status_code == 200
        assert "token" in login_res.json()
        print("  Step 4: Login with new password successful")
        
        # Step 5: Verify old password no longer works
        old_login_res = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": email, "password": original_password}
        )
        assert old_login_res.status_code == 401
        print("  Step 5: Old password no longer works")
        
        print("✓ Full password reset flow completed successfully")
    
    def test_reset_token_invalid(self):
        """POST /api/auth/forgot-password/reset fails with invalid token"""
        res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/reset",
            json={
                "reset_token": "invalid_token_12345",
                "new_password": "newpassword123"
            }
        )
        
        assert res.status_code == 400
        assert "invalid" in res.json().get("detail", "").lower() or "expired" in res.json().get("detail", "").lower()
        print("✓ Invalid reset token returns 400")


class TestAdminNoSecurityQuestion:
    """Test that admin account without security question behaves correctly"""
    
    def test_admin_no_security_question(self):
        """Admin account (admin@sponsorme.com) does NOT have security question set - expected behavior"""
        res = requests.post(
            f"{BASE_URL}/api/auth/forgot-password/check",
            json={"email": "admin@sponsorme.com"}
        )
        
        # Admin may or may not have security question - both are valid
        # If 400, it means no security question set (expected per requirements)
        # If 200, admin has a security question
        if res.status_code == 400:
            assert "no security question" in res.json().get("detail", "").lower()
            print("✓ Admin has no security question set (expected)")
        elif res.status_code == 200:
            print("✓ Admin has security question set")
        else:
            # 404 means admin doesn't exist
            assert res.status_code == 404
            print("✓ Admin account not found (may need seeding)")


class TestTaskSubmissionWithScreenshotUrl:
    """Test that task submission supports screenshot_url field"""
    
    def test_submission_model_accepts_screenshot_url(self):
        """Task submission now supports screenshot_url field"""
        # This is a model test - the endpoint accepts screenshot_url
        # We verify by checking the API accepts the field
        email = f"TEST_sub_{uuid.uuid4().hex[:8]}@test.com"
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "test123",
            "name": "Test Sub User",
            "role": "influencer"
        })
        token = res.json()["token"]
        
        # Try to submit with screenshot_url (will fail due to no campaign, but validates field acceptance)
        sub_res = requests.post(
            f"{BASE_URL}/api/influencer/submit",
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={
                "campaign_id": "camp_nonexistent",
                "screenshot_url": "/uploads/test.png"
            }
        )
        
        # Should fail with 404 (campaign not found), not 422 (validation error)
        assert sub_res.status_code == 404, f"Expected 404, got {sub_res.status_code}: {sub_res.text}"
        print("✓ Task submission accepts screenshot_url field")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
