"""
Test suite for Referral Commission Features (Iteration 3)
- Admin Finance page referral commission sliders
- Profile pages referral link/code display
- Backend API for updating/reading referral percentages
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestAdminReferralCommission:
    """Tests for admin referral commission settings"""
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        """Get admin authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        return response.json().get("token")
    
    def test_get_finance_returns_referral_percentages(self, admin_token):
        """GET /api/admin/finance should return brand_referral_percentage and influencer_referral_percentage"""
        response = requests.get(
            f"{BASE_URL}/api/admin/finance",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Failed to get finance: {response.text}"
        data = response.json()
        
        # Verify referral percentages are present
        assert "brand_referral_percentage" in data, "brand_referral_percentage missing from finance response"
        assert "influencer_referral_percentage" in data, "influencer_referral_percentage missing from finance response"
        
        # Verify they are numeric
        assert isinstance(data["brand_referral_percentage"], (int, float)), "brand_referral_percentage should be numeric"
        assert isinstance(data["influencer_referral_percentage"], (int, float)), "influencer_referral_percentage should be numeric"
        
        print(f"Current referral percentages - Brand: {data['brand_referral_percentage']}%, Influencer: {data['influencer_referral_percentage']}%")
    
    def test_update_referral_percentages(self, admin_token):
        """PUT /api/admin/settings/fees should accept and persist referral percentages"""
        # First get current values
        get_response = requests.get(
            f"{BASE_URL}/api/admin/finance",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert get_response.status_code == 200
        original_data = get_response.json()
        
        # Update with new values
        new_brand_referral = 3.5
        new_influencer_referral = 1.5
        
        update_response = requests.put(
            f"{BASE_URL}/api/admin/settings/fees",
            headers={
                "Authorization": f"Bearer {admin_token}",
                "Content-Type": "application/json"
            },
            json={
                "influencer_fee_percentage": original_data.get("influencer_fee_percentage", 10),
                "brand_fee_percentage": original_data.get("brand_fee_percentage", 10),
                "brand_referral_percentage": new_brand_referral,
                "influencer_referral_percentage": new_influencer_referral
            }
        )
        assert update_response.status_code == 200, f"Failed to update fees: {update_response.text}"
        
        # Verify response contains updated values
        update_data = update_response.json()
        assert update_data.get("brand_referral_percentage") == new_brand_referral
        assert update_data.get("influencer_referral_percentage") == new_influencer_referral
        
        # Verify persistence by fetching again
        verify_response = requests.get(
            f"{BASE_URL}/api/admin/finance",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert verify_response.status_code == 200
        verify_data = verify_response.json()
        
        assert verify_data["brand_referral_percentage"] == new_brand_referral, "Brand referral percentage not persisted"
        assert verify_data["influencer_referral_percentage"] == new_influencer_referral, "Influencer referral percentage not persisted"
        
        print(f"Successfully updated referral percentages - Brand: {new_brand_referral}%, Influencer: {new_influencer_referral}%")
        
        # Restore original values
        requests.put(
            f"{BASE_URL}/api/admin/settings/fees",
            headers={
                "Authorization": f"Bearer {admin_token}",
                "Content-Type": "application/json"
            },
            json={
                "influencer_fee_percentage": original_data.get("influencer_fee_percentage", 10),
                "brand_fee_percentage": original_data.get("brand_fee_percentage", 10),
                "brand_referral_percentage": original_data.get("brand_referral_percentage", 2.0),
                "influencer_referral_percentage": original_data.get("influencer_referral_percentage", 1.0)
            }
        )
    
    def test_update_fees_requires_admin(self):
        """PUT /api/admin/settings/fees should require admin authentication"""
        response = requests.put(
            f"{BASE_URL}/api/admin/settings/fees",
            headers={"Content-Type": "application/json"},
            json={
                "influencer_fee_percentage": 10,
                "brand_fee_percentage": 10,
                "brand_referral_percentage": 2.0,
                "influencer_referral_percentage": 1.0
            }
        )
        assert response.status_code in [401, 403], f"Expected 401/403, got {response.status_code}"


class TestInfluencerProfileReferral:
    """Tests for influencer profile referral section"""
    
    @pytest.fixture(scope="class")
    def influencer_token(self):
        """Create or login as test influencer"""
        # Try to register a new influencer
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": "TEST_ProfileInfluencer",
            "email": "test_profile_influencer@test.com",
            "password": "testpass123",
            "role": "influencer"
        })
        
        if register_response.status_code == 201:
            return register_response.json().get("token")
        
        # If already exists, login
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "test_profile_influencer@test.com",
            "password": "testpass123"
        })
        assert login_response.status_code == 200, f"Failed to login influencer: {login_response.text}"
        return login_response.json().get("token")
    
    def test_referral_stats_returns_code_and_link_data(self, influencer_token):
        """GET /api/referral/stats should return referral_code for profile display"""
        response = requests.get(
            f"{BASE_URL}/api/referral/stats",
            headers={"Authorization": f"Bearer {influencer_token}"}
        )
        assert response.status_code == 200, f"Failed to get referral stats: {response.text}"
        data = response.json()
        
        # Verify required fields for profile display
        assert "referral_code" in data, "referral_code missing from stats"
        assert data["referral_code"] is not None, "referral_code should not be null"
        assert len(data["referral_code"]) > 0, "referral_code should not be empty"
        
        # Verify stats fields
        assert "total_referrals" in data, "total_referrals missing"
        assert "total_bonus_earned" in data, "total_bonus_earned missing"
        assert "referral_earnings_balance" in data, "referral_earnings_balance missing"
        
        print(f"Influencer referral code: {data['referral_code']}")
    
    def test_influencer_profile_endpoint(self, influencer_token):
        """GET /api/influencer/profile should work for authenticated influencer"""
        response = requests.get(
            f"{BASE_URL}/api/influencer/profile",
            headers={"Authorization": f"Bearer {influencer_token}"}
        )
        assert response.status_code == 200, f"Failed to get influencer profile: {response.text}"


