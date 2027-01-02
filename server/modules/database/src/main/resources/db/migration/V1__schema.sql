CREATE TABLE application_configuration (
    configuration_key VARCHAR(100) PRIMARY KEY,
    configuration_value VARCHAR(1000) NOT NULL
);

INSERT INTO application_configuration (configuration_key, configuration_value)
VALUES ('retention.user', 'P30D'), ('retention.comment', '7');

CREATE TABLE organizations (
    id UUID PRIMARY KEY,
    organization_key VARCHAR(100) NOT NULL,
    -- The limit of 200 counts user-perceived characters, which the application checks.
    name TEXT NOT NULL,
    parent_id UUID REFERENCES organizations(id),
    created_at timestamptz(3) NOT NULL,
    archived_at timestamptz(3),
    CONSTRAINT uk_organizations_key UNIQUE (organization_key),
    CONSTRAINT ck_organizations_parent CHECK (parent_id <> id),
    CONSTRAINT ck_organizations_archive_time CHECK (archived_at IS NULL OR archived_at >= created_at),
    CONSTRAINT ck_organizations_default_active CHECK (
        id <> '00000000-0000-5000-8000-000000000001' OR archived_at IS NULL
    ),
    CONSTRAINT ck_organizations_key CHECK (
        organization_key = lower(btrim(organization_key))
        AND organization_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    ),
    CONSTRAINT ck_organizations_name CHECK (btrim(name) <> '')
);
CREATE INDEX ix_organizations_parent_id ON organizations(parent_id);

CREATE TABLE projects (
    id UUID PRIMARY KEY,
    -- The Organization in which the Project was created. It never changes and only partitions what the Project stores.
    -- Which Organizations own it is in project_organizations.
    organization_id UUID NOT NULL REFERENCES organizations(id),
    project_key VARCHAR(100) NOT NULL,
    -- The limit of 200 counts user-perceived characters, which the application checks.
    name TEXT NOT NULL,
    created_at timestamptz(3) NOT NULL,
    archived_at timestamptz(3),
    CONSTRAINT uk_projects_id_organization_id UNIQUE (id, organization_id),
    CONSTRAINT uk_projects_id_key UNIQUE (id, project_key),
    CONSTRAINT ck_projects_key CHECK (
        project_key = lower(btrim(project_key))
        AND project_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    ),
    CONSTRAINT ck_projects_name CHECK (btrim(name) <> ''),
    CONSTRAINT ck_projects_archive_time CHECK (archived_at IS NULL OR archived_at >= created_at)
);

-- The Organizations that take part in a Project. The key is repeated here, so that the database keeps it unique among
-- the Projects of each Organization.
CREATE TABLE project_organizations (
    project_id UUID NOT NULL,
    organization_id UUID NOT NULL REFERENCES organizations(id),
    participation_role VARCHAR(16) NOT NULL,
    project_key VARCHAR(100) NOT NULL,
    PRIMARY KEY (project_id, organization_id),
    CONSTRAINT fk_project_organizations_project FOREIGN KEY (project_id, project_key)
        REFERENCES projects(id, project_key),
    CONSTRAINT uk_project_organizations_key UNIQUE (organization_id, project_key),
    CONSTRAINT ck_project_organizations_role CHECK (participation_role IN ('OWNER', 'CONTRIBUTOR'))
);

-- Open invitations only. An answered or withdrawn one is removed; the history of the Project keeps what happened.
CREATE TABLE project_invitations (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES projects(id),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    participation_role VARCHAR(16) NOT NULL,
    invited_by_organization_id UUID NOT NULL REFERENCES organizations(id),
    created_at timestamptz(3) NOT NULL,
    CONSTRAINT uk_project_invitations_organization UNIQUE (project_id, organization_id),
    CONSTRAINT ck_project_invitations_role CHECK (participation_role IN ('OWNER', 'CONTRIBUTOR'))
);
CREATE INDEX ix_project_invitations_organization_id ON project_invitations(organization_id);

-- An access scope owns Groups, Roles, Statements and grants. It has the identity of the Organization or Project that it
-- belongs to; the Instance has a fixed one.
CREATE TABLE access_scopes (
    id UUID PRIMARY KEY,
    scope_type VARCHAR(16) NOT NULL,
    organization_id UUID REFERENCES organizations(id),
    project_id UUID,
    CONSTRAINT uk_access_scopes_id_type UNIQUE (id, scope_type),
    CONSTRAINT fk_access_scopes_project FOREIGN KEY (project_id, organization_id)
        REFERENCES projects(id, organization_id),
    CONSTRAINT ck_access_scopes_owner CHECK (
        (scope_type = 'INSTANCE' AND id = '00000000-0000-5000-8000-000000000000'
            AND organization_id IS NULL AND project_id IS NULL)
        OR (scope_type = 'ORGANIZATION' AND organization_id IS NOT NULL AND id = organization_id
            AND project_id IS NULL)
        OR (scope_type = 'PROJECT' AND organization_id IS NOT NULL AND project_id IS NOT NULL AND id = project_id)
    )
);
INSERT INTO access_scopes (id, scope_type) VALUES ('00000000-0000-5000-8000-000000000000', 'INSTANCE');

CREATE FUNCTION keep_access_scope()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'The access scope of % cannot change', TG_TABLE_NAME USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

-- Refuses a link between two rows of different access scopes.
-- Arguments: the first table and its column in the link, the second table and its column in the link.
CREATE FUNCTION require_one_access_scope()
RETURNS trigger AS $$
DECLARE
    same BOOLEAN;
