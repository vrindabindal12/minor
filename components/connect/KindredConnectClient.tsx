"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
    Video, VideoOff, Mic, MicOff, SkipForward, PhoneOff,
    MessageSquare, ShieldCheck, Sparkles, RefreshCw, Send,
    Flag, AlertCircle, Heart, PhoneCall, HelpCircle, Eye, EyeOff
} from "lucide-react";
import Sigil from "@/components/Sigil";
import { generatePseudonym, CRISIS_HELPLINES } from "@/lib/community-utils";

type ConnectionState = "idle" | "searching" | "connected" | "ended";

const ICE_SERVERS = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" },
    ],
};

const ICEBREAKER_PROMPTS = [
    "What is one small thing that brought you comfort or a smile today?",
    "Where is your mind wandering tonight?",
    "If you didn't have to worry about tomorrow, what would you be doing right now?",
    "What's a song or book that always feels like a safe harbor for you?",
    "What is a piece of gentle advice you wish you could give your younger self?",
];

export default function KindredConnectClient() {
    // Unique session key for current user tab
    const [myUserKey] = useState(() => {
        if (typeof window !== "undefined") {
            const stored = sessionStorage.getItem("mindhaven_connect_key");
            if (stored) return stored;
            const newKey = "user_" + Math.random().toString(36).slice(2, 10);
            sessionStorage.setItem("mindhaven_connect_key", newKey);
            return newKey;
        }
        return "user_" + Math.random().toString(36).slice(2, 10);
    });

    const [pseudonym, setPseudonym] = useState(() => generatePseudonym());
    const [partnerName, setPartnerName] = useState<string>("Kindred Peer");
    const [connectionState, setConnectionState] = useState<ConnectionState>("idle");
    const [activeQueueId, setActiveQueueId] = useState<Id<"connectQueue"> | undefined>(undefined);
    const [activeRoomId, setActiveRoomId] = useState<Id<"connectRooms"> | undefined>(undefined);
    const [myRole, setMyRole] = useState<"caller" | "callee" | null>(null);

    // Media states
    const [camEnabled, setCamEnabled] = useState(true);
    const [micEnabled, setMicEnabled] = useState(true);
    const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
    const [mediaError, setMediaError] = useState<string | null>(null);

    // In-call chat
    const [chatOpen, setChatOpen] = useState(true);
    const [chatInput, setChatInput] = useState("");
    const [currentIcebreaker, setCurrentIcebreaker] = useState<string | null>(null);

    // Video refs
    const localVideoRef = useRef<HTMLVideoElement | null>(null);
    const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
    const localStreamRef = useRef<MediaStream | null>(null);
    const remoteStreamRef = useRef<MediaStream | null>(null);
    const pcRef = useRef<RTCPeerConnection | null>(null);
    const handledSignalsRef = useRef<Set<string>>(new Set());
    const chatEndRef = useRef<HTMLDivElement | null>(null);

    // Convex mutations & queries
    const joinQueueMutation = useMutation(api.connect.joinQueue);
    const leaveQueueMutation = useMutation(api.connect.leaveQueue);
    const sendSignalMutation = useMutation(api.connect.sendSignal);
    const sendChatMessageMutation = useMutation(api.connect.sendChatMessage);
    const endRoomMutation = useMutation(api.connect.endRoom);

    const queueStatus = useQuery(api.connect.getQueueStatus, { queueId: activeQueueId });
    const signals = useQuery(api.connect.getSignals, { roomId: activeRoomId });
    const chatMessages = useQuery(api.connect.getChatMessages, { roomId: activeRoomId }) || [];
    const roomDoc = useQuery(api.connect.getRoom, { roomId: activeRoomId });

    // Initialize local media stream
    const initLocalMedia = useCallback(async () => {
        if (localStreamRef.current) return localStreamRef.current;
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
                audio: { echoCancellation: true, noiseSuppression: true },
            });
            localStreamRef.current = stream;
            if (localVideoRef.current) {
                localVideoRef.current.srcObject = stream;
            }
            return stream;
        } catch (err: any) {
            console.warn("Camera access denied or unavailable, trying audio-only:", err);
            try {
                const audioOnlyStream = await navigator.mediaDevices.getUserMedia({
                    video: false,
                    audio: { echoCancellation: true, noiseSuppression: true },
                });
                localStreamRef.current = audioOnlyStream;
                setCamEnabled(false);
                return audioOnlyStream;
            } catch (audioErr: any) {
                console.error("Audio access also denied:", audioErr);
                setMediaError("Microphone or camera permission was denied. Please allow access in browser.");
                return null;
            }
        }
    }, []);

    // Create RTCPeerConnection
    const createPeerConnection = useCallback((roomId: Id<"connectRooms">) => {
        if (pcRef.current) {
            pcRef.current.close();
            pcRef.current = null;
        }

        const pc = new RTCPeerConnection(ICE_SERVERS);
        pcRef.current = pc;

        // Add local tracks
        if (localStreamRef.current) {
            for (const track of localStreamRef.current.getTracks()) {
                pc.addTrack(track, localStreamRef.current);
            }
        }

        // Handle incoming tracks from peer
        const remoteStream = new MediaStream();
        remoteStreamRef.current = remoteStream;
        if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = remoteStream;
        }

        pc.ontrack = (event) => {
            for (const track of event.streams[0].getTracks()) {
                remoteStream.addTrack(track);
            }
            setHasRemoteVideo(true);
        };

        // Send ICE candidate to peer
        pc.onicecandidate = (event) => {
            if (event.candidate) {
                sendSignalMutation({
                    roomId,
                    senderKey: myUserKey,
                    type: "ice-candidate",
                    payload: JSON.stringify(event.candidate),
                }).catch(() => {});
            }
        };

        pc.oniceconnectionstatechange = () => {
            if (pc.iceConnectionState === "disconnected" || pc.iceConnectionState === "failed") {
                setHasRemoteVideo(false);
            }
        };

        return pc;
    }, [myUserKey, sendSignalMutation]);

    // Handle Start Matchmaking
    const handleStartMatchmaking = async () => {
        setMediaError(null);
        const stream = await initLocalMedia();
        if (!stream) return;

        setConnectionState("searching");
        handledSignalsRef.current.clear();

        try {
            const res = await joinQueueMutation({
                userKey: myUserKey,
                pseudonym,
            });

            if (res.status === "matched" && res.roomId) {
                setActiveRoomId(res.roomId);
                setMyRole((res.role as "caller" | "callee") || "callee");
                if (res.partnerName) setPartnerName(res.partnerName);
                setConnectionState("connected");
            } else if (res.status === "waiting" && res.queueId) {
                setActiveQueueId(res.queueId);
            }
        } catch (err: any) {
            console.error("Matchmaking error:", err);
            setConnectionState("idle");
        }
    };

    // Watch for queue status update (for caller waiting)
    useEffect(() => {
        if (connectionState === "searching" && queueStatus?.status === "matched" && queueStatus.roomId) {
            setActiveRoomId(queueStatus.roomId as Id<"connectRooms">);
            setMyRole((queueStatus.role as "caller" | "callee") || "caller");
            if (queueStatus.partnerName) setPartnerName(queueStatus.partnerName);
            setConnectionState("connected");
            setActiveQueueId(undefined);
        }
    }, [connectionState, queueStatus]);

    // Room Ended detection
    useEffect(() => {
        if (connectionState === "connected" && roomDoc?.status === "ended") {
            setConnectionState("ended");
        }
    }, [connectionState, roomDoc]);

    // WebRTC Signaling lifecycle once room is active
    useEffect(() => {
        if (connectionState !== "connected" || !activeRoomId || !myRole) return;

        let active = true;
        const pc = createPeerConnection(activeRoomId);

        // If caller: create offer and send
        if (myRole === "caller") {
            pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true })
                .then((offer) => pc.setLocalDescription(offer))
                .then(() => {
                    if (active && pc.localDescription) {
                        sendSignalMutation({
                            roomId: activeRoomId,
                            senderKey: myUserKey,
                            type: "offer",
                            payload: JSON.stringify(pc.localDescription),
                        });
                    }
                })
                .catch((e) => console.error("Offer creation failed", e));
        }

        return () => {
            active = false;
        };
    }, [connectionState, activeRoomId, myRole, createPeerConnection, myUserKey, sendSignalMutation]);

    // Handle incoming signals from partner
    useEffect(() => {
        if (!signals || signals.length === 0 || !pcRef.current || !activeRoomId) return;
        const pc = pcRef.current;

        for (const sig of signals) {
            // Ignore own signals or already handled signals
            if (sig.senderKey === myUserKey || handledSignalsRef.current.has(sig._id)) continue;
            handledSignalsRef.current.add(sig._id);

            try {
                const payload = JSON.parse(sig.payload);

                if (sig.type === "offer" && pc.signalingState !== "closed") {
                    pc.setRemoteDescription(new RTCSessionDescription(payload))
                        .then(() => pc.createAnswer())
                        .then((answer) => pc.setLocalDescription(answer))
                        .then(() => {
                            if (pc.localDescription) {
                                sendSignalMutation({
                                    roomId: activeRoomId,
                                    senderKey: myUserKey,
                                    type: "answer",
                                    payload: JSON.stringify(pc.localDescription),
                                });
                            }
                        })
                        .catch((e) => console.error("Error responding to offer", e));
                } else if (sig.type === "answer" && pc.signalingState === "have-local-offer") {
                    pc.setRemoteDescription(new RTCSessionDescription(payload))
                        .catch((e) => console.error("Error setting remote answer", e));
                } else if (sig.type === "ice-candidate") {
                    pc.addIceCandidate(new RTCIceCandidate(payload)).catch(() => {});
                } else if (sig.type === "leave") {
                    setConnectionState("ended");
                }
            } catch (e) {
                console.error("Signal parsing error", e);
            }
        }
    }, [signals, myUserKey, activeRoomId, sendSignalMutation]);

    // Disconnect / Skip / Next Peer
    const handleNextPeer = async () => {
        if (activeRoomId) {
            endRoomMutation({ roomId: activeRoomId, senderKey: myUserKey }).catch(() => {});
        }
        if (activeQueueId) {
            leaveQueueMutation({ queueId: activeQueueId, userKey: myUserKey }).catch(() => {});
        }

        if (pcRef.current) {
            pcRef.current.close();
            pcRef.current = null;
        }

        handledSignalsRef.current.clear();
        setHasRemoteVideo(false);
        setActiveRoomId(undefined);
        setActiveQueueId(undefined);
        setMyRole(null);
        setCurrentIcebreaker(null);

        // Immediately search for next peer
        handleStartMatchmaking();
    };

    // Exit Call Completely
    const handleExit = () => {
        if (activeRoomId) {
            endRoomMutation({ roomId: activeRoomId, senderKey: myUserKey }).catch(() => {});
        }
        if (activeQueueId) {
            leaveQueueMutation({ queueId: activeQueueId, userKey: myUserKey }).catch(() => {});
        }
        if (pcRef.current) {
            pcRef.current.close();
            pcRef.current = null;
        }
        if (localStreamRef.current) {
            for (const t of localStreamRef.current.getTracks()) t.stop();
            localStreamRef.current = null;
        }

        handledSignalsRef.current.clear();
        setHasRemoteVideo(false);
        setActiveRoomId(undefined);
        setActiveQueueId(undefined);
        setConnectionState("idle");
        setMyRole(null);
    };

    // Toggle Camera
    const toggleCamera = () => {
        if (!localStreamRef.current) return;
        const videoTrack = localStreamRef.current.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.enabled = !videoTrack.enabled;
            setCamEnabled(videoTrack.enabled);
        }
    };

    // Toggle Mic
    const toggleMic = () => {
        if (!localStreamRef.current) return;
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        if (audioTrack) {
            audioTrack.enabled = !audioTrack.enabled;
            setMicEnabled(audioTrack.enabled);
        }
    };

    // Send in-call chat message
    const handleSendChat = async (e: React.FormEvent) => {
        e.preventDefault();
        const text = chatInput.trim();
        if (!text || !activeRoomId) return;

        setChatInput("");
        await sendChatMessageMutation({
            roomId: activeRoomId,
            senderKey: myUserKey,
            senderName: pseudonym,
            text,
        });
    };

    // Auto-scroll chat to bottom
    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [chatMessages]);

    // Reroll icebreaker
    const handleRerollIcebreaker = () => {
        const next = ICEBREAKER_PROMPTS[Math.floor(Math.random() * ICEBREAKER_PROMPTS.length)];
        setCurrentIcebreaker(next);
    };

    return (
        <div className="min-h-screen px-3 sm:px-6 pt-2 pb-28 max-w-5xl mx-auto w-full">
            {/* 1. HEADER SECTION */}
            <div className="relative text-center pt-3 pb-5 px-2">
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[var(--saffron)] opacity-[0.05]">
                    <Sigil size={340} weight={0.6} />
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--peacock-wash)] text-[var(--peacock)] border border-[var(--peacock-soft)]/40 text-[11px] font-semibold uppercase tracking-wider mb-2.5 shadow-xs">
                    <ShieldCheck size={13} />
                    <span>1:1 Peer Sanctuary · Anonymous & Secure</span>
                </div>

                <h1
                    className="font-display text-3xl sm:text-4xl text-[var(--ink)] tracking-tight font-semibold"
                    style={{ fontVariationSettings: '"opsz" 48, "SOFT" 40' }}
                >
                    Kindred Connect
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm text-[var(--ink-soft)] max-w-lg mx-auto leading-relaxed">
                    Connect face-to-face or voice-to-voice with a random peer who understands. An anonymous, real-time refuge for genuine human conversation.
                </p>

                {/* Identity banner */}
                <div className="mt-3.5 inline-flex items-center gap-2 bg-[var(--vellum)] border border-[var(--card-border)] px-3.5 py-1.5 rounded-full text-xs">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--ink-mute)]">Your Identity:</span>
                    <span className="font-semibold text-[var(--saffron-ink)]">🌸 {pseudonym}</span>
                    <button
                        onClick={() => setPseudonym(generatePseudonym())}
                        disabled={connectionState !== "idle"}
                        className="text-[11px] text-[var(--peacock)] hover:underline ml-1 cursor-pointer disabled:opacity-40"
                    >
                        Change
                    </button>
                </div>
            </div>

            {mediaError && (
                <div className="mb-4 max-w-xl mx-auto p-3.5 rounded-2xl bg-[var(--saffron-wash)] border border-[var(--saffron-soft)] text-xs text-[var(--saffron-ink)] flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{mediaError}</span>
                </div>
            )}

            {/* 2. STATE A: IDLE SCREEN (Ready to start) */}
            {connectionState === "idle" && (
                <div className="relative rounded-3xl border-2 border-[var(--card-border-strong)] bg-gradient-to-b from-[var(--paper)] to-[var(--vellum)] p-6 sm:p-10 shadow-xl max-w-2xl mx-auto text-center my-4">
                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--saffron-wash)] border-2 border-[var(--card-border-strong)] text-[var(--saffron)] shadow-md mb-5">
                        <Video size={36} strokeWidth={1.8} />
                    </div>

                    <h2
                        className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink)]"
                        style={{ fontVariationSettings: '"opsz" 40' }}
                    >
                        Ready to Meet a Kindred Peer?
                    </h2>
                    <p className="mt-2 text-xs sm:text-sm text-[var(--ink-soft)] max-w-md mx-auto leading-relaxed">
                        No accounts exchanged. No numbers. Just two humans sharing a compassionate conversation, listening without judgment.
                    </p>

                    <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                        <button
                            onClick={handleStartMatchmaking}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-[var(--saffron)] px-8 py-3.5 text-sm font-semibold text-[var(--paper)] shadow-lg hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                        >
                            <Sparkles size={16} />
                            <span>Find a Peer Now</span>
                        </button>
                    </div>

                    <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left pt-6 border-t border-[var(--card-border)]">
                        <div className="p-3 rounded-2xl bg-[var(--vellum)] border border-[var(--card-border)]">
                            <p className="font-semibold text-xs text-[var(--ink)]">100% Anonymous</p>
                            <p className="text-[11px] text-[var(--ink-faint)] mt-0.5">Your real name, profile, and email are never shared.</p>
                        </div>
                        <div className="p-3 rounded-2xl bg-[var(--vellum)] border border-[var(--card-border)]">
                            <p className="font-semibold text-xs text-[var(--ink)]">Direct P2P Video</p>
                            <p className="text-[11px] text-[var(--ink-faint)] mt-0.5">Encrypted WebRTC streams directly between browsers.</p>
                        </div>
                        <div className="p-3 rounded-2xl bg-[var(--vellum)] border border-[var(--card-border)]">
                            <p className="font-semibold text-xs text-[var(--ink)]">Instant Next Peer</p>
                            <p className="text-[11px] text-[var(--ink-faint)] mt-0.5">Skip or change partners whenever you wish with one click.</p>
                        </div>
                    </div>
                </div>
            )}

            {/* 3. STATE B: SEARCHING / MATCHMAKING */}
            {connectionState === "searching" && (
                <div className="relative rounded-3xl border-2 border-[var(--card-border-strong)] bg-gradient-to-b from-[var(--paper)] to-[var(--vellum)] p-8 sm:p-12 shadow-xl max-w-md mx-auto text-center my-6">
                    <div className="mx-auto flex h-20 w-20 items-center justify-center text-[var(--saffron)] mb-4">
                        <Sigil size={72} weight={0.8} spin />
                    </div>

                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink)]">
                        Looking for a Kindred Peer...
                    </h2>
                    <p className="mt-1.5 text-xs text-[var(--ink-soft)] leading-relaxed">
                        Pairing you with another person in the sanctuary waiting room. Please keep this tab open.
                    </p>

                    <button
                        onClick={handleExit}
                        className="mt-6 px-6 py-2 rounded-full border border-[var(--card-border)] text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--paper-deep)] transition-colors cursor-pointer"
                    >
                        Cancel Matchmaking
                    </button>
                </div>
            )}

            {/* 4. STATE C & D: LIVE VIDEO CALL + CHAT (CONNECTED or ENDED) */}
            {(connectionState === "connected" || connectionState === "ended") && (
                <div className="space-y-4">
                    {/* Top Status & Icebreaker Bar */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-3 rounded-2xl bg-[var(--vellum)] border border-[var(--card-border)]">
                        <div className="flex items-center gap-2">
                            <span className="flex h-3 w-3 relative">
                                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${connectionState === "connected" ? "bg-emerald-400" : "bg-amber-400"}`} />
                                <span className={`relative inline-flex rounded-full h-3 w-3 ${connectionState === "connected" ? "bg-emerald-500" : "bg-amber-500"}`} />
                            </span>
                            <span className="font-display text-xs sm:text-sm font-semibold text-[var(--ink)]">
                                {connectionState === "connected"
                                    ? `In conversation with ${partnerName}`
                                    : `${partnerName} has left the sanctuary`}
                            </span>
                        </div>

                        {/* Icebreaker button */}
                        <div className="flex items-center gap-2">
                            <button
                                onClick={handleRerollIcebreaker}
                                className="text-[11px] text-[var(--peacock)] hover:text-[var(--saffron)] flex items-center gap-1 font-medium bg-[var(--paper)] px-3 py-1 rounded-full border border-[var(--card-border)] cursor-pointer"
                            >
                                <Sparkles size={11} />
                                <span>Icebreaker Prompt</span>
                            </button>
                        </div>
                    </div>

                    {/* Icebreaker banner */}
                    {currentIcebreaker && (
                        <div className="p-3 rounded-2xl bg-[var(--saffron-wash)]/80 border border-[var(--saffron-soft)] text-xs text-[var(--saffron-ink)] italic font-display flex items-center justify-between gap-2 animate-in fade-in duration-200">
                            <span>&ldquo;{currentIcebreaker}&rdquo;</span>
                            <button
                                onClick={() => setCurrentIcebreaker(null)}
                                className="text-[var(--ink-mute)] hover:text-[var(--ink)] text-[10px] cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>
                    )}

                    {/* Main Video & Chat Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* Video Pane (2 cols on lg) */}
                        <div className="lg:col-span-2 relative flex flex-col justify-between rounded-3xl border-2 border-[var(--card-border-strong)] bg-neutral-900 overflow-hidden shadow-xl min-h-[360px] sm:min-h-[460px]">
                            {/* Remote Video Stream */}
                            <div className="absolute inset-0 flex items-center justify-center">
                                <video
                                    ref={remoteVideoRef}
                                    autoPlay
                                    playsInline
                                    className={`w-full h-full object-cover ${hasRemoteVideo ? "opacity-100" : "opacity-0"}`}
                                />
                                {!hasRemoteVideo && (
                                    <div className="text-center p-6 text-neutral-400">
                                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-neutral-800 text-neutral-300 mb-3 border border-neutral-700">
                                            <VideoOff size={28} />
                                        </div>
                                        <p className="font-display text-base text-neutral-200">
                                            {connectionState === "ended" ? `${partnerName} disconnected` : `Connecting video with ${partnerName}...`}
                                        </p>
                                        <p className="text-xs text-neutral-400 mt-1">
                                            Audio & text chat are active.
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Local Video Picture-in-Picture (Bottom-Right or Top-Right) */}
                            <div className="absolute top-4 right-4 w-28 sm:w-36 aspect-4/3 rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl bg-neutral-800 z-10">
                                <video
                                    ref={localVideoRef}
                                    autoPlay
                                    playsInline
                                    muted
                                    className="w-full h-full object-cover transform -scale-x-100"
                                />
                                {!camEnabled && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-neutral-900/90 text-neutral-400 text-[10px]">
                                        Camera Off
                                    </div>
                                )}
                                <span className="absolute bottom-1 left-2 text-[9px] text-white/80 bg-black/50 px-1.5 rounded">
                                    You
                                </span>
                            </div>

                            {/* Floating Video Overlay Controls (Omegle style) */}
                            <div className="relative mt-auto p-4 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/40 to-transparent z-10">
                                {/* Media Toggles */}
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={toggleCamera}
                                        className={`h-10 w-10 rounded-full flex items-center justify-center text-white transition-all cursor-pointer ${
                                            camEnabled ? "bg-white/20 hover:bg-white/30" : "bg-red-500/80 hover:bg-red-600"
                                        }`}
                                        title={camEnabled ? "Turn Camera Off" : "Turn Camera On"}
                                    >
                                        {camEnabled ? <Video size={18} /> : <VideoOff size={18} />}
                                    </button>

                                    <button
                                        onClick={toggleMic}
                                        className={`h-10 w-10 rounded-full flex items-center justify-center text-white transition-all cursor-pointer ${
                                            micEnabled ? "bg-white/20 hover:bg-white/30" : "bg-red-500/80 hover:bg-red-600"
                                        }`}
                                        title={micEnabled ? "Mute Microphone" : "Unmute Microphone"}
                                    >
                                        {micEnabled ? <Mic size={18} /> : <MicOff size={18} />}
                                    </button>
                                </div>

                                {/* Next Peer & Exit Buttons */}
                                <div className="flex items-center gap-2.5">
                                    <button
                                        onClick={handleNextPeer}
                                        className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-full bg-[var(--saffron)] text-[var(--paper)] text-xs font-semibold shadow-lg hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                                        title="Skip to next peer"
                                    >
                                        <SkipForward size={14} />
                                        <span>Next Peer</span>
                                    </button>

                                    <button
                                        onClick={handleExit}
                                        className="h-10 w-10 rounded-full bg-red-600/90 text-white flex items-center justify-center hover:bg-red-700 active:scale-95 transition-all cursor-pointer"
                                        title="Disconnect & exit"
                                    >
                                        <PhoneOff size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* In-Call Text Chat Drawer */}
                        <div className="flex flex-col rounded-3xl border-2 border-[var(--card-border-strong)] bg-gradient-to-b from-[var(--paper)] to-[var(--vellum)] shadow-xl overflow-hidden h-[420px] sm:h-[460px]">
                            {/* Chat Header */}
                            <div className="p-3.5 border-b border-[var(--card-border)] flex items-center justify-between bg-[var(--vellum)]">
                                <span className="font-display text-xs sm:text-sm font-semibold text-[var(--ink)] flex items-center gap-1.5">
                                    <MessageSquare size={14} className="text-[var(--peacock)]" />
                                    <span>Real-Time Peer Chat</span>
                                </span>
                                <span className="text-[10px] text-[var(--ink-mute)] font-mono">
                                    P2P Sanctuary
                                </span>
                            </div>

                            {/* Messages Scroll Area */}
                            <div className="flex-1 p-3.5 overflow-y-auto space-y-2.5 font-sans text-xs">
                                <div className="text-center my-1 text-[11px] text-[var(--ink-mute)] bg-[var(--vellum)]/60 py-1.5 px-3 rounded-full border border-[var(--card-border)]">
                                    Connected with {partnerName}. Say hello!
                                </div>

                                {chatMessages.map((msg) => {
                                    const isMe = msg.senderKey === myUserKey;
                                    return (
                                        <div
                                            key={msg._id}
                                            className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                                        >
                                            <span className="text-[10px] text-[var(--ink-mute)] mb-0.5">
                                                {isMe ? "You" : msg.senderName}
                                            </span>
                                            <div
                                                className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                                                    isMe
                                                        ? "bg-[var(--saffron)] text-[var(--paper)] rounded-br-xs shadow-xs"
                                                        : "bg-[var(--vellum)] text-[var(--ink)] border border-[var(--card-border)] rounded-bl-xs shadow-xs"
                                                }`}
                                            >
                                                {msg.text}
                                            </div>
                                        </div>
                                    );
                                })}
                                <div ref={chatEndRef} />
                            </div>

                            {/* Chat Input Form */}
                            <form onSubmit={handleSendChat} className="p-2.5 border-t border-[var(--card-border)] bg-[var(--vellum)]">
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={chatInput}
                                        onChange={(e) => setChatInput(e.target.value)}
                                        placeholder="Type a message..."
                                        maxLength={500}
                                        disabled={connectionState !== "connected"}
                                        className="flex-1 bg-[var(--paper)] border border-[var(--card-border)] rounded-full px-3.5 py-1.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-mute)] focus:outline-none focus:border-[var(--saffron)] font-sans disabled:opacity-40"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!chatInput.trim() || connectionState !== "connected"}
                                        className="h-8 w-8 rounded-full bg-[var(--saffron)] text-[var(--paper)] flex items-center justify-center disabled:opacity-40 hover:brightness-105 active:scale-95 transition-all cursor-pointer shrink-0"
                                    >
                                        <Send size={13} />
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
