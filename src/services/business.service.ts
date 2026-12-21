import apiClient from '@/lib/api-client';

export interface Country {
    isoCode: string;
    name: string;
    phonecode: string;
    flag: string;
    currency: string;
    latitude: string;
    longitude: string;
    timezones: Array<{
        zoneName: string;
        gmtOffset: number;
        gmtOffsetName: string;
        abbreviation: string;
        tzName: string;
    }>;
}

export interface State {
    name: string;
    isoCode: string;
    countryCode: string;
    latitude: string;
    longitude: string;
}

export interface City {
    name: string;
    countryCode: string;
    stateCode: string;
    latitude: string;
    longitude: string;
}

export interface OperatingHours {
    [key: string]: {
        open: string;
        close: string;
        closed: boolean;
    };
}

export interface UpdateProfileDto {
    businessTypeCode?: string;
    businessName?: string;
    phone?: string;
    cacNumber?: string;
    description?: string;
    country?: Country;
    state?: State;
    city?: City;
    address?: string;
    addressNote?: string;
    amenities?: string[];
    operatingHours?: OperatingHours;
    coverImage?: string;
    timezone?: string;
    facebookUrl?: string;
    instagramUrl?: string;
    twitterUrl?: string;
}

export interface RegisterBusinessDto {
    businessName: string;
    businessTypeCode: string;
    phone: string;
    email: string;
}

export interface CreateServiceDto {
    name: string;
    description: string;
    categoryId: string;
    price: number;
    duration: number;
    bufferTime?: number;
    deliveryType: 'in_location_only' | 'home_service' | 'both';
    homeServicePrice?: number;
    maxServiceRadius?: number;
}

export interface CreateStaffDto {
    name: string;
    serviceIds: string[];
    role: string;
    experience: string;
    phone?: string;
    about?: string;
    profilePicture?: string;
}

export interface AddressDetails {
    country: Country;
    state: State;
    city: City;
    address: string;
    note?: string | null;
}

export interface AddressRelation extends AddressDetails {
    id: string;
    businessId: string;
    createdAt: string;
    updatedAt: string;
}

export interface BusinessOwner {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
}

export interface Business {
    id: string;
    businessName: string;
    slug?: string;
    status?: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
    userId?: string;
    businessTypeCode?: string;
    businessType?: {
        id: string;
        code: string;
        name: string;
        iconUrl?: string;
    };
    phone?: string;
    email?: string;
    cacNumber?: string;
    description?: string;
    addressDetails?: AddressDetails | null;
    addressRelation?: AddressRelation | null;
    // Legacy fields (for backward compatibility)
    country?: Country;
    state?: State;
    city?: string | City;
    address?: string;
    addressNote?: string;
    // Onboarding completion tracking (from backend)
    onboardingCompleted?: boolean;
    onboardingCompletedAt?: string | null;
    averageRating?: string | number | null;
    totalReviews: number
    rating: {
        average: number;
        totalReviews: number
    }
    primaryImageUrl?: string | null;
    profileImage?: string | null;
    coverImage?: string | null;
    qrCode?: string | null;
    qrCodeUrl?: string | null;
    qrCodeBackgroundColor?: string | null;
    qrCodeTextColor?: string | null;
    facebookUrl?: string | null;
    instagramUrl?: string | null;
    twitterUrl?: string | null;
    amenities?: string[] | null;
    operatingHours?: OperatingHours;
    owner?: BusinessOwner;
    createdAt?: string;
    updatedAt?: string;
}

export interface ServiceCategory {
    id: string;
    name: string;
    businessTypeCodes: string[];
}

export interface BusinessType {
    id: string;
    code: string;
    name: string;
    iconUrl?: string;
}

export interface Service {
    id: string;
    name: string;
    description: string;
    categoryId?: string; // Keep for backward compatibility in some components
    category: {
        id: string;
        name: string;
    };
    price: number;
    duration: number;
    bufferTime?: number;
    deliveryType: 'in_location_only' | 'home_service' | 'both' | string;
    homeServicePrice?: number;
    serviceRadius?: number;
    maxServiceRadius?: number;
    imageUrl: string;
}

export interface Staff {
    id: string;
    businessId?: string;
    name: string;
    role: string;
    experience: string;
    phone?: string | null;
    about?: string | null;
    serviceIds?: string[];
    services?: Service[];
    profilePicture?: string | null;
    createdAt?: string;
    updatedAt?: string;
    rating?: number | null;
    reviewCount?: number;
}

