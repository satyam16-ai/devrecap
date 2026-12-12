"use client";

import { useEffect, useState, Suspense, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import { Loader2, Calendar, TrendingUp, Zap, Trophy, Download, Settings2, Palette, Type, Upload, Flame, Star, Share2, Instagram, Clock } from "lucide-react";
import * as htmlToImage from 'html-to-image';
import download from 'downloadjs';
import { motion } from "framer-motion";
import clsx from "clsx";
import ThreeDCard from "@/components/ThreeDCard";
import RecapCard from "@/components/RecapCard";
import DonationModal from "@/components/DonationModal";
import AuthModal from "@/components/AuthModal";
import Navbar from "@/components/Navbar";
import Logo from "@/components/Logo";
import PaymentModal from "@/components/PaymentModal";
import TransactionHistoryModal from "@/components/TransactionHistoryModal";
import { useAuth } from "@/context/AuthContext";

// --- Types ---
interface ContributionDay {
    count: number;
    level: number;
}
interface Stats {
    username: string;
    name: string;
    avatarUrl: string;
    bio: string;
    smartBio: string;
    totalContributions: number;
    activeDays: number;
    longestStreak: number;
    consistencyScore: number;
    topLanguages: string[];
    rank: string;
    achievements: string[];
    history: ContributionDay[][];
}

// --- Constants ---
import { THEMES, FONTS } from "@/lib/constants";

function DashboardContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { user } = useAuth();
    const [stats, setStats] = useState<Stats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // customization state
    const [activeTheme, setActiveTheme] = useState(THEMES[0]);
    const [activeFont, setActiveFont] = useState(FONTS[0]);
    const [isPremium, setIsPremium] = useState(false);
    const [customImage, setCustomImage] = useState<string | null>(null);
    const [hasPaid, setHasPaid] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);

    // Visibility & Options
    const [showAvatar, setShowAvatar] = useState(true);
    const [showBio, setShowBio] = useState(true);
    const [showHeatmap, setShowHeatmap] = useState(true);
    const [showStats, setShowStats] = useState(true);
    const [showBadges, setShowBadges] = useState(true);
    const [qrType, setQrType] = useState<'github' | 'app'>('github');
    const [activityType, setActivityType] = useState<'heatmap' | 'line' | 'bar'>('heatmap');
    const [previewScale, setPreviewScale] = useState(0.85);
    const [mobileTab, setMobileTab] = useState<'design' | 'content' | 'share'>('design');

    // New State for Multi-Platform
    const [platform, setPlatform] = useState('github');
    const [activeQuote, setActiveQuote] = useState(''); // Quote shown on card
    const [tempQuote, setTempQuote] = useState(''); // Quote in input
    const [showDonationModal, setShowDonationModal] = useState(false);
    const [showAuthModal, setShowAuthModal] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [exportFormat, setExportFormat] = useState<'card' | 'story'>('story');

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Derived: Check if premium features are being used
    const isProFeatureUsed = activeTheme.isPremium || activeFont.isPremium || !!customImage || isPremium;
    const showWatermark = isProFeatureUsed && !hasPaid;

    useEffect(() => {
        let username = searchParams.get("username");
        const urlPlatform = searchParams.get("platform");

        if (urlPlatform) setPlatform(urlPlatform);

        // Stats are fetched with the server's GitHub token. Remove any old OAuth
        // token saved by earlier versions so it can't leak or cause errors.
        localStorage.removeItem("devrecap_token");

        if (username) {
            localStorage.setItem("devrecap_username", username);
        } else {
            const savedUsername = localStorage.getItem("devrecap_username");
            if (savedUsername) {
                username = savedUsername;
            } else {
                router.push("/");
                return;
            }
        }

        const fetchStats = async () => {
            try {
                setLoading(true);
                const response = await axios.get("/api/stats", {
                    params: { username, platform: urlPlatform || 'github' }
                });
                setStats(response.data);
            } catch (err: any) {
                console.error(err);
                setError(err.response?.data?.error || "Failed to load stats.");
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, [searchParams, router]);

    // Renders the card to a PNG data URL. Throws if it can't.
    const generateCardImage = async () => {
        const targetId = exportFormat === 'story' ? 'story-export-card' : 'preview-card-3d';
        const node = document.getElementById(targetId);
        if (!node) throw new Error(`Export node #${targetId} not found`);

        // Wait for fonts and images to load
        await document.fonts.ready;
        await new Promise(resolve => setTimeout(resolve, 500));

        const options = exportFormat === 'card'
            ? {
                pixelRatio: 3,
                backgroundColor: null as any,
                cacheBust: true,
                skipFonts: false
            }
            : {
                pixelRatio: 3,
                cacheBust: true,
                skipFonts: false
            };

        return htmlToImage.toPng(node, options);
    };

    const downloadCard = async () => {
        try {
            const dataUrl = await generateCardImage();
            download(dataUrl, `${stats?.username}-devrecap.png`);
        } catch (error) {
            console.error('Download failed', error);
            alert('Failed to generate image. Please try again or use a different browser.');
        }
    };

    const handleDownloadClick = () => {
        if (isProFeatureUsed && !hasPaid) {
            if (!user) {
                setShowAuthModal(true);
            } else {
                setShowPaymentModal(true);
            }
        } else {
            downloadCard();
        }
    };

    const handlePaymentSuccess = async () => {
        if (!user) return;

        // 1. Remove watermark and wait for the UI to update
        setHasPaid(true);
        setIsDownloading(true);
        await new Promise(resolve => setTimeout(resolve, 1500));

        // 2. Generate the image BEFORE spending the credit. If this fails the
        //    credit stays unused and the user can retry by clicking download again.
        let dataUrl: string;
        try {
            dataUrl = await generateCardImage();
        } catch (err) {
            console.error("Image generation failed", err);
            setHasPaid(false);
            setIsDownloading(false);
            alert("Couldn't generate the image. Your payment is safe: your premium credit was NOT used. Please click download again (or try another browser).");
            return;
        }

        // 3. Spend the credit, then hand over the image
        try {
            const token = await user.getIdToken();
            await axios.post('/api/payment/consume', {
                githubUsername: stats?.username,
                year: new Date().getFullYear()
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
        } catch (err: any) {
            console.error("Consumption Failed", err);
            setHasPaid(false);
            setIsDownloading(false);
            alert(err.response?.data?.error || "Couldn't confirm your premium credit. Please try again.");
            return;
        }

        download(dataUrl, `${stats?.username}-devrecap.png`);

        // 4. Reload page to prevent re-download and reset session
        setTimeout(() => {
            window.location.reload();
        }, 2000);
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setCustomImage(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleShare = async () => {
        const targetId = exportFormat === 'story' ? 'story-export-card' : 'preview-card-3d';
        const node = document.getElementById(targetId);
        if (!node) return;

        setLoading(true);
        try {
            // Ensure styles/fonts are loaded
            await document.fonts.ready;
            // Small delay to ensure render
            await new Promise(resolve => setTimeout(resolve, 500));

            const options = exportFormat === 'card'
                ? { pixelRatio: 2, backgroundColor: null as any }
                : { pixelRatio: 2 };

            const blob = await htmlToImage.toBlob(node, options);
            if (!blob) throw new Error("Failed to generate image");

            const file = new File([blob], `${stats?.username}-devrecap.png`, { type: 'image/png' });

            if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    // title: 'My Developer Recap', // Some browsers ignore title if files present
                    // text: `Check out my GitHub stats! Generated by DevRecap.`,
                    files: [file]
                });
            } else {
                // Fallback
                alert("Native sharing not supported. Image will be downloaded.");
                download(blob, `${stats?.username}-devrecap.png`);
            }
        } catch (error) {
            console.error('Share failed', error);
            alert("Error sharing image. Please try downloading instead.");
        } finally {
            setLoading(false);
        }
    };

    const shareToPlatform = (platform: 'whatsapp' | 'twitter' | 'instagram') => {
        const text = `Check out my Developer Recap! 🚀\n\nRank: ${stats?.rank}\nConsistency: ${stats?.consistencyScore}%\n\nCreate yours at: https://devrecap.site`;

        if (platform === 'whatsapp') {
            window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
        } else if (platform === 'twitter') {
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
        } else if (platform === 'instagram') {
            // Instagram sharing flow
            setLoading(true);
            // Force Story format for IG
            const prevFormat = exportFormat;
            if (exportFormat !== 'story') {
                // We can't easily switch state synchronously and capture immediately without re-render wait
                // So we just download current view but warn user
            }

            downloadCard().then(() => {
                setLoading(false);
                const confirmed = confirm("Image saved to your device! 📸\n\nOpen Instagram to share it to your Story?");
                if (confirmed) {
                    window.open('https://instagram.com', '_blank');
                }
            });
        }
    };

    if (loading) return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center">
            <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, ease: "linear", duration: 1 }}
            >
                <Loader2 className="w-10 h-10 text-blue-500" />
            </motion.div>
        </div>
    );

    if (error) return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white p-6">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-md w-full"
            >
                <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl p-8 text-center">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 className="2xl font-bold text-white mb-3">Oops!</h2>
                    <p className="text-slate-300 mb-6 leading-relaxed">{error}</p>
                    <div className="flex gap-3 justify-center">
                        <button
                            onClick={() => window.location.reload()}
                            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold transition-colors"
                        >
                            Try Again
                        </button>
                        <button
                            onClick={() => router.push('/')}
                            className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-semibold transition-colors"
                        >
                            Go Home
                        </button>
                    </div>
                </div>
            </motion.div>
        </div>
    );

    // --- Components ---

    // 1. Design Controls
    const DesignControls = () => (
        <div className="space-y-6">
            {/* Theme Selector */}
            <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2">
                    <Palette className="w-4 h-4" /> Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                    {THEMES.map(theme => (
                        <button
                            key={theme.id}
                            onClick={() => setActiveTheme(theme)}
                            className={clsx(
                                "px-3 py-3 rounded-xl text-xs font-medium transition-all text-left border",
                                activeTheme.id === theme.id
                                    ? "bg-slate-800 border-blue-500 text-white"
                                    : "bg-slate-950/50 border-slate-800 text-slate-400 hover:bg-slate-800"
                            )}
                        >
                            <div className="flex items-center gap-2">
                                <div className={clsx("w-3 h-3 rounded-full", theme.cell.replace('bg-', 'bg-'))}></div>
                                {theme.name}
                                {theme.isPremium && <Star className="w-3 h-3 text-yellow-500 fill-yellow-500 ml-auto" />}
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Font Selector */}
            <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2">
                    <Type className="w-4 h-4" /> Typography
                </label>
                <div className="flex gap-2 overflow-x-auto pb-2">
                    {FONTS.map(font => (
                        <button
                            key={font.id}
                            onClick={() => setActiveFont(font)}
                            className={clsx(
                                "px-4 py-2 rounded-lg text-sm border transition-all whitespace-nowrap flex items-center gap-2",
                                activeFont.id === font.id
                                    ? "bg-slate-800 border-white text-white"
                                    : "bg-slate-950/50 border-slate-800 text-slate-400"
                            )}
                        >
                            {font.name}
                            {font.isPremium && <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />}
                        </button>
                    ))}
                </div>
            </div>

            {/* Custom Image */}
            <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2">
                    <Upload className="w-4 h-4" /> Background
                </label>
                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                    accept="image/*"
                    className="hidden"
                />
                <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3 border border-dashed border-slate-700 rounded-xl text-slate-400 text-sm hover:border-slate-500 hover:text-white transition"
                >
                    {customImage ? "Change Image" : "Upload Image"}
                </button>
                {customImage && (
                    <button
                        onClick={() => setCustomImage(null)}
                        className="text-xs text-red-400 mt-2 hover:underline w-full text-center"
                    >
                        Remove Background
                    </button>
                )}
            </div>

            {/* Premium Toggle */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/20">
                <div className="flex justify-between items-center">
                    <span className="font-bold text-yellow-400 flex items-center gap-2 text-sm">
                        <Trophy className="w-4 h-4" /> Premium Mode
                    </span>
                    <button
                        onClick={() => setIsPremium(!isPremium)}
                        className={clsx(
                            "w-10 h-6 rounded-full p-1 transition-colors duration-300",
                            isPremium ? "bg-yellow-500" : "bg-slate-700"
                        )}
                    >
                        <div className={clsx(
                            "w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-300",
                            isPremium ? "translate-x-4" : "translate-x-0"
                        )} />
                    </button>
                </div>
            </div>
        </div>
    );

    // 2. Content Controls
    const ContentControls = () => (
        <div className="space-y-6">
            <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-800">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 block">
                    Visibility
                </label>
                <div className="space-y-4">
                    {[
                        { label: "Show Avatar", state: showAvatar, set: setShowAvatar },
                        { label: "Show Smart Bio", state: showBio, set: setShowBio },
                        { label: "Show Heatmap", state: showHeatmap, set: setShowHeatmap },
                        { label: "Show Stats Grid", state: showStats, set: setShowStats },
                        { label: "Show Badges", state: showBadges, set: setShowBadges },
                    ].map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                            <span className="text-sm text-slate-300">{item.label}</span>
                            <button
                                onClick={() => item.set(!item.state)}
                                className={clsx(
                                    "w-10 h-5 rounded-full relative transition-colors duration-300",
                                    item.state ? "bg-blue-500" : "bg-slate-700"
                                )}
                            >
                                <div className={clsx(
                                    "absolute top-1 w-3 h-3 bg-white rounded-full transition-transform duration-300",
                                    item.state ? "left-6" : "left-1"
                                )} />
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-800">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 block">
                    Charts & Links
                </label>
                <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-300">Activity Style</span>
                    <div className="flex bg-slate-800 rounded-lg p-1">
                        {[
                            { id: 'heatmap', icon: <Flame className="w-3 h-3" /> },
                            { id: 'line', icon: <TrendingUp className="w-3 h-3" /> },
                            { id: 'bar', icon: <Calendar className="w-3 h-3" /> },
                        ].map(type => (
                            <button
                                key={type.id}
                                onClick={() => setActivityType(type.id as any)}
                                className={clsx(
                                    "w-8 h-6 flex items-center justify-center rounded-md transition-all",
                                    activityType === type.id ? "bg-blue-600 text-white shadow-md" : "text-slate-400 hover:text-white"
                                )}
                            >
                                {type.icon}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-800">
                    <span className="text-sm text-slate-300">QR Code Link</span>
                    <div className="flex bg-slate-800 rounded-lg p-1">
                        <button
                            onClick={() => setQrType('github')}
                            className={clsx(
                                "px-3 py-1.5 text-xs rounded-md transition-all",
                                qrType === 'github' ? "bg-blue-600 text-white shadow-md" : "text-slate-400 hover:text-white"
                            )}
                        >
                            {platform === 'leetcode' ? 'LeetCode' : 'GitHub'}
                        </button>
                        <button
                            onClick={() => setQrType('app')}
                            className={clsx(
                                "px-3 py-1.5 text-xs rounded-md transition-all",
                                qrType === 'app' ? "bg-blue-600 text-white shadow-md" : "text-slate-400 hover:text-white"
                            )}
                        >DevRecap</button>
                    </div>
                </div>

                {/* Custom Quote Input */}
                <div className="mt-4 pt-4 border-t border-slate-800">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 block">
                        Custom Quote
                    </label>
                    <div className="flex flex-col gap-2">
                        <textarea
                            value={tempQuote}
                            onChange={(e) => setTempQuote(e.target.value)}
                            placeholder="Add a favorite quote..."
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-white placeholder-slate-600 focus:border-blue-500 outline-none resize-none"
                            rows={3}
                            maxLength={100}
                        />
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] text-slate-500">{tempQuote.length}/100</span>
                            <button
                                onClick={() => setActiveQuote(tempQuote)}
                                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg transition-colors"
                            >
                                Update Quote
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    // 3. Share Controls
    const ShareControls = () => (
        <div className="space-y-6">
            {/* Format Toggle */}
            <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 block">
                    Export Format
                </label>
                <div className="bg-slate-900/50 p-1 rounded-xl border border-slate-800 flex relative">
                    <button
                        onClick={() => setExportFormat('card')}
                        className={clsx(
                            "flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all z-10",
                            exportFormat === 'card' ? "bg-slate-800 text-white shadow-md border border-slate-700" : "text-slate-500 hover:text-slate-300"
                        )}
                    >
                        Transparent Card
                    </button>
                    <button
                        onClick={() => setExportFormat('story')}
                        className={clsx(
                            "flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all z-10",
                            exportFormat === 'story' ? "bg-slate-800 text-white shadow-md border border-slate-700" : "text-slate-500 hover:text-slate-300"
                        )}
                    >
                        Story Ready
                    </button>
                    <div
                        className="absolute inset-y-1 bg-slate-800 rounded-lg transition-all duration-300 ease-spring"
                        style={{
                            width: 'calc(50% - 4px)',
                            left: exportFormat === 'card' ? '4px' : 'calc(50%)'
                        }}
                    />
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <button
                    onClick={handleShare}
                    className="py-4 bg-blue-600 active:bg-blue-700 text-white rounded-2xl font-bold flex flex-col items-center justify-center gap-2 shadow-lg"
                >
                    <Share2 className="w-6 h-6" />
                    <span>Native Share</span>
                </button>
                <button
                    onClick={handleDownloadClick}
                    className="py-4 bg-slate-800 active:bg-slate-700 text-white rounded-2xl font-bold flex flex-col items-center justify-center gap-2 scroll-m-0"
                >
                    <Download className="w-6 h-6" />
                    <span>Save Image</span>
                </button>
            </div>

            <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-800">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 block">
                    Quick Share
                </label>
                <div className="flex gap-2">
                    <button onClick={() => shareToPlatform('whatsapp')} className="flex-1 py-3 bg-[#25D366]/10 text-[#25D366] border border-[#25D366]/20 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-[#25D366]/20">
                        WhatsApp
                    </button>
                    <button onClick={() => shareToPlatform('twitter')} className="flex-1 py-3 bg-[#1DA1F2]/10 text-[#1DA1F2] border border-[#1DA1F2]/20 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-[#1DA1F2]/20">
                        Twitter
                    </button>
                    <button onClick={() => shareToPlatform('instagram')} className="flex-1 py-3 bg-[#E1306C]/10 text-[#E1306C] border border-[#E1306C]/20 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-[#E1306C]/20">
                        <Instagram className="w-4 h-4" />
                    </button>
                </div>
            </div>

            <div className="text-center text-xs text-slate-500 mt-6 px-4">
                Tip: Use "Native Share" to post directly to Instagram Stories or Snapchat on mobile devices.
            </div>
        </div>
    );


    // --- Update Layout to be Fixed Height with Scroll ---
    return (
        <div className="h-[100dvh] bg-slate-950 text-white font-sans selection:bg-blue-500/30 overflow-hidden flex flex-col">
            <div className="hidden lg:block">
                <Navbar />
            </div>

            {/* Mobile Header */}
            <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800 z-50 shrink-0">
                <Logo size={28} showText={true} />
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setShowHistoryModal(true)}
                        className="p-2 text-slate-400 hover:text-white transition-colors"
                        title="Transaction History"
                    >
                        <Clock className="w-5 h-5" />
                    </button>
                    <button onClick={() => router.push('/')} className="text-xs font-medium bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-full text-slate-300">Exit</button>
                </div>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">

                {/* 1. PREVIEW SECTION */}
                <div className={clsx(
                    "flex-none relative bg-slate-950 flex items-center justify-center z-0 transition-all duration-300 overflow-hidden",
                    "lg:order-2 lg:w-2/3 lg:h-full lg:p-10 lg:pt-20",
                    // Mobile: Adjust height based on context but ensure preview is always visible
                    "w-full order-1 h-[45%] border-b border-slate-800 lg:border-none"
                )}>

                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900/50 via-slate-950 to-slate-950 pointer-events-none" />

                    {stats && (
                        <div
                            className="relative z-10 transition-transform duration-300 ease-out origin-center"
                            style={{ transform: `scale(${typeof window !== 'undefined' && window.innerWidth < 1024 ? previewScale * 0.55 : previewScale})` }}
                        >
                            <ThreeDCard
                                stats={stats}
                                theme={activeTheme}
                                font={activeFont}
                                isPremium={isPremium}
                                customImage={customImage}
                                customQuote={activeQuote}
                                platform={platform}
                                showWatermark={showWatermark}
                                options={{
                                    showAvatar,
                                    showBio,
                                    showHeatmap,
                                    showStats,
                                    showBadges,
                                    qrType,
                                    activityType
                                }}
                            />
                        </div>
                    )}

                    {/* Scale Slider Overlay */}
                    <div className="absolute bottom-4 right-4 lg:bottom-8 lg:right-8 bg-slate-900/80 backdrop-blur-md p-2 lg:p-3 rounded-xl border border-slate-800 flex items-center gap-2 lg:gap-3 z-50">
                        <span className="text-[10px] text-slate-400 font-bold uppercase hidden md:inline">Zoom</span>
                        <input
                            type="range"
                            min="0.5"
                            max="1.2"
                            step="0.05"
                            value={previewScale}
                            onChange={(e) => setPreviewScale(parseFloat(e.target.value))}
                            className="w-20 lg:w-24 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                    </div>
                </div>

                {/* 2. CUSTOMIZATION PANEL */}
                <div className={clsx(
                    "lg:order-1 lg:w-1/3 bg-slate-900/30 border-r border-slate-800 lg:h-full lg:flex lg:flex-col",
                    // Mobile: Flex grow to fill space, clean background
                    "order-2 w-full flex-1 flex flex-col bg-slate-950 relative min-h-0"
                )}>

                    {/* SCROLLABLE CONTENT AREA */}
                    <div
                        className="flex-1 min-h-0 overflow-y-scroll overflow-x-hidden p-5 lg:p-6 lg:pt-28 pb-24 lg:pb-6"
                        style={{
                            WebkitOverflowScrolling: 'touch',
                            overscrollBehavior: 'contain'
                        }}
                    >

                        {/* Desktop Title */}
                        <div className="hidden lg:flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold flex items-center gap-2">
                                <Settings2 className="w-5 h-5 text-blue-500" /> Configuration
                            </h2>
                            <button
                                onClick={() => setShowHistoryModal(true)}
                                className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-bold transition-colors border border-slate-700"
                            >
                                <Clock className="w-3.5 h-3.5" />
                                Purchase History
                            </button>
                        </div>

                        {/* Mobile: Conditional Rendering based on Tab */}
                        <div className="lg:hidden">
                            {mobileTab === 'design' && DesignControls()}
                            {mobileTab === 'content' && ContentControls()}
                            {mobileTab === 'share' && ShareControls()}
                        </div>

                        {/* Desktop: Show All */}
                        <div className="hidden lg:block space-y-8">
                            {DesignControls()}
                            {ContentControls()}
                            {ShareControls()}
                        </div>

                    </div>

                    {/* MOBILE TAB BAR */}
                    <div className="lg:hidden absolute bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 px-6 py-2 pb-6 flex items-center justify-between z-50">
                        <button
                            onClick={() => setMobileTab('design')}
                            className={clsx("flex flex-col items-center gap-1 p-2 rounded-lg transition-colors", mobileTab === 'design' ? "text-blue-400" : "text-slate-500")}
                        >
                            <Palette className="w-5 h-5" />
                            <span className="text-[10px] font-medium">Design</span>
                        </button>
                        <button
                            onClick={() => setMobileTab('content')}
                            className={clsx("flex flex-col items-center gap-1 p-2 rounded-lg transition-colors", mobileTab === 'content' ? "text-blue-400" : "text-slate-500")}
                        >
                            <Settings2 className="w-5 h-5" />
                            <span className="text-[10px] font-medium">Content</span>
                        </button>
                        <button
                            onClick={() => setMobileTab('share')}
                            className={clsx("flex flex-col items-center gap-1 p-2 rounded-lg transition-colors", mobileTab === 'share' ? "text-blue-400" : "text-slate-500")}
                        >
                            <Share2 className="w-5 h-5" />
                            <span className="text-[10px] font-medium">Share</span>
                        </button>
                    </div>

                </div>
            </div>


            {/* Hidden Story Export Container */}
            {stats && (
                <div style={{ position: 'fixed', left: '-9999px', top: 0 }}>
                    <div
                        id="story-export-card"
                        className={clsx(
                            "w-[1080px] min-h-[1920px] flex items-center justify-center relative overflow-hidden py-[100px]",
                            activeTheme.bg
                        )}
                    >
                        {/* Background Elements */}
                        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay z-0" />
                        <div className="absolute top-[-10%] right-[-10%] w-[800px] h-[800px] bg-white/5 rounded-full blur-[120px]" />
                        <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] bg-black/20 rounded-full blur-[100px]" />

                        {/* The Card - Scaled for high resolution (Target ~950px width) */}
                        <div className="scale-[2.1] transform z-10">
                            <RecapCard
                                stats={stats!}
                                theme={activeTheme}
                                font={activeFont}
                                isPremium={isPremium}
                                customImage={customImage}
                                customQuote={activeQuote}
                                platform={platform}
                                options={{ showAvatar, showBio, showHeatmap, showStats, showBadges, qrType, activityType }}
                                id="story-recap-internal"
                            />
                        </div>

                        {/* Branding */}
                        {/* Branding - Only for Free Users */}
                        {!isPremium && (
                            <div className="absolute bottom-32 flex flex-col items-center gap-2 z-20">
                                <div className="px-6 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/10 flex items-center gap-2">
                                    <span className="text-white font-bold text-lg tracking-widest uppercase">DevRecap.site</span>
                                </div>
                                <span className="text-white/50 text-base font-medium">Create your developer story</span>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Donation Modal */}
            <DonationModal
                isOpen={showDonationModal}
                onClose={() => setShowDonationModal(false)}
                onDownload={downloadCard}
            />

            {/* Auth Modal */}
            <AuthModal
                isOpen={showAuthModal}
                onClose={() => setShowAuthModal(false)}
                onSuccess={() => setShowPaymentModal(true)}
            />

            <PaymentModal
                isOpen={showPaymentModal}
                onClose={() => setShowPaymentModal(false)}
                onSuccess={handlePaymentSuccess}
                githubUsername={stats?.username || 'user'}
                year={new Date().getFullYear()}
                provider={platform}
            />

            <TransactionHistoryModal
                isOpen={showHistoryModal}
                onClose={() => setShowHistoryModal(false)}
            />

            {/* Downloading Overlay */}
            {isDownloading && (
                <div className="fixed inset-0 z-[99999] bg-black/95 flex flex-col items-center justify-center p-4 backdrop-blur-xl transition-all duration-500">
                    <div className="relative">
                        <div className="absolute inset-0 bg-yellow-500/20 blur-3xl rounded-full animate-pulse" />
                        <Loader2 className="w-16 h-16 text-yellow-500 animate-spin relative z-10" />
                    </div>
                    <h2 className="text-3xl font-bold text-white mt-8 mb-2">Preparing Your Premium Card</h2>
                    <p className="text-slate-400 text-center max-w-md animate-pulse">
                        Generating high-quality 4K export...<br />
                        <span className="text-xs opacity-50 text-slate-500 mt-2 block">Page will refresh automatically after download</span>
                    </p>
                </div>
            )}
        </div>
    );
}

export default function DashboardPage() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <DashboardContent />
        </Suspense>
    )
}
