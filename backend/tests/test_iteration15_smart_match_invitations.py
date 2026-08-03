"""
Iteration 15 Tests: Smart Match Score and Invitation System
- GET /api/influencer/tasks returns ALL active campaigns with match_score, match_details, can_apply
- match_score calculation: tier=40pts, platform=40pts, category=20pts
- can_apply is false when tier requirement not met or no platform overlap
- GET /api/influencer/invitations returns invitations with full campaign details
- POST /api/influencer/invitations/{invite_id}/respond with accept/decline
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_INFLUENCER_EMAIL = "testbug@test.com"
TEST_INFLUENCER_PASSWORD = "test123"
ADMIN_EMAIL = "admin@sponsorme.com"
ADMIN_PASSWORD = "admin123"


class TestSmartMatchScore:
    """Tests for Smart Match Score feature on /api/influencer/tasks"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login as test influencer"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_INFLUENCER_EMAIL,
            "password": TEST_INFLUENCER_PASSWORD
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        self.token = data["token"]
        self.user_id = data["user"]["user_id"]
        self.headers = {"Authorization": f"Bearer {self.token}"}
    
    def test_tasks_endpoint_returns_match_score(self):
        """GET /api/influencer/tasks returns match_score field"""
        response = requests.get(f"{BASE_URL}/api/influencer/tasks", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        assert "tasks" in data
        
        if len(data["tasks"]) > 0:
            task = data["tasks"][0]
            assert "match_score" in task, "match_score field missing"
            assert isinstance(task["match_score"], int), "match_score should be integer"
            assert 0 <= task["match_score"] <= 100, "match_score should be 0-100"
    
    def test_tasks_endpoint_returns_match_details(self):
        """GET /api/influencer/tasks returns match_details field"""
        response = requests.get(f"{BASE_URL}/api/influencer/tasks", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        if len(data["tasks"]) > 0:
            task = data["tasks"][0]
            assert "match_details" in task, "match_details field missing"
            assert isinstance(task["match_details"], list), "match_details should be list"
    
    def test_tasks_endpoint_returns_can_apply(self):
        """GET /api/influencer/tasks returns can_apply field"""
        response = requests.get(f"{BASE_URL}/api/influencer/tasks", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        if len(data["tasks"]) > 0:
            task = data["tasks"][0]
            assert "can_apply" in task, "can_apply field missing"
            assert isinstance(task["can_apply"], bool), "can_apply should be boolean"
    
    def test_tasks_returns_all_active_campaigns(self):
        """GET /api/influencer/tasks returns ALL active campaigns (not just matching)"""
        response = requests.get(f"{BASE_URL}/api/influencer/tasks", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        # Should return multiple campaigns
        assert "tasks" in data
        print(f"Total campaigns returned: {len(data['tasks'])}")
        
        # Check that we have campaigns with different match scores
        scores = [t.get("match_score", 0) for t in data["tasks"]]
        print(f"Match scores: {scores}")
    
    def test_match_score_100_for_perfect_match(self):
        """Campaigns matching all criteria should have 100% score"""
        response = requests.get(f"{BASE_URL}/api/influencer/tasks", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        # Test influencer has: 5k+ tier, facebook+instagram platforms, Fashion category
        # Find campaigns that should be 100% match
        perfect_matches = [t for t in data["tasks"] if t.get("match_score") == 100]
        print(f"Perfect match campaigns: {len(perfect_matches)}")
        
        for task in perfect_matches:
            assert task["can_apply"] == True, "100% match should have can_apply=True"
            assert len(task.get("match_details", [])) == 0, "100% match should have empty match_details"
    
    def test_can_apply_false_when_tier_not_met(self):
        """can_apply should be false when tier requirement not met"""
        response = requests.get(f"{BASE_URL}/api/influencer/tasks", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        # Test influencer has 5k+ tier
        # Find campaigns requiring higher tier (10k+, 50k+, 100k+)
        higher_tier_campaigns = [
            t for t in data["tasks"] 
            if t.get("min_follower_tier") in ["10k+", "50k+", "100k+"]
        ]
        
        for task in higher_tier_campaigns:
            assert task["can_apply"] == False, f"Campaign requiring {task['min_follower_tier']} should have can_apply=False for 5k+ user"
            assert any("follower" in d.lower() for d in task.get("match_details", [])), "Should mention follower requirement in match_details"
    
    def test_match_details_contains_missing_requirements(self):
        """match_details should list missing requirements as user-facing strings"""
        response = requests.get(f"{BASE_URL}/api/influencer/tasks", headers=self.headers)
        assert response.status_code == 200
        data = response.json()
        
        # Find campaigns with match_details
        campaigns_with_details = [t for t in data["tasks"] if len(t.get("match_details", [])) > 0]
        
        for task in campaigns_with_details:
            for detail in task["match_details"]:
                assert isinstance(detail, str), "match_details items should be strings"
                assert len(detail) > 0, "match_details items should not be empty"
                print(f"Campaign '{task['title']}' missing: {detail}")


class TestInvitationSystem:
    """Tests for Campaign Invitation System"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test users"""
        # Login as test influencer
        inf_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_INFLUENCER_EMAIL,
            "password": TEST_INFLUENCER_PASSWORD
        })
        assert inf_response.status_code == 200
        inf_data = inf_response.json()
        self.influencer_token = inf_data["token"]
        self.influencer_id = inf_data["user"]["user_id"]
        self.influencer_headers = {"Authorization": f"Bearer {self.influencer_token}"}
    
    def test_get_invitations_endpoint(self):
        """GET /api/influencer/invitations returns list"""
        response = requests.get(f"{BASE_URL}/api/influencer/invitations", headers=self.influencer_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list), "Should return list of invitations"
    
    def test_invitations_without_auth_returns_401(self):
        """GET /api/influencer/invitations without auth returns 401"""
        response = requests.get(f"{BASE_URL}/api/influencer/invitations")
        assert response.status_code == 401


class TestInvitationResponseFlow:
    """Tests for invitation accept/decline flow"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup: Use existing campaigns for testing"""
        # Login as test influencer
        inf_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_INFLUENCER_EMAIL,
            "password": TEST_INFLUENCER_PASSWORD
        })
        assert inf_response.status_code == 200
        inf_data = inf_response.json()
        self.influencer_token = inf_data["token"]
        self.influencer_id = inf_data["user"]["user_id"]
        self.influencer_headers = {"Authorization": f"Bearer {self.influencer_token}"}
        
        # Use existing brand with balance (created during manual testing)
        self.brand_email = "test_brand_invite_1785772282@test.com"
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": self.brand_email,
            "password": "test123"
        })
        
        if login_response.status_code == 200:
            brand_data = login_response.json()
            self.brand_token = brand_data["token"]
            self.brand_id = brand_data["user"]["user_id"]
            self.brand_headers = {"Authorization": f"Bearer {self.brand_token}"}
            
            # Use existing campaign
            self.campaign_id = "camp_548aace80270"
        else:
            pytest.skip("Test brand not available - run manual setup first")
    
    def test_brand_can_invite_influencer(self):
        """POST /api/brand/invite creates invitation"""
        response = requests.post(f"{BASE_URL}/api/brand/invite",
            headers=self.brand_headers,
            json={
                "influencer_id": self.influencer_id,
                "campaign_id": self.campaign_id
            }
        )
        
        # Could be 200 (success) or 400 (already invited)
        assert response.status_code in [200, 400], f"Unexpected status: {response.status_code} - {response.text}"
        
        if response.status_code == 200:
            data = response.json()
            assert "invite_id" in data, "Should return invite_id"
            self.invite_id = data["invite_id"]
            print(f"Created invitation: {self.invite_id}")
    
    def test_invitation_includes_campaign_details(self):
        """GET /api/influencer/invitations returns full campaign details"""
        # First create an invitation
        invite_response = requests.post(f"{BASE_URL}/api/brand/invite",
            headers=self.brand_headers,
            json={
                "influencer_id": self.influencer_id,
                "campaign_id": self.campaign_id
            }
        )
        
        # Get invitations
        response = requests.get(f"{BASE_URL}/api/influencer/invitations", headers=self.influencer_headers)
        assert response.status_code == 200
        invitations = response.json()
        
        if len(invitations) > 0:
            inv = invitations[0]
            assert "campaign" in inv, "Invitation should include campaign details"
            campaign = inv["campaign"]
            
            # Check required campaign fields
            expected_fields = ["title", "description", "payment_model", "platforms"]
            for field in expected_fields:
                assert field in campaign, f"Campaign should include {field}"
            
            print(f"Invitation campaign details: {campaign.get('title')}, budget: {campaign.get('total_budget')}")
    
    def test_respond_to_nonexistent_invitation_returns_404(self):
        """POST /api/influencer/invitations/{fake_id}/respond returns 404"""
        response = requests.post(
            f"{BASE_URL}/api/influencer/invitations/inv_nonexistent123/respond",
            headers=self.influencer_headers,
            json={"action": "accept"}
        )
        assert response.status_code == 404
    
    def test_respond_with_invalid_action_returns_400(self):
        """POST /api/influencer/invitations/{id}/respond with invalid action returns 400"""
        # First create an invitation
        invite_response = requests.post(f"{BASE_URL}/api/brand/invite",
            headers=self.brand_headers,
            json={
                "influencer_id": self.influencer_id,
                "campaign_id": self.campaign_id
            }
        )
        
        if invite_response.status_code == 200:
            invite_id = invite_response.json()["invite_id"]
            
            response = requests.post(
                f"{BASE_URL}/api/influencer/invitations/{invite_id}/respond",
                headers=self.influencer_headers,
                json={"action": "invalid_action"}
            )
            assert response.status_code == 400


