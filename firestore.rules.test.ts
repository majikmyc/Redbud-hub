/**
 * Phase 0 Firestore Security Rules Test Suite (Dirty Dozen Verification)
 * Verifies all 12 adversarial payloads against the Eight Pillars of Hardened Rules.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authUid: string | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TEST_CASES: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Creation',
    collectionPath: '/users/user_1',
    operation: 'create',
    authUid: null,
    payload: { uid: 'user_1', email: 'jesse@redbud.com', displayName: 'Jesse' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Profile Creation',
    collectionPath: '/users/user_2',
    operation: 'create',
    authUid: 'user_1',
    payload: { uid: 'user_2', email: 'jesse@redbud.com', displayName: 'Jesse' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Ghost Field Injection on Profile',
    collectionPath: '/users/user_1',
    operation: 'create',
    authUid: 'user_1',
    payload: {
      uid: 'user_1',
      email: 'jesse@redbud.com',
      displayName: 'Jesse',
      operatorRole: 'field_lead',
      isAdmin: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Oversized String Denial-of-Wallet on Profile',
    collectionPath: '/users/user_1',
    operation: 'create',
    authUid: 'user_1',
    payload: {
      uid: 'user_1',
      email: 'jesse@redbud.com',
      displayName: 'A'.repeat(300),
      operatorRole: 'field_lead',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-User PII Read Attempt',
    collectionPath: '/users/user_1',
    operation: 'get',
    authUid: 'user_2',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Role Escalation on Profile Update',
    collectionPath: '/users/user_1',
    operation: 'update',
    authUid: 'user_1',
    payload: { operatorRole: 'it_support' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Quote Creation Without Parent User Document',
    collectionPath: '/users/nonexistent_user/quotes/RB_2042',
    operation: 'create',
    authUid: 'nonexistent_user',
    payload: { id: 'RB_2042', ownerId: 'nonexistent_user' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Path ID Poisoning with Non-Alphanumeric Characters',
    collectionPath: '/users/user_1/quotes/bad$id!',
    operation: 'create',
    authUid: 'user_1',
    payload: { id: 'bad$id!', ownerId: 'user_1' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Shadow Key Injection on Quote Update',
    collectionPath: '/users/user_1/quotes/RB_2042',
    operation: 'update',
    authUid: 'user_1',
    payload: { status: 'Approved', ghostField: 'injected' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value Poisoning on Quote Status Update',
    collectionPath: '/users/user_1/quotes/RB_2042',
    operation: 'update',
    authUid: 'user_1',
    payload: { status: 'InvalidStatusValue' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal State Mutation on Completed Quote',
    collectionPath: '/users/user_1/quotes/RB_2042',
    operation: 'update',
    authUid: 'user_1',
    payload: { status: 'Pending' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Spoofed Client Timestamp on Quote Creation',
    collectionPath: '/users/user_1/quotes/RB_2042',
    operation: 'create',
    authUid: 'user_1',
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
