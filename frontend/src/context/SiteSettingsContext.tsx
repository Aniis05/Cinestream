"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

interface SiteSettings {
    siteTitle: string;
    logoIcon: string;
    footerContent: string;
    sampleVideoUrl: string;
    featuredMode: 'auto' | 'manual';
    featuredContentType: 'movies' | 'series';
}

interface SiteSettingsContextType {
    settings: SiteSettings | null;
    loading: boolean;
    error: string | null;
    refetch: () => Promise<void>;
}

const SiteSettingsContext = createContext<SiteSettingsContextType | undefined>(undefined);

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
    const [settings, setSettings] = useState<SiteSettings | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchSettings = async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/settings`);
            if (!response.ok) throw new Error('Failed to fetch settings');
            const data = await response.json();
            setSettings(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load settings');
            console.error('Error fetching site settings:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    const value = {
        settings,
        loading,
        error,
        refetch: fetchSettings
    };

    return (
        <SiteSettingsContext.Provider value={value}>
            {children}
        </SiteSettingsContext.Provider>
    );
}

export function useSiteSettings() {
    const context = useContext(SiteSettingsContext);
    if (context === undefined) {
        throw new Error('useSiteSettings must be used within a SiteSettingsProvider');
    }
    return context;
}