BEGIN
    EXECUTE format(
        'SELECT EXISTS (SELECT 1 FROM %I a JOIN %I b ON a.access_scope_id = b.access_scope_id WHERE a.id = ($1).%I AND b.id = ($1).%I)',
        TG_ARGV[0], TG_ARGV[2], TG_ARGV[1], TG_ARGV[3]
    ) INTO same USING NEW;
    IF NOT same THEN
        RAISE EXCEPTION '% links two access scopes', TG_TABLE_NAME USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE users (
    id UUID PRIMARY KEY,
    username VARCHAR(100),
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    status VARCHAR(16) NOT NULL,
    retained_at timestamptz(3),
    tombstoned_at timestamptz(3),
    password_hash VARCHAR(255),
    password_change_required BOOLEAN NOT NULL DEFAULT FALSE,
    credential_revision BIGINT NOT NULL DEFAULT 0,
    -- The Organization that is responsible for the account, or none while the Instance manages it.
    managing_organization_id UUID REFERENCES organizations(id),
    CONSTRAINT ck_users_credential CHECK (
        credential_revision >= 0 AND
        (password_hash IS NOT NULL OR (NOT password_change_required AND credential_revision = 0))
    ),
    CONSTRAINT uk_users_username UNIQUE (username),
    CONSTRAINT ck_users_managing_organization CHECK (status <> 'TOMBSTONE' OR managing_organization_id IS NULL),
    CONSTRAINT ck_users_status CHECK (status IN ('ACTIVE', 'SUSPENDED', 'DISABLED', 'RETAINED', 'TOMBSTONE')),
    CONSTRAINT ck_users_identity CHECK ((status = 'TOMBSTONE' AND username IS NULL AND first_name IS NULL AND last_name IS NULL AND password_hash IS NULL) OR (status <> 'TOMBSTONE' AND username IS NOT NULL AND first_name IS NOT NULL AND last_name IS NOT NULL AND btrim(first_name) <> '' AND btrim(last_name) <> '')),
    CONSTRAINT ck_users_lifecycle_timestamps CHECK (
        (status = 'RETAINED' AND retained_at IS NOT NULL AND tombstoned_at IS NULL)
        OR (status = 'TOMBSTONE' AND tombstoned_at IS NOT NULL)
        OR (status NOT IN ('RETAINED', 'TOMBSTONE') AND retained_at IS NULL AND tombstoned_at IS NULL)
    )
);

CREATE INDEX ix_users_managing_organization_id ON users(managing_organization_id);

CREATE TABLE user_settings (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    language VARCHAR(16) NOT NULL DEFAULT 'provider',
    theme_color VARCHAR(16) NOT NULL DEFAULT 'indigo',
    time_zone VARCHAR(64),
    comment_order VARCHAR(4) NOT NULL DEFAULT 'desc',
    discussion_order VARCHAR(4) NOT NULL DEFAULT 'desc',
    CONSTRAINT ck_user_settings_comment_order CHECK (comment_order IN ('asc', 'desc')),
    CONSTRAINT ck_user_settings_discussion_order CHECK (discussion_order IN ('asc', 'desc')),
    CONSTRAINT ck_user_settings_language CHECK (language IN ('provider', 'en', 'vi', 'ja')),
    CONSTRAINT ck_user_settings_theme_color CHECK (theme_color IN ('indigo', 'blue'))
);

CREATE TABLE user_emails (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    normalized_email VARCHAR(320) NOT NULL,
    PRIMARY KEY (user_id, normalized_email),
    CONSTRAINT uk_user_emails_normalized_email UNIQUE (normalized_email),
    CONSTRAINT ck_user_emails_normalized_email CHECK (normalized_email = lower(btrim(normalized_email)))
);

-- Memberships and engagements of Users in Organizations, and memberships in their Projects. They give no access.
CREATE TABLE organization_affiliations (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id),
    -- Set for a membership of one Project of the Organization. A Project records no engagements.
    project_id UUID,
    user_id UUID NOT NULL REFERENCES users(id),
    affiliation_type VARCHAR(16) NOT NULL,
    start_date date NOT NULL,
    end_date date,
    created_at timestamptz(3) NOT NULL,
    version BIGINT NOT NULL,
    CONSTRAINT ck_organization_affiliations_type CHECK (
        affiliation_type IN ('MEMBERSHIP', 'EMPLOYEE', 'CONTRACTOR', 'PARTNER', 'GUEST')
    ),
    CONSTRAINT ck_organization_affiliations_period CHECK (end_date IS NULL OR end_date >= start_date),
    -- Lets a representation prove that its membership is one of the same Project and User.
    CONSTRAINT uq_organization_affiliations_project_member UNIQUE (id, project_id, user_id),
    CONSTRAINT fk_organization_affiliations_project FOREIGN KEY (project_id, organization_id)
        REFERENCES projects(id, organization_id),
    CONSTRAINT ck_organization_affiliations_project CHECK (project_id IS NULL OR affiliation_type = 'MEMBERSHIP')
);
CREATE INDEX ix_organization_affiliations_organization_user
    ON organization_affiliations(organization_id, user_id);
CREATE INDEX ix_organization_affiliations_user_id ON organization_affiliations(user_id);
CREATE INDEX ix_organization_affiliations_project_user
    ON organization_affiliations(project_id, user_id) WHERE project_id IS NOT NULL;

-- On whose behalf a member works in a Project. It belongs to one membership of that Project and covers only days of it.
-- The represented Organization can have left the Project since.
CREATE TABLE project_representations (
    id UUID PRIMARY KEY,
    membership_id UUID NOT NULL,
    project_id UUID NOT NULL REFERENCES projects(id),
    user_id UUID NOT NULL REFERENCES users(id),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    start_date date NOT NULL,
    end_date date,
    created_at timestamptz(3) NOT NULL,
    version BIGINT NOT NULL,
    CONSTRAINT ck_project_representations_period CHECK (end_date IS NULL OR end_date >= start_date),
    CONSTRAINT fk_project_representations_membership FOREIGN KEY (membership_id, project_id, user_id)
        REFERENCES organization_affiliations(id, project_id, user_id)
);
CREATE INDEX ix_project_representations_membership_id ON project_representations(membership_id);
CREATE INDEX ix_project_representations_project_user ON project_representations(project_id, user_id);
CREATE INDEX ix_project_representations_user_id ON project_representations(user_id);
CREATE INDEX ix_project_representations_project_organization
    ON project_representations(project_id, organization_id);

CREATE TABLE groups (
    id UUID PRIMARY KEY,
    access_scope_id UUID NOT NULL,
    access_scope_type VARCHAR(16) NOT NULL,
    code VARCHAR(200) NOT NULL,
    display_name VARCHAR(200) NOT NULL,
    description VARCHAR(1000),
    managed BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uk_groups_access_scope_code UNIQUE (access_scope_id, code),
    CONSTRAINT fk_groups_access_scope FOREIGN KEY (access_scope_id, access_scope_type)
        REFERENCES access_scopes(id, scope_type)
);
CREATE TRIGGER keep_access_scope
BEFORE UPDATE ON groups
FOR EACH ROW
WHEN (NEW.access_scope_id IS DISTINCT FROM OLD.access_scope_id)
EXECUTE FUNCTION keep_access_scope();

