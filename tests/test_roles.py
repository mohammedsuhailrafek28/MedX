from medx.roles import Role, permissions_for


def test_admin_has_full_platform_permissions():
    permissions = permissions_for(Role.ADMIN)

    assert permissions.dashboard
    assert permissions.organization_settings
    assert permissions.hospital_workspace
    assert permissions.research_workspace
    assert permissions.evidence_read
    assert permissions.fedmed_jobs


def test_hospital_and_researcher_are_separated():
    hospital = permissions_for(Role.HOSPITAL)
    researcher = permissions_for(Role.RESEARCHER)

    assert hospital.hospital_workspace
    assert not hospital.research_workspace
    assert not hospital.fedmed_jobs
    assert researcher.research_workspace
    assert researcher.fedmed_jobs
    assert not researcher.hospital_workspace


def test_all_roles_can_read_dashboard_evidence():
    for role in Role:
        permissions = permissions_for(role)

        assert permissions.dashboard
        assert permissions.evidence_read
