from django.contrib import admin

from .models import Issue, IssueActivity, IssueComment, Notification


@admin.register(Issue)
class IssueAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'title',
        'category',
        'priority',
        'status',
        'reported_by',
        'assigned_to',
        'created_at',
    )

    list_filter = (
        'status',
        'priority',
        'category',
        'created_at',
    )

    search_fields = (
        'title',
        'description',
        'category',
        'location',
        'reported_by__username',
        'assigned_to__username',
    )

    readonly_fields = ('created_at', 'updated_at')

    list_select_related = ('reported_by', 'assigned_to')

    autocomplete_fields = ('reported_by', 'assigned_to')

    ordering = ('-created_at',)


@admin.register(IssueComment)
class IssueCommentAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'issue',
        'author',
        'created_at',
    )

    search_fields = (
        'issue__title',
        'author__username',
        'message',
    )

    list_filter = ('created_at',)

    readonly_fields = ('created_at',)

    list_select_related = ('issue', 'author')

    autocomplete_fields = ('issue', 'author')

    ordering = ('-created_at',)


@admin.register(IssueActivity)
class IssueActivityAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'issue',
        'actor',
        'action',
        'created_at',
    )

    list_filter = (
        'action',
        'created_at',
    )

    search_fields = (
        'issue__title',
        'actor__username',
        'description',
    )

    readonly_fields = (
        'issue',
        'actor',
        'action',
        'description',
        'created_at',
    )

    list_select_related = ('issue', 'actor')

    ordering = ('-created_at',)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'recipient',
        'notification_type',
        'issue',
        'is_read',
        'created_at',
    )

    list_filter = (
        'notification_type',
        'is_read',
        'created_at',
    )

    search_fields = (
        'recipient__username',
        'issue__title',
        'message',
    )

    readonly_fields = ('created_at',)

    list_select_related = ('recipient', 'issue')

    autocomplete_fields = ('recipient', 'issue')

    ordering = ('-created_at', '-id')