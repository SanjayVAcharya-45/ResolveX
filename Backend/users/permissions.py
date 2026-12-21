from rest_framework.permissions import BasePermission

from .models import UserProfile


def _has_role(
    user,
    allowed_roles: tuple[str, ...],
    *,
    allow_superuser: bool = False,
) -> bool:
    """Return True if an authenticated user has an allowed role (or superuser access)."""
    if not user or not user.is_authenticated:
        return False
    if allow_superuser and user.is_superuser:
        return True
    try:
        return user.profile.role in allowed_roles
    except (UserProfile.DoesNotExist, AttributeError):
        return False


class IsAdminRole(BasePermission):
    """Allow access to authenticated superusers or users with the ADMIN role."""

    def has_permission(self, request, view) -> bool:
        return _has_role(
            request.user,
            (UserProfile.Role.ADMIN,),
            allow_superuser=True,
        )


class IsTechnicianRole(BasePermission):
    """Allow access to authenticated users with the TECHNICIAN role."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request.user, (UserProfile.Role.TECHNICIAN,))


class IsRegularUserRole(BasePermission):
    """Allow access to authenticated users with the USER role."""

    def has_permission(self, request, view) -> bool:
        return _has_role(request.user, (UserProfile.Role.USER,))


class IsAdminOrTechnician(BasePermission):
    """Allow access to authenticated superusers, ADMIN users, or TECHNICIAN users."""

    def has_permission(self, request, view) -> bool:
        return _has_role(
            request.user,
            (UserProfile.Role.ADMIN, UserProfile.Role.TECHNICIAN),
            allow_superuser=True,
        )
