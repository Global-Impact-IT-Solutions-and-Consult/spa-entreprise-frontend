"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CustomerHeader } from "@/components/modules/customer/customer-header";
import { CustomerFooter } from "@/components/modules/customer/customer-footer";
import { MobileFooterStrip } from "@/components/modules/customer/mobile-footer-strip";
import { CustomerBottomNav } from "@/components/modules/customer/customer-bottom-nav";
import { BusinessHeader } from "@/components/modules/discovery/business-header";
import { BusinessInfoSidebar } from "@/components/modules/discovery/business-info-sidebar";
import { ServiceCard } from "@/components/modules/discovery/service-card";
import { Button } from "@/components/ui/button";
import { BusinessStaffTab } from "@/components/modules/discovery/business-staff-tab";
import { BusinessAboutTab } from "@/components/modules/discovery/business-about-tab";
import { BusinessReviewsTab } from "@/components/modules/discovery/business-reviews-tab";
import { BusinessGalleryTab } from "@/components/modules/discovery/business-gallery-tab";
import { businessService, Business, Service, Staff, BusinessImage, BusinessReview, ReviewsResponse, isBusinessOpen } from "@/services/business.service";
import { Loader2, AlertCircle, Share2, Copy, Check } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getFallbackImage } from "@/lib/image.utils";
import { ShareBusinessModal } from "@/components/modules/discovery/share-business-modal";
import { useOnlineStatus } from "@/hooks/use-online-status";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function BusinessDetailsPage() {
    const params = useParams();
    const slug = params.slug as string;

    const [activeTab, setActiveTab] = useState("Services");
    const [business, setBusiness] = useState<Business | null>(null);
    const [services, setServices] = useState<Service[]>([]);
    const [staff, setStaff] = useState<Staff[]>([]);
    const [gallery, setGallery] = useState<BusinessImage[]>([]);
    const [reviews, setReviews] = useState<BusinessReview[]>([]);
    const [reviewStats, setReviewStats] = useState<{ averageRating: number; ratingDistribution: { stars: number; count: number }[] }>({
        averageRating: 0,
        ratingDistribution: []
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [businessUrl, setBusinessUrl] = useState("");
    const [fetchedProfileImage, setFetchedProfileImage] = useState<string | null>(null);
    const [fetchedCoverImage, setFetchedCoverImage] = useState<string | null>(null);
    const isOnline = useOnlineStatus();

    const tabs = ["Services", "About", "Reviews", "Gallery", "Staff"];

    useEffect(() => {
        setBusinessUrl(window.location.href);
    }, []);

    useEffect(() => {
        const fetchAllData = async () => {
            if (!slug) return;
            setLoading(true);
            setError(null);
            try {
                // Resolve either a public slug or an older UUID URL before calling UUID-only endpoints.
                const businessData = UUID_PATTERN.test(slug)
                    ? await businessService.getBusinessProfile(slug)
                    : await businessService.getBusinessProfileBySlug(slug);
                const businessId = businessData.id;

                // Then fetch all other details using the resolved businessId
                const [servicesData, staffData, galleryData, reviewsData, profileRes, coverRes] = await Promise.all([
                    businessService.getServices(businessId),
                    businessService.getAllStaffPublic(businessId),
                    businessService.getGalleryImages(businessId),
                    businessService.getBusinessReviews(businessId).catch(() => ({
                        data: [],
                        meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
                        statistics: {
                            averageRating: 0,
                            totalReviews: 0,
                            ratingDistribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 }
                        }
                    } as ReviewsResponse)),
                    businessService.getProfileImage(businessId).catch(() => ({ profileImage: null })),
                    businessService.getCoverImage(businessId).catch(() => ({ coverImage: null }))
                ]);

                setBusiness(businessData);
                setFetchedProfileImage(profileRes.profileImage);
                setFetchedCoverImage(coverRes.coverImage);
                setServices(servicesData);
                setStaff(staffData);
                setGallery(galleryData);
                setReviews(reviewsData.data);
                setReviewStats({
                    averageRating: reviewsData.statistics.averageRating,
                    ratingDistribution: Object.entries(reviewsData.statistics.ratingDistribution).map(([stars, count]) => ({
                        stars: parseInt(stars),
                        count: count as number
                    }))
                });
            } catch (err: unknown) {
                console.error("Error fetching business profile data:", err);
                setError((err instanceof Error && err.message) || "Failed to load business profile. Please try again later.");
            } finally {
                setLoading(false);
            }
        };

        fetchAllData();
    }, [slug]);

    if (loading) {
        return (
            <div className="min-h-screen flex flex-col bg-white pb-20 md:pb-0">
                <CustomerHeader />
                <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
                    <Skeleton className="h-[400px] w-full rounded-3xl mb-12" />
                    <div className="flex flex-col lg:flex-row gap-12">
                        <div className="flex-1 space-y-8">
                            <Skeleton className="h-14 w-full max-w-2xl rounded-2xl" />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <Skeleton className="h-64 rounded-2xl" />
                                <Skeleton className="h-64 rounded-2xl" />
                            </div>
                        </div>
                        <aside className="w-96 hidden lg:block">
                            <Skeleton className="h-[600px] rounded-3xl" />
                        </aside>
                    </div>
                </div>
                <div className="hidden md:block">
                    <CustomerFooter />
                </div>
                <MobileFooterStrip />
                <CustomerBottomNav />
            </div>
        );
    }

    if (error || !business) {
        return (
            <div className="min-h-screen flex flex-col bg-gray-50/10 pb-20 md:pb-0">
                <CustomerHeader />
                <main className="flex-1 max-w-7xl mx-auto px-4 py-20 text-center w-full">
                    <div className="bg-white p-12 rounded-3xl shadow-sm max-w-md mx-auto">
                        <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-6" />
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Oops!</h2>
                        <p className="text-gray-600 mb-8">
                            {!isOnline
                                ? "You're offline — check your connection and try again."
                                : (error || "Business not found.")}
                        </p>
                        <Button
                            onClick={() => window.location.href = '/discover'}
                            className="bg-[#E89D24] hover:bg-[#E5A800] text-white px-8 py-3 rounded-xl font-bold"
                        >
                            Back to Directory
                        </Button>
                    </div>
                </main>
                <div className="hidden md:block">
                    <CustomerFooter />
                </div>
                <MobileFooterStrip />
                <CustomerBottomNav />
            </div>
        );
    }

    // Compute open/closed status from operating hours
    const isOpen = isBusinessOpen(business.operatingHours);

    // Transform API data for components
    const transformedBusiness = {
        ...business,
        name: business.businessName,
        rating: typeof business.rating.average === 'string' ? parseFloat(business.rating.average) : (business.rating.average || 0),
        reviews: business.rating.totalReviews || 0,
        category: business?.businessType?.name || "Wellness",
        distance: "", // No placeholder — only show if API provides it
        startingPrice: services.length > 0 ? Math.min(...services.map(s => s.price)).toLocaleString() : "---",
        bannerImage: fetchedCoverImage || business.coverImage || getFallbackImage(business.businessName),
        profileImage: fetchedProfileImage || business.profileImage || getFallbackImage(business.businessName),
        address: business.addressRelation ? 
            `${business.addressRelation.address}, ${business.addressRelation.city?.name}, ${business.addressRelation.state?.name}` :
            (business.address || business.addressDetails?.address),
        phone: business.phone || "---",
        email: business.email || "---",
        status: isOpen ? "Open now" : "Closed",
        description: business.description || "No description available.",
        facebookUrl: business.facebookUrl,
        instagramUrl: business.instagramUrl,
        twitterUrl: business.twitterUrl,
        gallery: gallery.map(img => img.url),
        staffs: staff.map(s => ({
            ...s,
            rating: s.rating ?? 0,
            reviews: s.reviewCount ?? 0,
            about: s.about || "Experienced wellness professional.",
            profilePicture: s.profilePicture || undefined,
            specialties: (s.serviceIds || [])
                .map(id => services.find(svc => svc.id === id)?.name)
                .filter(Boolean) as string[],
        })),
        hours: business.operatingHours ? ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
            .filter(day => business.operatingHours?.[day])
            .map(day => {
                const hrs = business.operatingHours![day];
                return {
                    day: day.charAt(0).toUpperCase() + day.slice(1),
                    time: hrs.closed ? "Closed" : `${hrs.open} - ${hrs.close}`,
                    isToday: new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase() === day
                };
            }) : []
    };

    // Map API reviews to the component's expected format
    const mappedReviews = reviews.map(r => ({
        id: r.id,
        userName: r.customerName || "Anonymous Customer",
        userAvatar: undefined,
        rating: r.rating,
        date: new Date(r.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
        comment: r.reviewText || "No comment provided.",
        service: r.service?.name || "General Service",
        provider: r.staff?.name || "Team Member"
    }));

    return (
        <div className="min-h-screen flex flex-col bg-gray-50/10 pb-20 md:pb-0">
            <CustomerHeader />

            <BusinessHeader
                business={transformedBusiness} 
                onShareClick={() => setIsShareModalOpen(true)}
            />

            <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 pb-20 w-full">
                <div className="flex flex-col lg:flex-row gap-12">

                    {/* Main Content Area */}
                    <div className="flex-1 min-w-0">
                        {/* Tabs — mobile: underline style, matching the rest of the app */}
                        <div className="md:hidden scroll-row gap-6 -mx-4 px-4 mb-6 border-b border-gray-200">
                            {tabs.map((tab) => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab)}
                                    className={`shrink-0 whitespace-nowrap pb-3 text-sm font-bold transition-colors relative ${activeTab === tab
                                        ? "text-[#E89D24]"
                                        : "text-gray-500 hover:text-gray-700"
                                        }`}
                                >
                                    {tab}
                                    {activeTab === tab && (
                                        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#E89D24] rounded-t-full" />
                                    )}
                                </button>
                            ))}
                        </div>

                        {/* Tabs — desktop, unchanged */}
                        <div className="hidden md:flex bg-gray-100/50 p-1.5 rounded-md gap-1 mb-10 w-full overflow-x-auto no-scrollbar">
                            {tabs.map((tab) => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab)}
                                    className={`shrink-0 whitespace-nowrap px-8 py-3 rounded-md text-sm font-bold transition-all ${activeTab === tab
                                        ? "bg-[#E89D24] text-white shadow-lg shadow-yellow-500/20"
                                        : "text-gray-500 hover:text-gray-700 hover:bg-white/50"
                                        }`}
                                >
                                    {tab}
                                </button>
                            ))}
                        </div>

                        {/* Render Active Tab Content */}
                        {activeTab === "Services" && (
                            <div>
                                <h2 className="text-[17px] md:text-3xl font-bold text-gray-900 tracking-tight mb-4 md:mb-8">Our Services</h2>
                                {services.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        {services.map((service) => (
                                            <ServiceCard
                                                key={service.id}
                                                service={{
                                                    ...service,
                                                    businessName: business.businessName,
                                                    businessId: business.id,
                                                    businessSlug: business.slug,
                                                    rating: transformedBusiness.rating,
                                                    reviews: transformedBusiness.reviews,
                                                    location: transformedBusiness.address || "",
                                                }}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-gray-500 py-10 text-center bg-white rounded-3xl border border-dashed border-gray-200">
                                        No services available at the moment.
                                    </p>
                                )}
                            </div>
                        )}

                        {activeTab === "About" && (
                            <BusinessAboutTab
                                businessName={business.businessName}
                                description={transformedBusiness.description}
                            />
                        )}

                        {activeTab === "Reviews" && (
                            <BusinessReviewsTab
                                rating={reviewStats.averageRating || transformedBusiness.rating}
                                totalReviews={reviews.length || transformedBusiness.reviews}
                                ratingDistribution={reviewStats.ratingDistribution}
                                reviews={mappedReviews}
                            />
                        )}

                        {activeTab === "Gallery" && (
                            <BusinessGalleryTab images={transformedBusiness.gallery} />
                        )}

                        {activeTab === "Staff" && (
                            <BusinessStaffTab staffs={transformedBusiness?.staffs || []} />
                        )}
                    </div>

                    {/* Sidebar Area */}
                    <aside className="w-full lg:w-96 order-last lg:order-none">
                        <BusinessInfoSidebar business={transformedBusiness} />
                    </aside>

                </div>
            </main>

            <div className="hidden md:block">
                <CustomerFooter />
            </div>
            <MobileFooterStrip />
            <CustomerBottomNav />

            {/* Share Modal */}
            <ShareBusinessModal
                isOpen={isShareModalOpen}
                onClose={setIsShareModalOpen}
                businessUrl={businessUrl}
                businessName={business?.businessName || "this business"}
                qrCode={business?.qrCode}
            />
        </div>
    );
}
