"""
Test suite for Social Feed feature
Tests: GET /api/feed/niches, POST /api/feed/posts, GET /api/feed/posts,
       POST /api/feed/posts/{post_id}/like, POST /api/feed/posts/{post_id}/comments,
       GET /api/feed/posts/{post_id}/comments, DELETE /api/feed/posts/{post_id}
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

@pytest.fixture(scope="module")
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture(scope="module")
def admin_token(api_client):
    """Get admin authentication token"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "admin@sponsorme.com",
        "password": "admin123"
    })
    if response.status_code == 200:
        return response.json().get("token")
    pytest.skip("Admin authentication failed")

@pytest.fixture(scope="module")
def test_influencer(api_client):
    """Create or login test influencer"""
    unique_id = uuid.uuid4().hex[:8]
    email = f"TEST_feed_influencer_{unique_id}@test.com"
    password = "testpass123"
    
    # Try to register
    response = api_client.post(f"{BASE_URL}/api/auth/register", json={
        "email": email,
        "password": password,
        "name": f"Test Feed Influencer {unique_id}",
        "role": "influencer"
    })
    
    if response.status_code == 200:
        data = response.json()
        return {"token": data["token"], "user": data["user"]}
    elif response.status_code == 400:
        # User exists, try login
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": email,
            "password": password
        })
        if response.status_code == 200:
            data = response.json()
            return {"token": data["token"], "user": data["user"]}
    
    pytest.skip("Failed to create/login test influencer")

@pytest.fixture(scope="module")
def test_brand(api_client):
    """Create or login test brand"""
    unique_id = uuid.uuid4().hex[:8]
    email = f"TEST_feed_brand_{unique_id}@test.com"
    password = "testpass123"
    
    # Try to register
    response = api_client.post(f"{BASE_URL}/api/auth/register", json={
        "email": email,
        "password": password,
        "name": f"Test Feed Brand {unique_id}",
        "role": "brand"
    })
    
    if response.status_code == 200:
        data = response.json()
        return {"token": data["token"], "user": data["user"]}
    elif response.status_code == 400:
        # User exists, try login
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": email,
            "password": password
        })
        if response.status_code == 200:
            data = response.json()
            return {"token": data["token"], "user": data["user"]}
    
    pytest.skip("Failed to create/login test brand")


