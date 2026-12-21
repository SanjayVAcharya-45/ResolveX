from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password as django_validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from .models import UserProfile

from django.db.models import Count, Q

User = get_user_model()


class UserRegistrationSerializer(serializers.ModelSerializer):
    """Serializer for public user registration with profile creation."""

    email = serializers.EmailField(required=True)
    password = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
    )
    confirm_password = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
    )
    phone = serializers.CharField(
        source='profile.phone',
        max_length=15,
        required=False,
        allow_blank=True,
        default='',
    )
    department = serializers.CharField(
        source='profile.department',
        max_length=100,
        required=False,
        allow_blank=True,
        default='',
    )

    class Meta:
        model = User
        fields = (
            'username',
            'email',
            'password',
            'confirm_password',
            'phone',
            'department',
        )

    def validate_username(self, value: str) -> str:
        """Strip whitespace and ensure the username is not already taken."""
        username = value.strip()
        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError('This username is already taken.')
        return username

    def validate_email(self, value: str) -> str:
        """Normalize email and ensure it is not already registered."""
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return email

    def validate(self, attrs: dict) -> dict:
        """Ensure passwords match and satisfy Django's password validators."""
        password = attrs.get('password')
        confirm_password = attrs.get('confirm_password')

        if password != confirm_password:
            raise serializers.ValidationError(
                {'confirm_password': 'Passwords do not match.'}
            )

        temp_user = User(
            username=attrs.get('username', ''),
            email=attrs.get('email', ''),
        )
        try:
            django_validate_password(password, user=temp_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})

        return attrs

    def create(self, validated_data: dict):
        """Create the User and associated UserProfile atomically."""
        validated_data.pop('confirm_password', None)
        profile_data = validated_data.pop('profile', {})
        password = validated_data.pop('password')

        with transaction.atomic():
            user = User.objects.create_user(
                username=validated_data['username'],
                email=validated_data['email'],
                password=password,
            )
            UserProfile.objects.create(
                user=user,
                role=UserProfile.Role.USER,
                phone=profile_data.get('phone', ''),
                department=profile_data.get('department', ''),
            )

        return user
class TechnicianSerializer(serializers.ModelSerializer):
    """Serializer for technician details and workload statistics."""

    role = serializers.CharField(source='profile.role', read_only=True)
    phone = serializers.CharField(source='profile.phone', read_only=True)
    department = serializers.CharField(source='profile.department', read_only=True)

    total_issues = serializers.IntegerField(read_only=True)
    currently_assigned_issues = serializers.IntegerField(read_only=True)
    in_progress_issues = serializers.IntegerField(read_only=True)
    resolved_issues = serializers.IntegerField(read_only=True)

    class Meta:
        model = User
        fields = (
            'id',
            'username',
            'email',
            'role',
            'phone',
            'department',
            'total_issues',
            'currently_assigned_issues',
            'in_progress_issues',
            'resolved_issues',
            'date_joined',
        )


class TechnicianCreateSerializer(serializers.ModelSerializer):
    """Serializer for admin-created technician accounts."""

    password = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
    )
    confirm_password = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
    )
    phone = serializers.CharField(
        max_length=15,
        required=False,
        allow_blank=True,
        default='',
    )
    department = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
        default='',
    )

    class Meta:
        model = User
        fields = (
            'username',
            'email',
            'password',
            'confirm_password',
            'phone',
            'department',
        )

    def validate_username(self, value):
        username = value.strip()

        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError(
                'This username is already taken.'
            )

        return username

    def validate_email(self, value):
        email = value.strip().lower()

        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                'A user with this email already exists.'
            )

        return email

    def validate(self, attrs):
        password = attrs.get('password')
        confirm_password = attrs.get('confirm_password')

        if password != confirm_password:
            raise serializers.ValidationError({
                'confirm_password': 'Passwords do not match.'
            })

        temp_user = User(
            username=attrs.get('username', ''),
            email=attrs.get('email', ''),
        )

        try:
            django_validate_password(password, user=temp_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({
                'password': list(exc.messages)
            })

        return attrs

    def create(self, validated_data):
        validated_data.pop('confirm_password')
        password = validated_data.pop('password')

        phone = validated_data.pop('phone', '')
        department = validated_data.pop('department', '')

        with transaction.atomic():
            technician = User.objects.create_user(
                username=validated_data['username'],
                email=validated_data['email'],
                password=password,
            )

            UserProfile.objects.create(
                user=technician,
                role=UserProfile.Role.TECHNICIAN,
                phone=phone,
                department=department,
            )

        return technician

class UserProfileSerializer(serializers.ModelSerializer):
    """Serializer for retrieving and updating the current user's profile."""

    username = serializers.CharField(
        source='user.username',
        read_only=True,
    )
    email = serializers.EmailField(
        source='user.email',
        read_only=True,
    )
    role = serializers.CharField(read_only=True)

    class Meta:
        model = UserProfile
        fields = (
            'id',
            'username',
            'email',
            'role',
            'phone',
            'department',
            'created_at',
        )
        read_only_fields = ('id', 'role', 'created_at')

    def validate_phone(self, value):
        value = value.strip()

        if value and not value.isdigit():
            raise serializers.ValidationError(
                'Phone number must contain digits only.'
            )

        return value


class AdminUserListSerializer(serializers.ModelSerializer):
    """Read-only serializer for listing registered users with profile metadata."""

    role = serializers.SerializerMethodField()
    phone = serializers.SerializerMethodField()
    department = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'username',
            'email',
            'role',
            'phone',
            'department',
            'date_joined',
        )
        read_only_fields = fields

    def _get_profile(self, obj):
        try:
            return obj.profile
        except UserProfile.DoesNotExist:
            return None

    def get_role(self, obj):
        profile = self._get_profile(obj)
        if profile is not None:
            return profile.role
        return UserProfile.Role.ADMIN if obj.is_superuser else None

    def get_phone(self, obj):
        profile = self._get_profile(obj)
        return profile.phone if profile is not None else ''

    def get_department(self, obj):
        profile = self._get_profile(obj)
        return profile.department if profile is not None else ''