#!/usr/bin/env python3
"""
SponsorMe Backend API Testing Suite
Tests all major API endpoints and functionality
"""

import requests
import sys
import json
from datetime import datetime
import uuid

class SponsorMeAPITester:
    def __init__(self, base_url="https://sponsor-hub-21.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.admin_token = None
        self.influencer_token = None
        self.brand_token = None
        self.test_user_id = None
        self.test_brand_id = None
        self.test_campaign_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
            self.failed_tests.append({"test": name, "error": details})

    def make_request(self, method, endpoint, data=None, token=None, expected_status=200):
        """Make API request with error handling"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)

            success = response.status_code == expected_status
            return success, response.json() if response.content else {}, response.status_code

        except Exception as e:
            return False, {"error": str(e)}, 0

    def test_root_endpoint(self):
        """Test API root endpoint"""
        success, data, status = self.make_request('GET', '')
        self.log_test("API Root Endpoint", success and data.get("message") == "SponsorMe API")

    def test_admin_login(self):
        """Test admin login with provided credentials"""
        success, data, status = self.make_request(
            'POST', 
            'auth/login',
            {"email": "admin@sponsorme.com", "password": "admin123"}
        )
        
        if success and data.get("token"):
            self.admin_token = data["token"]
            self.log_test("Admin Login", True)
            return True
        else:
            self.log_test("Admin Login", False, f"Status: {status}, Data: {data}")
            return False

    def test_user_registration(self):
        """Test user registration for influencer and brand"""
        # Test influencer registration
        test_email = f"test_influencer_{uuid.uuid4().hex[:8]}@test.com"
        success, data, status = self.make_request(
            'POST',
            'auth/register',
            {
                "email": test_email,
                "password": "testpass123",
                "name": "Test Influencer",
                "role": "influencer"
            }
        )
        
        if success and data.get("token"):
            self.influencer_token = data["token"]
            self.test_user_id = data["user"]["user_id"]
            self.log_test("Influencer Registration", True)
        else:
            self.log_test("Influencer Registration", False, f"Status: {status}, Data: {data}")

        # Test brand registration
        brand_email = f"test_brand_{uuid.uuid4().hex[:8]}@test.com"
        success, data, status = self.make_request(
            'POST',
            'auth/register',
            {
                "email": brand_email,
                "password": "testpass123",
                "name": "Test Brand",
                "role": "brand"
            }
        )
        
        if success and data.get("token"):
            self.brand_token = data["token"]
            self.test_brand_id = data["user"]["user_id"]
            self.log_test("Brand Registration", True)
        else:
            self.log_test("Brand Registration", False, f"Status: {status}, Data: {data}")

    def test_auth_me(self):
        """Test /auth/me endpoint"""
        if self.admin_token:
            success, data, status = self.make_request('GET', 'auth/me', token=self.admin_token)
            self.log_test("Admin Auth Me", success and data.get("role") == "admin")

        if self.influencer_token:
            success, data, status = self.make_request('GET', 'auth/me', token=self.influencer_token)
            self.log_test("Influencer Auth Me", success and data.get("role") == "influencer")

    def test_influencer_profile(self):
        """Test influencer profile endpoints"""
        if not self.influencer_token:
            self.log_test("Influencer Profile (No Token)", False, "No influencer token available")
            return

        # Get profile
        success, data, status = self.make_request('GET', 'influencer/profile', token=self.influencer_token)
        self.log_test("Get Influencer Profile", success)

        # Update profile
        update_data = {
            "instagram_url": "https://instagram.com/testuser",
            "bio": "Test influencer bio"
        }
        success, data, status = self.make_request('PUT', 'influencer/profile', update_data, token=self.influencer_token)
        self.log_test("Update Influencer Profile", success)

    def test_brand_profile(self):
        """Test brand profile endpoints"""
        if not self.brand_token:
            self.log_test("Brand Profile (No Token)", False, "No brand token available")
            return

        # Get profile
        success, data, status = self.make_request('GET', 'brand/profile', token=self.brand_token)
        self.log_test("Get Brand Profile", success)

        # Update profile
        update_data = {
            "company_name": "Test Company",
            "website": "https://testcompany.com"
        }
        success, data, status = self.make_request('PUT', 'brand/profile', update_data, token=self.brand_token)
        self.log_test("Update Brand Profile", success)

    def test_campaign_creation(self):
        """Test campaign creation by brand"""
        if not self.brand_token:
            self.log_test("Campaign Creation (No Token)", False, "No brand token available")
            return

        campaign_data = {
            "title": "Test Campaign",
            "description": "Test campaign description",
            "platforms": ["instagram", "facebook"],
            "min_follower_tier": "1k+",
            "payment_model": "fixed",
            "fixed_pay_amount": 100.0,
            "total_budget": 1000.0,
            "slots_available": 5
        }

        success, data, status = self.make_request('POST', 'brand/campaigns', campaign_data, token=self.brand_token)
        
        if success and data.get("campaign_id"):
            self.test_campaign_id = data["campaign_id"]
            self.log_test("Campaign Creation", True)
        else:
            self.log_test("Campaign Creation", False, f"Status: {status}, Data: {data}")

    def test_admin_verification_queue(self):
        """Test admin verification queue"""
        if not self.admin_token:
            self.log_test("Admin Verification Queue (No Token)", False, "No admin token available")
            return

        success, data, status = self.make_request('GET', 'admin/verification-queue', token=self.admin_token)
        self.log_test("Admin Verification Queue", success)

    def test_admin_finance_dashboard(self):
        """Test admin finance dashboard"""
        if not self.admin_token:
            self.log_test("Admin Finance Dashboard (No Token)", False, "No admin token available")
            return

        success, data, status = self.make_request('GET', 'admin/finance', token=self.admin_token)
        expected_keys = ["total_revenue", "platform_profit", "total_paid_to_influencers", "pending_payouts"]
        has_keys = all(key in data for key in expected_keys) if success else False
        self.log_test("Admin Finance Dashboard", success and has_keys)

    def test_admin_stats(self):
        """Test admin stats endpoint"""
        if not self.admin_token:
            self.log_test("Admin Stats (No Token)", False, "No admin token available")
            return

        success, data, status = self.make_request('GET', 'admin/stats', token=self.admin_token)
        expected_keys = ["total_users", "total_influencers", "total_brands", "pending_verifications"]
        has_keys = all(key in data for key in expected_keys) if success else False
        self.log_test("Admin Stats", success and has_keys)

    def test_wallet_functionality(self):
        """Test wallet endpoints"""
        if not self.influencer_token:
            self.log_test("Wallet Functionality (No Token)", False, "No influencer token available")
            return

        # Get wallet
        success, data, status = self.make_request('GET', 'wallet', token=self.influencer_token)
        expected_keys = ["balance", "total_earned", "total_withdrawn", "pending_withdrawal"]
        has_keys = all(key in data for key in expected_keys) if success else False
        self.log_test("Get Wallet", success and has_keys)

        # Get withdrawals
        success, data, status = self.make_request('GET', 'wallet/withdrawals', token=self.influencer_token)
        self.log_test("Get Withdrawals", success)

    def test_public_campaigns(self):
        """Test public campaigns endpoint"""
        success, data, status = self.make_request('GET', 'campaigns/public')
        self.log_test("Public Campaigns", success)

    def test_notifications(self):
        """Test notifications endpoints"""
        if not self.influencer_token:
            self.log_test("Notifications (No Token)", False, "No influencer token available")
            return

        success, data, status = self.make_request('GET', 'notifications', token=self.influencer_token)
        self.log_test("Get Notifications", success)

    def test_influencer_tasks(self):
        """Test influencer tasks endpoint"""
        if not self.influencer_token:
            self.log_test("Influencer Tasks (No Token)", False, "No influencer token available")
            return

        success, data, status = self.make_request('GET', 'influencer/tasks', token=self.influencer_token)
        self.log_test("Get Influencer Tasks", success)

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting SponsorMe Backend API Tests")
        print("=" * 50)

        # Basic connectivity
        self.test_root_endpoint()

        # Authentication tests
        admin_login_success = self.test_admin_login()
        self.test_user_registration()
        self.test_auth_me()

        # Profile tests
        self.test_influencer_profile()
        self.test_brand_profile()

        # Campaign tests
        self.test_campaign_creation()

        # Admin tests (only if admin login worked)
        if admin_login_success:
            self.test_admin_verification_queue()
            self.test_admin_finance_dashboard()
            self.test_admin_stats()

        # Wallet tests
        self.test_wallet_functionality()

        # Public endpoints
        self.test_public_campaigns()

        # Notification tests
        self.test_notifications()

        # Task tests
        self.test_influencer_tasks()

        # Print summary
        print("\n" + "=" * 50)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} passed")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for test in self.failed_tests:
                print(f"  - {test['test']}: {test['error']}")
        
        return self.tests_passed == self.tests_run

def main():
    """Main test runner"""
    tester = SponsorMeAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())