CREATE TABLE group_members (
    group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (group_id, user_id)
);
CREATE INDEX ix_group_members_user_id ON group_members(user_id);

CREATE TABLE roles (
    id UUID PRIMARY KEY,
    access_scope_id UUID NOT NULL,
    access_scope_type VARCHAR(16) NOT NULL,
    code VARCHAR(255) NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    description VARCHAR(1000),
    managed BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uk_roles_access_scope_code UNIQUE (access_scope_id, code),
    CONSTRAINT fk_roles_access_scope FOREIGN KEY (access_scope_id, access_scope_type)
        REFERENCES access_scopes(id, scope_type)
);
CREATE TRIGGER keep_access_scope
BEFORE UPDATE ON roles
FOR EACH ROW
WHEN (NEW.access_scope_id IS DISTINCT FROM OLD.access_scope_id)
EXECUTE FUNCTION keep_access_scope();

CREATE TABLE role_hierarchy (
    parent_role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    child_role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (parent_role_id, child_role_id)
);
CREATE INDEX ix_role_hierarchy_child_role_id ON role_hierarchy(child_role_id);
CREATE TRIGGER require_one_access_scope
BEFORE INSERT OR UPDATE ON role_hierarchy
FOR EACH ROW
EXECUTE FUNCTION require_one_access_scope('roles', 'parent_role_id', 'roles', 'child_role_id');

CREATE TABLE role_hierarchy_closure (
    ancestor_role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    descendant_role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (ancestor_role_id, descendant_role_id)
);
CREATE INDEX ix_role_hierarchy_closure_descendant_role_id ON role_hierarchy_closure(descendant_role_id);

CREATE TABLE group_hierarchy (
    parent_group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    child_group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    PRIMARY KEY (parent_group_id, child_group_id)
);
CREATE INDEX ix_group_hierarchy_child_group_id ON group_hierarchy(child_group_id);
CREATE TRIGGER require_one_access_scope
BEFORE INSERT OR UPDATE ON group_hierarchy
FOR EACH ROW
EXECUTE FUNCTION require_one_access_scope('groups', 'parent_group_id', 'groups', 'child_group_id');

CREATE TABLE group_hierarchy_closure (
    ancestor_group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    descendant_group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    PRIMARY KEY (ancestor_group_id, descendant_group_id)
);
CREATE INDEX ix_group_hierarchy_closure_descendant_group_id ON group_hierarchy_closure(descendant_group_id);

CREATE TABLE statements (
    id UUID PRIMARY KEY,
    access_scope_id UUID NOT NULL,
    access_scope_type VARCHAR(16) NOT NULL,
    code VARCHAR(255) NOT NULL,
    description VARCHAR(1000),
    effect VARCHAR(16) NOT NULL,
    scope VARCHAR(16) NOT NULL,
    method VARCHAR(16),
    path VARCHAR(2000),
    ui_resource VARCHAR(255),
    policy TEXT NOT NULL,
    applicability VARCHAR(16) NOT NULL,
    applicable_scope_id UUID,
    applicable_scope_type VARCHAR(16),
    created_at timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_statements_effect CHECK (effect IN ('ALLOW', 'DENY')),
    CONSTRAINT ck_statements_scope CHECK (scope IN ('OBJECT', 'REQUEST', 'DELEGATION', 'UI')),
    -- A UI Statement selects parts of the user interface; every other one selects an API.
    CONSTRAINT ck_statements_target CHECK (
        (scope = 'UI' AND ui_resource IS NOT NULL AND method IS NULL AND path IS NULL)
        OR (scope <> 'UI' AND ui_resource IS NULL AND method IS NOT NULL AND path IS NOT NULL)
    ),
    CONSTRAINT ck_statements_policy_nonblank CHECK (btrim(policy) <> ''),
    CONSTRAINT fk_statements_applicable_scope FOREIGN KEY (applicable_scope_id, applicable_scope_type)
        REFERENCES access_scopes(id, scope_type),
    CONSTRAINT ck_statements_applicability CHECK (
        (applicability = 'EXACT' AND applicable_scope_id IS NOT NULL AND applicable_scope_type IS NOT NULL)
        OR (applicability = 'SCOPE_TYPE' AND applicable_scope_id IS NULL
            AND applicable_scope_type IS NOT NULL
            AND applicable_scope_type IN ('INSTANCE', 'ORGANIZATION', 'PROJECT'))
        OR (applicability = 'ALL' AND applicable_scope_id IS NULL AND applicable_scope_type IS NULL)
    ),
    -- Only a Statement of the Instance applies to another access scope.
    CONSTRAINT ck_statements_local_applicability CHECK (
        access_scope_type = 'INSTANCE'
        OR (applicability = 'EXACT' AND applicable_scope_id IS NOT NULL AND applicable_scope_id = access_scope_id)
    ),
    CONSTRAINT uk_statements_access_scope_code UNIQUE (access_scope_id, code),
    CONSTRAINT fk_statements_access_scope FOREIGN KEY (access_scope_id, access_scope_type)
        REFERENCES access_scopes(id, scope_type)
);
CREATE TRIGGER keep_access_scope
BEFORE UPDATE ON statements
FOR EACH ROW
WHEN (NEW.access_scope_id IS DISTINCT FROM OLD.access_scope_id)
EXECUTE FUNCTION keep_access_scope();

CREATE FUNCTION set_statement_updated_at()
RETURNS trigger AS $$
BEGIN
    NEW.updated_at = GREATEST(clock_timestamp(), OLD.updated_at + INTERVAL '1 microsecond');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_statement_updated_at
BEFORE UPDATE ON statements
FOR EACH ROW
EXECUTE FUNCTION set_statement_updated_at();

CREATE TABLE role_statements (
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    statement_id UUID NOT NULL REFERENCES statements(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, statement_id)
);
CREATE INDEX ix_role_statements_statement_id ON role_statements(statement_id);
CREATE TRIGGER require_one_access_scope
BEFORE INSERT OR UPDATE ON role_statements
FOR EACH ROW
EXECUTE FUNCTION require_one_access_scope('roles', 'role_id', 'statements', 'statement_id');

