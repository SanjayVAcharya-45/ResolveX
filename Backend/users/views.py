from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from rest_framework.permissions import IsAuthenticated
from users.models import UserProfile
from users.permissions import IsAdminRole
from issues.models import Issue

from .serializers import (
    AdminUserListSerializer,
    TechnicianCreateSerializer,
    TechnicianSerializer,
    UserProfileSerializer,
    UserRegistrationSerializer,
)


class UserRegistrationView(APIView):
    """Public endpoint for registering a new user and their profile."""

    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        serializer = UserRegistrationSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        user = serializer.save()
        
        return Response(
            {
                'message': 'User registered successfully.',
                'user': {
                    'username': user.username,
                    'email': user.email,
                    'phone': user.profile.phone,
                    'department': user.profile.department,
                    'role': user.profile.role,
                },
            },
            status=status.HTTP_201_CREATED,
        )

User = get_user_model()

class TechnicianListCreateView(APIView):
    """Allow admins to list technicians and create technician accounts."""

    permission_classes = [IsAuthenticated, IsAdminRole]

    def get(self, request, *args, **kwargs):
        technicians = User.objects.filter(
            profile__role=UserProfile.Role.TECHNICIAN
        ).annotate(
            total_issues=Count('assigned_issues', distinct=True),
            currently_assigned_issues=Count(
                'assigned_issues',
                filter=Q(assigned_issues__status=Issue.Status.ASSIGNED),
                distinct=True,
            ),
            in_progress_issues=Count(
                'assigned_issues',
                filter=Q(assigned_issues__status=Issue.Status.IN_PROGRESS),
                distinct=True,
            ),
            resolved_issues=Count(
                'assigned_issues',
                filter=Q(assigned_issues__status=Issue.Status.RESOLVED),
                distinct=True,
            ),
        ).select_related('profile').order_by('username')

        serializer = TechnicianSerializer(technicians, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, *args, **kwargs):
        serializer = TechnicianCreateSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST,
            )

        technician = serializer.save()

        return Response(
            {
                'message': 'Technician account created successfully.',
                'technician': {
                    'id': technician.id,
                    'username': technician.username,
                    'email': technician.email,
                    'role': technician.profile.role,
                    'phone': technician.profile.phone,
                    'department': technician.profile.department,
                },
            },
            status=status.HTTP_201_CREATED,
        )


class TechnicianDetailView(APIView):
    """Allow admins to retrieve an individual technician's details."""

    permission_classes = [IsAuthenticated, IsAdminRole]

    def get(self, request, technician_id, *args, **kwargs):
        technician = User.objects.filter(
            id=technician_id,
            profile__role=UserProfile.Role.TECHNICIAN,
        ).annotate(
            total_issues=Count('assigned_issues', distinct=True),
            currently_assigned_issues=Count(
                'assigned_issues',
                filter=Q(assigned_issues__status=Issue.Status.ASSIGNED),
                distinct=True,
            ),
            in_progress_issues=Count(
                'assigned_issues',
                filter=Q(assigned_issues__status=Issue.Status.IN_PROGRESS),
                distinct=True,
            ),
            resolved_issues=Count(
                'assigned_issues',
                filter=Q(assigned_issues__status=Issue.Status.RESOLVED),
                distinct=True,
            ),
        ).select_related('profile').first()

        if technician is None:
            return Response(
                {'error': 'Technician not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = TechnicianSerializer(technician)

        return Response(serializer.data, status=status.HTTP_200_OK)

class CurrentUserProfileView(APIView):
    """Allow authenticated users to view and update their own profile."""

    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        try:
            profile = request.user.profile
        except UserProfile.DoesNotExist:
            return Response(
                {'error': 'User profile not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = UserProfileSerializer(profile)

        return Response(serializer.data, status=status.HTTP_200_OK)

    def patch(self, request, *args, **kwargs):
        try:
            profile = request.user.profile
        except UserProfile.DoesNotExist:
            return Response(
                {'error': 'User profile not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = UserProfileSerializer(
            profile,
            data=request.data,
            partial=True,
        )

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer.save()

        return Response(
            {
                'message': 'Profile updated successfully.',
                'profile': serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class UserPagination(PageNumberPagination):
    """Configure pagination for user listing APIs."""

    page_size = 5
    page_size_query_param = 'page_size'
    max_page_size = 50


class AdminUserListView(APIView):
    """Allow administrators to view, search, and filter registered users."""

    permission_classes = [IsAuthenticated, IsAdminRole]

    def get(self, request, *args, **kwargs):
        """Return paginated registered users with search and department filtering."""
        users = User.objects.select_related('profile').order_by('-date_joined', '-id')

        search = request.query_params.get('search', '').strip()
        department = request.query_params.get('department', '').strip()

        if search:
            users = users.filter(
                Q(username__icontains=search)
                | Q(email__icontains=search)
            )

        if department:
            users = users.filter(profile__department__icontains=department)

        paginator = UserPagination()
        page = paginator.paginate_queryset(users, request, view=self)

        serializer = AdminUserListSerializer(page, many=True)

        return paginator.get_paginated_response(serializer.data)