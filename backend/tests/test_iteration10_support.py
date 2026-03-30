"""
Iteration 10: Support System Tests
- Admin Support Settings (WhatsApp number + Live Chat toggle)
- Admin Live Chat Inbox (view conversations, reply to users)
- User-Side Chat (send messages, get conversation)
- Public support config endpoint
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestSupportConfig:
    """Test public and admin support configuration endpoints"""
    
    def test_public_support_config(self):
        """GET /api/support/config - public endpoint returns whatsapp_number and live_chat_enabled"""
        response = requests.get(f"{BASE_URL}/api/support/config")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "whatsapp_number" in data, "Missing whatsapp_number field"
        assert "live_chat_enabled" in data, "Missing live_chat_enabled field"
        assert isinstance(data["live_chat_enabled"], bool), "live_chat_enabled should be boolean"
        print(f"✓ Public support config: whatsapp={data['whatsapp_number']}, live_chat={data['live_chat_enabled']}")
    
    def test_admin_support_config_requires_auth(self):
        """GET /api/admin/support-config - requires admin authentication"""
        response = requests.get(f"{BASE_URL}/api/admin/support-config")
        assert response.status_code == 401, f"Expected 401 without auth, got {response.status_code}"
        print("✓ Admin support config requires authentication")
    
    def test_admin_get_support_config(self, admin_token):
        """GET /api/admin/support-config - admin can get full config"""
        response = requests.get(
            f"{BASE_URL}/api/admin/support-config",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "whatsapp_number" in data, "Missing whatsapp_number"
        assert "live_chat_enabled" in data, "Missing live_chat_enabled"
        print(f"✓ Admin can get support config: {data}")
    
    def test_admin_update_support_config(self, admin_token):
        """PUT /api/admin/support-config - admin can update config"""
        test_number = "+8801712345678"
        response = requests.put(
            f"{BASE_URL}/api/admin/support-config",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={"whatsapp_number": test_number, "live_chat_enabled": True}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        # Verify the update persisted
        verify_res = requests.get(
            f"{BASE_URL}/api/admin/support-config",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        verify_data = verify_res.json()
        assert verify_data["whatsapp_number"] == test_number, "WhatsApp number not updated"
        assert verify_data["live_chat_enabled"] == True, "Live chat enabled not updated"
        print(f"✓ Admin updated support config: whatsapp={test_number}")
    
    def test_admin_toggle_live_chat(self, admin_token):
        """PUT /api/admin/support-config - admin can toggle live chat on/off"""
        # Disable live chat
        response = requests.put(
            f"{BASE_URL}/api/admin/support-config",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={"live_chat_enabled": False}
        )
        assert response.status_code == 200
        
        # Verify public endpoint reflects the change
        public_res = requests.get(f"{BASE_URL}/api/support/config")
        public_data = public_res.json()
        assert public_data["live_chat_enabled"] == False, "Live chat should be disabled"
        print("✓ Live chat disabled successfully")
        
        # Re-enable live chat
        response = requests.put(
            f"{BASE_URL}/api/admin/support-config",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={"live_chat_enabled": True}
        )
        assert response.status_code == 200
        
        public_res = requests.get(f"{BASE_URL}/api/support/config")
        public_data = public_res.json()
        assert public_data["live_chat_enabled"] == True, "Live chat should be enabled"
        print("✓ Live chat re-enabled successfully")


class TestUserChat:
    """Test user-side chat functionality"""
    
    def test_user_send_message(self, test_user_token):
        """POST /api/chat/send - user can send a message"""
        test_message = f"TEST_support_message_{uuid.uuid4().hex[:8]}"
        response = requests.post(
            f"{BASE_URL}/api/chat/send",
            headers={"Authorization": f"Bearer {test_user_token}", "Content-Type": "application/json"},
            json={"message": test_message}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "conversation_id" in data, "Missing conversation_id in response"
        assert data["message"] == "Sent", "Expected 'Sent' confirmation"
        print(f"✓ User sent message, conversation_id: {data['conversation_id']}")
        return data["conversation_id"]
    
    def test_user_get_conversation(self, test_user_token):
        """GET /api/chat/my-conversation - user can get their conversation"""
        # First send a message to ensure conversation exists
        requests.post(
            f"{BASE_URL}/api/chat/send",
            headers={"Authorization": f"Bearer {test_user_token}", "Content-Type": "application/json"},
            json={"message": f"TEST_get_convo_{uuid.uuid4().hex[:8]}"}
        )
        
        response = requests.get(
            f"{BASE_URL}/api/chat/my-conversation",
            headers={"Authorization": f"Bearer {test_user_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "conversation_id" in data, "Missing conversation_id"
        assert "messages" in data, "Missing messages array"
        assert isinstance(data["messages"], list), "messages should be a list"
        print(f"✓ User got conversation with {len(data['messages'])} messages")
    
    def test_chat_send_requires_auth(self):
        """POST /api/chat/send - requires authentication"""
        response = requests.post(
            f"{BASE_URL}/api/chat/send",
            headers={"Content-Type": "application/json"},
            json={"message": "test"}
        )
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("✓ Chat send requires authentication")


class TestAdminChat:
    """Test admin chat inbox functionality"""
    
    def test_admin_get_conversations(self, admin_token):
        """GET /api/chat/conversations - admin can list all conversations"""
        response = requests.get(
            f"{BASE_URL}/api/chat/conversations",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list), "Expected list of conversations"
        if len(data) > 0:
            convo = data[0]
            assert "conversation_id" in convo, "Missing conversation_id"
            assert "user_id" in convo, "Missing user_id"
            assert "user_name" in convo, "Missing user_name"
            assert "unread_count" in convo, "Missing unread_count"
            print(f"✓ Admin got {len(data)} conversations")
        else:
            print("✓ Admin got 0 conversations (empty inbox)")
    
    def test_admin_conversations_requires_admin(self, test_user_token):
        """GET /api/chat/conversations - requires admin role"""
        response = requests.get(
            f"{BASE_URL}/api/chat/conversations",
            headers={"Authorization": f"Bearer {test_user_token}"}
        )
        assert response.status_code == 403, f"Expected 403 for non-admin, got {response.status_code}"
        print("✓ Chat conversations endpoint requires admin role")
    
    def test_admin_get_messages(self, admin_token, test_user_token):
        """GET /api/chat/messages/{id} - admin can get messages for a conversation"""
        # First create a conversation by sending a message as user
        send_res = requests.post(
            f"{BASE_URL}/api/chat/send",
            headers={"Authorization": f"Bearer {test_user_token}", "Content-Type": "application/json"},
            json={"message": f"TEST_admin_view_{uuid.uuid4().hex[:8]}"}
        )
        convo_id = send_res.json().get("conversation_id")
        
        # Admin gets messages
        response = requests.get(
            f"{BASE_URL}/api/chat/messages/{convo_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list), "Expected list of messages"
        if len(data) > 0:
            msg = data[-1]
            assert "message_id" in msg, "Missing message_id"
            assert "message" in msg, "Missing message content"
            assert "sender" in msg, "Missing sender"
            print(f"✓ Admin got {len(data)} messages for conversation {convo_id}")
    
    def test_admin_reply(self, admin_token, test_user_token):
        """POST /api/chat/admin/reply/{id} - admin can reply to a conversation"""
        # Create conversation
        send_res = requests.post(
            f"{BASE_URL}/api/chat/send",
            headers={"Authorization": f"Bearer {test_user_token}", "Content-Type": "application/json"},
            json={"message": f"TEST_need_reply_{uuid.uuid4().hex[:8]}"}
        )
        convo_id = send_res.json().get("conversation_id")
        
        # Admin replies
        reply_msg = f"TEST_admin_reply_{uuid.uuid4().hex[:8]}"
        response = requests.post(
            f"{BASE_URL}/api/chat/admin/reply/{convo_id}",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={"message": reply_msg}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert data["message"] == "Reply sent", "Expected 'Reply sent' confirmation"
        
        # Verify reply appears in messages
        msgs_res = requests.get(
            f"{BASE_URL}/api/chat/messages/{convo_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        msgs = msgs_res.json()
        admin_msgs = [m for m in msgs if m["sender"] == "admin"]
        assert len(admin_msgs) > 0, "Admin reply should appear in messages"
        assert any(reply_msg in m["message"] for m in admin_msgs), "Reply message content should match"
        print(f"✓ Admin replied to conversation {convo_id}")
    
    def test_admin_reply_requires_admin(self, test_user_token):
        """POST /api/chat/admin/reply/{id} - requires admin role"""
        response = requests.post(
            f"{BASE_URL}/api/chat/admin/reply/fake_convo_id",
            headers={"Authorization": f"Bearer {test_user_token}", "Content-Type": "application/json"},
            json={"message": "test"}
        )
        assert response.status_code == 403, f"Expected 403 for non-admin, got {response.status_code}"
        print("✓ Admin reply endpoint requires admin role")
    
    def test_admin_unread_total(self, admin_token):
        """GET /api/chat/admin/unread-total - admin can get total unread count"""
        response = requests.get(
            f"{BASE_URL}/api/chat/admin/unread-total",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        # API returns unread_total field
        assert "unread_total" in data, "Missing unread_total field"
        assert isinstance(data["unread_total"], int), "unread_total should be integer"
        print(f"✓ Admin unread total: {data['unread_total']}")


class TestChatFlow:
    """Test complete chat flow: user sends -> admin sees -> admin replies -> user sees reply"""
    
    def test_full_chat_flow(self, admin_token, test_user_token):
        """Complete chat flow test"""
        unique_id = uuid.uuid4().hex[:8]
        user_msg = f"TEST_flow_user_{unique_id}"
        admin_reply = f"TEST_flow_admin_{unique_id}"
        
        # Step 1: User sends message
        send_res = requests.post(
            f"{BASE_URL}/api/chat/send",
            headers={"Authorization": f"Bearer {test_user_token}", "Content-Type": "application/json"},
            json={"message": user_msg}
        )
        assert send_res.status_code == 200
        convo_id = send_res.json()["conversation_id"]
        print(f"  Step 1: User sent message to conversation {convo_id}")
        
        # Step 2: Admin sees conversation in list
        convos_res = requests.get(
            f"{BASE_URL}/api/chat/conversations",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert convos_res.status_code == 200
        convos = convos_res.json()
        matching = [c for c in convos if c["conversation_id"] == convo_id]
        assert len(matching) > 0, "Conversation should appear in admin list"
        print(f"  Step 2: Admin sees conversation in inbox")
        
        # Step 3: Admin gets messages
        msgs_res = requests.get(
            f"{BASE_URL}/api/chat/messages/{convo_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert msgs_res.status_code == 200
        msgs = msgs_res.json()
        user_msgs = [m for m in msgs if m["sender"] == "user" and user_msg in m["message"]]
        assert len(user_msgs) > 0, "User message should be visible to admin"
        print(f"  Step 3: Admin sees user message")
        
        # Step 4: Admin replies
        reply_res = requests.post(
            f"{BASE_URL}/api/chat/admin/reply/{convo_id}",
            headers={"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"},
            json={"message": admin_reply}
        )
        assert reply_res.status_code == 200
        print(f"  Step 4: Admin sent reply")
        
        # Step 5: User sees admin reply
        user_convo_res = requests.get(
            f"{BASE_URL}/api/chat/my-conversation",
            headers={"Authorization": f"Bearer {test_user_token}"}
        )
        assert user_convo_res.status_code == 200
        user_convo = user_convo_res.json()
        admin_msgs = [m for m in user_convo["messages"] if m["sender"] == "admin" and admin_reply in m["message"]]
        assert len(admin_msgs) > 0, "Admin reply should be visible to user"
        print(f"  Step 5: User sees admin reply")
        
        print(f"✓ Full chat flow completed successfully")


# Fixtures
@pytest.fixture(scope="module")
def admin_token():
    """Get admin authentication token"""
    response = requests.post(
        f"{BASE_URL}/api/auth/login",
        json={"email": "admin@sponsorme.com", "password": "admin123"}
    )
    if response.status_code != 200:
        pytest.skip(f"Admin login failed: {response.text}")
    return response.json()["token"]


@pytest.fixture(scope="module")
def test_user_token():
    """Create a test influencer user and get token"""
    unique_id = uuid.uuid4().hex[:8]
    email = f"TEST_support_user_{unique_id}@test.com"
    password = "testpass123"
    
    # Register
    reg_res = requests.post(
        f"{BASE_URL}/api/auth/register",
        json={
            "email": email,
            "password": password,
            "name": f"Test Support User {unique_id}",
            "role": "influencer"
        }
    )
    if reg_res.status_code not in [200, 201]:
        pytest.skip(f"User registration failed: {reg_res.text}")
    
    # Login
    login_res = requests.post(
        f"{BASE_URL}/api/auth/login",
        json={"email": email, "password": password}
    )
    if login_res.status_code != 200:
        pytest.skip(f"User login failed: {login_res.text}")
    
    return login_res.json()["token"]