CREATE TABLE subject_role_bindings (
    id UUID PRIMARY KEY,
    subject_type VARCHAR(100) NOT NULL,
    subject_id UUID NOT NULL,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    CONSTRAINT uk_subject_role_bindings_subject_role UNIQUE (subject_type, subject_id, role_id)
);
CREATE INDEX ix_subject_role_bindings_subject ON subject_role_bindings(subject_type, subject_id);
CREATE INDEX ix_subject_role_bindings_role_id ON subject_role_bindings(role_id);
CREATE TRIGGER require_one_access_scope
BEFORE INSERT OR UPDATE ON subject_role_bindings
FOR EACH ROW
WHEN (NEW.subject_type = 'identity:group')
EXECUTE FUNCTION require_one_access_scope('groups', 'subject_id', 'roles', 'role_id');

CREATE TABLE subject_statement_bindings (
    id UUID PRIMARY KEY,
    subject_type VARCHAR(100) NOT NULL,
    subject_id UUID NOT NULL,
    statement_id UUID NOT NULL REFERENCES statements(id) ON DELETE CASCADE,
    CONSTRAINT uk_subject_statement_bindings_subject_statement UNIQUE (subject_type, subject_id, statement_id)
);
CREATE INDEX ix_subject_statement_bindings_subject ON subject_statement_bindings(subject_type, subject_id);
CREATE INDEX ix_subject_statement_bindings_statement_id ON subject_statement_bindings(statement_id);
CREATE TRIGGER require_one_access_scope
BEFORE INSERT OR UPDATE ON subject_statement_bindings
FOR EACH ROW
WHEN (NEW.subject_type = 'identity:group')
EXECUTE FUNCTION require_one_access_scope('groups', 'subject_id', 'statements', 'statement_id');

CREATE TABLE oauth2_registered_client (
    id varchar(100) NOT NULL,
    client_id varchar(100) NOT NULL,
    client_id_issued_at timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
    client_secret varchar(200) DEFAULT NULL,
    client_secret_expires_at timestamptz DEFAULT NULL,
    client_name varchar(200) NOT NULL,
    client_authentication_methods varchar(1000) NOT NULL,
    authorization_grant_types varchar(1000) NOT NULL,
    redirect_uris varchar(1000) DEFAULT NULL,
    post_logout_redirect_uris varchar(1000) DEFAULT NULL,
    scopes varchar(1000) NOT NULL,
    client_settings varchar(2000) NOT NULL,
    token_settings varchar(2000) NOT NULL,
    PRIMARY KEY (id)
);

CREATE TABLE oauth2_authorization (
    id varchar(100) NOT NULL,
    registered_client_id varchar(100) NOT NULL,
    principal_name varchar(200) NOT NULL,
    authorization_grant_type varchar(100) NOT NULL,
    authorized_scopes varchar(1000) DEFAULT NULL,
    attributes text DEFAULT NULL,
    state varchar(500) DEFAULT NULL,
    authorization_code_value text DEFAULT NULL,
    authorization_code_issued_at timestamptz DEFAULT NULL,
    authorization_code_expires_at timestamptz DEFAULT NULL,
    authorization_code_metadata text DEFAULT NULL,
    access_token_value text DEFAULT NULL,
    access_token_issued_at timestamptz DEFAULT NULL,
    access_token_expires_at timestamptz DEFAULT NULL,
    access_token_metadata text DEFAULT NULL,
    access_token_type varchar(100) DEFAULT NULL,
    access_token_scopes varchar(1000) DEFAULT NULL,
    oidc_id_token_value text DEFAULT NULL,
    oidc_id_token_issued_at timestamptz DEFAULT NULL,
    oidc_id_token_expires_at timestamptz DEFAULT NULL,
    oidc_id_token_metadata text DEFAULT NULL,
    refresh_token_value text DEFAULT NULL,
    refresh_token_issued_at timestamptz DEFAULT NULL,
    refresh_token_expires_at timestamptz DEFAULT NULL,
    refresh_token_metadata text DEFAULT NULL,
    user_code_value text DEFAULT NULL,
    user_code_issued_at timestamptz DEFAULT NULL,
    user_code_expires_at timestamptz DEFAULT NULL,
    user_code_metadata text DEFAULT NULL,
    device_code_value text DEFAULT NULL,
    device_code_issued_at timestamptz DEFAULT NULL,
    device_code_expires_at timestamptz DEFAULT NULL,
    device_code_metadata text DEFAULT NULL,
    PRIMARY KEY (id)
);

CREATE TABLE oauth2_authorization_consent (
    registered_client_id varchar(100) NOT NULL,
    principal_name varchar(200) NOT NULL,
    authorities varchar(1000) NOT NULL,
    PRIMARY KEY (registered_client_id, principal_name)
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(255) NOT NULL,
    actor_id UUID NOT NULL,
    actor_username VARCHAR(100) NOT NULL,
    actor_type VARCHAR(16) NOT NULL,
    operation VARCHAR(16) NOT NULL,
    executor VARCHAR(100),
    causation VARCHAR(255),
    occurred_at timestamptz(3) NOT NULL,
    changes_json TEXT NOT NULL
);
CREATE INDEX ix_audit_logs_entity_order ON audit_logs (entity_type, occurred_at DESC, id DESC);
CREATE INDEX ix_audit_logs_entity_identity ON audit_logs (entity_type, entity_id);

