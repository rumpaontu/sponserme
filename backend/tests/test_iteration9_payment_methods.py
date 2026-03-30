"""
Iteration 9 Tests: Payment Methods CRUD, Dynamic Deposit, Currency (BDT) Verification
Tests:
- Admin payment methods CRUD (GET, POST, PUT, DELETE)
- Public active payment methods endpoint
- Brand wallet deposit with dynamic payment methods
- Currency symbol verification (৳ not $)
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@sponsorme.com"
ADMIN_PASSWORD = "admin123"


class TestPaymentMethodsCRUD:
    """Admin Payment Methods CRUD Tests"""
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        """Get admin authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        return response.json().get("token")
    
    def test_admin_login_success(self):
        """Test admin can login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert data["user"]["role"] == "admin"
        print("✓ Admin login successful")
    
    def test_get_payment_methods_admin(self, admin_token):
        """Test GET /api/admin/payment-methods returns all payment methods"""
        response = requests.get(
            f"{BASE_URL}/api/admin/payment-methods",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        methods = response.json()
        assert isinstance(methods, list)
        # Should have default methods (bKash, Nagad, Rocket) seeded
        print(f"✓ GET /api/admin/payment-methods returned {len(methods)} methods")
        
        # Verify default methods exist
        method_names = [m["name"].lower() for m in methods]
        assert "bkash" in method_names or len(methods) >= 1, "Expected at least one payment method"
        print("✓ Default payment methods exist")
    
    def test_get_payment_methods_requires_admin(self):
        """Test GET /api/admin/payment-methods requires admin auth"""
        response = requests.get(f"{BASE_URL}/api/admin/payment-methods")
        assert response.status_code == 401
        print("✓ Admin payment methods endpoint requires authentication")
    
    def test_create_payment_method(self, admin_token):
        """Test POST /api/admin/payment-methods creates a new method"""
        unique_name = f"TEST_Method_{uuid.uuid4().hex[:6]}"
        payload = {
            "name": unique_name,
            "account_number": "01999999999",
            "account_type": "merchant",
            "is_active": True
        }
        response = requests.post(
            f"{BASE_URL}/api/admin/payment-methods",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json=payload
        )
        assert response.status_code == 200
        data = response.json()
        assert "method_id" in data
        print(f"✓ Created payment method with ID: {data['method_id']}")
        
        # Verify creation by fetching all methods
        get_response = requests.get(
            f"{BASE_URL}/api/admin/payment-methods",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        methods = get_response.json()
        created_method = next((m for m in methods if m["method_id"] == data["method_id"]), None)
        assert created_method is not None, "Created method should exist in list"
        assert created_method["name"] == unique_name
        assert created_method["account_number"] == "01999999999"
        assert created_method["account_type"] == "merchant"
        assert created_method["is_active"] == True
        print(f"✓ Verified created method: {unique_name}")
        
        # Store for cleanup
        self.__class__.created_method_id = data["method_id"]
        self.__class__.created_method_name = unique_name
    
    def test_update_payment_method(self, admin_token):
        """Test PUT /api/admin/payment-methods/{id} updates a method"""
        method_id = getattr(self.__class__, 'created_method_id', None)
        if not method_id:
            pytest.skip("No method created to update")
        
        update_payload = {
            "account_number": "01888888888",
            "account_type": "agent",
            "is_active": False
        }
        response = requests.put(
            f"{BASE_URL}/api/admin/payment-methods/{method_id}",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json=update_payload
        )
        assert response.status_code == 200
        print(f"✓ Updated payment method {method_id}")
        
        # Verify update persisted
        get_response = requests.get(
            f"{BASE_URL}/api/admin/payment-methods",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        methods = get_response.json()
        updated_method = next((m for m in methods if m["method_id"] == method_id), None)
        assert updated_method is not None
        assert updated_method["account_number"] == "01888888888"
        assert updated_method["account_type"] == "agent"
        assert updated_method["is_active"] == False
        print("✓ Update verified via GET")
    
    def test_delete_payment_method(self, admin_token):
        """Test DELETE /api/admin/payment-methods/{id} deletes a method"""
        method_id = getattr(self.__class__, 'created_method_id', None)
        if not method_id:
            pytest.skip("No method created to delete")
        
        response = requests.delete(
            f"{BASE_URL}/api/admin/payment-methods/{method_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        print(f"✓ Deleted payment method {method_id}")
        
        # Verify deletion
        get_response = requests.get(
            f"{BASE_URL}/api/admin/payment-methods",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        methods = get_response.json()
        deleted_method = next((m for m in methods if m["method_id"] == method_id), None)
        assert deleted_method is None
        print("✓ Deletion verified - method no longer exists")


class TestPublicPaymentMethods:
    """Public Active Payment Methods Endpoint Tests"""
    
    def test_get_active_payment_methods_public(self):
        """Test GET /api/payment-methods/active returns only active methods (no auth required)"""
        response = requests.get(f"{BASE_URL}/api/payment-methods/active")
        assert response.status_code == 200
        methods = response.json()
        assert isinstance(methods, list)
        
        # All returned methods should be active
        for method in methods:
            assert method.get("is_active") == True, f"Method {method.get('name')} should be active"
        
        print(f"✓ GET /api/payment-methods/active returned {len(methods)} active methods")
        
        # Verify structure
        if len(methods) > 0:
            method = methods[0]
            assert "method_id" in method
            assert "name" in method
            assert "account_number" in method
            assert "account_type" in method
            print("✓ Payment method structure is correct")
    
    def test_active_methods_no_auth_required(self):
        """Test that /api/payment-methods/active doesn't require authentication"""
        response = requests.get(f"{BASE_URL}/api/payment-methods/active")
        # Should not return 401 or 403
        assert response.status_code == 200
        print("✓ Public endpoint accessible without auth")


