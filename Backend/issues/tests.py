
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import UserProfile
from issues.models import Issue, IssueActivity, IssueComment, Notification
from issues.views import create_notifications

User = get_user_model()


class IssueAPITests(APITestCase):

    def setUp(self):
        self.admin = User.objects.create_superuser(
            username='issue_admin',
            email='admin@issue.test',
            password='Admin@12345',
        )
        UserProfile.objects.create(
            user=self.admin,
            role=UserProfile.Role.ADMIN,
        )

        self.regular_user = User.objects.create_user(
            username='issue_reporter',
            email='reporter@issue.test',
            password='User@12345',
        )
        UserProfile.objects.create(
            user=self.regular_user,
            role=UserProfile.Role.USER,
        )

        self.technician = User.objects.create_user(
            username='issue_technician',
            email='technician@issue.test',
            password='Tech@12345',
        )
        UserProfile.objects.create(
            user=self.technician,
            role=UserProfile.Role.TECHNICIAN,
        )

        self.other_technician = User.objects.create_user(
            username='other_technician',
            email='other@issue.test',
            password='Other@12345',
        )
        UserProfile.objects.create(
            user=self.other_technician,
            role=UserProfile.Role.TECHNICIAN,
        )

        self.issue = Issue.objects.create(
            title='Projector not working',
            description='The projector is not turning on.',
            category='Electrical',
            location='Block A, Room 204',
            priority=Issue.Priority.HIGH,
            reported_by=self.regular_user,
        )

        self.assigned_issue = Issue.objects.create(
            title='Wi-Fi not working',
            description='Wi-Fi is unavailable.',
            category='Network',
            location='Block B, Computer Lab',
            priority=Issue.Priority.MEDIUM,
            status=Issue.Status.ASSIGNED,
            reported_by=self.regular_user,
            assigned_to=self.technician,
        )

    def test_user_can_create_issue(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.post(
            '/api/issues/',
            {
                'title': 'Water leakage',
                'description': 'Water is leaking near the entrance.',
                'category': 'Plumbing',
                'location': 'Block C',
                'priority': 'HIGH',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Issue.objects.filter(title='Water leakage').exists()
        )

    def test_user_can_list_own_issues(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.get('/api/issues/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 2)

    def test_user_can_retrieve_own_issue(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.get(
            f'/api/issues/{self.issue.id}/'
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_unrelated_user_cannot_retrieve_issue(self):
        another_user = User.objects.create_user(
            username='unrelated_user',
            email='unrelated@issue.test',
            password='Unrelated@12345',
        )
        UserProfile.objects.create(
            user=another_user,
            role=UserProfile.Role.USER,
        )

        self.client.force_authenticate(user=another_user)

        response = self.client.get(
            f'/api/issues/{self.issue.id}/'
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_assign_issue(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.patch(
            f'/api/issues/{self.issue.id}/assign/',
            {'assigned_to': self.technician.id},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.issue.refresh_from_db()

        self.assertEqual(self.issue.assigned_to, self.technician)
        self.assertEqual(self.issue.status, Issue.Status.ASSIGNED)

    def test_technician_can_update_assigned_issue_status(self):
        self.client.force_authenticate(user=self.technician)

        response = self.client.patch(
            f'/api/issues/{self.assigned_issue.id}/status/',
            {'status': 'IN_PROGRESS'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.assigned_issue.refresh_from_db()

        self.assertEqual(
            self.assigned_issue.status,
            Issue.Status.IN_PROGRESS,
        )

    def test_other_technician_cannot_update_issue(self):
        self.client.force_authenticate(user=self.other_technician)

        response = self.client.patch(
            f'/api/issues/{self.assigned_issue.id}/status/',
            {'status': 'IN_PROGRESS'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_invalid_status_transition_is_rejected(self):
        self.client.force_authenticate(user=self.technician)

        self.assigned_issue.status = Issue.Status.RESOLVED
        self.assigned_issue.save()

        response = self.client.patch(
            f'/api/issues/{self.assigned_issue.id}/status/',
            {'status': 'IN_PROGRESS'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_user_can_add_issue_comment(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.post(
            f'/api/issues/{self.issue.id}/comments/',
            {'message': 'Please resolve this issue soon.'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            IssueComment.objects.filter(
                issue=self.issue,
                author=self.regular_user,
            ).exists()
        )

    def test_user_can_view_issue_activity(self):
        IssueActivity.objects.create(
            issue=self.issue,
            actor=self.regular_user,
            action=IssueActivity.Action.CREATED,
            description='Issue reported.',
        )

        self.client.force_authenticate(user=self.regular_user)

        response = self.client.get(
            f'/api/issues/{self.issue.id}/activities/'
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data), 1)

    def test_admin_can_view_admin_dashboard(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.get(
            '/api/issues/dashboard/admin/'
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_issues'], 2)
    
    def test_technician_can_view_technician_dashboard(self):
        self.client.force_authenticate(user=self.technician)

        response = self.client.get(
            '/api/issues/dashboard/technician/'
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['summary']['total'], 1)
        self.assertEqual(response.data['summary']['assigned'], 1)

    def test_user_can_view_user_dashboard(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.get(
            '/api/issues/dashboard/user/'
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['summary']['total'], 2)
        self.assertEqual(response.data['summary']['open'], 1)
        self.assertEqual(response.data['summary']['assigned'], 1)

    def test_regular_user_cannot_access_admin_issue_list(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.get('/api/issues/admin/all/')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_list_all_issues(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.get('/api/issues/admin/all/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 2)

    def test_technician_can_retrieve_own_assigned_issues(self):
        Issue.objects.create(
            title='Server room overheating',
            description='Cooling fan failed.',
            category='Facilities',
            location='Server Room',
            priority=Issue.Priority.CRITICAL,
            status=Issue.Status.IN_PROGRESS,
            reported_by=self.regular_user,
            assigned_to=self.other_technician,
        )

        self.client.force_authenticate(user=self.technician)
        response = self.client.get('/api/issues/technician/assigned/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(len(response.data['results']), 1)
        self.assertEqual(response.data['results'][0]['id'], self.assigned_issue.id)
        self.assertEqual(response.data['results'][0]['assigned_to'], self.technician.id)

    def test_technician_cannot_retrieve_other_technician_assigned_issues(self):
        other_issue = Issue.objects.create(
            title='Broken printer',
            description='Paper jam in tray 2.',
            category='Hardware',
            location='Admin Office',
            priority=Issue.Priority.LOW,
            status=Issue.Status.ASSIGNED,
            reported_by=self.regular_user,
            assigned_to=self.other_technician,
        )

        self.client.force_authenticate(user=self.technician)
        response = self.client.get('/api/issues/technician/assigned/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        returned_ids = [item['id'] for item in response.data['results']]
        self.assertNotIn(other_issue.id, returned_ids)
        self.assertNotIn(self.issue.id, returned_ids)

    def test_unauthenticated_user_cannot_access_technician_assigned_issues(self):
        response = self.client.get('/api/issues/technician/assigned/')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_regular_user_cannot_access_technician_assigned_issues(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.get('/api/issues/technician/assigned/')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_cannot_access_technician_assigned_issues(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.get('/api/issues/technician/assigned/')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_technician_assigned_issues_search_and_filters(self):
        in_progress_issue = Issue.objects.create(
            title='Database backup alert',
            description='Nightly MySQL snapshot failed.',
            category='Software',
            location='Data Center',
            priority=Issue.Priority.CRITICAL,
            status=Issue.Status.IN_PROGRESS,
            reported_by=self.regular_user,
            assigned_to=self.technician,
        )
        resolved_issue = Issue.objects.create(
            title='Door badge reader',
            description='Main entrance scanner offline.',
            category='Security',
            location='Lobby',
            priority=Issue.Priority.HIGH,
            status=Issue.Status.RESOLVED,
            reported_by=self.regular_user,
            assigned_to=self.technician,
        )

        self.client.force_authenticate(user=self.technician)

        # Search by title
        res_title = self.client.get('/api/issues/technician/assigned/?search=Database')
        self.assertEqual(res_title.status_code, status.HTTP_200_OK)
        self.assertEqual([i['id'] for i in res_title.data['results']], [in_progress_issue.id])

        # Search by description
        res_desc = self.client.get('/api/issues/technician/assigned/?search=scanner')
        self.assertEqual(res_desc.status_code, status.HTTP_200_OK)
        self.assertEqual([i['id'] for i in res_desc.data['results']], [resolved_issue.id])

        # Filter by status
        res_status = self.client.get('/api/issues/technician/assigned/?status=in_progress')
        self.assertEqual(res_status.status_code, status.HTTP_200_OK)
        self.assertEqual([i['id'] for i in res_status.data['results']], [in_progress_issue.id])

        # Filter by priority
        res_priority = self.client.get('/api/issues/technician/assigned/?priority=CRITICAL')
        self.assertEqual(res_priority.status_code, status.HTTP_200_OK)
        self.assertEqual([i['id'] for i in res_priority.data['results']], [in_progress_issue.id])

        # Filter by category
        res_category = self.client.get('/api/issues/technician/assigned/?category=Security')
        self.assertEqual(res_category.status_code, status.HTTP_200_OK)
        self.assertEqual([i['id'] for i in res_category.data['results']], [resolved_issue.id])

    def test_technician_assigned_issues_pagination(self):
        for idx in range(6):
            Issue.objects.create(
                title=f'Assigned Task {idx}',
                description=f'Details for task {idx}',
                category='IT',
                location=f'Room {idx}',
                priority=Issue.Priority.MEDIUM,
                status=Issue.Status.ASSIGNED,
                reported_by=self.regular_user,
                assigned_to=self.technician,
            )

        self.client.force_authenticate(user=self.technician)

        page1 = self.client.get('/api/issues/technician/assigned/?page=1&page_size=3')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 7)
        self.assertIsNotNone(page1.data['next'])
        self.assertIsNone(page1.data['previous'])
        self.assertEqual(len(page1.data['results']), 3)

        page3 = self.client.get('/api/issues/technician/assigned/?page=3&page_size=3')
        self.assertEqual(page3.status_code, status.HTTP_200_OK)
        self.assertEqual(page3.data['count'], 7)
        self.assertIsNone(page3.data['next'])
        self.assertIsNotNone(page3.data['previous'])
        self.assertEqual(len(page3.data['results']), 1)

    def test_technician_empty_assigned_issues_returns_empty_paginated_response(self):
        self.client.force_authenticate(user=self.other_technician)

        response = self.client.get('/api/issues/technician/assigned/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data,
            {
                'count': 0,
                'next': None,
                'previous': None,
                'results': [],
            },
        )


class NotificationAPITests(APITestCase):

    def setUp(self):
        self.admin = User.objects.create_superuser(
            username='notif_admin',
            email='admin@notif.test',
            password='Admin@12345',
        )
        UserProfile.objects.create(
            user=self.admin,
            role=UserProfile.Role.ADMIN,
        )

        self.regular_user = User.objects.create_user(
            username='notif_user',
            email='user@notif.test',
            password='User@12345',
        )
        UserProfile.objects.create(
            user=self.regular_user,
            role=UserProfile.Role.USER,
        )

        self.other_user = User.objects.create_user(
            username='notif_other_user',
            email='otheruser@notif.test',
            password='OtherUser@12345',
        )
        UserProfile.objects.create(
            user=self.other_user,
            role=UserProfile.Role.USER,
        )

        self.technician = User.objects.create_user(
            username='notif_tech',
            email='tech@notif.test',
            password='Tech@12345',
        )
        UserProfile.objects.create(
            user=self.technician,
            role=UserProfile.Role.TECHNICIAN,
        )

        self.open_issue = Issue.objects.create(
            title='AC failure',
            description='Conference room AC not cooling.',
            category='Air Conditioning',
            location='Block A',
            priority=Issue.Priority.HIGH,
            reported_by=self.regular_user,
        )

        self.assigned_issue = Issue.objects.create(
            title='Router offline',
            description='No internet on floor 2.',
            category='Network / Wi-Fi',
            location='Floor 2',
            priority=Issue.Priority.CRITICAL,
            status=Issue.Status.ASSIGNED,
            reported_by=self.regular_user,
            assigned_to=self.technician,
        )

    def test_admin_receives_notification_when_new_issue_is_reported(self):
        self.client.force_authenticate(user=self.regular_user)

        response = self.client.post(
            '/api/issues/',
            {
                'title': 'Broken chair',
                'description': 'Chair wheel snapped in Lab 1.',
                'category': 'Furniture',
                'location': 'Lab 1',
                'priority': 'LOW',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        admin_notifs = Notification.objects.filter(
            recipient=self.admin,
            notification_type=Notification.NotificationType.NEW_ISSUE,
        )
        self.assertEqual(admin_notifs.count(), 1)
        self.assertEqual(admin_notifs.first().issue_id, response.data['issue']['id'])
        self.assertFalse(
            Notification.objects.filter(recipient=self.regular_user).exists()
        )
        self.assertFalse(
            Notification.objects.filter(recipient=self.technician).exists()
        )

    def test_technician_and_user_receive_notifications_when_issue_is_assigned(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.patch(
            f'/api/issues/{self.open_issue.id}/assign/',
            {'assigned_to': self.technician.id},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        tech_notifs = Notification.objects.filter(
            recipient=self.technician,
            issue=self.open_issue,
            notification_type=Notification.NotificationType.ISSUE_ASSIGNED,
        )
        user_notifs = Notification.objects.filter(
            recipient=self.regular_user,
            issue=self.open_issue,
            notification_type=Notification.NotificationType.ISSUE_ASSIGNED,
        )
        self.assertEqual(tech_notifs.count(), 1)
        self.assertEqual(user_notifs.count(), 1)
        self.assertFalse(
            Notification.objects.filter(recipient=self.admin, issue=self.open_issue).exists()
        )

    def test_user_receives_notification_when_issue_status_changes(self):
        self.client.force_authenticate(user=self.technician)

        response = self.client.patch(
            f'/api/issues/{self.assigned_issue.id}/status/',
            {'status': 'IN_PROGRESS'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user_notifs = Notification.objects.filter(
            recipient=self.regular_user,
            issue=self.assigned_issue,
            notification_type=Notification.NotificationType.STATUS_UPDATED,
        )
        self.assertEqual(user_notifs.count(), 1)
        self.assertFalse(
            Notification.objects.filter(recipient=self.technician).exists()
        )

    def test_relevant_participants_receive_notifications_on_comments_and_actor_excluded(self):
        # 1. USER comments -> notify assigned TECHNICIAN and ADMIN, not USER
        self.client.force_authenticate(user=self.regular_user)
        res_user = self.client.post(
            f'/api/issues/{self.assigned_issue.id}/comments/',
            {'message': 'Please check this urgently.'},
            format='json',
        )
        self.assertEqual(res_user.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.technician,
                notification_type=Notification.NotificationType.NEW_COMMENT,
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.admin,
                notification_type=Notification.NotificationType.NEW_COMMENT,
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(recipient=self.regular_user).count(),
            0,
        )

        Notification.objects.all().delete()

        # 2. TECHNICIAN comments -> notify reporting USER and ADMIN, not TECHNICIAN
        self.client.force_authenticate(user=self.technician)
        res_tech = self.client.post(
            f'/api/issues/{self.assigned_issue.id}/comments/',
            {'message': 'Inspecting switch rack now.'},
            format='json',
        )
        self.assertEqual(res_tech.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.regular_user,
                notification_type=Notification.NotificationType.NEW_COMMENT,
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.admin,
                notification_type=Notification.NotificationType.NEW_COMMENT,
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(recipient=self.technician).count(),
            0,
        )

        Notification.objects.all().delete()

        # 3. ADMIN comments -> notify reporting USER and assigned TECHNICIAN, not ADMIN
        self.client.force_authenticate(user=self.admin)
        res_admin = self.client.post(
            f'/api/issues/{self.assigned_issue.id}/comments/',
            {'message': 'Escalated to priority queue.'},
            format='json',
        )
        self.assertEqual(res_admin.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.regular_user,
                notification_type=Notification.NotificationType.NEW_COMMENT,
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.technician,
                notification_type=Notification.NotificationType.NEW_COMMENT,
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(recipient=self.admin).count(),
            0,
        )

    def test_actor_does_not_receive_own_notification_on_self_reported_issue_by_admin(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            '/api/issues/',
            {
                'title': 'Admin reported issue',
                'description': 'Lobby light flickering.',
                'category': 'Electrical',
                'location': 'Main Lobby',
                'priority': 'MEDIUM',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertFalse(
            Notification.objects.filter(recipient=self.admin).exists()
        )

    def test_duplicate_recipients_do_not_receive_duplicate_notifications(self):
        create_notifications(
            [self.regular_user, self.regular_user, self.technician, None],
            actor=self.technician,
            issue=self.assigned_issue,
            message='Deduplication check.',
            notification_type=Notification.NotificationType.STATUS_UPDATED,
        )

        self.assertEqual(
            Notification.objects.filter(recipient=self.regular_user).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(recipient=self.technician).count(),
            0,
        )

    def test_users_only_see_their_own_notifications_and_unread_count_is_accurate(self):
        n1 = Notification.objects.create(
            recipient=self.regular_user,
            issue=self.open_issue,
            message='Unread 1',
            notification_type=Notification.NotificationType.ISSUE_ASSIGNED,
            is_read=False,
        )
        n2 = Notification.objects.create(
            recipient=self.regular_user,
            issue=self.assigned_issue,
            message='Read 1',
            notification_type=Notification.NotificationType.STATUS_UPDATED,
            is_read=True,
        )
        other_notif = Notification.objects.create(
            recipient=self.other_user,
            issue=self.open_issue,
            message='Other user notification',
            notification_type=Notification.NotificationType.NEW_COMMENT,
            is_read=False,
        )

        self.client.force_authenticate(user=self.regular_user)
        response = self.client.get('/api/notifications/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 2)
        self.assertEqual(response.data['unread_count'], 1)
        returned_ids = [item['id'] for item in response.data['results']]
        self.assertEqual(returned_ids, [n2.id, n1.id])
        self.assertNotIn(other_notif.id, returned_ids)

    def test_user_cannot_mark_another_users_notification_as_read(self):
        other_notif = Notification.objects.create(
            recipient=self.other_user,
            issue=self.open_issue,
            message='Private notification',
            notification_type=Notification.NotificationType.NEW_COMMENT,
        )

        self.client.force_authenticate(user=self.regular_user)
        response = self.client.patch(
            f'/api/notifications/{other_notif.id}/read/'
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        other_notif.refresh_from_db()
        self.assertFalse(other_notif.is_read)

    def test_recipient_can_mark_own_notification_as_read(self):
        notif = Notification.objects.create(
            recipient=self.regular_user,
            issue=self.open_issue,
            message='Assigned to technician',
            notification_type=Notification.NotificationType.ISSUE_ASSIGNED,
        )

        self.client.force_authenticate(user=self.regular_user)
        response = self.client.patch(f'/api/notifications/{notif.id}/read/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        notif.refresh_from_db()
        self.assertTrue(notif.is_read)
        self.assertTrue(response.data['notification']['is_read'])

    def test_mark_all_as_read_affects_only_authenticated_user(self):
        Notification.objects.create(
            recipient=self.regular_user,
            issue=self.open_issue,
            message='User unread 1',
            notification_type=Notification.NotificationType.ISSUE_ASSIGNED,
        )
        Notification.objects.create(
            recipient=self.regular_user,
            issue=self.assigned_issue,
            message='User unread 2',
            notification_type=Notification.NotificationType.STATUS_UPDATED,
        )
        other_notif = Notification.objects.create(
            recipient=self.other_user,
            issue=self.open_issue,
            message='Other unread',
            notification_type=Notification.NotificationType.NEW_COMMENT,
        )

        self.client.force_authenticate(user=self.regular_user)
        response = self.client.patch('/api/notifications/read-all/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['updated_count'], 2)
        self.assertEqual(
            Notification.objects.filter(recipient=self.regular_user, is_read=False).count(),
            0,
        )
        other_notif.refresh_from_db()
        self.assertFalse(other_notif.is_read)

    def test_notification_pagination(self):
        for idx in range(7):
            Notification.objects.create(
                recipient=self.regular_user,
                issue=self.open_issue,
                message=f'Notification {idx}',
                notification_type=Notification.NotificationType.NEW_COMMENT,
                is_read=(idx % 2 == 0),
            )

        self.client.force_authenticate(user=self.regular_user)

        page1 = self.client.get('/api/notifications/?page=1&page_size=3')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 7)
        self.assertEqual(page1.data['unread_count'], 3)
        self.assertIsNotNone(page1.data['next'])
        self.assertIsNone(page1.data['previous'])
        self.assertEqual(len(page1.data['results']), 3)

        page3 = self.client.get('/api/notifications/?page=3&page_size=3')
        self.assertEqual(page3.status_code, status.HTTP_200_OK)
        self.assertEqual(page3.data['count'], 7)
        self.assertEqual(page3.data['unread_count'], 3)
        self.assertIsNone(page3.data['next'])
        self.assertIsNotNone(page3.data['previous'])
        self.assertEqual(len(page3.data['results']), 1)

    def test_unauthenticated_requests_to_notifications_are_rejected(self):
        notif = Notification.objects.create(
            recipient=self.regular_user,
            issue=self.open_issue,
            message='Auth check',
            notification_type=Notification.NotificationType.ISSUE_ASSIGNED,
        )

        self.assertEqual(
            self.client.get('/api/notifications/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.patch(f'/api/notifications/{notif.id}/read/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.patch('/api/notifications/read-all/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
