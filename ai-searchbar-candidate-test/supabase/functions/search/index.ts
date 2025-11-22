import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

// Enhanced synonym map - same as client-side but now server-protected
const ENHANCED_SYNONYMS: Record<string, string[]> = {
    games: [
        'gaming', 'esports',
        'board games', 'game night', 'pub quiz', 'quiz night',
        'trivia', 'trivia night', 'brain teaser', 'escape room',
        'karaoke', 'bingo', 'board game night'
    ],
    quiz: [
        'trivia', 'pub quiz', 'quiz night', 'trivia night',
        'brain teaser', 'game night', 'questions', 'pub games'
    ],
    music: ['concert', 'live', 'band', 'performance', 'show', 'gig', 'festival', 'jazz', 'rock'],
    yoga: ['pilates', 'meditation', 'mindfulness', 'wellness', 'stretching'],
    food: ['dining', 'restaurant', 'cuisine', 'tasting', 'cooking', 'culinary'],
};

interface SearchRequest {
    query: string;
    filters?: {
        category?: string;
        maxPrice?: number;
        minPrice?: number;
        dateStart?: string;
        dateEnd?: string;
    };
}

function expandQuery(query: string): string[] {
    const keywords = query.toLowerCase().split(' ').filter(w => w.length > 2);
    const expanded = new Set<string>(keywords);

    keywords.forEach(keyword => {
        Object.entries(ENHANCED_SYNONYMS).forEach(([key, synonyms]) => {
            if (keyword === key || synonyms.includes(keyword)) {
                expanded.add(key);
                synonyms.forEach(syn => expanded.add(syn));
            }
        });
    });

    return Array.from(expanded);
}

function calculateScore(event: any, query: string, terms: string[]): number {
    let score = 0;
    const lowerTitle = event.title.toLowerCase();
    const lowerDesc = event.description?.toLowerCase() || '';
    const lowerQuery = query.toLowerCase();

    // Phrase match bonus (+30 points)
    if (lowerTitle.includes(lowerQuery)) {
        score += 30;
    }

    // Title keyword matches
    terms.forEach(term => {
        if (lowerTitle.includes(term)) score += 15;
    });

    // Description matches
    terms.forEach(term => {
        if (lowerDesc.includes(term)) score += 5;
    });

    // Category exact match
    if (event.category && terms.includes(event.category.toLowerCase())) {
        score += 20;
    }

    return score;
}

Deno.serve(async (req) => {
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        // Parse request
        const { query, filters }: SearchRequest = await req.json();

        if (!query || typeof query !== 'string' || query.length === 0) {
            return new Response(
                JSON.stringify({ error: 'Invalid query parameter' }),
                { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        // Initialize Supabase client with service key (server-side only)
        const supabase = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', // Hidden from client
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        );

        // Expand query with synonyms
        const expandedTerms = expandQuery(query);
        console.log('Expanded query:', { original: query, expanded: expandedTerms });

        // Build database query
        let dbQuery = supabase
            .from('events')
            .select('*')
            .gte('event_date', new Date().toISOString()); // Only future events

        // Apply filters
        if (filters?.category) {
            dbQuery = dbQuery.eq('category', filters.category);
        }
        if (filters?.maxPrice !== undefined) {
            dbQuery = dbQuery.lte('price', filters.maxPrice);
        }
        if (filters?.minPrice !== undefined) {
            dbQuery = dbQuery.gte('price', filters.minPrice);
        }
        if (filters?.dateStart) {
            dbQuery = dbQuery.gte('event_date', filters.dateStart);
        }
        if (filters?.dateEnd) {
            dbQuery = dbQuery.lte('event_date', filters.dateEnd);
        }

        // Execute query
        const { data: events, error } = await dbQuery;

        if (error) {
            console.error('Database error:', error);
            // Sanitize error (no schema leaks)
            return new Response(
                JSON.stringify({ error: 'Search failed. Please try again.' }),
                { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
        }

        // Score and rank results
        const scoredResults = events
            .map(event => ({
                ...event,
                score: calculateScore(event, query, expandedTerms)
            }))
            .filter(event => event.score > 0) // Only return events with matches
            .sort((a, b) => b.score - a.score)
            .slice(0, 50); // Limit to top 50 results

        return new Response(
            JSON.stringify({
                results: scoredResults,
                metadata: {
                    total: scoredResults.length,
                    query: query,
                    expandedTerms: expandedTerms.length
                }
            }),
            {
                status: 200,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
        );

    } catch (error) {
        console.error('Search error:', error);
        return new Response(
            JSON.stringify({ error: 'Invalid request format' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});
