
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import UserProfile

User = get_user_model()


class UserAPITests(APITestCase):

    def setUp(self):
        self.admin = User.objects.create_superuser(
            username='test_admin',
            email='admin@test.com',
            password='Admin@12345',
        )

        UserProfile.objects.create(
            user=self.admin,
            role=UserProfile.Role.ADMIN,
        )

        self.regular_user = User.objects.create_user(
            username='test_user',
            email='user@test.com',
            password='User@12345',
        )

        UserProfile.objects.create(
            user=self.regular_user,
            role=UserProfile.Role.USER,
        )

        self.technician = User.objects.create_user(
            username='test_technician',
            email='technician@test.com',
            password='Tech@12345',
        )

        UserProfile.objects.create(
            user=self.technician,
            role=UserProfile.Role.TECHNICIAN,
            department='IT Support',
        )

    def test_user_registration(self):
        response = self.client.post(
            '/api/users/register/',
            {
                'username': 'qa_member_2026',
                'email': 'newuser@test.com',
                'password': 'Violet!Train#8392',
                'confirm_password': 'Violet!Train#8392',
                'phone': '9876543210',
                'department': 'Computer Science',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            User.objects.filter(username='qa_member_2026').exists()
        )

    def test_user_login(self):
        response = self.client.post(
            '/api/users/login/',
            {
                'username': 'test_user',
                'password': 'User@12345',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)

    def test_admin_can_list_technicians(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.get('/api/users/technicians/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

    def test_regular_user_cannot_list_technicians(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.get('/api/users/technicians/')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_create_technician(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            '/api/users/technicians/',
            {
                'username': 'field_agent_2026',
                'email': 'newtech@test.com',
                'password': 'Q7!MangoRiver#482',
                'confirm_password': 'Q7!MangoRiver#482',
                'phone': '9876543210',
                'department': 'IT Support',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        new_technician = User.objects.get(
            username='field_agent_2026'
        )

        self.assertEqual(
            new_technician.profile.role,
            UserProfile.Role.TECHNICIAN,
        )

    def test_user_can_retrieve_own_profile(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.get('/api/users/profile/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['username'], 'test_user')

    def test_user_can_update_own_profile(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.patch(
            '/api/users/profile/',
            {
                'phone': '9876543210',
                'department': 'Computer Science',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.regular_user.profile.refresh_from_db()

        self.assertEqual(
            self.regular_user.profile.department,
            'Computer Science',
        )

    def test_admin_can_retrieve_all_users_with_profile_fields_and_no_password(self):
        self.regular_user.profile.phone = '9876543210'
        self.regular_user.profile.department = 'Engineering'
        self.regular_user.profile.save()

        self.client.force_authenticate(user=self.admin)

        response = self.client.get('/api/users/admin/all/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 3)
        self.assertIn('next', response.data)
        self.assertIn('previous', response.data)
        self.assertEqual(len(response.data['results']), 3)

        by_username = {item['username']: item for item in response.data['results']}
        regular_data = by_username['test_user']
        self.assertEqual(regular_data['id'], self.regular_user.id)
        self.assertEqual(regular_data['email'], 'user@test.com')
        self.assertEqual(regular_data['role'], UserProfile.Role.USER)
        self.assertEqual(regular_data['phone'], '9876543210')
        self.assertEqual(regular_data['department'], 'Engineering')
        self.assertIn('date_joined', regular_data)

        for item in response.data['results']:
            self.assertNotIn('password', item)

    def test_regular_user_cannot_access_admin_user_list(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.get('/api/users/admin/all/')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_technician_cannot_access_admin_user_list(self):
        self.client.force_authenticate(user=self.technician)

        response = self.client.get('/api/users/admin/all/')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_unauthenticated_cannot_access_admin_user_list(self):
        response = self.client.get('/api/users/admin/all/')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_admin_user_list_search_by_username_and_email(self):
        self.client.force_authenticate(user=self.admin)

        res_username = self.client.get('/api/users/admin/all/?search=test_tech')
        self.assertEqual(res_username.status_code, status.HTTP_200_OK)
        self.assertEqual(res_username.data['count'], 1)
        self.assertEqual(res_username.data['results'][0]['username'], 'test_technician')

        res_email = self.client.get('/api/users/admin/all/?search=user@test.com')
        self.assertEqual(res_email.status_code, status.HTTP_200_OK)
        self.assertEqual(res_email.data['count'], 1)
        self.assertEqual(res_email.data['results'][0]['username'], 'test_user')

    def test_admin_user_list_department_filter(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.get('/api/users/admin/all/?department=IT%20Support')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['username'], 'test_technician')
        self.assertEqual(response.data['results'][0]['department'], 'IT Support')

    def test_admin_user_list_pagination(self):
        for idx in range(5):
            extra_user = User.objects.create_user(
                username=f'paged_user_{idx}',
                email=f'paged{idx}@test.com',
                password='User@12345',
            )
            UserProfile.objects.create(
                user=extra_user,
                role=UserProfile.Role.USER,
                department='Operations',
            )

        self.client.force_authenticate(user=self.admin)

        page1 = self.client.get('/api/users/admin/all/?page=1&page_size=3')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 8)
        self.assertIsNotNone(page1.data['next'])
        self.assertIsNone(page1.data['previous'])
        self.assertEqual(len(page1.data['results']), 3)

        page3 = self.client.get('/api/users/admin/all/?page=3&page_size=3')
        self.assertEqual(page3.status_code, status.HTTP_200_OK)
        self.assertEqual(page3.data['count'], 8)
        self.assertIsNone(page3.data['next'])
        self.assertIsNotNone(page3.data['previous'])
        self.assertEqual(len(page3.data['results']), 2)