-- ACL log. Entries refer to shared rows without foreign keys: old shared rows are deleted by their last use, and
-- checking every reference would scan the entries.
CREATE TABLE acl_log_statements (
    id UUID PRIMARY KEY,
    statement_id UUID NOT NULL,
    code VARCHAR(255) NOT NULL,
    description VARCHAR(1000),
    effect VARCHAR(16) NOT NULL,
    scope VARCHAR(16) NOT NULL,
    method VARCHAR(16) NOT NULL,
    path VARCHAR(2000) NOT NULL,
    policy TEXT NOT NULL,
    access_scope_id UUID NOT NULL,
    access_scope_type VARCHAR(16) NOT NULL,
    applicability VARCHAR(16) NOT NULL,
    applicable_scope_id UUID,
    applicable_scope_type VARCHAR(16),
    last_used_at timestamptz(3) NOT NULL
);
CREATE TABLE acl_log_access (
    id UUID PRIMARY KEY,
    content_json TEXT NOT NULL,
    last_used_at timestamptz(3) NOT NULL
);
CREATE TABLE acl_log_entries (
    request_id UUID PRIMARY KEY,
    occurred_at timestamptz(3) NOT NULL,
    actor_id UUID NOT NULL,
    actor_username VARCHAR(100),
    actor_name VARCHAR(201),
    access_id UUID NOT NULL,
    access_scope_id UUID NOT NULL,
    access_scope_type VARCHAR(16) NOT NULL,
    method VARCHAR(16) NOT NULL,
    path TEXT NOT NULL,
    response_status INTEGER NOT NULL,
    allowed BOOLEAN NOT NULL,
    decided_in VARCHAR(16) NOT NULL,
    object_state VARCHAR(16) NOT NULL,
    object_id UUID,
    object_values_json TEXT,
    evaluations_json TEXT NOT NULL,
    url TEXT NOT NULL,
    request_headers_json TEXT NOT NULL,
    cookies TEXT,
    request_body_json TEXT,
    response_headers_json TEXT NOT NULL,
    CONSTRAINT ck_acl_log_entries_decided_in CHECK (decided_in IN ('OBJECT', 'REQUEST', 'DELEGATION')),
    CONSTRAINT ck_acl_log_entries_object_state CHECK (object_state IN ('NONE', 'COLLECTION', 'FOUND', 'MISSING'))
);
CREATE INDEX ix_acl_log_entries_order ON acl_log_entries (occurred_at DESC, request_id DESC);
CREATE INDEX ix_acl_log_entries_actor ON acl_log_entries (actor_id, occurred_at DESC);
CREATE INDEX ix_acl_log_entries_object ON acl_log_entries (object_id) WHERE object_id IS NOT NULL;

-- Spring Session JDBC PostgreSQL schema; the principal index stores the immutable User UUID.
CREATE TABLE spring_session (
    primary_id CHAR(36) NOT NULL PRIMARY KEY,
    session_id CHAR(36) NOT NULL,
    creation_time BIGINT NOT NULL,
    last_access_time BIGINT NOT NULL,
    max_inactive_interval INT NOT NULL,
    expiry_time BIGINT NOT NULL,
    principal_name VARCHAR(100)
);
CREATE UNIQUE INDEX spring_session_ix1 ON spring_session (session_id);
CREATE INDEX spring_session_ix2 ON spring_session (expiry_time);
CREATE INDEX spring_session_ix3 ON spring_session (principal_name);

CREATE TABLE spring_session_attributes (
    session_primary_id CHAR(36) NOT NULL REFERENCES spring_session(primary_id) ON DELETE CASCADE,
    attribute_name VARCHAR(200) NOT NULL,
    attribute_bytes BYTEA NOT NULL,
    PRIMARY KEY (session_primary_id, attribute_name)
);