class TestInvitationAcceptDecline:
    """Tests for accepting and declining invitations"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup fresh invitation for each test"""
        # Login as test influencer
        inf_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_INFLUENCER_EMAIL,
            "password": TEST_INFLUENCER_PASSWORD
        })
        assert inf_response.status_code == 200
        inf_data = inf_response.json()
        self.influencer_token = inf_data["token"]
        self.influencer_id = inf_data["user"]["user_id"]
        self.influencer_headers = {"Authorization": f"Bearer {self.influencer_token}"}
        
        # Create a test brand with unique ID
        unique_id = uuid.uuid4().hex[:8]
        self.brand_email = f"test_brand_accept_{unique_id}@test.com"
        
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": self.brand_email,
            "password": "test123",
            "name": f"Accept Test Brand {unique_id}",
            "role": "brand"
        })
        
        if register_response.status_code == 200:
            brand_data = register_response.json()
            self.brand_token = brand_data["token"]
            self.brand_id = brand_data["user"]["user_id"]
        else:
            pytest.skip("Could not create test brand")
        
        self.brand_headers = {"Authorization": f"Bearer {self.brand_token}"}
        
        # Create a test campaign
        campaign_response = requests.post(f"{BASE_URL}/api/brand/campaigns", 
            headers=self.brand_headers,
            json={
                "title": f"Accept Test Campaign {unique_id}",
                "description": "Test campaign for accept/decline testing",
                "platforms": ["facebook"],
                "min_follower_tier": "1k+",
                "payment_model": "fixed",
                "fixed_pay_amount": 200,
                "total_budget": 2000,
                "slots_available": 5
            }
        )
        
        if campaign_response.status_code in [200, 201]:
            campaign_data = campaign_response.json()
            self.campaign_id = campaign_data.get("campaign_id")
        else:
            pytest.skip(f"Could not create campaign: {campaign_response.text}")
        
        # Create invitation
        invite_response = requests.post(f"{BASE_URL}/api/brand/invite",
            headers=self.brand_headers,
            json={
                "influencer_id": self.influencer_id,
                "campaign_id": self.campaign_id
            }
        )
        
        if invite_response.status_code == 200:
            self.invite_id = invite_response.json()["invite_id"]
        else:
            pytest.skip(f"Could not create invitation: {invite_response.text}")
    
    def test_accept_invitation_returns_200(self):
        """POST /api/influencer/invitations/{id}/respond with action=accept returns 200"""
        response = requests.post(
            f"{BASE_URL}/api/influencer/invitations/{self.invite_id}/respond",
            headers=self.influencer_headers,
            json={"action": "accept"}
        )
        assert response.status_code == 200, f"Accept failed: {response.text}"
        data = response.json()
        assert "message" in data
        print(f"Accept response: {data}")
    
    def test_decline_invitation_with_reason_returns_200(self):
        """POST /api/influencer/invitations/{id}/respond with action=decline and reason returns 200"""
        response = requests.post(
            f"{BASE_URL}/api/influencer/invitations/{self.invite_id}/respond",
            headers=self.influencer_headers,
            json={
                "action": "decline",
                "decline_reason": "Budget too low"
            }
        )
        assert response.status_code == 200, f"Decline failed: {response.text}"
        data = response.json()
        assert "message" in data
        print(f"Decline response: {data}")
    
    def test_respond_to_already_responded_invitation_returns_400(self):
        """Responding to already-responded invitation returns 400"""
        # First accept the invitation
        accept_response = requests.post(
            f"{BASE_URL}/api/influencer/invitations/{self.invite_id}/respond",
            headers=self.influencer_headers,
            json={"action": "accept"}
        )
        assert accept_response.status_code == 200
        
        # Try to respond again
        second_response = requests.post(
            f"{BASE_URL}/api/influencer/invitations/{self.invite_id}/respond",
            headers=self.influencer_headers,
            json={"action": "decline"}
        )
        assert second_response.status_code == 400, f"Should return 400 for already responded: {second_response.text}"


class TestInfluencerProfile:
    """Verify test influencer profile for match score testing"""
    
    def test_influencer_profile_has_required_fields(self):
        """Test influencer should have verified status, platforms, tier"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_INFLUENCER_EMAIL,
            "password": TEST_INFLUENCER_PASSWORD
        })
        assert response.status_code == 200
        token = response.json()["token"]
        
        profile_response = requests.get(
            f"{BASE_URL}/api/influencer/profile",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert profile_response.status_code == 200
        profile = profile_response.json()
        
        # Verify profile has required fields for match scoring
        assert profile.get("verification_status") == "verified", "Test influencer should be verified"
        assert "verified_platforms" in profile, "Should have verified_platforms"
        assert "follower_tier" in profile, "Should have follower_tier"
        
        print(f"Test influencer profile:")
        print(f"  - Verification: {profile.get('verification_status')}")
        print(f"  - Platforms: {profile.get('verified_platforms')}")
        print(f"  - Tier: {profile.get('follower_tier')}")
        print(f"  - Categories: {profile.get('categories')}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
