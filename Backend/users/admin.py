from django.contrib import admin

from .models import UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    """Admin configuration for UserProfile."""

    list_display = ('username', 'role', 'phone', 'department', 'created_at')
    list_filter = ('role', 'created_at')
    search_fields = ('user__username', 'phone', 'department')
    readonly_fields = ('created_at',)
    list_select_related = ('user',)
    autocomplete_fields = ('user',)
    ordering = ('-created_at',)

    fieldsets = (
        ('Account', {'fields': ('user', 'role')}),
        ('Details', {'fields': ('phone', 'department')}),
        ('Timestamps', {'fields': ('created_at',)}),
    )

    @admin.display(ordering='user__username', description='Username')
    def username(self, obj: UserProfile) -> str:
        return obj.user.get_username()

