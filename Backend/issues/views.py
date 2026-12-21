import logging

from django.db import transaction
from rest_framework.pagination import PageNumberPagination
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from users.permissions import IsAdminRole, IsTechnicianRole,IsRegularUserRole

from .models import Issue, IssueActivity, IssueComment, Notification
from .serializers import (
    IssueActivitySerializer,
    IssueAssignmentSerializer,
    IssueCommentSerializer,
    IssueSerializer,
    IssueStatusUpdateSerializer,
    NotificationSerializer,
)

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from users.models import UserProfile

logger = logging.getLogger(__name__)
User = get_user_model()

class IssuePagination(PageNumberPagination):
    """Configure pagination for issue listing APIs."""

    page_size = 5
    page_size_query_param = 'page_size'
    max_page_size = 50

def filter_issues(queryset, request):
    """Apply search and filters to an issue queryset."""

    issue_status = request.query_params.get('status')
    priority = request.query_params.get('priority')
    category = request.query_params.get('category')
    search = request.query_params.get('search')

    if issue_status:
        queryset = queryset.filter(status=issue_status.upper())

    if priority:
        queryset = queryset.filter(priority=priority.upper())

    if category:
        queryset = queryset.filter(category__icontains=category)

    if search:
        queryset = queryset.filter(
            Q(title__icontains=search)
            | Q(description__icontains=search)
            | Q(category__icontains=search)
            | Q(location__icontains=search)
        )

    return queryset

def record_activity(issue, actor, action, description):
    """Create an activity history entry for an issue."""
    return IssueActivity.objects.create(
        issue=issue,
        actor=actor,
        action=action,
        description=description,
    )


def get_admin_recipients():
    """Return active administrator and superuser accounts."""
    return list(
        User.objects.filter(
            Q(profile__role=UserProfile.Role.ADMIN)
            | Q(is_superuser=True, is_active=True)
        ).distinct()
    )


def create_notifications(recipients, *, actor, issue, message, notification_type):
    """Safely create unique notifications for recipients, excluding the actor."""
    actor_id = getattr(actor, 'id', None)
    unique_recipients = []
    seen_ids = set()

    for recipient in recipients:
        if recipient is None or recipient.id is None:
            continue
        if actor_id is not None and recipient.id == actor_id:
            continue
        if recipient.id in seen_ids:
            continue
        seen_ids.add(recipient.id)
        unique_recipients.append(recipient)

    if not unique_recipients:
        return

    try:
        with transaction.atomic():
            Notification.objects.bulk_create(
                [
                    Notification(
                        recipient=recipient,
                        issue=issue,
                        message=message,
                        notification_type=notification_type,
                    )
                    for recipient in unique_recipients
                ]
            )
    except Exception:
        logger.exception(
            'Failed to create %s notifications for issue %s.',
            notification_type,
            getattr(issue, 'id', None),
        )


class IssueListCreateView(APIView):
    """Authenticated endpoint for listing and creating user-reported issues."""

    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        """Return the authenticated user's issues with search and filters."""

        issues = Issue.objects.filter(
            reported_by=request.user
        ).select_related(
            'reported_by',
            'assigned_to',
        )

        issues = filter_issues(issues, request)

        paginator = IssuePagination()
        page = paginator.paginate_queryset(issues, request, view=self)

        serializer = IssueSerializer(page, many=True)

        return paginator.get_paginated_response(serializer.data)

    def post(self, request, *args, **kwargs):
        serializer = IssueSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            issue = serializer.save(reported_by=request.user)

            record_activity(
                issue,
                request.user,
                IssueActivity.Action.CREATED,
                f"Issue '{issue.title}' was reported.",
            )

        create_notifications(
            get_admin_recipients(),
            actor=request.user,
            issue=issue,
            message=f"New issue #{issue.id} '{issue.title}' was reported by {request.user.username}.",
            notification_type=Notification.NotificationType.NEW_ISSUE,
        )

        return Response(
            {
                'message': 'Issue reported successfully.',
                'issue': IssueSerializer(issue).data,
            },
            status=status.HTTP_201_CREATED,
        )



