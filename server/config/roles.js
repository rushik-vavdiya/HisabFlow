export const PLATFORM_ROLES = { USER: "user", SUPER_ADMIN: "super_admin" };

export const WORKSPACE_ROLES = {
  OWNER: "owner",
  MANAGER: "manager",
  ACCOUNTANT: "accountant",
  STAFF: "staff",
};

const { OWNER, MANAGER, ACCOUNTANT, STAFF } = WORKSPACE_ROLES;

// Which workspace roles may perform each action
export const PERMISSIONS = {
  read: [OWNER, MANAGER, ACCOUNTANT, STAFF],
  record: [OWNER, MANAGER, ACCOUNTANT, STAFF], // add income, expenses, bill payments
  manage: [OWNER, MANAGER, ACCOUNTANT], // accounts, loans, budgets, corrections
  reports: [OWNER, MANAGER, ACCOUNTANT],
  team: [OWNER, MANAGER],
  billing: [OWNER],
  workspace: [OWNER],
};

export const can = (role, permission) => Boolean(PERMISSIONS[permission]?.includes(role));

export const permissionsFor = (role) => Object.keys(PERMISSIONS).filter((key) => can(role, key));