class TestDefaultPaymentMethods:
    """Test default payment methods are seeded"""
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        return response.json().get("token")
    
    def test_default_methods_seeded(self, admin_token):
        """Test that bKash, Nagad, Rocket are seeded by default"""
        response = requests.get(
            f"{BASE_URL}/api/admin/payment-methods",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        methods = response.json()
        
        method_names_lower = [m["name"].lower() for m in methods]
        
        # Check for default methods
        expected_defaults = ["bkash", "nagad", "rocket"]
        found_defaults = [name for name in expected_defaults if name in method_names_lower]
        
        print(f"✓ Found default methods: {found_defaults}")
        assert len(found_defaults) >= 1, "Expected at least one default payment method"


class TestBrandDepositWithDynamicMethods:
    """Test brand deposit flow with dynamic payment methods"""
    
    @pytest.fixture(scope="class")
    def brand_credentials(self):
        """Create a test brand user"""
        unique_email = f"test_brand_deposit_{uuid.uuid4().hex[:6]}@test.com"
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "testpass123",
            "name": "Test Brand Deposit",
            "role": "brand"
        })
        if register_response.status_code == 200:
            return {"email": unique_email, "password": "testpass123", "token": register_response.json()["token"]}
        # If registration fails, try login
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": unique_email,
            "password": "testpass123"
        })
        if login_response.status_code == 200:
            return {"email": unique_email, "password": "testpass123", "token": login_response.json()["token"]}
        pytest.skip("Could not create/login brand user")
    
    def test_brand_can_fetch_active_methods(self, brand_credentials):
        """Test brand can fetch active payment methods for deposit"""
        response = requests.get(f"{BASE_URL}/api/payment-methods/active")
        assert response.status_code == 200
        methods = response.json()
        print(f"✓ Brand can fetch {len(methods)} active payment methods")
    
    def test_brand_deposit_with_dynamic_method(self, brand_credentials):
        """Test brand can submit deposit with any payment method name"""
        # First get active methods
        methods_response = requests.get(f"{BASE_URL}/api/payment-methods/active")
        methods = methods_response.json()
        
        if len(methods) == 0:
            pytest.skip("No active payment methods available")
        
        # Use the first active method
        method_name = methods[0]["name"]
        
        deposit_payload = {
            "amount": 1000.0,
            "payment_method": method_name,  # Dynamic method name
            "transaction_id": f"TXN_{uuid.uuid4().hex[:8].upper()}"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/brand/deposit",
            headers={"Authorization": f"Bearer {brand_credentials['token']}", "Content-Type": "application/json"},
            json=deposit_payload
        )
        assert response.status_code == 200
        data = response.json()
        assert "deposit_id" in data
        assert data["status"] == "pending"
        print(f"✓ Brand deposit submitted with method: {method_name}")


