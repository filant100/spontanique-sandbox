import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Clock, Tag } from 'lucide-react';
import { EventWithTickets } from '@/types/event';

interface SmartFiltersProps {
    events: EventWithTickets[];
    onApplyFilter: (filterType: string, value: any) => void;
}

export const SmartFilters: React.FC<SmartFiltersProps> = ({
    events,
    onApplyFilter
}) => {
    // Don't show if no events
    if (!events || events.length === 0) return null;

    // 1. Analyze results to generate suggestions
    const suggestions = React.useMemo(() => {
        const newSuggestions: Array<{
            id: string;
            label: string;
            icon: React.ReactNode;
            type: 'time' | 'price' | 'category';
            value: any;
            count: number;
        }> = [];

        // Time Analysis
        const today = new Date();
        const tonightEvents = events.filter(e => {
            const d = new Date(e.event_date);
            return d.getDate() === today.getDate();
        });

        if (tonightEvents.length > 0 && tonightEvents.length < events.length) {
            newSuggestions.push({
                id: 'tonight',
                label: 'Tonight',
                icon: <Clock className="w-3 h-3" />,
                type: 'time',
                value: 'tonight',
                count: tonightEvents.length
            });
        }

        // Price Analysis
        const cheapEvents = events.filter(e => e.price > 0 && e.price <= 200);
        const freeEvents = events.filter(e => e.price === 0);

        if (freeEvents.length > 0 && freeEvents.length < events.length) {
            newSuggestions.push({
                id: 'free',
                label: 'Free Events',
                icon: <Tag className="w-3 h-3" />,
                type: 'price',
                value: 'free',
                count: freeEvents.length
            });
        } else if (cheapEvents.length > 0 && cheapEvents.length < events.length) {
            newSuggestions.push({
                id: 'cheap',
                label: 'Under 200 DKK',
                icon: <Tag className="w-3 h-3" />,
                type: 'price',
                value: 'cheap',
                count: cheapEvents.length
            });
        }

        // Category Analysis
        const categoryCounts = events.reduce((acc, e) => {
            acc[e.category] = (acc[e.category] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);

        Object.entries(categoryCounts).forEach(([cat, count]) => {
            if (count >= 2 && count < events.length) { // Only suggest if it filters something but not everything
                newSuggestions.push({
                    id: `cat-${cat}`,
                    label: cat.charAt(0).toUpperCase() + cat.slice(1),
                    icon: <Sparkles className="w-3 h-3" />,
                    type: 'category',
                    value: cat,
                    count
                });
            }
        });

        // Sort by count (relevance) and take top 5
        return newSuggestions.sort((a, b) => b.count - a.count).slice(0, 5);
    }, [events]);

    if (suggestions.length === 0) return null;

    return (
        <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap gap-2 mt-3"
        >
            <span className="text-xs text-muted-foreground self-center mr-1">Quick Filters:</span>
            <AnimatePresence>
                {suggestions.map((suggestion) => (
                    <motion.div
                        key={suggestion.id}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                    >
                        <Badge
                            variant="secondary"
                            className="cursor-pointer flex items-center gap-1.5 px-3 py-1.5 hover:bg-primary hover:text-primary-foreground transition-colors border border-transparent hover:border-primary/20"
                            onClick={() => onApplyFilter(suggestion.type, suggestion.value)}
                        >
                            {suggestion.icon}
                            {suggestion.label}
                            <span className="text-[10px] opacity-60 ml-0.5">({suggestion.count})</span>
                        </Badge>
                    </motion.div>
                ))}
            </AnimatePresence>
        </motion.div>
    );
};