class IssueAssignmentView(APIView):
    """Administrator-only endpoint for assigning issues to technicians."""

    permission_classes = [IsAdminRole]

    def patch(self, request, issue_id, *args, **kwargs):
        try:
            issue = Issue.objects.get(pk=issue_id)
        except Issue.DoesNotExist:
            return Response(
                {'error': 'Issue not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        # Prevent reassignment of resolved issues
        if issue.status == Issue.Status.RESOLVED:
            return Response(
                {
                    'error': 'Resolved issues cannot be assigned or reassigned.'
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = IssueAssignmentSerializer(issue, data=request.data)

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            updated_issue = serializer.save(
                status=Issue.Status.ASSIGNED
            )

            record_activity(
                updated_issue,
                request.user,
                IssueActivity.Action.ASSIGNED,
                f"Issue assigned to {updated_issue.assigned_to.username}.",
            )

        create_notifications(
            [updated_issue.assigned_to, updated_issue.reported_by],
            actor=request.user,
            issue=updated_issue,
            message=(
                f"Issue #{updated_issue.id} '{updated_issue.title}' has been assigned to "
                f"{updated_issue.assigned_to.username}."
            ),
            notification_type=Notification.NotificationType.ISSUE_ASSIGNED,
        )

        return Response(
            {
                'message': 'Issue assigned successfully.',
                'issue': IssueSerializer(updated_issue).data,
            },
            status=status.HTTP_200_OK,
        )



class IssueStatusUpdateView(APIView):
    """Technician-only endpoint for updating assigned issue status."""

    permission_classes = [IsTechnicianRole]

    def patch(self, request, issue_id, *args, **kwargs):
        try:
            issue = Issue.objects.get(pk=issue_id)
        except Issue.DoesNotExist:
            return Response(
                {'error': 'Issue not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if issue.assigned_to_id != request.user.id:
            return Response(
                {'error': 'You can only update the status of issues assigned to you.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = IssueStatusUpdateSerializer(issue, data=request.data)

        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        old_status = issue.status

        with transaction.atomic():
            updated_issue = serializer.save()

            record_activity(
                updated_issue,
                request.user,
                IssueActivity.Action.STATUS_UPDATED,
                f"Status changed from {old_status} to {updated_issue.status}.",
            )

        create_notifications(
            [updated_issue.reported_by],
            actor=request.user,
            issue=updated_issue,
            message=(
                f"Status of issue #{updated_issue.id} '{updated_issue.title}' changed from "
                f"{old_status} to {updated_issue.status}."
            ),
            notification_type=Notification.NotificationType.STATUS_UPDATED,
        )

        return Response(
            {
                'message': 'Issue status updated successfully.',
                'issue': IssueSerializer(updated_issue).data,
            },
            status=status.HTTP_200_OK,
        )


class IssueCommentListCreateView(APIView):
    """API endpoint for listing and creating comments on an issue."""

    permission_classes = [IsAuthenticated]

    def get_issue(self, issue_id):
        try:
            return Issue.objects.get(pk=issue_id)
        except Issue.DoesNotExist:
            return None

    def has_issue_access(self, request, issue):
        if issue.reported_by_id == request.user.id:
            return True

        if issue.assigned_to_id == request.user.id:
            return True

        return IsAdminRole().has_permission(request, self)

    def get(self, request, issue_id, *args, **kwargs):
        issue = self.get_issue(issue_id)

        if issue is None:
            return Response(
                {'error': 'Issue not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not self.has_issue_access(request, issue):
            return Response(
                {'error': 'You do not have permission to view these comments.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        comments = (
            IssueComment.objects
            .filter(issue=issue)
            .select_related('author')
        )

        serializer = IssueCommentSerializer(comments, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, issue_id, *args, **kwargs):
        issue = self.get_issue(issue_id)

        if issue is None:
            return Response(
                {'error': 'Issue not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not self.has_issue_access(request, issue):
            return Response(
                {'error': 'You do not have permission to comment on this issue.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = IssueCommentSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            comment = serializer.save(
                issue=issue,
                author=request.user,
            )

            record_activity(
                issue,
                request.user,
                IssueActivity.Action.COMMENT_ADDED,
                f"{request.user.username} added a comment.",
            )

        if IsAdminRole().has_permission(request, self):
            comment_recipients = [issue.reported_by, issue.assigned_to]
        elif (
            issue.reported_by_id == request.user.id
            and issue.assigned_to_id != request.user.id
        ):
            comment_recipients = [issue.assigned_to] + get_admin_recipients()
        else:
            comment_recipients = [issue.reported_by] + get_admin_recipients()

        create_notifications(
            comment_recipients,
            actor=request.user,
            issue=issue,
            message=(
                f"{request.user.username} commented on issue #{issue.id} '{issue.title}'."
            ),
            notification_type=Notification.NotificationType.NEW_COMMENT,
        )

        return Response(
            {
                'message': 'Comment added successfully.',
                'comment': IssueCommentSerializer(comment).data,
            },
            status=status.HTTP_201_CREATED,
        )


class IssueActivityListView(APIView):
    """API endpoint for retrieving an issue's activity history."""

    permission_classes = [IsAuthenticated]

    def get(self, request, issue_id, *args, **kwargs):
        try:
            issue = Issue.objects.get(pk=issue_id)
        except Issue.DoesNotExist:
            return Response(
                {'error': 'Issue not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        has_access = (
            issue.reported_by_id == request.user.id
            or issue.assigned_to_id == request.user.id
            or IsAdminRole().has_permission(request, self)
        )

        if not has_access:
            return Response(
                {'error': 'You do not have permission to view this history.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        activities = (
            IssueActivity.objects
            .filter(issue=issue)
            .select_related('actor')
        )

        serializer = IssueActivitySerializer(activities, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)


class AdminDashboardView(APIView):
    """Provide statistics and recent issues for administrators."""

    permission_classes = [IsAdminRole]

    def get(self, request, *args, **kwargs):
        total_users = UserProfile.objects.filter(
            role=UserProfile.Role.USER
        ).count()

        total_technicians = UserProfile.objects.filter(
            role=UserProfile.Role.TECHNICIAN
        ).count()

        status_counts = dict(
            Issue.objects.values_list('status')
            .annotate(total=Count('id'))
            .values_list('status', 'total')
        )

        priority_counts = dict(
            Issue.objects.values_list('priority')
            .annotate(total=Count('id'))
            .values_list('priority', 'total')
        )

        recent_issues = Issue.objects.select_related(
            'reported_by',
            'assigned_to',
        ).all()[:5]

        return Response(
            {
                'total_users': total_users,
                'total_technicians': total_technicians,
                'total_issues': Issue.objects.count(),
                'status_summary': status_counts,
                'priority_summary': priority_counts,
                'recent_issues': IssueSerializer(
                    recent_issues,
                    many=True,
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class TechnicianDashboardView(APIView):
    """Provide issue statistics for the logged-in technician."""

    permission_classes = [IsTechnicianRole]

    def get(self, request, *args, **kwargs):
        issues = Issue.objects.filter(assigned_to=request.user)

        summary = issues.aggregate(
            total=Count('id'),
            assigned=Count(
                'id',
                filter=Q(status=Issue.Status.ASSIGNED),
            ),
            in_progress=Count(
                'id',
                filter=Q(status=Issue.Status.IN_PROGRESS),
            ),
            resolved=Count(
                'id',
                filter=Q(status=Issue.Status.RESOLVED),
            ),
        )

        recent_issues = issues.select_related(
            'reported_by',
        )[:5]

        return Response(
            {
                'summary': summary,
                'recent_issues': IssueSerializer(
                    recent_issues,
                    many=True,
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class UserDashboardView(APIView):
    """Provide issue statistics for the logged-in regular user."""

    permission_classes = [IsRegularUserRole]

    def get(self, request, *args, **kwargs):
        issues = Issue.objects.filter(reported_by=request.user)

        summary = issues.aggregate(
            total=Count('id'),
            open=Count(
                'id',
                filter=Q(status=Issue.Status.OPEN),
            ),
            assigned=Count(
                'id',
                filter=Q(status=Issue.Status.ASSIGNED),
            ),
            in_progress=Count(
                'id',
                filter=Q(status=Issue.Status.IN_PROGRESS),
            ),
            resolved=Count(
                'id',
                filter=Q(status=Issue.Status.RESOLVED),
            ),
        )

        recent_issues = issues[:5]

        return Response(
            {
                'summary': summary,
                'recent_issues': IssueSerializer(
                    recent_issues,
                    many=True,
                ).data,
            },
            status=status.HTTP_200_OK,
        )

class AdminIssueListView(APIView):
    """Allow administrators to view and filter all reported issues."""

    permission_classes = [IsAdminRole]

    def get(self, request, *args, **kwargs):

        issues = Issue.objects.select_related(
            'reported_by',
            'assigned_to',
        ).all()

        issues = filter_issues(issues, request)

        paginator = IssuePagination()
        page = paginator.paginate_queryset(issues, request, view=self)

        serializer = IssueSerializer(page, many=True)

        return paginator.get_paginated_response(serializer.data)


class IssueDetailView(APIView):
    """Retrieve details of an issue accessible to the authenticated user."""

    permission_classes = [IsAuthenticated]

    def get(self, request, issue_id, *args, **kwargs):
        try:
            issue = Issue.objects.select_related(
                'reported_by',
                'assigned_to',
            ).get(pk=issue_id)

        except Issue.DoesNotExist:
            return Response(
                {'error': 'Issue not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        has_access = (
            issue.reported_by_id == request.user.id
            or issue.assigned_to_id == request.user.id
            or IsAdminRole().has_permission(request, self)
        )

        if not has_access:
            return Response(
                {'error': 'You do not have permission to view this issue.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = IssueSerializer(issue)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )


class TechnicianAssignedIssueListView(APIView):
    """Allow technicians to view, search, and filter issues assigned to them."""

    permission_classes = [IsTechnicianRole]

    def get(self, request, *args, **kwargs):
        """Return paginated issues assigned to the authenticated technician."""
        issues = Issue.objects.filter(
            assigned_to=request.user
        ).select_related(
            'reported_by',
            'assigned_to',
        )

        issues = filter_issues(issues, request)

        paginator = IssuePagination()
        page = paginator.paginate_queryset(issues, request, view=self)

        serializer = IssueSerializer(page, many=True)

        return paginator.get_paginated_response(serializer.data)


class NotificationPagination(PageNumberPagination):
    """Configure pagination for notification listing APIs."""

    page_size = 5
    page_size_query_param = 'page_size'
    max_page_size = 50


class NotificationListView(APIView):
    """Return paginated notifications and unread count for the authenticated user."""

    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        notifications = Notification.objects.filter(
            recipient=request.user
        ).select_related('issue')

        unread_count = notifications.filter(is_read=False).count()

        paginator = NotificationPagination()
        page = paginator.paginate_queryset(notifications, request, view=self)
        serializer = NotificationSerializer(page, many=True)

        paginated_response = paginator.get_paginated_response(serializer.data)
        paginated_response.data['unread_count'] = unread_count
        return paginated_response


class NotificationMarkReadView(APIView):
    """Mark a specific notification belonging to the authenticated user as read."""

    permission_classes = [IsAuthenticated]

    def patch(self, request, notification_id, *args, **kwargs):
        try:
            notification = Notification.objects.get(pk=notification_id)
        except Notification.DoesNotExist:
            return Response(
                {'error': 'Notification not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if notification.recipient_id != request.user.id:
            return Response(
                {'error': 'You do not have permission to update this notification.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not notification.is_read:
            notification.is_read = True
            notification.save(update_fields=['is_read'])

        return Response(
            {
                'message': 'Notification marked as read.',
                'notification': NotificationSerializer(notification).data,
            },
            status=status.HTTP_200_OK,
        )


class NotificationMarkAllReadView(APIView):
    """Mark all notifications belonging to the authenticated user as read."""

    permission_classes = [IsAuthenticated]

    def patch(self, request, *args, **kwargs):
        updated_count = Notification.objects.filter(
            recipient=request.user,
            is_read=False,
        ).update(is_read=True)

        return Response(
            {
                'message': 'All notifications marked as read.',
                'updated_count': updated_count,
            },
            status=status.HTTP_200_OK,
        )
