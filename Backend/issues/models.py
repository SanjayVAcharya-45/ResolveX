from django.conf import settings
from django.db import models


class Issue(models.Model):
    """Represents a reported issue and its resolution lifecycle."""

    class Status(models.TextChoices):
        OPEN = 'OPEN', 'Open'
        ASSIGNED = 'ASSIGNED', 'Assigned'
        IN_PROGRESS = 'IN_PROGRESS', 'In Progress'
        RESOLVED = 'RESOLVED', 'Resolved'

    class Priority(models.TextChoices):
        LOW = 'LOW', 'Low'
        MEDIUM = 'MEDIUM', 'Medium'
        HIGH = 'HIGH', 'High'
        CRITICAL = 'CRITICAL', 'Critical'

    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(max_length=100)
    location = models.CharField(max_length=200)
    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.MEDIUM,
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN,
    )
    reported_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reported_issues',
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_issues',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Issue'
        verbose_name_plural = 'Issues'
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'{self.title} [{self.get_status_display()}]'


class IssueComment(models.Model):
    """Represents a comment posted on an issue by a user, technician, or admin."""

    issue = models.ForeignKey(
        Issue,
        on_delete=models.CASCADE,
        related_name='comments',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='issue_comments',
    )
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Issue Comment'
        verbose_name_plural = 'Issue Comments'
        ordering = ['created_at']

    def __str__(self) -> str:
        return f'Comment by {self.author.get_username()} on {self.issue.title}'


class IssueActivity(models.Model):
    """Stores the history of actions performed on an issue."""

    class Action(models.TextChoices):
        CREATED = 'CREATED', 'Created'
        ASSIGNED = 'ASSIGNED', 'Assigned'
        STATUS_UPDATED = 'STATUS_UPDATED', 'Status Updated'
        COMMENT_ADDED = 'COMMENT_ADDED', 'Comment Added'

    issue = models.ForeignKey(
        Issue,
        on_delete=models.CASCADE,
        related_name='activities',
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='issue_activities',
    )
    action = models.CharField(
        max_length=30,
        choices=Action.choices,
    )
    description = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Issue Activity'
        verbose_name_plural = 'Issue Activities'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.action} - {self.issue.title}'


class Notification(models.Model):
    """Stores in-app notifications delivered to a specific user."""

    class NotificationType(models.TextChoices):
        NEW_ISSUE = 'NEW_ISSUE', 'New Issue'
        ISSUE_ASSIGNED = 'ISSUE_ASSIGNED', 'Issue Assigned'
        STATUS_UPDATED = 'STATUS_UPDATED', 'Status Updated'
        NEW_COMMENT = 'NEW_COMMENT', 'New Comment'

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    issue = models.ForeignKey(
        Issue,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications',
    )
    message = models.TextField()
    notification_type = models.CharField(
        max_length=30,
        choices=NotificationType.choices,
    )
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Notification'
        verbose_name_plural = 'Notifications'
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(
                fields=['recipient', 'is_read', '-created_at'],
                name='notif_recip_read_created_idx',
            ),
            models.Index(
                fields=['recipient', '-created_at'],
                name='notif_recip_created_idx',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.notification_type} for {self.recipient.get_username()}'