export interface SearchSpasParams {
    search?: string;
    state?: string;
    city?: string;
    page?: number;
    limit?: number;
    businessTypeCode?: string[];
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    sortBy?: 'rating' | 'price' | 'newest' | 'name';
    sortOrder?: 'asc' | 'desc';
    favoritesOnly?: boolean;
    date?: string;
}

export interface SpaSearchResult {
    id: string;
    businessName: string;
    slug?: string;
    description: string;
    city: string;
    address: string;
    addressDetails?: AddressDetails;
    averageRating: string | number | null;
    totalReviews: number;
    primaryImageUrl: string | null;
    // Added for compatibility with existing UI
    name?: string;
    location?: string;
    image?: string;
    rating?: number;
    reviews?: number;
}

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface SearchSpasResponse {
    data: SpaSearchResult[];
    meta: PaginationMeta;
}

export interface EnrichedService extends Omit<Service, 'id'> {
    id: string;
    businessName: string;
    businessId: string;
    businessSlug?: string;
    rating: number | string;
    reviews: number;
    location: string;
    distance?: string;
    imageUrl: string;
}

interface RawService extends Partial<Service> {
    id: string;
    name: string;
    businessName?: string;
    businessId?: string;
    businessSlug?: string;
    business?: {
        id: string;
        city?: string;
        slug?: string;
    };
    spa?: {
        businessName?: string;
        averageRating?: string | number;
        totalReviews?: number;
        city?: string;
        slug?: string;
        addressDetails?: {
            city?: { name: string } | string;
        };
    };
    rating?: number | string;
    reviews?: number;
    image?: string;
    isActive?: boolean;
}

export interface SearchServicesParams {
    page?: number;
    limit?: number;
    latitude?: number;
    longitude?: number;
    maxDistance?: number;
    distanceUnit?: 'km' | 'mi';
    state?: string;
    city?: string;
    categoryIds?: string[];
    search?: string;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    delivery?: 'in_store' | 'home_service' | 'both';
    availableToday?: boolean;
    weekendAvailability?: boolean;
    eveningSessions?: boolean;
    favoritesOnly?: boolean;
}

export interface SearchServicesResponse {
    data: EnrichedService[];
    meta: PaginationMeta;
}

export interface BusinessImage {
    id: string;
    businessId: string;
    url: string;
    caption?: string;
    category?: 'profile' | 'gallery' | 'activities' | 'facilities' | 'services';
    displayOrder: number;
    isPrimary: boolean;
    createdAt: string;
}

export interface DashboardUpcomingBooking {
    id: string;
    customerName: string;
    serviceName: string;
    duration: number;
    startTime: string;
    endTime: string;
    status: string;
    price: number;
    isHomeService: boolean;
    location: string;
}

export interface DashboardData {
    todaysRevenue: {
        amount: number;
        changeFromYesterday: number;
    };
    todaysBookings: {
        total: number;
        completed: number;
    };
    averageRating: {
        rating: number;
        label: string;
    };
    staffOnline: {
        online: number;
        total: number;
        onHomeService: number;
    };
    weeklyRevenue: {
        day: string;
        revenue: number;
    }[];
    upcomingBookings: DashboardUpcomingBooking[];
}

export interface PaymentOverviewData {
    pending: {
        totalAmount: number;
        today: number;
        thisWeek: number;
        nextWeek: number;
        estReleaseLabel: string;
        progress: number; // 0-100 for the progress bar
    };
    completed: {
        totalAmount: number;
        thisMonth: number;
        lastMonth: number;
        totalAllTime: number;
        nextPayout: {
            amount: number;
            date: string;
        };
    };
}

export interface CityWithCount {
    city: string;
    businessCount: number;
}

export interface BusinessReview {
    id: string;
    bookingId?: string;
    businessId: string;
    businessName?: string;
    rating: number;
    reviewText: string;
    tipAmount?: number;
    staffId?: string;
    customerName: string;
    createdAt: string;
    service?: {
        id: string;
        name: string;
    };
    staff?: {
        id: string;
        name: string;
    };
}

export interface ReviewsResponse {
    data: BusinessReview[];
    meta: PaginationMeta;
    statistics: {
        averageRating: number;
        totalReviews: number;
        ratingDistribution: Record<string, number>;
    };
}

// Utility: check if a business is currently open based on operating hours
export function isBusinessOpen(operatingHours?: OperatingHours): boolean {
    if (!operatingHours) return false;
    const now = new Date();
    const dayName = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const todayHours = operatingHours[dayName];
    if (!todayHours || todayHours.closed) return false;

    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    return currentTime >= todayHours.open && currentTime <= todayHours.close;
}

