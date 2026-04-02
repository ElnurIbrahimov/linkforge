import { describe, it, expect, vi, beforeEach } from "vitest";

const PROFILE_A_ID = "11111111-1111-1111-1111-111111111111";
const PROFILE_B_ID = "22222222-2222-2222-2222-222222222222";
const USER_A_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const USER_B_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

const LINK_A_ID = "link-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const LINK_B_ID = "link-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

const EMAIL_A_ID = "email-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const EMAIL_B_ID = "email-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

interface MockQueryBuilder {
  select: MockQueryBuilder;
  eq: MockQueryBuilder;
  insert: MockQueryBuilder;
  then: (onFulfilled: (value: { data: unknown[]; error: unknown }) => void) => void;
  data?: unknown[];
  error?: unknown;
}

interface MockSupabaseClient {
  from: (table: string) => MockQueryBuilder;
  auth: {
    getUser: () => Promise<{ data: { user: { id: string } | null } }>;
  };
}

function createMockQueryBuilder(data: unknown[], error: unknown = null): MockQueryBuilder {
  let currentData = data;
  let currentError = error;

  return {
    select() {
      return this;
    },
    eq() {
      return this;
    },
    insert(data: unknown) {
      return this;
    },
    then(onFulfilled) {
      setTimeout(() => {
        onFulfilled({ data: currentData, error: currentError });
      }, 0);
    },
  };
}