class TestBrandProfileReferral:
    """Tests for brand profile referral section"""
    
    @pytest.fixture(scope="class")
    def brand_token(self):
        """Create or login as test brand"""
        # Try to register a new brand
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": "TEST_ProfileBrand",
            "email": "test_profile_brand@test.com",
            "password": "testpass123",
            "role": "brand"
        })
        
        if register_response.status_code == 201:
            return register_response.json().get("token")
        
        # If already exists, login
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "test_profile_brand@test.com",
            "password": "testpass123"
        })
        assert login_response.status_code == 200, f"Failed to login brand: {login_response.text}"
        return login_response.json().get("token")
    
    def test_referral_stats_returns_code_for_brand(self, brand_token):
        """GET /api/referral/stats should return referral_code for brand profile display"""
        response = requests.get(
            f"{BASE_URL}/api/referral/stats",
            headers={"Authorization": f"Bearer {brand_token}"}
        )
        assert response.status_code == 200, f"Failed to get referral stats: {response.text}"
        data = response.json()
        
        # Verify required fields for profile display
        assert "referral_code" in data, "referral_code missing from stats"
        assert data["referral_code"] is not None, "referral_code should not be null"
        
        print(f"Brand referral code: {data['referral_code']}")
    
    def test_brand_profile_endpoint(self, brand_token):
        """GET /api/brand/profile should work for authenticated brand"""
        response = requests.get(
            f"{BASE_URL}/api/brand/profile",
            headers={"Authorization": f"Bearer {brand_token}"}
        )
        assert response.status_code == 200, f"Failed to get brand profile: {response.text}"


class TestReferralBonusProcessing:
    """Tests to verify referral bonus uses configurable percentages"""
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        """Get admin authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@sponsorme.com",
            "password": "admin123"
        })
        assert response.status_code == 200
        return response.json().get("token")
    
    def test_platform_settings_contain_referral_percentages(self, admin_token):
        """Verify platform settings store referral percentages (not hardcoded)"""
        # Get finance data which reads from platform_settings
        response = requests.get(
            f"{BASE_URL}/api/admin/finance",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        
        # These should come from platform_settings, not hardcoded
        brand_pct = data.get("brand_referral_percentage")
        influencer_pct = data.get("influencer_referral_percentage")
        
        assert brand_pct is not None, "brand_referral_percentage should be in settings"
        assert influencer_pct is not None, "influencer_referral_percentage should be in settings"
        
        # Verify they can be changed (proves not hardcoded)
        update_response = requests.put(
            f"{BASE_URL}/api/admin/settings/fees",
            headers={
                "Authorization": f"Bearer {admin_token}",
                "Content-Type": "application/json"
            },
            json={
                "influencer_fee_percentage": data.get("influencer_fee_percentage", 10),
                "brand_fee_percentage": data.get("brand_fee_percentage", 10),
                "brand_referral_percentage": 5.0,
                "influencer_referral_percentage": 2.5
            }
        )
        assert update_response.status_code == 200
        
        # Verify change persisted
        verify_response = requests.get(
            f"{BASE_URL}/api/admin/finance",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        verify_data = verify_response.json()
        assert verify_data["brand_referral_percentage"] == 5.0
        assert verify_data["influencer_referral_percentage"] == 2.5
        
        # Restore original values
        requests.put(
            f"{BASE_URL}/api/admin/settings/fees",
            headers={
                "Authorization": f"Bearer {admin_token}",
                "Content-Type": "application/json"
            },
            json={
                "influencer_fee_percentage": data.get("influencer_fee_percentage", 10),
                "brand_fee_percentage": data.get("brand_fee_percentage", 10),
                "brand_referral_percentage": brand_pct,
                "influencer_referral_percentage": influencer_pct
            }
        )
        
        print("Verified referral percentages are configurable (not hardcoded)")
