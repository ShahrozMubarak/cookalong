import type { paths } from "@cookalong/client";

export type MockUserProfile =
  paths["/v1/me"]["get"]["responses"]["200"]["content"]["application/json"];

export const MOCK_USERS: Record<
  "viewer" | "creator" | "moderator" | "admin" | "suspended" | "unverified",
  MockUserProfile
> = {
  viewer: {
    id: "10000000-0000-4000-8000-000000000001",
    email: "viewer@cookalong.test",
    email_verified: true,
    role: "viewer",
    status: "active",
    trust_level: 1,
    handle: "home_cook",
    display_name: "Amina Tariq",
  },
  creator: {
    id: "10000000-0000-4000-8000-000000000002",
    email: "creator@cookalong.test",
    email_verified: true,
    role: "creator",
    status: "active",
    trust_level: 2,
    handle: "chef_zainab",
    display_name: "Chef Zainab",
  },
  moderator: {
    id: "10000000-0000-4000-8000-000000000003",
    email: "mod@cookalong.test",
    email_verified: true,
    role: "moderator",
    status: "active",
    trust_level: 3,
    handle: "mod_hamza",
    display_name: "Mod Hamza",
  },
  admin: {
    id: "10000000-0000-4000-8000-000000000004",
    email: "admin@cookalong.test",
    email_verified: true,
    role: "admin",
    status: "active",
    trust_level: 3,
    handle: "admin_sara",
    display_name: "Admin Sara",
  },
  suspended: {
    id: "10000000-0000-4000-8000-000000000005",
    email: "suspended@cookalong.test",
    email_verified: true,
    role: "viewer",
    status: "suspended",
    trust_level: 0,
    handle: "suspended_user",
    display_name: "Suspended User",
  },
  unverified: {
    id: "10000000-0000-4000-8000-000000000006",
    email: "unverified@cookalong.test",
    email_verified: false,
    role: "viewer",
    status: "active",
    trust_level: 0,
    handle: "new_cook",
    display_name: "New Cook",
  },
};
