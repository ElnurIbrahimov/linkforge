import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Profile } from "@/lib/types";
import { fetchJSON } from "./fetch-json";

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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["profile"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["profile"] }),
  });
}

export function useAnalytics(days = 14) {
  return useQuery({
    queryKey: ["analytics", days],
    queryFn: () => fetchJSON(`/api/analytics?days=${days}`),
    staleTime: 30 * 1000,
  });
}
