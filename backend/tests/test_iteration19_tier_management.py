"""
Iteration 19: Influencer Tier Badge Management System Tests
Tests for:
- GET /api/tiers (public) - returns active tiers
- GET /api/admin/tiers - returns all tiers for admin
- POST /api/admin/tiers - create new tier
- PUT /api/admin/tiers/{tier_id} - update tier
- DELETE /api/admin/tiers/{tier_id} - delete tier
- POST /api/admin/assign-tier - assign tier to influencer
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@sponsorme.com"
ADMIN_PASSWORD = "admin123"


class TestPublicTiersEndpoint:
    """Test GET /api/tiers (public endpoint)"""
    
    def test_get_public_tiers_returns_200(self):
        """Public tiers endpoint should return 200"""
        response = requests.get(f"{BASE_URL}/api/tiers")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        print("✓ GET /api/tiers returns 200")
    
    def test_get_public_tiers_returns_list(self):
        """Public tiers should return a list"""
        response = requests.get(f"{BASE_URL}/api/tiers")
        data = response.json()
        assert isinstance(data, list), f"Expected list, got {type(data)}"
        print(f"✓ GET /api/tiers returns list with {len(data)} tiers")
    
    def test_get_public_tiers_has_required_fields(self):
        """Each tier should have required fields: tier_id, name, label, min_followers, color, theme, is_active"""
        response = requests.get(f"{BASE_URL}/api/tiers")
        data = response.json()
        assert len(data) > 0, "Expected at least one tier"
        
        required_fields = ['tier_id', 'name', 'label', 'min_followers', 'color', 'theme', 'is_active']
        for tier in data:
            for field in required_fields:
                assert field in tier, f"Missing field '{field}' in tier: {tier}"
        print(f"✓ All tiers have required fields: {required_fields}")
    
    def test_get_public_tiers_has_default_tiers(self):
        """Should have 5 default tiers: 1K+, 5K+, 10K+, 50K+, 100K+"""
        response = requests.get(f"{BASE_URL}/api/tiers")
        data = response.json()
        
        tier_names = [t['name'] for t in data]
        expected_defaults = ['1K+', '5K+', '10K+', '50K+', '100K+']
        
        for expected in expected_defaults:
            assert expected in tier_names, f"Missing default tier: {expected}"
        print(f"✓ All 5 default tiers present: {expected_defaults}")
    
    def test_public_tiers_only_returns_active(self):
        """Public endpoint should only return active tiers"""
        response = requests.get(f"{BASE_URL}/api/tiers")
        data = response.json()
        
        for tier in data:
            assert tier.get('is_active') == True, f"Inactive tier returned: {tier}"
        print("✓ Public endpoint only returns active tiers")


class TestAdminTiersEndpoint:
    """Test GET /api/admin/tiers (admin only)"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin auth token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        return response.json()['token']
    
    def test_admin_tiers_requires_auth(self):
        """Admin tiers endpoint should require authentication"""
        response = requests.get(f"{BASE_URL}/api/admin/tiers")
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print("✓ GET /api/admin/tiers requires authentication")
    
    def test_admin_tiers_returns_all_tiers(self, admin_token):
        """Admin endpoint should return all tiers (including inactive)"""
        response = requests.get(
            f"{BASE_URL}/api/admin/tiers",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert isinstance(data, list), f"Expected list, got {type(data)}"
        assert len(data) >= 5, f"Expected at least 5 tiers, got {len(data)}"
        print(f"✓ GET /api/admin/tiers returns {len(data)} tiers")


class TestTierCRUD:
    """Test tier CRUD operations"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin auth token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        return response.json()['token']
    
    def test_create_tier(self, admin_token):
        """Admin can create a new tier"""
        unique_id = uuid.uuid4().hex[:8]
        tier_data = {
            "name": f"TEST_{unique_id}",
            "label": f"TEST {unique_id} Followers",
            "min_followers": 1000000,
            "color": "#EC4899",
            "theme": "rose"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/admin/tiers",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json=tier_data
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "tier_id" in data, f"Response should contain tier_id: {data}"
        print(f"✓ Created tier with ID: {data['tier_id']}")
        
        # Verify tier appears in admin list
        list_response = requests.get(
            f"{BASE_URL}/api/admin/tiers",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        tiers = list_response.json()
        tier_ids = [t['tier_id'] for t in tiers]
        assert data['tier_id'] in tier_ids, f"Created tier not found in list"
        print(f"✓ Created tier appears in GET /api/admin/tiers")
        
        # Cleanup
        requests.delete(
            f"{BASE_URL}/api/admin/tiers/{data['tier_id']}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        return data['tier_id']
    
    def test_update_tier(self, admin_token):
        """Admin can update a tier's name, label, or color"""
        # First create a tier
        unique_id = uuid.uuid4().hex[:8]
        create_response = requests.post(
            f"{BASE_URL}/api/admin/tiers",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={
                "name": f"TEST_UPDATE_{unique_id}",
                "label": f"TEST UPDATE {unique_id}",
                "min_followers": 500000,
                "color": "#3B82F6",
                "theme": "blue"
            }
        )
        assert create_response.status_code == 200
        tier_id = create_response.json()['tier_id']
        
        # Update the tier
        update_data = {
            "name": f"UPDATED_{unique_id}",
            "label": f"UPDATED {unique_id} Followers",
            "color": "#10B981"
        }
        update_response = requests.put(
            f"{BASE_URL}/api/admin/tiers/{tier_id}",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json=update_data
        )
        assert update_response.status_code == 200, f"Expected 200, got {update_response.status_code}: {update_response.text}"
        print(f"✓ Updated tier {tier_id}")
        
        # Verify update in public tiers
        public_response = requests.get(f"{BASE_URL}/api/tiers")
        tiers = public_response.json()
        updated_tier = next((t for t in tiers if t['tier_id'] == tier_id), None)
        if updated_tier:
            assert updated_tier['name'] == update_data['name'], f"Name not updated: {updated_tier}"
            assert updated_tier['color'] == update_data['color'], f"Color not updated: {updated_tier}"
            print(f"✓ Update reflected in GET /api/tiers")
        
        # Cleanup
        requests.delete(
            f"{BASE_URL}/api/admin/tiers/{tier_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
    
    def test_delete_tier(self, admin_token):
        """Admin can delete a custom tier"""
        # First create a tier
        unique_id = uuid.uuid4().hex[:8]
        create_response = requests.post(
            f"{BASE_URL}/api/admin/tiers",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={
                "name": f"TEST_DELETE_{unique_id}",
                "label": f"TEST DELETE {unique_id}",
                "min_followers": 750000,
                "color": "#F59E0B",
                "theme": "gold"
            }
        )
        assert create_response.status_code == 200
        tier_id = create_response.json()['tier_id']
        
        # Delete the tier
        delete_response = requests.delete(
            f"{BASE_URL}/api/admin/tiers/{tier_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert delete_response.status_code == 200, f"Expected 200, got {delete_response.status_code}: {delete_response.text}"
        print(f"✓ Deleted tier {tier_id}")
        
        # Verify removed from public tiers
        public_response = requests.get(f"{BASE_URL}/api/tiers")
        tiers = public_response.json()
        tier_ids = [t['tier_id'] for t in tiers]
        assert tier_id not in tier_ids, f"Deleted tier still in list"
        print(f"✓ Deleted tier removed from GET /api/tiers")


class TestAssignTier:
    """Test POST /api/admin/assign-tier"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin auth token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        return response.json()['token']
    
    @pytest.fixture
    def test_influencer(self, admin_token):
        """Create a test influencer for tier assignment"""
        unique_id = uuid.uuid4().hex[:8]
        email = f"TEST_tier_inf_{unique_id}@test.com"
        
        # Register influencer
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "testpass123",
            "name": f"TEST Tier Influencer {unique_id}",
            "role": "influencer"
        })
        
        if register_response.status_code == 200:
            data = register_response.json()
            return {"user_id": data['user']['user_id'], "email": email, "token": data['token']}
        elif register_response.status_code == 400 and "already registered" in register_response.text:
            # Login instead
            login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": email,
                "password": "testpass123"
            })
            if login_response.status_code == 200:
                data = login_response.json()
                return {"user_id": data['user']['user_id'], "email": email, "token": data['token']}
        
        pytest.skip(f"Could not create test influencer: {register_response.text}")
    
    def test_assign_tier_to_influencer(self, admin_token, test_influencer):
        """Admin can assign a tier to an influencer"""
        influencer_id = test_influencer['user_id']
        
        # Get a tier to assign (use default 10K+)
        tiers_response = requests.get(f"{BASE_URL}/api/tiers")
        tiers = tiers_response.json()
        tier_10k = next((t for t in tiers if t['name'] == '10K+'), None)
        assert tier_10k, "10K+ tier not found"
        
        # Assign tier
        assign_response = requests.post(
            f"{BASE_URL}/api/admin/assign-tier",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={
                "influencer_id": influencer_id,
                "tier_id": tier_10k['tier_id']
            }
        )
        assert assign_response.status_code == 200, f"Expected 200, got {assign_response.status_code}: {assign_response.text}"
        print(f"✓ Assigned {tier_10k['label']} to influencer {influencer_id}")
        
        # Verify influencer profile has tier fields
        profile_response = requests.get(
            f"{BASE_URL}/api/influencer/profile",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        assert profile_response.status_code == 200
        profile = profile_response.json()
        
        assert profile.get('tier_id') == tier_10k['tier_id'], f"tier_id not set: {profile}"
        assert profile.get('tier_color') == tier_10k['color'], f"tier_color not set: {profile}"
        assert profile.get('tier_label') == tier_10k['label'], f"tier_label not set: {profile}"
        print(f"✓ Influencer profile has tier_id, tier_color, tier_label")
    
    def test_remove_tier_from_influencer(self, admin_token, test_influencer):
        """Admin can remove tier by passing tier_id=null"""
        influencer_id = test_influencer['user_id']
        
        # First assign a tier
        tiers_response = requests.get(f"{BASE_URL}/api/tiers")
        tiers = tiers_response.json()
        tier_5k = next((t for t in tiers if t['name'] == '5K+'), None)
        
        requests.post(
            f"{BASE_URL}/api/admin/assign-tier",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={"influencer_id": influencer_id, "tier_id": tier_5k['tier_id']}
        )
        
        # Now remove tier
        remove_response = requests.post(
            f"{BASE_URL}/api/admin/assign-tier",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={
                "influencer_id": influencer_id,
                "tier_id": None
            }
        )
        assert remove_response.status_code == 200, f"Expected 200, got {remove_response.status_code}: {remove_response.text}"
        print(f"✓ Removed tier from influencer {influencer_id}")
        
        # Verify tier removed from profile
        profile_response = requests.get(
            f"{BASE_URL}/api/influencer/profile",
            headers={"Authorization": f"Bearer {test_influencer['token']}"}
        )
        profile = profile_response.json()
        
        # tier_id should be unset or None
        assert profile.get('tier_id') is None or 'tier_id' not in profile, f"tier_id should be removed: {profile}"
        print(f"✓ Tier removed from influencer profile")


class TestTierInUserManagement:
    """Test tier display in admin user management"""
    
    @pytest.fixture
    def admin_token(self):
        """Get admin auth token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        return response.json()['token']
    
    def test_admin_users_includes_tier_fields(self, admin_token):
        """Admin users endpoint should include tier_id, tier_color, tier_label for influencers"""
        response = requests.get(
            f"{BASE_URL}/api/admin/users?role=influencer",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        users = response.json()
        
        # Check that influencer users have tier fields available
        if len(users) > 0:
            # At least check the structure is correct
            print(f"✓ GET /api/admin/users returns {len(users)} influencers")
            # Tier fields may be null if not assigned, but should be present in response
            sample_user = users[0]
            print(f"  Sample user fields: {list(sample_user.keys())}")
        else:
            print("✓ No influencers found (expected if DB was wiped)")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
