import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Profile, Link, SocialLink, CollectedEmail } from "@/lib/types";

async function fetchJSON(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || "Request failed");
  }
  return res.json();
}

// Profile
export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: () => fetchJSON("/api/profile"),
    select: (data) => data.profile as Profile,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (updates: Partial<Profile>) =>
      fetchJSON("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: () => {
      // Invalidate on error to refetch fresh data rather than leave stale cache
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

// Links
export function useLinks() {
  return useQuery({
    queryKey: ["links"],
    queryFn: () => fetchJSON("/api/links"),
    select: (data) => data.links as Link[],
  });
}

export function useCreateLink() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (link: Omit<Link, "id" | "profile_id" | "created_at" | "sort_order">) =>
      fetchJSON("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(link),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["links"] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["links"] });
    },
  });
}

export function useDeleteLink() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      fetchJSON(`/api/links?id=${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["links"] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["links"] });
    },
  });
}

// Social Links
export function useSocialLinks() {
  return useQuery({
    queryKey: ["social-links"],
    queryFn: () => fetchJSON("/api/socials"),
    select: (data) => data.socials as SocialLink[],
  });
}

export function useCreateSocialLink() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (link: { platform: string; url: string }) =>
      fetchJSON("/api/socials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(link),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["social-links"] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["social-links"] });
    },
  });
}

export function useDeleteSocialLink() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      fetchJSON(`/api/socials?id=${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["social-links"] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["social-links"] });
    },
  });
}

// Analytics
export function useAnalytics(days = 14) {
  return useQuery({
    queryKey: ["analytics", days],
    queryFn: () => fetchJSON(`/api/analytics?days=${days}`),
    staleTime: 30 * 1000,
  });
}

// Emails
export function useEmails() {
  return useQuery({
    queryKey: ["emails"],
    queryFn: () => fetchJSON("/api/emails"),
    select: (data) => data.emails as CollectedEmail[],
  });
}