class TestFeedNiches:
    """Test GET /api/feed/niches endpoint"""
    
    def test_get_niches_returns_list(self, api_client, test_influencer):
        """GET /api/feed/niches returns list of niche tags"""
        response = api_client.get(
            f"{BASE_URL}/api/feed/niches",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        niches = response.json()
        assert isinstance(niches, list), "Niches should be a list"
        assert len(niches) > 0, "Niches list should not be empty"
        
        # Check expected niches exist
        expected_niches = ["Fashion", "Tech", "Food", "Fitness", "Travel"]
        for niche in expected_niches:
            assert niche in niches, f"Expected niche '{niche}' not found"
        
        print(f"SUCCESS: GET /api/feed/niches returned {len(niches)} niches")


class TestFeedPosts:
    """Test feed post CRUD operations"""
    
    def test_create_post_with_text_and_tags(self, api_client, test_influencer):
        """POST /api/feed/posts creates a new post with text and tags"""
        response = api_client.post(
            f"{BASE_URL}/api/feed/posts",
            headers={"Authorization": f"Bearer {test_influencer['token']}"},
            json={
                "text": "TEST_POST: This is a test post about fashion and tech!",
                "tags": ["Fashion", "Tech"]
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        post = response.json()
        assert "post_id" in post, "Post should have post_id"
        assert post["text"] == "TEST_POST: This is a test post about fashion and tech!"
        assert "Fashion" in post["tags"]
        assert "Tech" in post["tags"]
        assert post["user_role"] == "influencer"
        assert post["like_count"] == 0
        assert post["comment_count"] == 0
        
        # Store for later tests
        test_influencer["test_post_id"] = post["post_id"]
        print(f"SUCCESS: Created post {post['post_id']}")
    
    def test_create_post_with_image(self, api_client, test_brand):
        """POST /api/feed/posts creates a new post with image_base64"""
        # Small test image (1x1 pixel PNG)
        test_image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        
        response = api_client.post(
            f"{BASE_URL}/api/feed/posts",
            headers={"Authorization": f"Bearer {test_brand['token']}"},
            json={
                "text": "TEST_POST: Brand post with image",
                "image_base64": test_image,
                "tags": ["Business", "Tech"]
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        post = response.json()
        assert "post_id" in post
        assert post["image_base64"] == test_image
        assert post["user_role"] == "brand"
        
        test_brand["test_post_id"] = post["post_id"]
        print(f"SUCCESS: Created brand post with image {post['post_id']}")
    
    def test_create_post_requires_content(self, api_client, test_influencer):
        """POST /api/feed/posts fails without text or image"""
        response = api_client.post(
            f"{BASE_URL}/api/feed/posts",
            headers={"Authorization": f"Bearer {test_influencer['token']}"},
            json={"tags": ["Fashion"]}
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("SUCCESS: Empty post correctly rejected")
    
    def test_get_feed_posts_all(self, api_client, test_influencer):
        """GET /api/feed/posts returns paginated feed"""
        response = api_client.get(
            f"{BASE_URL}/api/feed/posts",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "posts" in data, "Response should have 'posts' key"
        assert "total" in data, "Response should have 'total' key"
        assert "page" in data, "Response should have 'page' key"
        assert "has_more" in data, "Response should have 'has_more' key"
        assert isinstance(data["posts"], list)
        
        print(f"SUCCESS: GET /api/feed/posts returned {len(data['posts'])} posts")
    
    def test_get_feed_posts_filter_influencer(self, api_client, test_influencer):
        """GET /api/feed/posts?filter_type=influencer filters by influencer role"""
        response = api_client.get(
            f"{BASE_URL}/api/feed/posts?filter_type=influencer",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 200
        
        data = response.json()
        for post in data["posts"]:
            assert post["user_role"] == "influencer", f"Expected influencer role, got {post['user_role']}"
        
        print(f"SUCCESS: Filter by influencer returned {len(data['posts'])} posts")
    
    def test_get_feed_posts_filter_brand(self, api_client, test_influencer):
        """GET /api/feed/posts?filter_type=brand filters by brand role"""
        response = api_client.get(
            f"{BASE_URL}/api/feed/posts?filter_type=brand",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 200
        
        data = response.json()
        for post in data["posts"]:
            assert post["user_role"] == "brand", f"Expected brand role, got {post['user_role']}"
        
        print(f"SUCCESS: Filter by brand returned {len(data['posts'])} posts")
    
    def test_get_feed_posts_filter_niche(self, api_client, test_influencer):
        """GET /api/feed/posts?niche=Fashion filters by niche tag"""
        response = api_client.get(
            f"{BASE_URL}/api/feed/posts?niche=Fashion",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 200
        
        data = response.json()
        for post in data["posts"]:
            assert "Fashion" in post.get("tags", []), f"Expected Fashion tag in {post['tags']}"
        
        print(f"SUCCESS: Filter by Fashion niche returned {len(data['posts'])} posts")


class TestFeedLikes:
    """Test like functionality"""
    
    def test_like_post_toggle(self, api_client, test_influencer, test_brand):
        """POST /api/feed/posts/{post_id}/like toggles like on a post"""
        # Use brand's post for influencer to like
        post_id = test_brand.get("test_post_id")
        if not post_id:
            pytest.skip("No test post available")
        
        # First like
        response = api_client.post(
            f"{BASE_URL}/api/feed/posts/{post_id}/like",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["liked"] == True, "First like should set liked=True"
        initial_count = data["like_count"]
        print(f"SUCCESS: Liked post, count={initial_count}")
        
        # Unlike (toggle)
        response = api_client.post(
            f"{BASE_URL}/api/feed/posts/{post_id}/like",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["liked"] == False, "Second like should toggle to liked=False"
        assert data["like_count"] == initial_count - 1
        print(f"SUCCESS: Unliked post, count={data['like_count']}")
    
    def test_like_nonexistent_post(self, api_client, test_influencer):
        """POST /api/feed/posts/{post_id}/like returns 404 for nonexistent post"""
        response = api_client.post(
            f"{BASE_URL}/api/feed/posts/nonexistent_post_id/like",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 404
        print("SUCCESS: Like on nonexistent post returns 404")


class TestFeedComments:
    """Test comment functionality"""
    
    def test_add_comment(self, api_client, test_influencer, test_brand):
        """POST /api/feed/posts/{post_id}/comments adds a comment"""
        post_id = test_brand.get("test_post_id")
        if not post_id:
            pytest.skip("No test post available")
        
        response = api_client.post(
            f"{BASE_URL}/api/feed/posts/{post_id}/comments",
            headers={"Authorization": f"Bearer {test_influencer['token']}"},
            json={"text": "TEST_COMMENT: Great post!"}
        )
        assert response.status_code == 200
        
        comment = response.json()
        assert "comment_id" in comment
        assert comment["text"] == "TEST_COMMENT: Great post!"
        assert comment["user_role"] == "influencer"
        assert comment["post_id"] == post_id
        
        test_influencer["test_comment_id"] = comment["comment_id"]
        print(f"SUCCESS: Added comment {comment['comment_id']}")
    
    def test_add_empty_comment_fails(self, api_client, test_influencer, test_brand):
        """POST /api/feed/posts/{post_id}/comments fails with empty text"""
        post_id = test_brand.get("test_post_id")
        if not post_id:
            pytest.skip("No test post available")
        
        response = api_client.post(
            f"{BASE_URL}/api/feed/posts/{post_id}/comments",
            headers={"Authorization": f"Bearer {test_influencer['token']}"},
            json={"text": ""}
        )
        assert response.status_code == 400
        print("SUCCESS: Empty comment correctly rejected")
    
    def test_get_comments(self, api_client, test_influencer, test_brand):
        """GET /api/feed/posts/{post_id}/comments returns comments for a post"""
        post_id = test_brand.get("test_post_id")
        if not post_id:
            pytest.skip("No test post available")
        
        response = api_client.get(
            f"{BASE_URL}/api/feed/posts/{post_id}/comments",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 200
        
        comments = response.json()
        assert isinstance(comments, list)
        assert len(comments) > 0, "Should have at least one comment"
        
        # Verify comment structure
        comment = comments[0]
        assert "comment_id" in comment
        assert "text" in comment
        assert "user_name" in comment
        assert "user_role" in comment
        
        print(f"SUCCESS: GET comments returned {len(comments)} comments")


class TestFeedDelete:
    """Test post deletion"""
    
    def test_delete_own_post(self, api_client, test_influencer):
        """DELETE /api/feed/posts/{post_id} deletes own post"""
        post_id = test_influencer.get("test_post_id")
        if not post_id:
            pytest.skip("No test post available")
        
        response = api_client.delete(
            f"{BASE_URL}/api/feed/posts/{post_id}",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 200
        
        data = response.json()
        assert data["message"] == "Post deleted"
        
        # Verify post is gone
        response = api_client.get(
            f"{BASE_URL}/api/feed/posts",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        posts = response.json()["posts"]
        post_ids = [p["post_id"] for p in posts]
        assert post_id not in post_ids, "Deleted post should not appear in feed"
        
        print(f"SUCCESS: Deleted post {post_id}")
    
    def test_delete_others_post_fails(self, api_client, test_influencer, test_brand):
        """DELETE /api/feed/posts/{post_id} fails for other user's post"""
        post_id = test_brand.get("test_post_id")
        if not post_id:
            pytest.skip("No test post available")
        
        response = api_client.delete(
            f"{BASE_URL}/api/feed/posts/{post_id}",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert response.status_code == 403, f"Expected 403, got {response.status_code}"
        print("SUCCESS: Cannot delete other user's post")
    
    def test_admin_can_delete_any_post(self, api_client, admin_token, test_brand):
        """DELETE /api/feed/posts/{post_id} works for admin on any post"""
        post_id = test_brand.get("test_post_id")
        if not post_id:
            pytest.skip("No test post available")
        
        response = api_client.delete(
            f"{BASE_URL}/api/feed/posts/{post_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        print(f"SUCCESS: Admin deleted post {post_id}")


class TestFeedAuth:
    """Test authentication requirements"""
    
    def test_feed_requires_auth(self, api_client):
        """GET /api/feed/posts requires authentication"""
        response = api_client.get(f"{BASE_URL}/api/feed/posts")
        assert response.status_code == 401
        print("SUCCESS: Feed requires authentication")
    
    def test_create_post_requires_auth(self, api_client):
        """POST /api/feed/posts requires authentication"""
        response = api_client.post(
            f"{BASE_URL}/api/feed/posts",
            json={"text": "Unauthorized post"}
        )
        assert response.status_code == 401
        print("SUCCESS: Create post requires authentication")
