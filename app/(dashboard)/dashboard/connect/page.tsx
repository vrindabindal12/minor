import { Metadata } from "next";
import KindredConnectClient from "@/components/connect/KindredConnectClient";

export const metadata: Metadata = {
    title: "Kindred Connect — 1:1 Anonymous Peer Video & Chat — MindHaven",
    description: "Connect face-to-face or voice-to-voice with a random peer who understands in a safe, moderated 1-on-1 sanctuary.",
};

export default function ConnectPage() {
    return <KindredConnectClient />;
}
