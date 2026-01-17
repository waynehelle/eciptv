'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { generateRecommendations } from '@/ai/flows/ai-powered-recommendations';
import type { RecommendationsOutput } from '@/ai/flows/ai-powered-recommendations';
import type { UserAccount, ContentItem, CustomGroup } from '@/lib/types';
import { Loader2, Wand2, Lightbulb } from 'lucide-react';

interface RecommendationsFormProps {
  users: UserAccount[];
  contentCatalog: ContentItem[];
  customGroups: CustomGroup[];
}

export function RecommendationsForm({ users, contentCatalog, customGroups }: RecommendationsFormProps) {
  const [selectedUserId, setSelectedUserId] = useState<string | undefined>();
  const [preferences, setPreferences] = useState('');
  const [recommendations, setRecommendations] = useState<RecommendationsOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!selectedUserId) {
      setError('Please select a user.');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    setRecommendations(null);

    const user = users.find(u => u.id === selectedUserId);
    if (!user) {
        setError('Selected user not found.');
        setIsLoading(false);
        return;
    }

    try {
      // Filter and map to ensure data integrity before sending to AI
      const validContentCatalog = contentCatalog
        .filter(c => c && c.id && c.title)
        .map(c => ({
            id: c.id,
            title: c.title,
            description: c.description || '',
            groupId: c.groupId || '',
        }));

      const validCustomGroups = customGroups
        .filter(g => g && g.id && g.name && g.ageRating && g.kind)
        .map(g => ({
            id: g.id,
            name: g.name,
            kind: g.kind,
            ageRating: g.ageRating,
        }));

      const result = await generateRecommendations({
        viewingHistory: [],
        assignedPackages: user.assignedPackageIds || [],
        userPreferences: preferences,
        contentCatalog: validContentCatalog,
        customGroups: validCustomGroups,
      });
      setRecommendations(result);
    } catch (e) {
      setError('Failed to generate recommendations. Please try again.');
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Generator</CardTitle>
          <CardDescription>Select a user and add any specific preferences to generate recommendations.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="user-select">User</Label>
            <Select onValueChange={setSelectedUserId} value={selectedUserId}>
              <SelectTrigger id="user-select">
                <SelectValue placeholder="Select a user..." />
              </SelectTrigger>
              <SelectContent>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.name} ({user.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="preferences">User Preferences (Optional)</Label>
            <Textarea
              id="preferences"
              placeholder="e.g., 'prefers 90s action movies', 'likes cooking shows'..."
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
            />
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleSubmit} disabled={isLoading}>
            {isLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Wand2 className="mr-2 h-4 w-4" />
            )}
            Generate
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Results</CardTitle>
          <CardDescription>AI-generated content recommendations will appear here.</CardDescription>
        </CardHeader>
        <CardContent className="min-h-[280px]">
          {isLoading && (
            <div className="flex flex-col items-center justify-center space-y-4 text-muted-foreground">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p>Thinking...</p>
            </div>
          )}
          {error && <p className="text-destructive">{error}</p>}
          {recommendations && (
            <div className="space-y-4">
              {recommendations.recommendations.map((rec) => (
                <div key={rec.id} className="rounded-lg border bg-card/50 p-4">
                  <h3 className="font-semibold text-primary">{rec.title}</h3>
                  <div className="flex items-start gap-2 text-sm text-muted-foreground mt-2">
                    <Lightbulb className="h-4 w-4 flex-shrink-0 mt-0.5 text-accent" />
                    <p>{rec.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
           {!isLoading && !recommendations && !error && (
             <div className="flex h-full min-h-[200px] flex-col items-center justify-center space-y-4 rounded-lg border-2 border-dashed text-muted-foreground">
                <Wand2 className="h-10 w-10" />
                <p>Recommendations are waiting to be discovered</p>
            </div>
           )}
        </CardContent>
      </Card>
    </div>
  );
}