CREATE TABLE eav_schema_definitions (
    id UUID PRIMARY KEY,
    schema_key VARCHAR(200) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    current_version_id UUID,
    created_at timestamptz(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamptz(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE eav_schema_versions (
    id UUID PRIMARY KEY,
    schema_definition_id UUID NOT NULL REFERENCES eav_schema_definitions(id) ON DELETE RESTRICT,
    version BIGINT NOT NULL,
    status VARCHAR(16) NOT NULL,
    published_at timestamptz(3),
    retired_at timestamptz(3),
    CONSTRAINT uk_eav_schema_versions_definition_version UNIQUE (schema_definition_id, version),
    CONSTRAINT uk_eav_schema_versions_definition_id UNIQUE (schema_definition_id, id),
    CONSTRAINT ck_eav_schema_versions_version CHECK (version > 0),
    CONSTRAINT ck_eav_schema_versions_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'RETIRED')),
    CONSTRAINT ck_eav_schema_versions_lifecycle CHECK (
        (status = 'DRAFT' AND published_at IS NULL AND retired_at IS NULL)
        OR (status = 'PUBLISHED' AND published_at IS NOT NULL AND retired_at IS NULL)
        OR (status = 'RETIRED' AND published_at IS NOT NULL AND retired_at IS NOT NULL)
    )
);

ALTER TABLE eav_schema_definitions
ADD CONSTRAINT fk_eav_schema_definitions_current_version
FOREIGN KEY (id, current_version_id)
REFERENCES eav_schema_versions(schema_definition_id, id);

CREATE TABLE eav_field_definitions (
    id UUID PRIMARY KEY,
    schema_version_id UUID NOT NULL REFERENCES eav_schema_versions(id) ON DELETE RESTRICT,
    field_id UUID NOT NULL,
    field_key VARCHAR(200) NOT NULL,
    labels JSONB NOT NULL,
    data_type VARCHAR(16) NOT NULL,
    required BOOLEAN NOT NULL,
    constraints_json JSONB DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT ck_eav_field_definitions_labels CHECK ((btrim(labels ->> 'en') <> '') IS TRUE),
    CONSTRAINT uk_eav_field_definitions_version_field UNIQUE (schema_version_id, field_id),
    CONSTRAINT uk_eav_field_definitions_version_key UNIQUE (schema_version_id, field_key),
    CONSTRAINT uk_eav_field_definitions_version_field_type UNIQUE (schema_version_id, field_id, data_type),
    CONSTRAINT ck_eav_field_definitions_data_type CHECK (
        data_type IN ('STRING', 'NUMBER', 'BOOLEAN', 'DATE', 'DATETIME', 'UUID', 'ENUM')
    )
);

CREATE INDEX ix_eav_field_definitions_field ON eav_field_definitions(field_id, data_type);

CREATE TABLE eav_schema_instances (
    id UUID PRIMARY KEY,
    schema_definition_id UUID NOT NULL,
    schema_version_id UUID NOT NULL,
    CONSTRAINT uk_eav_schema_instances_id_version UNIQUE (id, schema_version_id),
    CONSTRAINT uk_eav_schema_instances_identity UNIQUE (id, schema_definition_id, schema_version_id),
    CONSTRAINT fk_eav_schema_instances_version FOREIGN KEY (schema_definition_id, schema_version_id)
        REFERENCES eav_schema_versions(schema_definition_id, id) ON DELETE RESTRICT
);

CREATE TABLE eav_field_values (
    schema_instance_id UUID NOT NULL,
    schema_version_id UUID NOT NULL,
    field_id UUID NOT NULL,
    data_type VARCHAR(16) NOT NULL,
    string_value TEXT,
    number_value NUMERIC,
    boolean_value BOOLEAN,
    date_value DATE,
    datetime_value timestamptz(3),
    uuid_value UUID,
    enum_value VARCHAR(200),
    enum_values VARCHAR(200)[],
    PRIMARY KEY (schema_instance_id, field_id),
    CONSTRAINT fk_eav_field_values_instance FOREIGN KEY (schema_instance_id, schema_version_id)
        REFERENCES eav_schema_instances(id, schema_version_id) ON DELETE CASCADE,
    CONSTRAINT fk_eav_field_values_definition FOREIGN KEY (schema_version_id, field_id, data_type)
        REFERENCES eav_field_definitions(schema_version_id, field_id, data_type) ON DELETE RESTRICT,
    CONSTRAINT ck_eav_field_values_data_type CHECK (
        data_type IN ('STRING', 'NUMBER', 'BOOLEAN', 'DATE', 'DATETIME', 'UUID', 'ENUM')
    ),
    CONSTRAINT ck_eav_field_values_typed_value CHECK (
        (data_type = 'STRING' AND string_value IS NOT NULL AND number_value IS NULL AND boolean_value IS NULL AND date_value IS NULL AND datetime_value IS NULL AND uuid_value IS NULL AND enum_value IS NULL AND enum_values IS NULL)
        OR (data_type = 'NUMBER' AND string_value IS NULL AND number_value IS NOT NULL AND boolean_value IS NULL AND date_value IS NULL AND datetime_value IS NULL AND uuid_value IS NULL AND enum_value IS NULL AND enum_values IS NULL)
        OR (data_type = 'BOOLEAN' AND string_value IS NULL AND number_value IS NULL AND boolean_value IS NOT NULL AND date_value IS NULL AND datetime_value IS NULL AND uuid_value IS NULL AND enum_value IS NULL AND enum_values IS NULL)
        OR (data_type = 'DATE' AND string_value IS NULL AND number_value IS NULL AND boolean_value IS NULL AND date_value IS NOT NULL AND datetime_value IS NULL AND uuid_value IS NULL AND enum_value IS NULL AND enum_values IS NULL)
        OR (data_type = 'DATETIME' AND string_value IS NULL AND number_value IS NULL AND boolean_value IS NULL AND date_value IS NULL AND datetime_value IS NOT NULL AND uuid_value IS NULL AND enum_value IS NULL AND enum_values IS NULL)
        OR (data_type = 'UUID' AND string_value IS NULL AND number_value IS NULL AND boolean_value IS NULL AND date_value IS NULL AND datetime_value IS NULL AND uuid_value IS NOT NULL AND enum_value IS NULL AND enum_values IS NULL)
        OR (data_type = 'ENUM' AND string_value IS NULL AND number_value IS NULL AND boolean_value IS NULL AND date_value IS NULL AND datetime_value IS NULL AND uuid_value IS NULL AND num_nonnulls(enum_value, enum_values) = 1)
    ),
    CONSTRAINT ck_eav_field_values_enum_values CHECK (
        cardinality(enum_values) > 0 AND array_position(enum_values, NULL) IS NULL
    )
);

-- #653: string_value has no index. A B-tree entry holds at most 2704 bytes, so indexing it rejects long text, and
-- queries read each value through the primary key, never by searching for the text.
CREATE INDEX ix_eav_field_values_number ON eav_field_values(field_id, number_value, schema_instance_id);
CREATE INDEX ix_eav_field_values_boolean ON eav_field_values(field_id, boolean_value, schema_instance_id);
CREATE INDEX ix_eav_field_values_date ON eav_field_values(field_id, date_value, schema_instance_id);
CREATE INDEX ix_eav_field_values_datetime ON eav_field_values(field_id, datetime_value, schema_instance_id);
CREATE INDEX ix_eav_field_values_uuid ON eav_field_values(field_id, uuid_value, schema_instance_id);
CREATE INDEX ix_eav_field_values_enum ON eav_field_values(field_id, enum_value, schema_instance_id);
CREATE INDEX ix_eav_field_values_enum_values ON eav_field_values USING GIN (enum_values);

CREATE TABLE ticket_field_registry (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id),
    project_id UUID,
    -- The Project, or else the Organization. No two owners share one, so constraints and queries name an owner by it.
    owner_id UUID NOT NULL GENERATED ALWAYS AS (COALESCE(project_id, organization_id)) STORED,
    field_key VARCHAR(200) NOT NULL,
    labels JSONB NOT NULL,
    data_type VARCHAR(16) NOT NULL,
    status VARCHAR(16) NOT NULL,
    CONSTRAINT fk_ticket_field_registry_project FOREIGN KEY (project_id, organization_id)
        REFERENCES projects(id, organization_id) ON DELETE RESTRICT,
    CONSTRAINT uk_ticket_field_registry_owner_key UNIQUE (owner_id, field_key),
    CONSTRAINT ck_ticket_field_registry_key CHECK (field_key ~ '^[A-Za-z][A-Za-z0-9_]*$'),
    CONSTRAINT ck_ticket_field_registry_labels CHECK ((btrim(labels ->> 'en') <> '') IS TRUE),
    CONSTRAINT ck_ticket_field_registry_status CHECK (status IN ('ACTIVE', 'ARCHIVED')),
    CONSTRAINT ck_ticket_field_registry_data_type CHECK (
        data_type IN ('STRING', 'NUMBER', 'BOOLEAN', 'DATE', 'DATETIME', 'UUID', 'ENUM')
    )
);