export const businessService = {
    // Get My Businesses
    getMyBusinesses: async () => {
        const response = await apiClient.get<Business[]>('/spas/my-businesses');
        return response.data;
    },

    // Get Business by ID
    getBusiness: async (id: string) => {
        const response = await apiClient.get<Business>(`/spas/${id}`);
        return response.data;
    },

    // Get Business profile by ID
    getBusinessProfile: async (id: string) => {
        const response = await apiClient.get<Business>(`/spas/${id}/profile`);
        return response.data;
    },

    // Get Business profile by Slug
    getBusinessProfileBySlug: async (slug: string) => {
        const response = await apiClient.get<Business>(`/spas/slug/${slug}`);
        return response.data;
    },

    // Get Business Status
    getBusinessStatus: async (id: string) => {
        const response = await apiClient.get<{ status: string }>(`/spas/${id}/status`);
        return response.data;
    },

    // Update Business Profile
    updateProfile: async (id: string, data: UpdateProfileDto) => {
        const response = await apiClient.put(`/spas/${id}/profile`, data);
        return response.data;
    },

    // Update QR Code Design
    updateQrCodeDesign: async (businessId: string, data: { backgroundColor: string; textColor: string }): Promise<Business> => {
        const response = await apiClient.put<Business>(`/spas/${businessId}/qr-code-design`, data);
        return response.data;
    },

    // Get Service Categories
    getServiceCategories: async () => {
        const response = await apiClient.get<ServiceCategory[]>('/spas/service-categories');
        return response.data;
    },

    // Get Business Types (e.g., Spa, Barbershop)
    getBusinessTypes: async () => {
        const response = await apiClient.get<BusinessType[]>('/spas/business-types');
        return response.data;
    },

    // List all Spas (Public)
    listSpas: async (params?: { page?: number; limit?: number; sortBy?: string; sortOrder?: string }) => {
        const response = await apiClient.get<SearchSpasResponse>('/spas', { params });
        return response.data;
    },

    // Search Spas by location and filters (Public)
    searchSpas: async (params: SearchSpasParams) => {
        const response = await apiClient.get<SearchSpasResponse>('/spas/search', { params });
        return response.data;
    },

    // Search Spas with starting prices enriched in parallel
    searchSpasWithEnrichment: async (params: SearchSpasParams) => {
        // 1. Get search results
        // Use /spas/search ONLY if city is provided, otherwise fallback to /spas
        const endpoint = params.search || params.state || params.city || params.businessTypeCode || params.minRating || params.date || params.maxPrice ? '/spas/search' : '/spas';
        const searchResponse = await apiClient.get<SearchSpasResponse>(endpoint, { params });
        const businesses = searchResponse.data.data;
        const meta = searchResponse.data.meta;

        // 2. Fetch full business details and services for each business in parallel
        const enrichedData = await Promise.all(
            businesses.map(async (business) => {
                try {
                    // Fetch full business and services in parallel for efficiency
                    const [fullBusinessRes, servicesRes] = await Promise.all([
                        apiClient.get<Business>(`/spas/${business.id}`),
                        apiClient.get<Service[]>(`/spas/${business.id}/services`)
                    ]);

                    const fullBusiness = fullBusinessRes.data;
                    const services = servicesRes.data;

                    // Find lowest price and collect delivery types
                    let startingPrice = "---";
                    let availableDeliveryTypes: string[] = [];
                    if (services && services.length > 0) {
                        const minPrice = Math.min(...services.map(s => s.price));
                        startingPrice = minPrice.toLocaleString();
                        availableDeliveryTypes = Array.from(new Set(services.map(s => s.deliveryType)));
                    }

                    return {
                        ...business,
                        ...fullBusiness,
                        startingPrice,
                        availableDeliveryTypes
                    };
                } catch (error) {
                    console.error(`Failed to enrich business ${business.id}:`, error);
                    return {
                        ...business,
                        startingPrice: "---"
                    };
                }
            })
        );

        return {
            data: enrichedData,
            meta
        };
    },

    // Get All Services (from GET /spas/services — no server-side filtering/pagination)
    getAllServices: async (): Promise<EnrichedService[]> => {
        const response = await apiClient.get('/spas/services');
        const rawServices = Array.isArray(response.data) ? response.data : (response.data?.data || []);

        // Map to EnrichedService format
        return rawServices.map((service: RawService) => ({
            id: service.id,
            name: service.name,
            description: service.description || '',
            category: service.category || { id: '', name: 'General' },
            duration: service.duration || 0,
            bufferTime: service.bufferTime || 0,
            price: service.price || 0,
            homeServicePrice: service.homeServicePrice ?? undefined,
            deliveryType: service.deliveryType || 'in_location_only',
            isActive: service.isActive ?? true,
            businessName: service.businessName || service.spa?.businessName || 'Wellness Business',
            businessId: service.business?.id || service.businessId || '',
            businessSlug: service.business?.slug || service.spa?.slug || service.businessSlug || '',
            rating: service.spa?.averageRating || service.rating || 0,
            reviews: service.spa?.totalReviews || service.reviews || 0,
            location: service.business?.city || service.spa?.addressDetails?.city || service.spa?.city || 'Nigeria',
            imageUrl: service.imageUrl || service.image || '',
        }));
    },

    // Discover Services with Advanced Filtering (Public)
    discoverServicesFilter: async (params: SearchServicesParams): Promise<SearchServicesResponse> => {
        const response = await apiClient.get<SearchServicesResponse>('/spas/services/filter', { params });
        const rawData = response.data;

        // Ensure data follows EnrichedService format
        const services: EnrichedService[] = (rawData.data || []).map((service: RawService) => ({
            id: service.id,
            name: service.name || 'Unnamed Service',
            description: service.description || '',
            category: service.category || { id: '', name: 'General' },
            duration: service.duration || 0,
            bufferTime: service.bufferTime || 0,
            price: service.price || 0,
            homeServicePrice: service.homeServicePrice ?? undefined,
            deliveryType: service.deliveryType || 'in_location_only',
            isActive: service.isActive ?? true,
            businessName: service.businessName || service.spa?.businessName || 'Wellness Business',
            businessId: service.business?.id || service.businessId || '',
            businessSlug: service.business?.slug || service.spa?.slug || service.businessSlug || '',
            rating: service.spa?.averageRating || service.rating || 0,
            reviews: service.spa?.totalReviews || service.reviews || 0,
            location: (typeof service.spa?.addressDetails?.city === 'object' ? service.spa?.addressDetails?.city?.name : service.spa?.addressDetails?.city) || service.business?.city || service.spa?.city || 'Nigeria',
            imageUrl: service.imageUrl || service.image || '',
        }));

        return {
            data: services,
            meta: rawData.meta
        };
    },

    // Get Featured Businesses with starting prices (Parallel enrichment)
    getFeaturedBusinesses: async (limit: number = 4) => {
        const params: Record<string, string | number> = { 
            limit, 
            sortBy: 'rating', 
            sortOrder: 'desc' 
        };

        if (typeof window !== 'undefined') {
            try {
                const cachedLocation = localStorage.getItem('user_location_cache');
                if (cachedLocation) {
                    const parsed = JSON.parse(cachedLocation);
                    const isInvalid = (val: unknown) => 
                        !val || 
                        typeof val !== 'string' ||
                        val === "Detecting..." || 
                        val === "Location unavailable" || 
                        val === "Nigeria" || 
                        val === "Unknown Location";

                    if (!isInvalid(parsed.state)) {
                        params.state = parsed.state;
                    }
                    if (!isInvalid(parsed.city)) {
                        params.city = parsed.city;
                    }
                    if (parsed.latitude != null && parsed.longitude != null) {
                        params.latitude = Number(parsed.latitude);
                        params.longitude = Number(parsed.longitude);
                    }
                }
            } catch (error) {
                console.error("Failed to parse user_location_cache from localStorage:", error);
            }
        }

        // 1. Get businesses
        const businessesResponse = await apiClient.get<SearchSpasResponse>('/spas/featured', {
            params
        });
        const businesses = businessesResponse.data.data;

        // 2. Fetch services for each business in parallel to get starting prices
        const enrichedBusinesses = await Promise.all(
            businesses.map(async (business) => {
                try {
                    const servicesResponse = await apiClient.get<Service[]>(`/spas/${business.id}/services`);
                    const services = servicesResponse.data;

                    // Find lowest price
                    let startingPrice = "---";
                    if (services && services.length > 0) {
                        const minPrice = Math.min(...services.map(s => s.price));
                        startingPrice = minPrice.toLocaleString();
                    }

                    return {
                        ...business,
                        startingPrice,
                        // Add compatibility fields
                        image: business.primaryImageUrl || "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=800&q=80",
                        location: business.addressDetails?.city?.name || (typeof business.city === 'string' ? business.city : (business.city as City)?.name) || "Lagos",
                        rating: typeof business.averageRating === 'string' ? parseFloat(business.averageRating) : (business.averageRating || 0),
                        reviews: business.totalReviews
                    };
                } catch (error) {
                    console.error(`Failed to fetch services for business ${business.id}:`, error);
                    return {
                        ...business,
                        startingPrice: "---",
                        image: business.primaryImageUrl || "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=800&q=80",
                        location: business.addressDetails?.city?.name || (typeof business.city === 'string' ? business.city : (business.city as City)?.name) || "Lagos",
                        rating: typeof business.averageRating === 'string' ? parseFloat(business.averageRating) : (business.averageRating || 0),
                        reviews: business.totalReviews
                    };
                }
            })
        );

        return enrichedBusinesses;
    },

    // Get Services for a Business
    getServices: async (businessId: string) => {
        const response = await apiClient.get<Service[]>(`/spas/${businessId}/services`);
        return response.data;
    },

    // Create Service
    createService: async (businessId: string, data: CreateServiceDto) => {
        const response = await apiClient.post(`/spas/${businessId}/services`, data);
        return response.data;
    },

    // Update Service
    updateService: async (businessId: string, serviceId: string, data: Partial<CreateServiceDto>) => {
        const response = await apiClient.put(`/spas/${businessId}/services/${serviceId}`, data);
        return response.data;
    },

    // Delete Service
    deleteService: async (businessId: string, serviceId: string) => {
        const response = await apiClient.delete(`/spas/${businessId}/services/${serviceId}`);
        return response.data;
    },

    // Get Staff for a Service
    getServiceStaff: async (businessId: string, serviceId: string) => {
        const response = await apiClient.get<Staff[]>(`/spas/${businessId}/services/${serviceId}/staff`);
        return response.data;
    },

    // Get All Staff for a Business
    getAllStaff: async (businessId: string) => {
        const response = await apiClient.get<Staff[]>(`/spas/${businessId}/staff`);
        return Array.isArray(response.data) ? response.data : [];
    },

    // Get All Staff for a Business -- Public route
    getAllStaffPublic: async (businessId: string) => {
        const response = await apiClient.get<Staff[]>(`/spas/public/${businessId}/staff`);
        return Array.isArray(response.data) ? response.data : [];
    },

    // Create Staff Member
    createStaff: async (businessId: string, data: CreateStaffDto) => {
        const response = await apiClient.post<Staff>(`/spas/${businessId}/staff`, data);
        return response.data;
    },

    // Update Staff Member
    updateStaff: async (businessId: string, staffId: string, data: Partial<CreateStaffDto>) => {
        const response = await apiClient.put<Staff>(`/spas/${businessId}/staff/${staffId}`, data);
        return response.data;
    },

    // Delete Staff Member
    deleteStaff: async (businessId: string, staffId: string) => {
        const response = await apiClient.delete(`/spas/${businessId}/staff/${staffId}`);
        return response.data;
    },

    // Upload Staff Profile Picture
    uploadStaffProfilePicture: async (businessId: string, staffId: string, file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await apiClient.post<{ profilePicture: string }>(
            `/spas/${businessId}/staff/${staffId}/profile-picture`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data;
    },

    // Upload Image
    uploadImage: async (
        businessId: string,
        file: File,
        isPrimary: boolean = false,
        caption?: string,
        category: string = 'gallery',
        serviceId?: string
    ): Promise<BusinessImage> => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('isPrimary', isPrimary.toString());
        if (caption) formData.append('caption', caption);
        // If a serviceId is provided, automatically use 'services' category
        formData.append('category', serviceId ? 'services' : category);
        if (serviceId) formData.append('serviceId', serviceId);

        const response = await apiClient.post(`/spas/${businessId}/images`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
        return response.data;
    },

    // Get Business Images
    getImages: async (businessId: string, category?: string) => {
        const response = await apiClient.get<BusinessImage[]>(`/spas/${businessId}/images`, {
            params: category ? { category } : undefined
        });
        return response.data;
    },

    // Get Gallery Images (activities, facilities, services, gallery)
    getGalleryImages: async (businessId: string): Promise<BusinessImage[]> => {
        const response = await apiClient.get<BusinessImage[]>(`/spas/${businessId}/gallery`);
        return response.data;
    },

    // Delete Image
    deleteImage: async (businessId: string, imageId: string) => {
        const response = await apiClient.delete(`/spas/${businessId}/images/${imageId}`);
        return response.data;
    },

    // Set Primary Image
    setPrimaryImage: async (businessId: string, imageId: string) => {
        const response = await apiClient.put(`/spas/${businessId}/images/${imageId}/set-primary`);
        return response.data;
    },

    // Upload Business Profile Image (small avatar/logo)
    uploadProfileImage: async (businessId: string, file: File): Promise<{ profileImage: string }> => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await apiClient.post<{ profileImage: string }>(
            `/spas/${businessId}/profile-image`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data;
    },

    // Upload Business Cover Image — dedicated endpoint (POST /spas/{id}/cover-image)
    uploadCoverImage: async (businessId: string, file: File): Promise<{ coverImage: string }> => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await apiClient.post<{ coverImage: string }>(
            `/spas/${businessId}/cover-image`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data;
    },

    // Get Business Profile Image (Public)
    getProfileImage: async (businessId: string): Promise<{ profileImage: string | null }> => {
        const response = await apiClient.get<{ profileImage: string | null }>(`/spas/${businessId}/profile-image`);
        return response.data;
    },

    // Get Business Cover Image (Public)
    getCoverImage: async (businessId: string): Promise<{ coverImage: string | null }> => {
        const response = await apiClient.get<{ coverImage: string | null }>(`/spas/${businessId}/cover-image`);
        return response.data;
    },

    // Upload Document
    uploadDocument: async (businessId: string, file: File, documentType: string) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('documentType', documentType);

        const response = await apiClient.post(`/spas/${businessId}/documents`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
        return response.data;
    },

    // Set Availability
    setAvailability: async (businessId: string, availability: OperatingHours) => {
        const response = await apiClient.put(`/spas/${businessId}/operating-hours`, availability);
        return response.data;
    },

    // Get Dashboard Data
    getDashboard: async (businessId: string): Promise<DashboardData> => {
        const response = await apiClient.get(`/spas/${businessId}/dashboard`);
        return response.data;
    },

    // Get Cities with Business Counts (Public)
    getCitiesWithBusinessCounts: async (): Promise<CityWithCount[]> => {
        const response = await apiClient.get<CityWithCount[]>('/spas/cities');
        return response.data;
    },

    // Get Business Reviews (Public)
    getBusinessReviews: async (businessId: string, params?: { page?: number; limit?: number }): Promise<ReviewsResponse> => {
        const response = await apiClient.get<ReviewsResponse>(`/spas/${businessId}/reviews`, { params });
        return response.data;
    },

    // Get Notification Preferences — GET /spas/{id}/notifications
    getNotificationPreferences: async (businessId: string) => {
        const response = await apiClient.get(`/spas/${businessId}/notifications`);
        return response.data;
    },

    // Update Notification Preferences — PUT /spas/{id}/notifications
    updateNotificationPreferences: async (businessId: string, prefs: {
        emailNewBookingAlerts?: boolean;
        emailPaymentNotifications?: boolean;
        emailReviewNotifications?: boolean;
        emailSystemAlerts?: boolean;
        smsBookingReminders?: boolean;
        smsPaymentConfirmations?: boolean;
        pushRealTimeBookings?: boolean;
        pushUrgentAlerts?: boolean;
    }) => {
        const response = await apiClient.put(`/spas/${businessId}/notifications`, prefs);
        return response.data;
    },

    // Get Payout Info — GET /spas/{id}/payout-info
    getPayoutInfo: async (businessId: string): Promise<{
        payoutInfo: {
            id: string;
            businessId: string;
            accountName: string;
            bankName: string;
            accountNumber: string;
            sortCode?: string | null;
            routingCode?: string | null;
            createdAt: string;
            updatedAt: string;
        } | null;
    }> => {
        const response = await apiClient.get(`/spas/${businessId}/payout-info`);
        return response.data;
    },

    // Create or Update Payout Info — POST /spas/{id}/payout-info
    createOrUpdatePayoutInfo: async (businessId: string, data: {
        accountName: string;
        bankName: string;
        accountNumber: string;
        sortCode?: string;
        routingCode?: string;
    }) => {
        const response = await apiClient.post(`/spas/${businessId}/payout-info`, data);
        return response.data;
    },

    // Get Payment Overview — GET /spas/{id}/payment-overview
    getPaymentOverview: async (businessId: string): Promise<PaymentOverviewData> => {
        const response = await apiClient.get<PaymentOverviewData>(`/spas/${businessId}/payment-overview`);
        return response.data;
    },
};

