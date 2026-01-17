'use server';

/**
 * @fileOverview AI-powered content recommendations based on viewing history and assigned packages.
 *
 * - generateRecommendations - A function that generates personalized content recommendations.
 * - RecommendationsInput - The input type for the generateRecommendations function.
 * - RecommendationsOutput - The return type for the generateRecommendations function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const RecommendationsInputSchema = z.object({
  viewingHistory: z.array(z.string()).describe('List of content IDs the user has viewed.'),
  assignedPackages: z.array(z.string()).describe('List of package IDs assigned to the user.'),
  userPreferences: z.string().optional().describe('Optional user preferences.'),
  contentCatalog: z.array(z.object({
    id: z.string().describe('Content ID'),
    title: z.string().describe('Content title'),
    description: z.string().describe('Content description'),
    groupId: z.string().describe('Group ID the content belongs to'),
  })).describe('The entire content catalog available to the user.'),
  customGroups: z.array(z.object({
    id: z.string().describe('Group ID'),
    name: z.string().describe('Group name'),
    kind: z.enum(['tv', 'movie', 'show']).describe("The type of content in the group (e.g., 'tv', 'movie', 'show')."),
    ageRating: z.enum(['JUNIOR', 'TODDLER', 'KIDS', 'TEEN', 'ADULT']).describe('Age rating of the content group'),
  })).describe('List of custom groups available to the user.'),
});
export type RecommendationsInput = z.infer<typeof RecommendationsInputSchema>;

const RecommendationsOutputSchema = z.object({
  recommendations: z.array(z.object({
    id: z.string().describe('Content ID of the recommended item.'),
    title: z.string().describe('Title of the recommended item.'),
    reason: z.string().describe('Reason for the recommendation.'),
  })).describe('A list of content recommendations.'),
});
export type RecommendationsOutput = z.infer<typeof RecommendationsOutputSchema>;

export async function generateRecommendations(input: RecommendationsInput): Promise<RecommendationsOutput> {
  return generateRecommendationsFlow(input);
}

const recommendationsPrompt = ai.definePrompt({
  name: 'recommendationsPrompt',
  input: {schema: RecommendationsInputSchema},
  output: {schema: RecommendationsOutputSchema},
  prompt: `You are an AI content recommendation system. You will be provided with the user's viewing history, assigned packages, user preferences and content catalog. Your task is to provide a list of content recommendations based on this information.

  Viewing History: {{viewingHistory}}
  Assigned Packages: {{assignedPackages}}
  User Preferences: {{userPreferences}}
  Content Catalog: {{contentCatalog}}
  Custom Groups: {{customGroups}}

  Based on the viewing history and assigned packages, recommend content that the user is likely to enjoy. Explain the reason for each recommendation.
  Return the recommendations in the following JSON format:
  {{output}}
  `,
});

const generateRecommendationsFlow = ai.defineFlow(
  {
    name: 'generateRecommendationsFlow',
    inputSchema: RecommendationsInputSchema,
    outputSchema: RecommendationsOutputSchema,
  },
  async input => {
    const {output} = await recommendationsPrompt(input);
    return output!;
  }
);