CREATE TABLE ticket_types (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id),
    project_id UUID,
    -- The Project, or else the Organization. No two owners share one, so constraints and queries name an owner by it.
    owner_id UUID NOT NULL GENERATED ALWAYS AS (COALESCE(project_id, organization_id)) STORED,
    type_key VARCHAR(200) NOT NULL,
    name VARCHAR(200) NOT NULL,
    status VARCHAR(16) NOT NULL,
    color VARCHAR(64) DEFAULT 'oklch(0.55 0 0)' NOT NULL,
    icon VARCHAR(16) DEFAULT 'TICKET' NOT NULL,
    schema_definition_id UUID NOT NULL REFERENCES eav_schema_definitions(id) ON DELETE RESTRICT,
    created_at timestamptz(3) NOT NULL,
    updated_at timestamptz(3) NOT NULL,
    CONSTRAINT fk_ticket_types_project FOREIGN KEY (project_id, organization_id)
        REFERENCES projects(id, organization_id) ON DELETE RESTRICT,
    CONSTRAINT uk_ticket_types_owner_key UNIQUE (owner_id, type_key),
    CONSTRAINT uk_ticket_types_id_owner_id UNIQUE (id, owner_id),
    CONSTRAINT uk_ticket_types_schema_definition UNIQUE (schema_definition_id),
    CONSTRAINT ck_ticket_types_key_nonblank CHECK (btrim(type_key) <> ''),
    CONSTRAINT ck_ticket_types_name_nonblank CHECK (btrim(name) <> ''),
    CONSTRAINT ck_ticket_types_status CHECK (status IN ('ACTIVE', 'RETIRED')),
    CONSTRAINT ck_ticket_types_color CHECK (char_length(color) <= 35 AND color ~ '^oklch[(](0([.][0-9]{1,6})?|1([.]0{1,6})?) (0([.][0-3][0-9]{0,5}|[.]40{0,5})?) (0|[1-9][0-9]?|[12][0-9]{2}|3[0-5][0-9])([.][0-9]{1,6})?[)]$'),
    CONSTRAINT ck_ticket_types_icon CHECK (icon IN ('TICKET', 'BUG', 'CHECK_SQUARE', 'BOOK_OPEN', 'FILE_TEXT', 'FLAG', 'LIGHTBULB', 'WRENCH', 'SHIELD'))
);

CREATE TABLE tickets (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id),
    project_id UUID,
    -- The Project, or else the Organization. No two owners share one, so constraints and queries name an owner by it.
    owner_id UUID NOT NULL GENERATED ALWAYS AS (COALESCE(project_id, organization_id)) STORED,
    ticket_type_id UUID NOT NULL,
    schema_instance_id UUID NOT NULL REFERENCES eav_schema_instances(id) ON DELETE RESTRICT,
    title VARCHAR(500) NOT NULL,
    status VARCHAR(100) NOT NULL,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at timestamptz(3) NOT NULL,
    updated_at timestamptz(3) NOT NULL,
    version BIGINT DEFAULT 0 NOT NULL,
    CONSTRAINT uk_tickets_schema_instance UNIQUE (schema_instance_id),
    CONSTRAINT fk_tickets_project FOREIGN KEY (project_id, organization_id)
        REFERENCES projects(id, organization_id) ON DELETE RESTRICT,
    -- A Ticket never uses a Type of another Organization or Project.
    CONSTRAINT fk_tickets_ticket_type FOREIGN KEY (ticket_type_id, owner_id)
        REFERENCES ticket_types(id, owner_id) ON DELETE RESTRICT,
    CONSTRAINT ck_tickets_title_nonblank CHECK (btrim(title) <> ''),
    CONSTRAINT ck_tickets_status_nonblank CHECK (btrim(status) <> ''),
    CONSTRAINT ck_tickets_version CHECK (version >= 0)
);
CREATE INDEX ix_tickets_ticket_type_id ON tickets(ticket_type_id);
CREATE INDEX ix_tickets_owner_id ON tickets(owner_id, id);
CREATE INDEX ix_tickets_status_id ON tickets(status, id);
CREATE INDEX ix_tickets_created_at_id ON tickets(created_at, id);

CREATE TABLE ticket_discussions (
    id UUID PRIMARY KEY,
    ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE RESTRICT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at timestamptz(3) NOT NULL,
    last_activity_at timestamptz(3) NOT NULL,
    comment_count BIGINT DEFAULT 0 NOT NULL,
    CONSTRAINT ck_ticket_discussions_title_nonblank CHECK (btrim(title) <> ''),
    CONSTRAINT ck_ticket_discussions_description_nonblank CHECK (btrim(description) <> ''),
    CONSTRAINT ck_ticket_discussions_last_activity CHECK (last_activity_at >= created_at),
    CONSTRAINT ck_ticket_discussions_comment_count CHECK (comment_count >= 0)
);
CREATE INDEX ix_ticket_discussions_created ON ticket_discussions(ticket_id, created_at, id);

CREATE TABLE ticket_comments (
    id UUID PRIMARY KEY,
    discussion_id UUID NOT NULL REFERENCES ticket_discussions(id) ON DELETE RESTRICT,
    -- Null only once the retention of a deleted comment expired and the content was purged.
    body TEXT,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at timestamptz(3) NOT NULL,
    version BIGINT DEFAULT 0 NOT NULL,
    edited_at timestamptz(3),
    deleted_at timestamptz(3),
    deleted_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    retention_days INTEGER,
    expires_at timestamptz(3),
    purged_at timestamptz(3),
    CONSTRAINT ck_ticket_comments_body_nonblank CHECK (btrim(body) <> ''),
    CONSTRAINT ck_ticket_comments_version CHECK (version >= 0),
    CONSTRAINT ck_ticket_comments_deletion CHECK (
        (deleted_at IS NULL AND deleted_by IS NULL AND retention_days IS NULL AND expires_at IS NULL)
        OR (deleted_at IS NOT NULL AND deleted_by IS NOT NULL AND retention_days > 0 AND expires_at IS NOT NULL)
    ),
    CONSTRAINT ck_ticket_comments_purge CHECK (
        (purged_at IS NULL AND body IS NOT NULL) OR (purged_at IS NOT NULL AND body IS NULL AND deleted_at IS NOT NULL)
    )
);
CREATE INDEX ix_ticket_comments_order ON ticket_comments(discussion_id, created_at, id);
CREATE INDEX ix_ticket_comments_purge ON ticket_comments(expires_at) WHERE deleted_at IS NOT NULL AND purged_at IS NULL;

