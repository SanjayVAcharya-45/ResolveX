
from django.urls import path

from .views import (
    AdminDashboardView,
    IssueActivityListView,
    IssueAssignmentView,
    IssueCommentListCreateView,
    IssueListCreateView,
    IssueStatusUpdateView,
    TechnicianDashboardView,
    UserDashboardView,
    AdminIssueListView,
    IssueDetailView,
    TechnicianAssignedIssueListView,
)

urlpatterns = [
    # Issue APIs
    path('', IssueListCreateView.as_view(), name='issue-list-create'),
    path(
        '<int:issue_id>/assign/',
        IssueAssignmentView.as_view(),
        name='issue-assignment',
    ),
    path(
        '<int:issue_id>/status/',
        IssueStatusUpdateView.as_view(),
        name='issue-status-update',
    ),

    # Comment and activity APIs
    path(
        '<int:issue_id>/comments/',
        IssueCommentListCreateView.as_view(),
        name='issue-comment-list-create',
    ),
    path(
        '<int:issue_id>/activities/',
        IssueActivityListView.as_view(),
        name='issue-activity-list',
    ),

    # Dashboard APIs
    path(
        'dashboard/admin/',
        AdminDashboardView.as_view(),
        name='admin-dashboard',
    ),
    path(
        'dashboard/technician/',
        TechnicianDashboardView.as_view(),
        name='technician-dashboard',
    ),
    path(
        'dashboard/user/',
        UserDashboardView.as_view(),
        name='user-dashboard',
    ),
    path(
        'admin/all/',
        AdminIssueListView.as_view(),
        name='admin-issue-list',
    ),
    path(
        'technician/assigned/',
        TechnicianAssignedIssueListView.as_view(),
        name='technician-assigned-issues',
    ),
    path(
        '<int:issue_id>/',
        IssueDetailView.as_view(),
        name='issue-detail',
    ),
]
