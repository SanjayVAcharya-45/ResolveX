from django.contrib.auth import get_user_model
from rest_framework import serializers

from users.models import UserProfile

from .models import Issue, IssueActivity, IssueComment, Notification

User = get_user_model()


class IssueSerializer(serializers.ModelSerializer):
    """Serializer for creating and viewing issues with protected workflow fields."""

    class Meta:
        model = Issue
        fields = (
            'id',
            'title',
            'description',
            'category',
            'location',
            'priority',
            'status',
            'reported_by',
            'assigned_to',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'status',
            'reported_by',
            'assigned_to',
            'created_at',
            'updated_at',
        )

    def validate_title(self, value: str) -> str:
        """Strip surrounding whitespace and reject an empty title."""
        title = value.strip()
        if not title:
            raise serializers.ValidationError('Title cannot be empty.')
        return title


class IssueAssignmentSerializer(serializers.ModelSerializer):
    """Serializer for assigning an issue to a valid technician account."""

    assigned_to = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(profile__role=UserProfile.Role.TECHNICIAN),
        required=True,
        allow_null=False,
    )

    class Meta:
        model = Issue
        fields = ('assigned_to',)

    def validate_assigned_to(self, user):
        """Ensure the selected user has a profile with the TECHNICIAN role."""
        try:
            if user.profile.role != UserProfile.Role.TECHNICIAN:
                raise serializers.ValidationError(
                    'Issues can only be assigned to users with the TECHNICIAN role.'
                )
        except UserProfile.DoesNotExist:
            raise serializers.ValidationError(
                'Selected user does not have a valid technician profile.'
            )
        return user


class IssueStatusUpdateSerializer(serializers.ModelSerializer):
    """Serializer for technician status transitions on an assigned issue."""

    ALLOWED_TRANSITIONS = {
        Issue.Status.ASSIGNED: Issue.Status.IN_PROGRESS,
        Issue.Status.IN_PROGRESS: Issue.Status.RESOLVED,
    }

    class Meta:
        model = Issue
        fields = ('status',)
        extra_kwargs = {
            'status': {'required': True},
        }

    def validate_status(self, value: str) -> str:
        """Ensure the requested status follows an allowed workflow transition."""
        if self.instance is None:
            raise serializers.ValidationError(
                'An existing issue instance is required to update status.'
            )

        current_status = self.instance.status
        expected_next = self.ALLOWED_TRANSITIONS.get(current_status)

        if expected_next != value:
            if expected_next is None:
                raise serializers.ValidationError(
                    f"Status cannot be changed from '{current_status}'."
                )
            raise serializers.ValidationError(
                f"Invalid status transition from '{current_status}' to '{value}'. "
                f"Allowed transition is '{expected_next}'."
            )

        return value


class IssueCommentSerializer(serializers.ModelSerializer):
    """Serializer for creating and viewing comments on an issue."""

    class Meta:
        model = IssueComment
        fields = (
            'id',
            'issue',
            'author',
            'message',
            'created_at',
        )
        read_only_fields = (
            'id',
            'issue',
            'author',
            'created_at',
        )

    def validate_message(self, value: str) -> str:
        """Strip surrounding whitespace and reject an empty message."""
        message = value.strip()
        if not message:
            raise serializers.ValidationError('Message cannot be empty.')
        return message


class IssueActivitySerializer(serializers.ModelSerializer):
    """Serializer for viewing issue activity history."""

    actor_name = serializers.CharField(
        source='actor.username',
        read_only=True,
        default=None,
    )

    class Meta:
        model = IssueActivity
        fields = (
            'id',
            'issue',
            'actor',
            'actor_name',
            'action',
            'description',
            'created_at',
        )
        read_only_fields = fields


class NotificationSerializer(serializers.ModelSerializer):
    """Serializer for retrieving in-app notifications."""

    class Meta:
        model = Notification
        fields = (
            'id',
            'issue',
            'message',
            'notification_type',
            'is_read',
            'created_at',
        )
        read_only_fields = fields
