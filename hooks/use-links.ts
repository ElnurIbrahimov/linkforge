import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Link } from "@/lib/types";
import { fetchJSON } from "./fetch-json";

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
      fetchJSON("/api/links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(link) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
  });
}

export function useDeleteLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => fetchJSON(`/api/links?id=${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
  });
}
