from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from users.views import (
    AdminUserListView,
    CurrentUserProfileView,
    TechnicianDetailView,
    TechnicianListCreateView,
    UserRegistrationView,
)

urlpatterns = [
    path('register/', UserRegistrationView.as_view(), name='user-register'),
    path('login/', TokenObtainPairView.as_view(), name='token-obtain-pair'),
    path('refresh/', TokenRefreshView.as_view(), name='token-refresh'),

    path(
        'technicians/',
        TechnicianListCreateView.as_view(),
        name='technician-list-create',
    ),
    path(
        'technicians/<int:technician_id>/',
        TechnicianDetailView.as_view(),
        name='technician-detail',
    ),
    path(
        'profile/',
        CurrentUserProfileView.as_view(),
        name='current-user-profile',
    ),
    path(
        'admin/all/',
        AdminUserListView.as_view(),
        name='admin-user-list',
    ),
]
