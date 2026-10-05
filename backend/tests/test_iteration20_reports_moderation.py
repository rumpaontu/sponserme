"""
Iteration 20: Content Moderation, Reporting, and Post Sharing Tests
Tests for:
- POST /api/feed/report - Create report (content_type, content_id, reason)
- Duplicate report prevention
- GET /api/admin/reports - Admin view all reports
- POST /api/admin/reports/{id}/resolve - Admin resolve with dismiss/delete_content
- DELETE /api/feed/comments/{id} - Comment deletion by author/post-owner/admin
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@sponsorme.com"
ADMIN_PASSWORD = "admin123"
BRAND_EMAIL = "testbrand@test.com"
BRAND_PASSWORD = "test123"


class TestReportSystem:
    """Tests for content reporting system"""
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        """Get admin auth token"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if res.status_code == 200:
            return res.json().get("token")
        pytest.skip("Admin login failed")
    
    @pytest.fixture(scope="class")
    def brand_token(self):
        """Get brand auth token"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": BRAND_EMAIL,
            "password": BRAND_PASSWORD
        })
        if res.status_code == 200:
            return res.json().get("token")
        pytest.skip("Brand login failed")
    
    @pytest.fixture(scope="class")
    def test_influencer(self, admin_token):
        """Create a test influencer for reporting tests"""
        unique_id = uuid.uuid4().hex[:6]
        email = f"TEST_reporter_{unique_id}@test.com"
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "test123",
            "name": f"TEST Reporter {unique_id}",
            "role": "influencer"
        })
        if res.status_code == 200:
            data = res.json()
            return {"token": data["token"], "user_id": data["user"]["user_id"], "email": email}
        pytest.skip("Failed to create test influencer")
    
    def test_feed_posts_exist(self, brand_token):
        """Verify feed posts exist for testing"""
        res = requests.get(f"{BASE_URL}/api/feed/posts", headers={
            "Authorization": f"Bearer {brand_token}"
        })
        assert res.status_code == 200
        data = res.json()
        assert "posts" in data
        print(f"Found {len(data['posts'])} posts in feed")
        return data["posts"]
    
    def test_create_report_requires_auth(self):
        """POST /api/feed/report requires authentication"""
        res = requests.post(f"{BASE_URL}/api/feed/report", json={
            "content_type": "post",
            "content_id": "test123",
            "reason": "Spam"
        })
        assert res.status_code == 401
        print("Report endpoint correctly requires authentication")
    
    def test_create_report_validates_fields(self, brand_token):
        """POST /api/feed/report validates required fields"""
        headers = {"Authorization": f"Bearer {brand_token}"}
        
        # Missing content_type
        res = requests.post(f"{BASE_URL}/api/feed/report", headers=headers, json={
            "content_id": "test123",
            "reason": "Spam"
        })
        assert res.status_code == 400
        
        # Missing content_id
        res = requests.post(f"{BASE_URL}/api/feed/report", headers=headers, json={
            "content_type": "post",
            "reason": "Spam"
        })
        assert res.status_code == 400
        
        # Missing reason
        res = requests.post(f"{BASE_URL}/api/feed/report", headers=headers, json={
            "content_type": "post",
            "content_id": "test123"
        })
        assert res.status_code == 400
        print("Report endpoint correctly validates required fields")
    
    def test_create_report_for_post(self, test_influencer, brand_token):
        """POST /api/feed/report creates a report for a post"""
        # First get a post to report (from brand)
        res = requests.get(f"{BASE_URL}/api/feed/posts", headers={
            "Authorization": f"Bearer {brand_token}"
        })
        assert res.status_code == 200
        posts = res.json().get("posts", [])
        
        if not posts:
            pytest.skip("No posts available to report")
        
        # Find a post not owned by the test influencer
        post_to_report = posts[0]
        post_id = post_to_report["post_id"]
        
        # Report the post
        res = requests.post(f"{BASE_URL}/api/feed/report", headers={
            "Authorization": f"Bearer {test_influencer['token']}"
        }, json={
            "content_type": "post",
            "content_id": post_id,
            "reason": "Spam"
        })
        
        assert res.status_code == 200
        data = res.json()
        assert "message" in data
        print(f"Successfully reported post {post_id} with reason 'Spam'")
        return post_id
    
    def test_duplicate_report_prevented(self, test_influencer, brand_token):
        """POST /api/feed/report prevents duplicate reports from same user"""
        # Get a post
        res = requests.get(f"{BASE_URL}/api/feed/posts", headers={
            "Authorization": f"Bearer {brand_token}"
        })
        posts = res.json().get("posts", [])
        if not posts:
            pytest.skip("No posts available")
        
        post_id = posts[0]["post_id"]
        headers = {"Authorization": f"Bearer {test_influencer['token']}"}
        
        # First report (may already exist from previous test)
        res1 = requests.post(f"{BASE_URL}/api/feed/report", headers=headers, json={
            "content_type": "post",
            "content_id": post_id,
            "reason": "Spam"
        })
        
        # Second report should fail
        res2 = requests.post(f"{BASE_URL}/api/feed/report", headers=headers, json={
            "content_type": "post",
            "content_id": post_id,
            "reason": "Harassment"
        })
        
        assert res2.status_code == 400
        assert "already reported" in res2.json().get("detail", "").lower()
        print("Duplicate report correctly prevented")
    
    def test_report_nonexistent_content(self, test_influencer):
        """POST /api/feed/report returns 404 for nonexistent content"""
        res = requests.post(f"{BASE_URL}/api/feed/report", headers={
            "Authorization": f"Bearer {test_influencer['token']}"
        }, json={
            "content_type": "post",
            "content_id": "nonexistent_post_id_12345",
            "reason": "Spam"
        })
        assert res.status_code == 404
        print("Report correctly returns 404 for nonexistent content")


class TestAdminReports:
    """Tests for admin report management"""
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        """Get admin auth token"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if res.status_code == 200:
            return res.json().get("token")
        pytest.skip("Admin login failed")
    
    @pytest.fixture(scope="class")
    def brand_token(self):
        """Get brand auth token"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": BRAND_EMAIL,
            "password": BRAND_PASSWORD
        })
        if res.status_code == 200:
            return res.json().get("token")
        pytest.skip("Brand login failed")
    
    def test_admin_reports_requires_auth(self):
        """GET /api/admin/reports requires authentication"""
        res = requests.get(f"{BASE_URL}/api/admin/reports")
        assert res.status_code == 401
        print("Admin reports endpoint requires authentication")
    
    def test_admin_reports_requires_admin_role(self, brand_token):
        """GET /api/admin/reports requires admin role"""
        res = requests.get(f"{BASE_URL}/api/admin/reports", headers={
            "Authorization": f"Bearer {brand_token}"
        })
        assert res.status_code == 403
        print("Admin reports endpoint correctly requires admin role")
    
    def test_admin_get_reports(self, admin_token):
        """GET /api/admin/reports returns all reports for admin"""
        res = requests.get(f"{BASE_URL}/api/admin/reports", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        assert res.status_code == 200
        reports = res.json()
        assert isinstance(reports, list)
        print(f"Admin can view {len(reports)} reports")
        
        # Verify report structure if reports exist
        if reports:
            report = reports[0]
            assert "report_id" in report
            assert "content_type" in report
            assert "content_id" in report
            assert "reason" in report
            assert "status" in report
            assert "reporter_name" in report
            print(f"Report structure verified: {list(report.keys())}")
        return reports
    
    def test_admin_resolve_dismiss(self, admin_token):
        """POST /api/admin/reports/{id}/resolve with action='dismiss' marks report as resolved"""
        # Get pending reports
        res = requests.get(f"{BASE_URL}/api/admin/reports", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        reports = res.json()
        pending = [r for r in reports if r.get("status") == "pending"]
        
        if not pending:
            pytest.skip("No pending reports to test dismiss action")
        
        report_id = pending[0]["report_id"]
        
        # Dismiss the report
        res = requests.post(f"{BASE_URL}/api/admin/reports/{report_id}/resolve", headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": "application/json"
        }, json={"action": "dismiss"})
        
        assert res.status_code == 200
        data = res.json()
        assert "message" in data
        assert "dismiss" in data["message"].lower()
        print(f"Report {report_id} dismissed successfully")
        
        # Verify status changed
        res = requests.get(f"{BASE_URL}/api/admin/reports", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        reports = res.json()
        resolved_report = next((r for r in reports if r["report_id"] == report_id), None)
        if resolved_report:
            assert resolved_report["status"] == "resolved"
            assert resolved_report.get("resolved_action") == "dismiss"
            print("Report status verified as resolved with dismiss action")
    
    def test_admin_resolve_delete_content(self, admin_token, brand_token):
        """POST /api/admin/reports/{id}/resolve with action='delete_content' deletes content"""
        # Create a test post to report and delete
        unique_id = uuid.uuid4().hex[:6]
        res = requests.post(f"{BASE_URL}/api/feed/posts", headers={
            "Authorization": f"Bearer {brand_token}",
            "Content-Type": "application/json"
        }, json={
            "text": f"TEST_DELETE_ME_{unique_id} - This post will be deleted via report"
        })
        
        if res.status_code != 200:
            pytest.skip("Failed to create test post")
        
        post_id = res.json().get("post_id")
        print(f"Created test post {post_id}")
        
        # Create a new reporter to report this post
        reporter_email = f"TEST_reporter2_{unique_id}@test.com"
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": reporter_email,
            "password": "test123",
            "name": f"TEST Reporter2 {unique_id}",
            "role": "influencer"
        })
        if res.status_code != 200:
            pytest.skip("Failed to create reporter")
        
        reporter_token = res.json()["token"]
        
        # Report the post
        res = requests.post(f"{BASE_URL}/api/feed/report", headers={
            "Authorization": f"Bearer {reporter_token}",
            "Content-Type": "application/json"
        }, json={
            "content_type": "post",
            "content_id": post_id,
            "reason": "Inappropriate Content"
        })
        assert res.status_code == 200
        print(f"Reported post {post_id}")
        
        # Get the report ID
        res = requests.get(f"{BASE_URL}/api/admin/reports", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        reports = res.json()
        report = next((r for r in reports if r["content_id"] == post_id and r["status"] == "pending"), None)
        
        if not report:
            pytest.skip("Report not found")
        
        report_id = report["report_id"]
        
        # Delete content via report resolution
        res = requests.post(f"{BASE_URL}/api/admin/reports/{report_id}/resolve", headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": "application/json"
        }, json={"action": "delete_content"})
        
        assert res.status_code == 200
        print(f"Resolved report {report_id} with delete_content action")
        
        # Verify post is deleted
        res = requests.get(f"{BASE_URL}/api/feed/posts", headers={
            "Authorization": f"Bearer {brand_token}"
        })
        posts = res.json().get("posts", [])
        deleted_post = next((p for p in posts if p["post_id"] == post_id), None)
        assert deleted_post is None, "Post should be deleted"
        print("Post successfully deleted via report resolution")


class TestCommentDeletion:
    """Tests for comment deletion permissions"""
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        """Get admin auth token"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if res.status_code == 200:
            return res.json().get("token")
        pytest.skip("Admin login failed")
    
    @pytest.fixture(scope="class")
    def brand_token(self):
        """Get brand auth token"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": BRAND_EMAIL,
            "password": BRAND_PASSWORD
        })
        if res.status_code == 200:
            data = res.json()
            return {"token": data["token"], "user_id": data["user"]["user_id"]}
        pytest.skip("Brand login failed")
    
    @pytest.fixture(scope="class")
    def test_users(self):
        """Create test users for comment deletion tests"""
        unique_id = uuid.uuid4().hex[:6]
        users = {}
        
        # Post owner
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": f"TEST_postowner_{unique_id}@test.com",
            "password": "test123",
            "name": f"TEST PostOwner {unique_id}",
            "role": "influencer"
        })
        if res.status_code == 200:
            data = res.json()
            users["post_owner"] = {"token": data["token"], "user_id": data["user"]["user_id"]}
        
        # Commenter
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": f"TEST_commenter_{unique_id}@test.com",
            "password": "test123",
            "name": f"TEST Commenter {unique_id}",
            "role": "influencer"
        })
        if res.status_code == 200:
            data = res.json()
            users["commenter"] = {"token": data["token"], "user_id": data["user"]["user_id"]}
        
        # Random user (not owner, not commenter)
        res = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": f"TEST_random_{unique_id}@test.com",
            "password": "test123",
            "name": f"TEST Random {unique_id}",
            "role": "influencer"
        })
        if res.status_code == 200:
            data = res.json()
            users["random"] = {"token": data["token"], "user_id": data["user"]["user_id"]}
        
        return users
    
    def test_comment_author_can_delete_own_comment(self, test_users, brand_token):
        """Comment author can delete their own comment"""
        if "commenter" not in test_users:
            pytest.skip("Commenter user not created")
        
        # Get a post
        res = requests.get(f"{BASE_URL}/api/feed/posts", headers={
            "Authorization": f"Bearer {brand_token['token']}"
        })
        posts = res.json().get("posts", [])
        if not posts:
            pytest.skip("No posts available")
        
        post_id = posts[0]["post_id"]
        
        # Add a comment
        res = requests.post(f"{BASE_URL}/api/feed/posts/{post_id}/comments", headers={
            "Authorization": f"Bearer {test_users['commenter']['token']}",
            "Content-Type": "application/json"
        }, json={"text": "TEST_COMMENT_TO_DELETE_BY_AUTHOR"})
        
        if res.status_code != 200:
            pytest.skip("Failed to create comment")
        
        comment_id = res.json().get("comment_id")
        print(f"Created comment {comment_id}")
        
        # Delete own comment
        res = requests.delete(f"{BASE_URL}/api/feed/comments/{comment_id}", headers={
            "Authorization": f"Bearer {test_users['commenter']['token']}"
        })
        
        assert res.status_code == 200
        print("Comment author successfully deleted their own comment")
    
    def test_post_owner_can_delete_comment_on_their_post(self, test_users):
        """Post owner can delete any comment on their post"""
        if "post_owner" not in test_users or "commenter" not in test_users:
            pytest.skip("Required users not created")
        
        # Create a post
        res = requests.post(f"{BASE_URL}/api/feed/posts", headers={
            "Authorization": f"Bearer {test_users['post_owner']['token']}",
            "Content-Type": "application/json"
        }, json={"text": "TEST_POST_FOR_COMMENT_DELETION"})
        
        if res.status_code != 200:
            pytest.skip("Failed to create post")
        
        post_id = res.json().get("post_id")
        print(f"Created post {post_id}")
        
        # Add a comment from another user
        res = requests.post(f"{BASE_URL}/api/feed/posts/{post_id}/comments", headers={
            "Authorization": f"Bearer {test_users['commenter']['token']}",
            "Content-Type": "application/json"
        }, json={"text": "TEST_COMMENT_TO_DELETE_BY_POST_OWNER"})
        
        if res.status_code != 200:
            pytest.skip("Failed to create comment")
        
        comment_id = res.json().get("comment_id")
        print(f"Created comment {comment_id} by commenter")
        
        # Post owner deletes the comment
        res = requests.delete(f"{BASE_URL}/api/feed/comments/{comment_id}", headers={
            "Authorization": f"Bearer {test_users['post_owner']['token']}"
        })
        
        assert res.status_code == 200
        print("Post owner successfully deleted comment on their post")
    
    def test_admin_can_delete_any_comment(self, admin_token, test_users):
        """Admin can delete any comment"""
        if "post_owner" not in test_users or "commenter" not in test_users:
            pytest.skip("Required users not created")
        
        # Create a post
        res = requests.post(f"{BASE_URL}/api/feed/posts", headers={
            "Authorization": f"Bearer {test_users['post_owner']['token']}",
            "Content-Type": "application/json"
        }, json={"text": "TEST_POST_FOR_ADMIN_COMMENT_DELETION"})
        
        if res.status_code != 200:
            pytest.skip("Failed to create post")
        
        post_id = res.json().get("post_id")
        
        # Add a comment
        res = requests.post(f"{BASE_URL}/api/feed/posts/{post_id}/comments", headers={
            "Authorization": f"Bearer {test_users['commenter']['token']}",
            "Content-Type": "application/json"
        }, json={"text": "TEST_COMMENT_TO_DELETE_BY_ADMIN"})
        
        if res.status_code != 200:
            pytest.skip("Failed to create comment")
        
        comment_id = res.json().get("comment_id")
        print(f"Created comment {comment_id}")
        
        # Admin deletes the comment
        res = requests.delete(f"{BASE_URL}/api/feed/comments/{comment_id}", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        
        assert res.status_code == 200
        print("Admin successfully deleted comment")
    
    def test_random_user_cannot_delete_others_comment(self, test_users):
        """Random user cannot delete someone else's comment on someone else's post"""
        if "post_owner" not in test_users or "commenter" not in test_users or "random" not in test_users:
            pytest.skip("Required users not created")
        
        # Create a post
        res = requests.post(f"{BASE_URL}/api/feed/posts", headers={
            "Authorization": f"Bearer {test_users['post_owner']['token']}",
            "Content-Type": "application/json"
        }, json={"text": "TEST_POST_FOR_UNAUTHORIZED_DELETE"})
        
        if res.status_code != 200:
            pytest.skip("Failed to create post")
        
        post_id = res.json().get("post_id")
        
        # Add a comment from commenter
        res = requests.post(f"{BASE_URL}/api/feed/posts/{post_id}/comments", headers={
            "Authorization": f"Bearer {test_users['commenter']['token']}",
            "Content-Type": "application/json"
        }, json={"text": "TEST_COMMENT_UNAUTHORIZED_DELETE_ATTEMPT"})
        
        if res.status_code != 200:
            pytest.skip("Failed to create comment")
        
        comment_id = res.json().get("comment_id")
        
        # Random user tries to delete (should fail)
        res = requests.delete(f"{BASE_URL}/api/feed/comments/{comment_id}", headers={
            "Authorization": f"Bearer {test_users['random']['token']}"
        })
        
        assert res.status_code == 403
        print("Random user correctly denied from deleting others' comments")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
