import { PageHeader } from '@/components/page-header';
import { RecommendationsForm } from './components/recommendations-form';
import { users, initialContentByPlaylist, customGroups } from '@/lib/data';

export default function RecommendationsPage() {
  const contentCatalog = Object.values(initialContentByPlaylist).flat();

  return (
    <div className="space-y-8">
      <PageHeader
        title="AI-Powered Recommendations"
        description="Generate personalized content recommendations for users based on their activity and preferences."
      />
      <RecommendationsForm
        users={users}
        contentCatalog={contentCatalog}
        customGroups={customGroups}
      />
    </div>
  );
}