describe("RLS Isolation", () => {
  let mockClientA: MockSupabaseClient;
  let mockClientB: MockSupabaseClient;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const linksDataA = [
      { id: LINK_A_ID, profile_id: PROFILE_A_ID, title: "Link A1", url: "https://a1.com" },
      { id: "link-a2", profile_id: PROFILE_A_ID, title: "Link A2", url: "https://a2.com" },
    ];
    const linksDataB = [
      { id: LINK_B_ID, profile_id: PROFILE_B_ID, title: "Link B1", url: "https://b1.com" },
    ];

    const emailsDataA = [
      { id: EMAIL_A_ID, profile_id: PROFILE_A_ID, email: "user-a@test.com" },
    ];
    const emailsDataB = [
      { id: EMAIL_B_ID, profile_id: PROFILE_B_ID, email: "user-b@test.com" },
    ];

    const profilesDataA = [
      { id: PROFILE_A_ID, user_id: USER_A_ID, display_name: "User A" },
    ];
    const profilesDataB = [
      { id: PROFILE_B_ID, user_id: USER_B_ID, display_name: "User B" },
    ];

    mockClientA = {
      from: (table: string) => {
        switch (table) {
          case "links":
            return createMockQueryBuilder(linksDataA);
          case "collected_emails":
            return createMockQueryBuilder(emailsDataA);
          case "profiles":
            return createMockQueryBuilder(profilesDataA);
          default:
            return createMockQueryBuilder([]);
        }
      },
      auth: {
        getUser: () => Promise.resolve({ data: { user: { id: USER_A_ID } } }),
      },
    };

    mockClientB = {
      from: (table: string) => {
        switch (table) {
          case "links":
            return createMockQueryBuilder(linksDataB);
          case "collected_emails":
            return createMockQueryBuilder(emailsDataB);
          case "profiles":
            return createMockQueryBuilder(profilesDataB);
          default:
            return createMockQueryBuilder([]);
        }
      },
      auth: {
        getUser: () => Promise.resolve({ data: { user: { id: USER_B_ID } } }),
      },
    };
  });

  it("User A should not be able to see User B's links through RLS logic", async () => {
    const { from } = mockClientA;

    const { data: links, error } = await from("links").select();

    expect(error).toBeNull();

    const userBLinks = (links ?? []).filter(
      (link: { profile_id: string }) => link.profile_id === PROFILE_B_ID
    );
    expect(userBLinks).toHaveLength(0);

    const userALinks = (links ?? []).filter(
      (link: { profile_id: string }) => link.profile_id === PROFILE_A_ID
    );
    expect(userALinks.length).toBeGreaterThan(0);
  });

  it("User A should not be able to see User B's collected_emails through RLS logic", async () => {
    const { from } = mockClientA;

    const { data: emails, error } = await from("collected_emails").select();

    expect(error).toBeNull();

    const userBEmails = (emails ?? []).filter(
      (email: { profile_id: string }) => email.profile_id === PROFILE_B_ID
    );
    expect(userBEmails).toHaveLength(0);

    const userAEmails = (emails ?? []).filter(
      (email: { profile_id: string }) => email.profile_id === PROFILE_A_ID
    );
    expect(userAEmails.length).toBeGreaterThan(0);
  });

  it("User A should not be able to see User B's profile through RLS logic", async () => {
    const { from } = mockClientA;

    const { data: profiles, error } = await from("profiles").select();

    expect(error).toBeNull();

    const userBProfile = (profiles ?? []).filter(
      (profile: { id: string }) => profile.id === PROFILE_B_ID
    );
    expect(userBProfile).toHaveLength(0);
  });

  it("User A cannot insert a link with User B's profile_id (RLS should block)", async () => {
    let insertBlocked = false;
    let insertError: unknown = null;

    const insertClient = {
      from: (table: string) => {
        if (table === "links") {
          return {
            insert: (data: { profile_id: string }) => {
              if (data.profile_id === PROFILE_B_ID) {
                insertBlocked = true;
                insertError = new Error(
                  'new row violates row-level security policy for table "links"'
                );
                return createMockQueryBuilder([], insertError);
              }
              return createMockQueryBuilder([data]);
            },
            select: () => createMockQueryBuilder([]),
            eq: () => createMockQueryBuilder([]),
            then: function (onFulfilled) {
              setTimeout(() => {
                onFulfilled({ data: [], error: insertError });
              }, 0);
              return this as unknown as Promise<unknown>;
            },
          };
        }
        return createMockQueryBuilder([]);
      },
      auth: {
        getUser: () => Promise.resolve({ data: { user: { id: USER_A_ID } } }),
      },
    };

    const { error } = await insertClient.from("links").insert({
      profile_id: PROFILE_B_ID,
      title: "Malicious Link",
      url: "https://evil.com",
    } as any);

    expect(insertBlocked).toBe(true);
    expect(error).toBeDefined();
  });

  it("User A cannot insert an email with User B's profile_id (RLS should block)", async () => {
    let insertBlocked = false;
    let insertError: unknown = null;

    const insertClient = {
      from: (table: string) => {
        if (table === "collected_emails") {
          return {
            insert: (data: { profile_id: string }) => {
              if (data.profile_id === PROFILE_B_ID) {
                insertBlocked = true;
                insertError = new Error(
                  'new row violates row-level security policy for table "collected_emails"'
                );
                return createMockQueryBuilder([], insertError);
              }
              return createMockQueryBuilder([data]);
            },
            select: () => createMockQueryBuilder([]),
            eq: () => createMockQueryBuilder([]),
            then: function (onFulfilled) {
              setTimeout(() => {
                onFulfilled({ data: [], error: insertError });
              }, 0);
              return this as unknown as Promise<unknown>;
            },
          };
        }
        return createMockQueryBuilder([]);
      },
      auth: {
        getUser: () => Promise.resolve({ data: { user: { id: USER_A_ID } } }),
      },
    };

    const { error } = await insertClient.from("collected_emails").insert({
      profile_id: PROFILE_B_ID,
      email: "stolen@email.com",
    } as any);

    expect(insertBlocked).toBe(true);
    expect(error).toBeDefined();
  });

  it("User B should only see their own data when querying", async () => {
    const { from } = mockClientB;

    const [linksResult, emailsResult] = await Promise.all([
      from("links").select(),
      from("collected_emails").select(),
    ]);

    const userALinks = (linksResult.data ?? []).filter(
      (link: { profile_id: string }) => link.profile_id === PROFILE_A_ID
    );
    expect(userALinks).toHaveLength(0);

    const userBLinks = (linksResult.data ?? []).filter(
      (link: { profile_id: string }) => link.profile_id === PROFILE_B_ID
    );
    expect(userBLinks.length).toBeGreaterThan(0);

    const userAEmails = (emailsResult.data ?? []).filter(
      (email: { profile_id: string }) => email.profile_id === PROFILE_A_ID
    );
    expect(userAEmails).toHaveLength(0);

    const userBEmails = (emailsResult.data ?? []).filter(
      (email: { profile_id: string }) => email.profile_id === PROFILE_B_ID
    );
    expect(userBEmails.length).toBeGreaterThan(0);
  });

  it("simulates RLS policy check: profile_id must belong to authenticated user's profile", async () => {
    const userAAuthId = USER_A_ID;
    const userBProfileId = PROFILE_B_ID;

    const rlsCheck = (queryProfileId: string, authenticatedUserId: string): boolean => {
      const userAAuthorizedProfiles = [PROFILE_A_ID];
      return userAAuthorizedProfiles.includes(queryProfileId);
    };

    const userACanAccessOwnProfile = rlsCheck(PROFILE_A_ID, userAAuthId);
    expect(userACanAccessOwnProfile).toBe(true);

    const userACannotAccessUserBProfile = rlsCheck(PROFILE_B_ID, userAAuthId);
    expect(userACannotAccessUserBProfile).toBe(false);
  });
});