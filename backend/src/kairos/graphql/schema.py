import strawberry
from strawberry.extensions import SchemaExtension
from kairos.models.people.user import UserRole
from .queries import Query
from .mutations import Mutation


class RBACExtension(SchemaExtension):
    """Enforce admin permissions for non-self-service GraphQL mutations."""

    SELF_SERVICE_MUTATIONS = {"savePreferences", "enrollIrregularSubject"}

    def resolve(self, _next, root, info, *args, **kwargs):
        if (
            info.parent_type.name == "Mutation"
            and info.field_name not in self.SELF_SERVICE_MUTATIONS
        ):
            ctx = info.context
            current_user = getattr(ctx, "current_user", None)
            if current_user is None or current_user.role != UserRole.ADMIN:
                raise PermissionError(
                    "Administrator privileges required for this mutation."
                )
        return _next(root, info, *args, **kwargs)


schema = strawberry.Schema(query=Query, mutation=Mutation, extensions=[RBACExtension])
