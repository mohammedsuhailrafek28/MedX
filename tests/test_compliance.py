from medx.compliance import COMPLIANCE_GAPS, GapStatus, gap_by_key


def test_required_gap_categories_exist():
    keys = {gap.key for gap in COMPLIANCE_GAPS}

    assert keys == {"hipaa", "gdpr", "clinical_validation", "audit_trail", "security"}


def test_gap_tracker_does_not_mark_compliance_complete():
    statuses = {gap.status for gap in COMPLIANCE_GAPS}

    assert GapStatus.RESEARCH_ONLY in statuses
    assert GapStatus.BLOCKED in statuses
    assert all(status != "complete" for status in statuses)


def test_clinical_validation_is_explicitly_blocked():
    gap = gap_by_key("clinical_validation")

    assert gap.status == GapStatus.BLOCKED
    assert "not prospective clinical validation" in gap.evidence
