import { Metadata } from "next";
import CommunityClient from "@/components/community/CommunityClient";

export const metadata: Metadata = {
    title: "Community Circles & Peer Support — MindHaven",
    description: "A safe, moderated space to share honest reflections, struggles, and encouragement anonymously.",
};

export default function CommunityPage() {
    return <CommunityClient />;
}