-- The content of an edited comment, the original first. Removed when the comment is purged.
CREATE TABLE ticket_comment_revisions (
    id UUID PRIMARY KEY,
    comment_id UUID NOT NULL REFERENCES ticket_comments(id) ON DELETE RESTRICT,
    revision_number INTEGER NOT NULL,
    body TEXT NOT NULL,
    editor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at timestamptz(3) NOT NULL,
    CONSTRAINT uk_ticket_comment_revisions_number UNIQUE (comment_id, revision_number)
);

-- Every deletion, restoration and purge of a comment. It holds no content.
CREATE TABLE ticket_comment_events (
    id UUID PRIMARY KEY,
    comment_id UUID NOT NULL REFERENCES ticket_comments(id) ON DELETE RESTRICT,
    kind VARCHAR(16) NOT NULL,
    actor_id UUID REFERENCES users(id) ON DELETE RESTRICT,
    occurred_at timestamptz(3) NOT NULL,
    retention_days INTEGER,
    expires_at timestamptz(3),
    CONSTRAINT ck_ticket_comment_events_kind CHECK (kind IN ('DELETED', 'RESTORED', 'PURGED'))
);
CREATE INDEX ix_ticket_comment_events_comment ON ticket_comment_events(comment_id, occurred_at, id);

CREATE TABLE migration_history (
    migration_id VARCHAR(100) PRIMARY KEY,
    outcome VARCHAR(16) NOT NULL CHECK (outcome IN ('APPLIED', 'BASELINED')),
    recorded_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE installation_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    installed_version VARCHAR(100) NOT NULL,
    installed_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

-- Email. The mail server of the Instance is one row that only the version survives a removal of, and the last test is
-- one row that also serializes tests and configuration changes.
CREATE TABLE email_server_configuration (
    id VARCHAR(20) PRIMARY KEY,
    version BIGINT NOT NULL,
    host VARCHAR(253),
    port INTEGER,
    transport VARCHAR(20),
    sender_name VARCHAR(100),
    sender_address VARCHAR(254),
    reply_to VARCHAR(254),
    username VARCHAR(255),
    secret_key_id VARCHAR(64),
    secret_nonce BYTEA,
    secret_ciphertext BYTEA,
    CONSTRAINT ck_email_server_configuration_single CHECK (id = 'instance'),
    CONSTRAINT ck_email_server_configuration_transport CHECK (transport IN ('STARTTLS', 'TLS')),
    CONSTRAINT ck_email_server_configuration_port CHECK (port BETWEEN 1 AND 65535),
    CONSTRAINT ck_email_server_configuration_complete CHECK (
        (host IS NULL AND port IS NULL AND transport IS NULL AND sender_name IS NULL AND sender_address IS NULL
            AND reply_to IS NULL AND username IS NULL AND secret_key_id IS NULL)
        OR (host IS NOT NULL AND port IS NOT NULL AND transport IS NOT NULL AND sender_name IS NOT NULL
            AND sender_address IS NOT NULL)
    ),
    CONSTRAINT ck_email_server_configuration_secret CHECK (
        (username IS NULL AND secret_key_id IS NULL AND secret_nonce IS NULL AND secret_ciphertext IS NULL)
        OR (username IS NOT NULL AND secret_key_id IS NOT NULL AND secret_nonce IS NOT NULL
            AND secret_ciphertext IS NOT NULL)
    )
);
INSERT INTO email_server_configuration (id, version) VALUES ('instance', 0);

-- Users are referred to without foreign keys: a delivery outlives nothing of theirs, and erasure removes its addresses.
CREATE TABLE email_deliveries (
    id UUID PRIMARY KEY,
    template VARCHAR(64) NOT NULL,
    category VARCHAR(20) NOT NULL,
    recipient_user_id UUID,
    recipient_address VARCHAR(254),
    requester_user_id UUID,
    language VARCHAR(10) NOT NULL,
    not_after TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    state VARCHAR(20) NOT NULL,
    reason VARCHAR(64),
    attempt INTEGER NOT NULL,
    next_attempt_at TIMESTAMPTZ,
    configuration_version BIGINT,
    sending_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    dead_lettered BOOLEAN NOT NULL,
    publication_pending BOOLEAN NOT NULL,
    republish_count INTEGER NOT NULL,
    republish_after TIMESTAMPTZ,
    sweep_failures INTEGER NOT NULL,
    sweep_after TIMESTAMPTZ,
    CONSTRAINT ck_email_deliveries_state CHECK (
        state IN ('QUEUED', 'SENDING', 'RETRYING', 'SENT', 'FAILED', 'UNKNOWN', 'CANCELLED', 'EXPIRED')
    ),
    CONSTRAINT ck_email_deliveries_finished CHECK (
        (finished_at IS NULL) = (state IN ('QUEUED', 'SENDING', 'RETRYING'))
    ),
    CONSTRAINT ck_email_deliveries_attempt CHECK (attempt > 0)
);
CREATE INDEX ix_email_deliveries_unfinished ON email_deliveries (created_at)
    WHERE state IN ('QUEUED', 'SENDING', 'RETRYING');
CREATE INDEX ix_email_deliveries_finished ON email_deliveries (finished_at) WHERE finished_at IS NOT NULL;
CREATE INDEX ix_email_deliveries_requester ON email_deliveries (requester_user_id, template, created_at);
CREATE INDEX ix_email_deliveries_recipient ON email_deliveries (recipient_user_id)
    WHERE recipient_user_id IS NOT NULL;

CREATE TABLE email_last_test (
    id VARCHAR(20) PRIMARY KEY,
    delivery_id UUID,
    CONSTRAINT ck_email_last_test_single CHECK (id = 'instance')
);
INSERT INTO email_last_test (id) VALUES ('instance');

-- The outbox of Spring Modulith. A publication is deleted once its listener completed it.
CREATE TABLE event_publication (
    id UUID NOT NULL,
    listener_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    serialized_event TEXT NOT NULL,
    publication_date TIMESTAMP WITH TIME ZONE NOT NULL,
    completion_date TIMESTAMP WITH TIME ZONE,
    status TEXT,
    completion_attempts INTEGER,
    last_resubmission_date TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (id)
);

CREATE INDEX event_publication_completion_date_idx ON event_publication (completion_date);
