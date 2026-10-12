/**
 * Feature 9 Specification: Role-Based Views with Proposal-Only Actions
 * Specification for Student, Teacher (Subject, Class, HOD), and Admin personas.
 */

export const ROLE_DEFINITIONS = {
  STUDENT: {
    view: 'Live Capacity Gauge & Context Recovery',
    permissions: ['VIEW_OWN_SCORE', 'EXECUTE_SNAPSHOT_RESUME', 'TOGGLE_PHISHING_SHIELD'],
    actionModel: 'DIRECT_USER_CONTROL'
  },
  TEACHER: {
    subRoles: ['SUBJECT_TEACHER', 'CLASS_TEACHER', 'HOD'],
    view: 'Teacher Workload Index (TWI)',
    formula: 'TWI = 0.50 * (1 - AvgCapacity) + 0.30 * DeadlineDensity + 0.20 * CalendarFriction',
    permissions: ['PROPOSE_SCHEDULE_SHIFT', 'VIEW_COHORT_AGGREGATE'],
    actionModel: 'PROPOSAL_ONLY_REQUIRES_STUDENT_CONFIRMATION'
  },
  ADMIN: {
    view: 'Differential Privacy Cohort Heatmap',
    permissions: ['VIEW_ANONYMOUS_TRENDS', 'EXPORT_INSTITUTIONAL_REPORT'],
    actionModel: 'READ_ONLY_AGGREGATE'
  }
};
