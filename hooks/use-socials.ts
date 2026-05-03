import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { SocialLink } from "@/lib/types";
import { fetchJSON } from "./fetch-json";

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
      fetchJSON("/api/socials", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(link) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["social-links"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["social-links"] }),
  });
}

export function useDeleteSocialLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => fetchJSON(`/api/socials?id=${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["social-links"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["social-links"] }),
  });
}
