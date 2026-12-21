from django.conf import settings
from django.db import models


class UserProfile(models.Model):
    """Profile extending Django's built-in User with role and metadata."""

    class Role(models.TextChoices):
        USER = 'USER', 'User'
        TECHNICIAN = 'TECHNICIAN', 'Technician'
        ADMIN = 'ADMIN', 'Admin'

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
    )
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.USER,
    )
    phone = models.CharField(
        max_length=15,
        blank=True,
        default='',
    )
    department = models.CharField(
        max_length=100,
        blank=True,
        default='',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'User Profile'
        verbose_name_plural = 'User Profiles'
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'{self.user.get_username()} ({self.get_role_display()})'

