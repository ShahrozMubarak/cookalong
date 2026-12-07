import type { Metadata } from "next";
import { BRAND_NAME } from "@cookalong/config";
import { ProfileClient } from "@/features/discovery/ProfileClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  return {
    title: `@${handle} · ${BRAND_NAME}`,
  };
}

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  return <ProfileClient handle={handle} />;
}