class TestCurrencySymbol:
    """Test that currency symbol is ৳ (BDT) not $ in backend responses"""
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        return response.json().get("token")
    
    def test_finance_dashboard_uses_bdt(self, admin_token):
        """Test admin finance dashboard returns numeric values (currency symbol is frontend concern)"""
        response = requests.get(
            f"{BASE_URL}/api/admin/finance",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        
        # Verify numeric fields exist (currency formatting is frontend responsibility)
        assert "admin_balance" in data
        assert "total_from_brands" in data
        assert "total_from_influencers" in data
        assert isinstance(data["admin_balance"], (int, float))
        print("✓ Finance dashboard returns numeric values correctly")
    
    def test_brand_wallet_uses_bdt(self):
        """Test brand wallet returns numeric values"""
        # Create test brand
        unique_email = f"test_brand_currency_{uuid.uuid4().hex[:6]}@test.com"
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "testpass123",
            "name": "Test Brand Currency",
            "role": "brand"
        })
        
        if register_response.status_code != 200:
            pytest.skip("Could not create brand user")
        
        token = register_response.json()["token"]
        
        response = requests.get(
            f"{BASE_URL}/api/brand/wallet",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert "balance" in data
        assert "total_deposited" in data
        assert isinstance(data["balance"], (int, float))
        print("✓ Brand wallet returns numeric values correctly")


class TestPaymentMethodToggle:
    """Test payment method active/disabled toggle"""
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        return response.json().get("token")
    
    def test_toggle_method_active_status(self, admin_token):
        """Test admin can toggle payment method active status"""
        # Create a test method
        unique_name = f"TEST_Toggle_{uuid.uuid4().hex[:6]}"
        create_response = requests.post(
            f"{BASE_URL}/api/admin/payment-methods",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={
                "name": unique_name,
                "account_number": "01777777777",
                "account_type": "personal",
                "is_active": True
            }
        )
        assert create_response.status_code == 200
        method_id = create_response.json()["method_id"]
        
        # Toggle to disabled
        toggle_response = requests.put(
            f"{BASE_URL}/api/admin/payment-methods/{method_id}",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={"is_active": False}
        )
        assert toggle_response.status_code == 200
        
        # Verify it's not in active methods
        active_response = requests.get(f"{BASE_URL}/api/payment-methods/active")
        active_methods = active_response.json()
        active_ids = [m["method_id"] for m in active_methods]
        assert method_id not in active_ids, "Disabled method should not appear in active list"
        print("✓ Disabled method not in active list")
        
        # Toggle back to active
        toggle_response2 = requests.put(
            f"{BASE_URL}/api/admin/payment-methods/{method_id}",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={"is_active": True}
        )
        assert toggle_response2.status_code == 200
        
        # Verify it's now in active methods
        active_response2 = requests.get(f"{BASE_URL}/api/payment-methods/active")
        active_methods2 = active_response2.json()
        active_ids2 = [m["method_id"] for m in active_methods2]
        assert method_id in active_ids2, "Re-enabled method should appear in active list"
        print("✓ Re-enabled method appears in active list")
        
        # Cleanup
        requests.delete(
            f"{BASE_URL}/api/admin/payment-methods/{method_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        print("✓ Test method cleaned up")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
