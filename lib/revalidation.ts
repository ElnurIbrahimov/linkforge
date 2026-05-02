import { revalidatePath } from "next/cache";

export function revalidatePublicPage(slug: string) {
  revalidatePath(`/${slug}`);
}

export function revalidateAdmin() {
  revalidatePath("/admin");
}